
/* =====================================================
   ESSENZIA - BACKEND PRINCIPAL
   Archivo: backend/server.js

   Funcionalidades:
   - Express y CORS
   - Autenticación con SQLite
   - Autenticación opcional para checkout
   - Compras como invitado
   - Compras con cuenta registrada
   - Datos de contacto y despacho
   - Tokens privados de consulta
   - Administración de productos
   - Administración de inventario
   - Catálogo público
   - Mercado Pago Checkout Pro - Orders API
   - Registro persistente de pedidos
   - Validación de precios y stock
   - Consulta segura de pagos
   - Webhook de Mercado Pago
   - Verificación administrativa de pagos

   ENTORNO: TEST
===================================================== */

require("dotenv").config();
const {
    ORIGENES_PERMITIDOS,
    validarOrigen
} = require("./config/seguridad.js");
const path = require("node:path");

const express = require("express");
const cors = require("cors");

const {
    randomUUID,
    randomBytes,
    createHash,
    timingSafeEqual
} = require("node:crypto");

// =====================================================
// 1. BASE DE DATOS
// =====================================================

const { db } = require("./db/conexion.js");

const {
    crearPedido,
    asociarOrdenMercadoPago
} = require("./db/pedidos.js");

// =====================================================
// 2. IMPORTAR RUTAS Y MIDDLEWARES
// =====================================================

const authRoutes = require("./routes/auth-routes.js");

const {
    requerirAutenticacion,
    requerirAdministrador,
    autenticacionOpcional
} = authRoutes;

const productosRoutes = require(
    "./routes/productos-routes.js"
);

const inventarioRoutes = require(
    "./routes/inventario-routes.js"
);

const catalogoPublicoRoutes = require(
    "./routes/catalogo-publico-routes.js"
);

const pedidosRoutes = require(
    "./routes/pedidos-routes.js"
);

const webhookRoutes = require(
    "./routes/webhook-routes.js"
);

const {
    verificarOrdenMercadoPago
} = require("./services/verificar-pago.js");

const favoritosRoutes = require(
    "./routes/favoritos-routes.js"
);

const pedidosClienteRoutes = require(
    "./routes/pedidos-cliente-routes.js"
);

const clientesAdminRoutes = require(
    "./routes/clientes-admin-routes.js"
);
const dashboardAdminRoutes = require(
    "./routes/dashboard-admin-routes.js"
);

const reportesRoutes = require("./routes/reportes-routes.js");
// =====================================================
// 3. CONFIGURACIÓN GENERAL
// =====================================================

const app = express();

// Confiar únicamente en proxies de loopback.
app.set("trust proxy", "loopback");

// Evitar publicar información innecesaria del servidor.
app.disable("x-powered-by");

const PORT = Number(process.env.PORT) || 3000;

const MP_ACCESS_TOKEN = process.env.MP_ACCESS_TOKEN;

const FRONTEND_URL = process.env.FRONTEND_URL || "";

const {
    limiteCheckout
} = require("./config/limites.js");


const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const ORDER_ID_REGEX = /^ORD[A-Z0-9]{10,80}$/i;

const TOKEN_REGEX = /^[a-f0-9]{64}$/;

// Vigencia del token privado: 30 días.

const TOKEN_CONSULTA_MS =
    30 * 24 * 60 * 60 * 1000;

app.disable("x-powered-by");

// =====================================================
// 4. VALIDAR ENTORNO DE MERCADO PAGO
// =====================================================

if (process.env.MP_ENV !== "TEST") {
    console.error(
        "Inicio bloqueado: Essenzia debe ejecutarse en modo TEST."
    );

    process.exit(1);
}

if (
    !MP_ACCESS_TOKEN ||
    MP_ACCESS_TOKEN ===
        "TU_ACCESS_TOKEN_DEL_ENTORNO_PRUEBA"
) {
    console.error(
        "Debes configurar un Access Token de prueba válido."
    );

    process.exit(1);
}

// =====================================================
// 5. MIDDLEWARES DE EXPRESS
// =====================================================

app.use(
    cors({
        origin: Array.from(ORIGENES_PERMITIDOS),
        credentials: true
    })
);

app.use(
    express.json({
        limit: "20kb"
    })
);

// =====================================================
// SERVIR FRONTEND DE ESSENZIA
// =====================================================

const RUTA_FRONTEND = path.resolve(
    __dirname,
    "..",
    "frontend"
);

const CARPETAS_PUBLICAS = [
    "css",
    "js",
    "img",
    "pages"
];

for (const carpeta of CARPETAS_PUBLICAS) {
    app.use(
        `/frontend/${carpeta}`,
        express.static(
            path.join(RUTA_FRONTEND, carpeta),
            {
                dotfiles: "deny",
                index: false,
                redirect: false
            }
        )
    );
}

app.get(
    ["/frontend", "/frontend/", "/frontend/index.html"],
    (req, res) => {
        res.sendFile(
            path.join(
                RUTA_FRONTEND,
                "index.html"
            )
        );
    }
);

console.log(
    "Frontend Essenzia configurado en Express."
);

// =====================================================
// 6. REGISTRAR RUTAS
// =====================================================

// Autenticación.

app.use("/api/auth", authRoutes);

// Administración de productos.

app.use(
    "/api/admin/productos",
    productosRoutes
);

// Administración de inventario.

app.use(
    "/api/admin/inventario",
    inventarioRoutes
);

// Administración de pedidos.

app.use(
    "/api/admin/pedidos",
    pedidosRoutes
);

// Notificaciones de Mercado Pago.
// Se conserva el webhook existente.

app.use(
    "/api/pagos/webhook",
    webhookRoutes
);

// Catálogo público.

app.use(
    "/api/productos",
    catalogoPublicoRoutes
);

// Favoritos de usuarios autenticados.

app.use(
    "/api/favoritos",
    favoritosRoutes
);

// Historial de pedidos del cliente.

app.use(
    "/api/mis-pedidos",
    pedidosClienteRoutes
);

app.use(
    "/api/admin/clientes",
    clientesAdminRoutes
);

// Dashboard administrativo.

app.use(
    "/api/admin/dashboard",
    dashboardAdminRoutes
);

app.use("/api/admin/reportes", reportesRoutes);
// =====================================================
// 7. FUNCIONES AUXILIARES
// =====================================================

// -----------------------------------------------------
// 7.1. Validar origen de solicitudes
// -----------------------------------------------------


// -----------------------------------------------------
// 7.2. Consultar producto activo desde SQLite
// -----------------------------------------------------

function obtenerProducto(id) {
    const productoId = Number(id);

    if (
        !Number.isSafeInteger(productoId) ||
        productoId <= 0
    ) {
        return null;
    }

    const producto = db.prepare(`
        SELECT
            id,
            nombre,
            marca,
            precio,
            stock,
            activo
        FROM productos
        WHERE id = ?
          AND activo = 1
    `).get(productoId);

    if (!producto) {
        return null;
    }

    if (
        !Number.isSafeInteger(producto.precio) ||
        producto.precio <= 0
    ) {
        return null;
    }

    return producto;
}

// -----------------------------------------------------
// 7.3. Generar token privado de invitado
// -----------------------------------------------------

function generarTokenConsulta() {
    const token = randomBytes(32).toString("hex");

    const hash = createHash("sha256")
        .update(token)
        .digest("hex");

    const expiraEn = new Date(
        Date.now() + TOKEN_CONSULTA_MS
    ).toISOString();

    return {
        token,
        hash,
        expiraEn
    };
}

// -----------------------------------------------------
// 7.4. Validar token privado de consulta
// -----------------------------------------------------

function validarTokenConsulta(token, pedido) {
    if (
        typeof token !== "string" ||
        !TOKEN_REGEX.test(token)
    ) {
        return false;
    }

    if (
        !pedido ||
        pedido.usuario_id !== null ||
        typeof pedido.token_consulta_hash !== "string" ||
        !TOKEN_REGEX.test(pedido.token_consulta_hash) ||
        typeof pedido.token_consulta_expira_en !== "string"
    ) {
        return false;
    }

    const expiracion = Date.parse(
        pedido.token_consulta_expira_en
    );

    if (
        !Number.isFinite(expiracion) ||
        expiracion <= Date.now()
    ) {
        return false;
    }

    const hashRecibido = createHash("sha256")
        .update(token)
        .digest("hex");

    const hashGuardado =
        pedido.token_consulta_hash;

    const bufferRecibido = Buffer.from(
        hashRecibido,
        "hex"
    );

    const bufferGuardado = Buffer.from(
        hashGuardado,
        "hex"
    );

    if (
        bufferRecibido.length !==
        bufferGuardado.length
    ) {
        return false;
    }

    return timingSafeEqual(
        bufferRecibido,
        bufferGuardado
    );
}

// -----------------------------------------------------
// 7.5. Normalizar datos de texto
// -----------------------------------------------------

function normalizarTexto(valor) {
    if (typeof valor !== "string") {
        return "";
    }

    return valor.trim();
}

// -----------------------------------------------------
// 7.6. Validar datos del checkout
// -----------------------------------------------------

function validarDatosCheckout(cliente, usuario) {
    if (
        !cliente ||
        typeof cliente !== "object" ||
        Array.isArray(cliente)
    ) {
        return {
            valido: false,
            error: "Debes completar los datos del checkout."
        };
    }

    // Los datos de la cuenta se utilizan como respaldo.
    // El cliente puede editar los datos de contacto
    // utilizados exclusivamente para este pedido.

    const nombre = normalizarTexto(
        cliente.nombre ?? usuario?.nombre
    );

    const email = normalizarTexto(
        cliente.email ?? usuario?.email
    ).toLowerCase();

    const telefono = normalizarTexto(
        cliente.telefono
    );

    const region = normalizarTexto(
        cliente.region
    );

    const comuna = normalizarTexto(
        cliente.comuna
    );

    const direccion = normalizarTexto(
        cliente.direccion
    );

    const direccionAdicional = normalizarTexto(
        cliente.direccionAdicional
    );

    // Validar nombre.

    if (
        nombre.length < 2 ||
        nombre.length > 120
    ) {
        return {
            valido: false,
            error: "Ingresa un nombre completo válido."
        };
    }

    // Validar correo electrónico.

    if (
        email.length < 5 ||
        email.length > 254 ||
        !EMAIL_REGEX.test(email)
    ) {
        return {
            valido: false,
            error: "Ingresa un correo electrónico válido."
        };
    }

    // Validar teléfono.

    const cantidadDigitos =
        telefono.replace(/\D/g, "").length;

    if (
        telefono.length < 8 ||
        telefono.length > 25 ||
        !/^\+?[\d\s()-]+$/.test(telefono) ||
        cantidadDigitos < 8 ||
        cantidadDigitos > 15
    ) {
        return {
            valido: false,
            error: "Ingresa un número de teléfono válido."
        };
    }

    // Validar región.

    if (
        region.length < 2 ||
        region.length > 100
    ) {
        return {
            valido: false,
            error: "Debes indicar una región válida."
        };
    }

    // Validar comuna.

    if (
        comuna.length < 2 ||
        comuna.length > 100
    ) {
        return {
            valido: false,
            error: "Debes indicar una comuna válida."
        };
    }

    // Validar dirección.

    if (
        direccion.length < 5 ||
        direccion.length > 250
    ) {
        return {
            valido: false,
            error: "Ingresa una dirección válida."
        };
    }

    // Validar información adicional.

    if (
        (
            cliente.direccionAdicional != null &&
            typeof cliente.direccionAdicional !== "string"
        ) ||
        direccionAdicional.length > 300
    ) {
        return {
            valido: false,
            error:
                "La información adicional no es válida."
        };
    }

    return {
        valido: true,

        datos: {
            nombre,
            email,
            telefono,
            region,
            comuna,
            direccion,
            direccionAdicional
        }
    };
}

// =====================================================
// 8. CONFIGURACIÓN DE URLS DE RETORNO
// =====================================================

function obtenerConfiguracionRetorno() {
    if (!FRONTEND_URL) {
        return null;
    }

    const url = new URL(FRONTEND_URL);

    if (url.protocol !== "https:") {
        throw new Error(
            "FRONTEND_URL debe utilizar HTTPS."
        );
    }

    const base = url.href.replace(/\/$/, "");

    return {
        online: {
            success_url:
                `${base}/pages/pago/exitoso.html`,

            failure_url:
                `${base}/pages/pago/rechazado.html`,

            pending_url:
                `${base}/pages/pago/pendiente.html`,

            auto_return: "all"
        }
    };
}

// =====================================================
// 9. RUTA PRINCIPAL
// =====================================================

app.get("/", (req, res) => {
    return res.json({
        mensaje: "Backend de Essenzia funcionando",

        mercadoPago:
            "Checkout Pro - Orders API",

        autenticacion:
            "Registro y sesiones con SQLite",

        checkout: {
            invitados: true,
            usuariosRegistrados: true,
            datosDespacho: true,
            consultaPrivada: true
        },

        productos:
            "Catálogo conectado a SQLite",

        inventario:
            "Inventario conectado a SQLite",

        pedidos:
            "Persistencia de pedidos en SQLite",

        entorno: "TEST"
    });
});

// =====================================================
// 10. CREAR ORDEN DE MERCADO PAGO
// POST /api/pagos/crear
// =====================================================

app.post(
    "/api/pagos/crear",
    validarOrigen,
limiteCheckout,
autenticacionOpcional,
async (req, res) => {
        try {
            res.set("Cache-Control", "no-store");

            const {
                productos,
                cliente,
                modalidad
            } = req.body || {};

            // =========================================
            // 10.1. IDENTIFICAR MODALIDAD DE COMPRA
            // =========================================

            if (
                modalidad !== undefined &&
                modalidad !== "invitado" &&
                modalidad !== "cuenta"
            ) {
                return res.status(400).json({
                    error: "Modalidad de compra inválida."
                });
            }

            // Si el cliente selecciona explícitamente
            // comprar con su cuenta, debe tener sesión.

            if (
                modalidad === "cuenta" &&
                !req.usuario
            ) {
                return res.status(401).json({
                    error:
                        "Debes iniciar sesión para comprar con tu cuenta."
                });
            }

            // Permitir comprar como invitado incluso
            // si existe una sesión activa.

            const usuario =
                modalidad === "invitado"
                    ? null
                    : req.usuario;

            const usuarioId = usuario
                ? Number(usuario.id)
                : null;

            const esInvitado = usuarioId === null;

            // =========================================
            // 10.2. VALIDAR DATOS DEL CHECKOUT
            // =========================================

            const validacion = validarDatosCheckout(
                cliente,
                usuario
            );

            if (!validacion.valido) {
                return res.status(400).json({
                    error: validacion.error
                });
            }

            const datosCliente = validacion.datos;

            // =========================================
            // 10.3. VALIDAR CARRITO
            // =========================================

            if (
                !Array.isArray(productos) ||
                productos.length === 0 ||
                productos.length > 30
            ) {
                return res.status(400).json({
                    error: "El carrito no es válido."
                });
            }

            const idsRecibidos = new Set();

            // Productos enviados a Mercado Pago.

            const items = [];

            // Productos registrados en SQLite.

            const detallesPedido = [];

            // =========================================
            // 10.4. VALIDAR PRODUCTOS Y STOCK
            // =========================================

            for (const producto of productos) {
                if (
                    !producto ||
                    !/^[1-9]\d*$/.test(
                        String(producto.id)
                    ) ||
                    !Number.isSafeInteger(
                        producto.cantidad
                    ) ||
                    producto.cantidad < 1 ||
                    producto.cantidad > 20
                ) {
                    return res.status(400).json({
                        error:
                            "Hay productos o cantidades inválidas."
                    });
                }

                const id = Number(producto.id);

                if (!Number.isSafeInteger(id)) {
                    return res.status(400).json({
                        error:
                            "Identificador de producto inválido."
                    });
                }

                // Evitar productos duplicados.

                if (idsRecibidos.has(id)) {
                    return res.status(400).json({
                        error:
                            "Hay productos duplicados."
                    });
                }

                idsRecibidos.add(id);

                // Obtener producto real desde SQLite.

                const perfume = obtenerProducto(id);

                if (!perfume) {
                    return res.status(400).json({
                        error:
                            `El producto ${id} no existe, ` +
                            "está desactivado o tiene un precio inválido."
                    });
                }

                // =====================================
                // COMPROBAR EXISTENCIAS
                // =====================================

                if (
                    !Number.isSafeInteger(perfume.stock) ||
                    perfume.stock < producto.cantidad
                ) {
                    return res.status(409).json({
                        error:
                            `No hay stock suficiente de ` +
                            `${perfume.nombre}.`,

                        productoId: perfume.id,

                        stockDisponible:
                            perfume.stock
                    });
                }

                // =====================================
                // ITEMS DE MERCADO PAGO
                // =====================================

                items.push({
                    title:
                        `${perfume.marca} - ${perfume.nombre}`,

                    quantity:
                        producto.cantidad,

                    unit_price:
                        String(perfume.precio)
                });

                // =====================================
                // DETALLES PARA SQLITE
                // =====================================

                detallesPedido.push({
                    id: perfume.id,

                    nombre: perfume.nombre,

                    marca: perfume.marca,

                    cantidad: producto.cantidad,

                    precio: perfume.precio
                });
            }

            // =========================================
            // 10.5. CALCULAR TOTAL REAL
            // =========================================

            const total = items.reduce(
                (acumulado, item) => {
                    return (
                        acumulado +
                        Number(item.unit_price) *
                        item.quantity
                    );
                },
                0
            );

            if (
                !Number.isSafeInteger(total) ||
                total <= 0
            ) {
                return res.status(400).json({
                    error: "El total no es válido."
                });
            }

            // Validar configuración de retorno antes
            // de registrar el pedido.

            const configuracion =
                obtenerConfiguracionRetorno();

            // =========================================
            // 10.6. CREAR REFERENCIA ÚNICA
            // =========================================

            const referencia =
                `ESSENZIA-${randomUUID()}`;

            // =========================================
            // 10.7. GENERAR TOKEN PARA INVITADOS
            // =========================================

            let tokenConsulta = null;

            let tokenConsultaHash = null;

            let tokenConsultaExpiraEn = null;

            if (esInvitado) {
                const tokenGenerado =
                    generarTokenConsulta();

                tokenConsulta =
                    tokenGenerado.token;

                tokenConsultaHash =
                    tokenGenerado.hash;

                tokenConsultaExpiraEn =
                    tokenGenerado.expiraEn;
            }

            // =========================================
            // 10.8. REGISTRAR PEDIDO EN SQLITE
            // =========================================

            const pedidoId = crearPedido({
                referencia,

                total,

                productos: detallesPedido,

                usuarioId,

                clienteNombre:
                    datosCliente.nombre,

                clienteEmail:
                    datosCliente.email,

                clienteTelefono:
                    datosCliente.telefono,

                region:
                    datosCliente.region,

                comuna:
                    datosCliente.comuna,

                direccion:
                    datosCliente.direccion,

                direccionAdicional:
                    datosCliente.direccionAdicional,

                tokenConsultaHash,

                tokenConsultaExpiraEn
            });

            console.log(
                "Pedido registrado en SQLite:",
                pedidoId
            );

            console.log(
                "Modalidad:",
                esInvitado
                    ? "Invitado"
                    : "Usuario registrado"
            );

            // =========================================
            // 10.9. PREPARAR ORDEN DE MERCADO PAGO
            // =========================================

            const orden = {
                type: "online",

                processing_mode: "manual",

                total_amount: String(total),

                external_reference: referencia,

                description:
                    "Compra en Essenzia Perfumería",

                items
            };

            if (configuracion) {
                orden.config = configuracion;
            }

            // =========================================
            // 10.10. SOLICITAR ORDEN A MERCADO PAGO
            // =========================================

            const respuesta = await fetch(
                "https://api.mercadopago.com/v1/orders",
                {
                    method: "POST",

                    headers: {
                        Authorization:
                            `Bearer ${MP_ACCESS_TOKEN}`,

                        "Content-Type":
                            "application/json",

                        Accept:
                            "application/json",

                        "X-Idempotency-Key":
                            randomUUID()
                    },

                    body: JSON.stringify(orden),

                    signal:
                        AbortSignal.timeout(15000)
                }
            );

            const datos = await respuesta.json();

            // =========================================
            // 10.11. VALIDAR RESPUESTA
            // =========================================

            if (!respuesta.ok) {
                console.error(
                    "Error Mercado Pago:",
                    respuesta.status,
                    datos.error || datos.code || ""
                );

                return res.status(502).json({
                    error:
                        "No se pudo crear la orden en Mercado Pago."
                });
            }

            if (
                typeof datos.id !== "string" ||
                !ORDER_ID_REGEX.test(datos.id) ||
                typeof datos.checkout_url !== "string" ||
                !datos.checkout_url
            ) {
                return res.status(502).json({
                    error:
                        "Mercado Pago devolvió una respuesta incompleta."
                });
            }

            // =========================================
            // 10.12. ASOCIAR ORDEN CON SQLITE
            // =========================================

            asociarOrdenMercadoPago(
                pedidoId,
                datos.id
            );

            console.log(
                "Orden de Mercado Pago asociada:",
                datos.id
            );

            console.log(
                "Pedido SQLite:",
                pedidoId
            );

            console.log(
                "Total:",
                total,
                "CLP"
            );

            // =========================================
            // 10.13. RESPONDER AL FRONTEND
            // =========================================

            return res.status(201).json({
                mensaje:
                    "Orden creada correctamente.",

                pedidoId,

                orderId:
                    datos.id,

                checkoutUrl:
                    datos.checkout_url,

                total,

                moneda: "CLP",

                referencia,

                modalidad:
                    esInvitado
                        ? "invitado"
                        : "cuenta",

                // Solo se entrega el token original
                // al crear un pedido como invitado.
                // En SQLite se guarda únicamente su hash.

                tokenConsulta:
                    esInvitado
                        ? tokenConsulta
                        : null,

                tokenConsultaExpiraEn:
                    esInvitado
                        ? tokenConsultaExpiraEn
                        : null
            });

        } catch (error) {
            console.error(
                "Error al crear orden:",
                error.message
            );

            return res.status(500).json({
                error:
                    "Error interno al crear la orden."
            });
        }
    }
);

// =====================================================
// 11. CONSULTAR ESTADO DE UNA ORDEN
// GET /api/pagos/orden/:orderId
//
// Acceso permitido:
// - Administrador autenticado.
// - Propietario autenticado del pedido.
// - Invitado con token privado válido.
//
// Esta ruta solamente consulta SQLite.
// No modifica pagos ni inventario.
// =====================================================

app.get(
    "/api/pagos/orden/:orderId",
    autenticacionOpcional,
    (req, res) => {
        try {
            res.set("Cache-Control", "no-store");

            const orderId = req.params.orderId;

            // =========================================
            // 11.1. VALIDAR IDENTIFICADOR
            // =========================================

            if (
                typeof orderId !== "string" ||
                !ORDER_ID_REGEX.test(orderId)
            ) {
                return res.status(400).json({
                    error:
                        "Identificador de orden inválido."
                });
            }

            // =========================================
            // 11.2. OBTENER PEDIDO DESDE SQLITE
            // =========================================

            const pedido = db.prepare(`
                SELECT
                    id,
                    referencia,
                    mercado_pago_order_id,
                    usuario_id,
                    total,
                    estado_pago,
                    estado_preparacion,
                    stock_descontado,
                    token_consulta_hash,
                    token_consulta_expira_en,
                    creado_en,
                    actualizado_en
                FROM pedidos
                WHERE mercado_pago_order_id = ?
            `).get(orderId);

            if (!pedido) {
                return res.status(404).json({
                    error:
                        "Pedido no encontrado o acceso no autorizado."
                });
            }

            // =========================================
            // 11.3. COMPROBAR PERMISOS
            // =========================================

            const usuario = req.usuario;

            const esAdministrador = Boolean(
                usuario &&
                usuario.rol === "admin"
            );

            const esPropietario = Boolean(
                usuario &&
                pedido.usuario_id !== null &&
                Number(usuario.id) ===
                    Number(pedido.usuario_id)
            );

            // El token se recibe mediante una cabecera.
            // Nunca mediante parámetros de la URL.

            const tokenRecibido = req.get(
                "X-Checkout-Token"
            );

            const invitadoAutorizado =
                validarTokenConsulta(
                    tokenRecibido,
                    pedido
                );

            const accesoAutorizado =
                esAdministrador ||
                esPropietario ||
                invitadoAutorizado;

            if (!accesoAutorizado) {
                return res.status(404).json({
                    error:
                        "Pedido no encontrado o acceso no autorizado."
                });
            }

            // =========================================
            // 11.4. IDENTIFICAR MODALIDAD
            // =========================================

            let modalidadPedido;

            if (pedido.usuario_id !== null) {
                modalidadPedido = "cuenta";

            } else if (
                pedido.token_consulta_hash !== null
            ) {
                modalidadPedido = "invitado";

            } else {
                modalidadPedido = "sin_cuenta_asociada";
            }

            // =========================================
            // 11.5. RESPONDER ESTADO DEL PEDIDO
            // =========================================

            return res.json({
                pedidoId:
                    pedido.id,

                orderId:
                    pedido.mercado_pago_order_id,

                referencia:
                    pedido.referencia,

                modalidad:
                    modalidadPedido,

                estado:
                    pedido.estado_pago,

                estadoPreparacion:
                    pedido.estado_preparacion,

                total:
                    pedido.total,

                moneda: "CLP",

                stockDescontado:
                    Boolean(pedido.stock_descontado),

                creadoEn:
                    pedido.creado_en,

                actualizadoEn:
                    pedido.actualizado_en
            });

        } catch (error) {
            console.error(
                "Error consultando pedido:",
                error.message
            );

            return res.status(500).json({
                error:
                    "Error interno al consultar el pedido."
            });
        }
    }
);

// =====================================================
// 12. VERIFICACIÓN ADMINISTRATIVA DE PAGOS
// POST /api/admin/pagos/orden/:orderId/verificar
//
// Permite verificar manualmente un pago con Mercado Pago.
// Solo administradores autorizados.
// =====================================================

app.post(
    "/api/admin/pagos/orden/:orderId/verificar",
    validarOrigen,
    requerirAutenticacion,
    requerirAdministrador,
    async (req, res) => {
        try {
            res.set("Cache-Control", "no-store");

            const orderId = req.params.orderId;

            // =========================================
            // 12.1. VALIDAR IDENTIFICADOR
            // =========================================

            if (
                typeof orderId !== "string" ||
                !ORDER_ID_REGEX.test(orderId)
            ) {
                return res.status(400).json({
                    error:
                        "Identificador de orden inválido."
                });
            }

            // =========================================
            // 12.2. COMPROBAR PEDIDO LOCAL
            // =========================================

            const pedido = db.prepare(`
                SELECT
                    id,
                    mercado_pago_order_id
                FROM pedidos
                WHERE mercado_pago_order_id = ?
            `).get(orderId);

            if (!pedido) {
                return res.status(404).json({
                    error:
                        "El pedido no existe en Essenzia."
                });
            }

            console.log(
                "Verificación administrativa de pago."
            );

            console.log(
                "Administrador:",
                req.usuario.id
            );

            console.log(
                "Pedido:",
                pedido.id
            );

            console.log(
                "Orden:",
                orderId
            );

            // =========================================
            // 12.3. VERIFICAR CON MERCADO PAGO
            // =========================================

            const resultado =
                await verificarOrdenMercadoPago(
                    orderId
                );

            return res.json(resultado);

        } catch (error) {
            console.error(
                "Error verificando orden:",
                error.message
            );

            const codigo =
                Number.isInteger(error.codigoHTTP) &&
                error.codigoHTTP >= 400 &&
                error.codigoHTTP <= 599
                    ? error.codigoHTTP
                    : 500;

            return res.status(codigo).json({
                error:
                    codigo < 500
                        ? error.message
                        : "Error interno al verificar el pago."
            });
        }
    }
);

// =====================================================
// 13. RUTA NO ENCONTRADA
// =====================================================

app.use((req, res) => {
    return res.status(404).json({
        error: "Ruta no encontrada."
    });
});

// =====================================================
// 14. MANEJO GENERAL DE ERRORES
// =====================================================

app.use((error, req, res, next) => {
    if (res.headersSent) {
        return next(error);
    }

    if (error.type === "entity.parse.failed") {
        return res.status(400).json({
            error: "El cuerpo JSON no es válido."
        });
    }

    if (error.type === "entity.too.large") {
        return res.status(413).json({
            error: "La solicitud es demasiado grande."
        });
    }

    console.error(
        "Error general del servidor:",
        error.message
    );

    return res.status(500).json({
        error: "Error interno del servidor."
    });
});

// =====================================================
// 15. INICIAR SERVIDOR
// =====================================================

app.listen(PORT, "127.0.0.1", () => {
    console.log(
        "======================================"
    );

    console.log(
        " ESSENZIA - BACKEND INICIADO"
    );

    console.log(
        ` http://localhost:${PORT}`
    );

    console.log(
        " Mercado Pago: Orders API"
    );

    console.log(
        " Entorno: TEST"
    );

    console.log(
        " Autenticación: SQLite"
    );

    console.log(
        " Productos: SQLite"
    );

    console.log(
        " Inventario: SQLite"
    );

    console.log(
        " Pedidos: SQLite"
    );

    console.log(
        " Checkout invitado: HABILITADO"
    );

    console.log(
        " Checkout con cuenta: HABILITADO"
    );

    console.log(
        " Consulta privada: HABILITADA"
    );

    console.log(
        "======================================"
    );
});
