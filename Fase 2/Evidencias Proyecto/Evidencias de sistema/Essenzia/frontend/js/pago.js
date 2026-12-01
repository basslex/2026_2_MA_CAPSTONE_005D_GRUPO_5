
/* =====================================================
   ESSENZIA - RESULTADO DE PAGO
   Archivo: frontend/js/pago.js

   Funcionalidades:
   - Consulta segura de pedidos.
   - Compras como invitado.
   - Compras con cuenta registrada.
   - Autenticación mediante sesión.
   - Token privado para invitados.
   - Actualización automática del estado.
   - Consulta de solo lectura.
===================================================== */

// =====================================================
// 1. CONFIGURACIÓN
// =====================================================

const API_URL =
    window.location.port === "5500"
        ? `${window.location.protocol}//${window.location.hostname}:3000`
        : window.location.origin;

const CLAVE_ULTIMA_ORDEN =
    "essenzia-ultima-orden";

const PREFIJO_TOKEN =
    "essenzia-checkout-token:";

const CLAVE_CARRITO = "essenzia-cart";

const PREFIJO_CARRITO_ORDEN =
    "essenzia-checkout-cart:";

const PREFIJO_CARRITO_PROCESADO =
    "essenzia-cart-processed:";

const MAX_UNIDADES = 20;

const ORDER_ID_REGEX =
    /^ORD[A-Z0-9]{10,80}$/i;

const TOKEN_REGEX =
    /^[a-f0-9]{64}$/;

const INTERVALO_CONSULTA = 5000;

const MAX_CONSULTAS = 12;

const $ = selector =>
    document.querySelector(selector);

// =====================================================
// 2. ESTADO
// =====================================================

let temporizador = null;

let cantidadConsultas = 0;

let consultando = false;

let paginaActiva = true;

// =====================================================
// 3. FORMATO DE PRECIOS
// =====================================================

function formatoPrecio(precio) {
    return new Intl.NumberFormat("es-CL", {
        style: "currency",
        currency: "CLP",
        maximumFractionDigits: 0
    }).format(precio);
}

// =====================================================
// 4. OBTENER IDENTIFICADOR DE ORDEN
// =====================================================

function obtenerOrderId() {
    const parametros = new URLSearchParams(
        window.location.search
    );

    const idUrl = parametros.get("order_id");

    if (idUrl) {
        return ORDER_ID_REGEX.test(idUrl)
            ? idUrl
            : null;
    }

    try {
        const idGuardado = sessionStorage.getItem(
            CLAVE_ULTIMA_ORDEN
        );

        return (
            idGuardado &&
            ORDER_ID_REGEX.test(idGuardado)
        )
            ? idGuardado
            : null;

    } catch {
        return null;
    }
}

// =====================================================
// 5. RECUPERAR TOKEN PRIVADO
// =====================================================

function obtenerTokenConsulta(orderId) {
    try {
        const clave =
            `${PREFIJO_TOKEN}${orderId}`;

        const guardado =
            sessionStorage.getItem(clave);

        if (!guardado) {
            return null;
        }

        const datos = JSON.parse(guardado);

        if (
            !datos ||
            typeof datos.token !== "string" ||
            !TOKEN_REGEX.test(datos.token)
        ) {
            return null;
        }

        const expiracion = Date.parse(
            datos.expiraEn
        );

        if (
            !Number.isFinite(expiracion) ||
            expiracion <= Date.now()
        ) {
            sessionStorage.removeItem(clave);

            return null;
        }

        return datos.token;

    } catch {
        return null;
    }
}

// =====================================================
// 6. MOSTRAR MENSAJES
// =====================================================

function mostrarMensaje(
    titulo,
    descripcion,
    tipo
) {
    const tituloElemento =
        $("#pago-titulo");

    const descripcionElemento =
        $("#pago-descripcion");

    const iconoElemento =
        $("#pago-icono");

    if (tituloElemento) {
        tituloElemento.textContent = titulo;
    }

    if (descripcionElemento) {
        descripcionElemento.textContent =
            descripcion;
    }

    if (iconoElemento) {
        iconoElemento.className =
            `pago-icono ${tipo}`;

        if (tipo === "exitoso") {
            iconoElemento.textContent = "✓";

        } else if (tipo === "rechazado") {
            iconoElemento.textContent = "✕";

        } else {
            iconoElemento.textContent = "⌛";
        }
    }
}

// =====================================================
// 7. MOSTRAR ESTADO
// =====================================================

function mostrarEstado(
    mensaje,
    esError = false
) {
    const elemento = $("#pago-estado");

    if (!elemento) return;

    elemento.textContent = mensaje;

    elemento.classList.toggle(
        "pago-error",
        esError
    );
}

// =====================================================
// 8. OCULTAR INFORMACIÓN PRIVADA
// =====================================================

function ocultarDetalles() {
    const detalles = $("#pago-detalles");

    if (detalles) {
        detalles.hidden = true;
    }

    const campos = [
        "#pago-orden",
        "#pago-total",
        "#pago-referencia",
        "#pago-estado-real"
    ];

    for (const selector of campos) {
        const elemento = $(selector);

        if (elemento) {
            elemento.textContent = "";
        }
    }
}

// =====================================================
// 9. MOSTRAR DETALLES DEL PEDIDO
// =====================================================

function mostrarDetalles(datos) {
    const detalles = $("#pago-detalles");

    if (detalles) {
        detalles.hidden = false;
    }

    const estados = {
        aprobado: "Aprobado",
        pendiente: "Pendiente",
        rechazado: "Rechazado",
        revision: "En revisión"
    };

    const campos = {
        "#pago-orden":
            datos.orderId,

        "#pago-total":
            formatoPrecio(datos.total),

        "#pago-referencia":
            datos.referencia ||
            "No disponible",

        "#pago-estado-real":
            estados[datos.estado] ||
            "Sin información"
    };

    for (
        const [selector, valor]
        of Object.entries(campos)
    ) {
        const elemento = $(selector);

        if (elemento) {
            elemento.textContent = valor;
        }
    }
}

// =====================================================
// 10. CONTROLAR CONSULTAS AUTOMÁTICAS
// =====================================================

function detenerConsultas() {
    if (temporizador !== null) {
        clearTimeout(temporizador);

        temporizador = null;
    }
}

function programarConsulta() {
    detenerConsultas();

    if (!paginaActiva) {
        return;
    }

    if (cantidadConsultas >= MAX_CONSULTAS) {
        mostrarEstado(
            "El pago continúa pendiente. " +
            "Puedes consultar nuevamente en unos minutos."
        );

        return;
    }

    temporizador = setTimeout(
        consultarPago,
        INTERVALO_CONSULTA
    );
}

// =====================================================
// 11. PROCESAR RESULTADO DEL PEDIDO
// =====================================================
// =====================================================
// ACTUALIZAR CARRITO DESPUÉS DE UN PAGO APROBADO
// =====================================================

function actualizarCarritoCompraAprobada(datos) {
    try {
        if (
            datos.estado !== "aprobado" ||
            !ORDER_ID_REGEX.test(datos.orderId)
        ) {
            return false;
        }

        const claveOrden =
            `${PREFIJO_CARRITO_ORDEN}${datos.orderId}`;

        const claveProcesada =
            `${PREFIJO_CARRITO_PROCESADO}${datos.orderId}`;

        // Evitar descontar dos veces la misma compra.
        if (localStorage.getItem(claveProcesada)) {
            sessionStorage.removeItem(claveOrden);
            return true;
        }

        const guardado =
            sessionStorage.getItem(claveOrden);

        // No modificar el carrito si no existe
        // un registro de los productos comprados.
        if (!guardado) {
            return false;
        }

        const orden = JSON.parse(guardado);

        if (
            !orden ||
            orden.orderId !== datos.orderId ||
            orden.total !== datos.total ||
            !Array.isArray(orden.productos) ||
            orden.productos.length === 0 ||
            orden.productos.length > 30
        ) {
            return false;
        }

        const carrito = JSON.parse(
            localStorage.getItem(CLAVE_CARRITO) || "{}"
        );

        if (
            !carrito ||
            typeof carrito !== "object" ||
            Array.isArray(carrito)
        ) {
            return false;
        }

        const carritoActualizado = {};

        for (
            const [id, cantidad]
            of Object.entries(carrito)
        ) {
            if (
                /^[1-9]\d*$/.test(id) &&
                Number.isSafeInteger(cantidad) &&
                cantidad > 0 &&
                cantidad <= MAX_UNIDADES
            ) {
                carritoActualizado[id] = cantidad;
            }
        }

        const idsProcesados = new Set();

        // Validar todos los productos antes de guardar.
        for (const producto of orden.productos) {
            if (!producto) {
                return false;
            }

            const id = String(producto.id);
            const cantidad = producto.cantidad;

            if (
                !/^[1-9]\d*$/.test(id) ||
                !Number.isSafeInteger(Number(id)) ||
                !Number.isSafeInteger(cantidad) ||
                cantidad <= 0 ||
                cantidad > MAX_UNIDADES ||
                idsProcesados.has(id)
            ) {
                return false;
            }

            idsProcesados.add(id);

            const cantidadActual =
                carritoActualizado[id] || 0;

            const cantidadRestante =
                Math.max(
                    0,
                    cantidadActual - cantidad
                );

            if (cantidadRestante === 0) {
                delete carritoActualizado[id];

            } else {
                carritoActualizado[id] =
                    cantidadRestante;
            }
        }

        // Registrar la orden para evitar repetir
        // el descuento al recargar la página.
        localStorage.setItem(
            claveProcesada,
            new Date().toISOString()
        );

        try {
            localStorage.setItem(
                CLAVE_CARRITO,
                JSON.stringify(carritoActualizado)
            );

        } catch (error) {
            localStorage.removeItem(claveProcesada);
            throw error;
        }

        // Eliminar el registro temporal de la orden.
        sessionStorage.removeItem(claveOrden);

        console.info(
            "Essenzia: carrito actualizado después del pago."
        );

        return true;

    } catch (error) {
        console.warn(
            "No se pudo actualizar el carrito:",
            error
        );

        return false;
    }
}

function procesarResultado(datos) {
    mostrarDetalles(datos);

    switch (datos.estado) {

        // =============================================
        // PAGO APROBADO
        // =============================================

       case "aprobado":

    detenerConsultas();

    const carritoActualizado =
        actualizarCarritoCompraAprobada(datos);

    mostrarMensaje(
        "¡Gracias por tu compra!",
        "Tu pago fue confirmado correctamente. " +
        "Tu pedido será preparado por Essenzia.",
        "exitoso"
    );

    mostrarEstado(
        carritoActualizado
            ? "Pago confirmado correctamente. Carrito actualizado."
            : "Pago confirmado correctamente."
    );

    break;

        // =============================================
        // PAGO RECHAZADO
        // =============================================

        case "rechazado":

            detenerConsultas();

            mostrarMensaje(
                "No pudimos completar tu pago",
                "El pago fue rechazado. " +
                "Puedes regresar a la tienda e intentar nuevamente.",
                "rechazado"
            );

            mostrarEstado(
                "El pago no fue aprobado.",
                true
            );

            break;

        // =============================================
        // PEDIDO EN REVISIÓN
        // =============================================

        case "revision":

            detenerConsultas();

            mostrarMensaje(
                "Tu pedido está en revisión",
                "Necesitamos verificar algunos datos " +
                "antes de confirmar tu pedido. " +
                "No realices otro pago por esta compra.",
                "pendiente"
            );

            mostrarEstado(
                "El pedido requiere revisión."
            );

            break;

        // =============================================
        // PAGO PENDIENTE
        // =============================================

        case "pendiente":

            mostrarMensaje(
                "Estamos confirmando tu pago",
                "Estamos esperando la confirmación " +
                "de Mercado Pago. No realices otro pago.",
                "pendiente"
            );

            mostrarEstado(
                "Esperando confirmación del pago..."
            );

            programarConsulta();

            break;

        // =============================================
        // ESTADO DESCONOCIDO
        // =============================================

        default:

            detenerConsultas();

            mostrarMensaje(
                "Estado del pedido no disponible",
                "No pudimos determinar el estado " +
                "actual de tu compra.",
                "pendiente"
            );

            mostrarEstado(
                "Consulta nuevamente más tarde.",
                true
            );

            break;
    }
}

// =====================================================
// 12. CONSULTAR PAGO DESDE SQLITE
// =====================================================

async function consultarPago() {
    if (consultando || !paginaActiva) {
        return;
    }

    detenerConsultas();

    const orderId = obtenerOrderId();

    const boton = $("#consultar-pago");

    if (!orderId) {
        ocultarDetalles();

        mostrarMensaje(
            "No encontramos tu pedido",
            "No se encontró un identificador " +
            "válido para consultar tu compra.",
            "pendiente"
        );

        mostrarEstado(
            "Identificador de pedido no disponible.",
            true
        );

        return;
    }

    consultando = true;

    cantidadConsultas++;

    if (boton) {
        boton.disabled = true;

        boton.textContent = "Consultando...";
    }

    mostrarEstado(
        "Consultando el estado de tu pedido..."
    );

    try {
        const token = obtenerTokenConsulta(
            orderId
        );

        const headers = {
            Accept: "application/json"
        };

        // Los invitados utilizan un token privado.
        // Los registrados utilizan su sesión.

        if (token) {
            headers["X-Checkout-Token"] =
                token;
        }

        const respuesta = await fetch(
            `${API_URL}/api/pagos/orden/` +
            encodeURIComponent(orderId),
            {
                method: "GET",

                credentials: "include",

                cache: "no-store",

                headers
            }
        );

        // =============================================
        // ACCESO NO AUTORIZADO
        // =============================================

        if (
            respuesta.status === 401 ||
            respuesta.status === 403 ||
            respuesta.status === 404
        ) {
            detenerConsultas();

            ocultarDetalles();

            mostrarMensaje(
                "No podemos acceder a tu pedido",
                "Si compraste con una cuenta, " +
                "inicia sesión con esa misma cuenta. " +
                "Si compraste como invitado, utiliza " +
                "la pestaña original de tu compra.",
                "pendiente"
            );

            mostrarEstado(
                "Pedido no encontrado o acceso no autorizado.",
                true
            );

            return;
        }

        let datos;

        try {
            datos = await respuesta.json();

        } catch {
            throw new Error(
                "El servidor devolvió una respuesta inválida."
            );
        }

        if (!respuesta.ok) {
            throw new Error(
                datos.error ||
                "No se pudo consultar el pedido."
            );
        }

        // =============================================
        // VALIDAR RESPUESTA
        // =============================================

        if (
            datos.orderId !== orderId ||
            !Number.isSafeInteger(datos.total) ||
            datos.total <= 0 ||
            datos.moneda !== "CLP"
        ) {
            throw new Error(
                "La información del pedido no es válida."
            );
        }

        procesarResultado(datos);

    } catch (error) {
        detenerConsultas();

        ocultarDetalles();

        mostrarMensaje(
            "No pudimos consultar tu compra",
            "Ocurrió un problema de comunicación. " +
            "Esto no significa que tu pago haya sido rechazado.",
            "pendiente"
        );

        mostrarEstado(
            error.message ||
            "No se pudo consultar el pedido.",
            true
        );

    } finally {
        consultando = false;

        if (boton) {
            boton.disabled = false;

            boton.textContent =
                "Consultar nuevamente";
        }
    }
}

// =====================================================
// 13. CONSULTA MANUAL
// =====================================================

function consultarManualmente(evento) {
    if (evento) {
        evento.preventDefault();
    }

    if (consultando) {
        return;
    }

    detenerConsultas();

    cantidadConsultas = 0;

    consultarPago();
}

// =====================================================
// 14. INICIALIZAR PÁGINA
// =====================================================

function iniciarPaginaPago() {
    const boton = $("#consultar-pago");

    if (boton) {
        boton.addEventListener(
            "click",
            consultarManualmente
        );
    }

    ocultarDetalles();

    consultarPago();
}

// =====================================================
// 15. CONTROL DE NAVEGACIÓN
// =====================================================

window.addEventListener(
    "pagehide",
    () => {
        paginaActiva = false;

        detenerConsultas();
    }
);

window.addEventListener(
    "pageshow",
    evento => {
        paginaActiva = true;

        if (evento.persisted) {
            cantidadConsultas = 0;

            consultarPago();
        }
    }
);

// =====================================================
// 16. EJECUTAR
// =====================================================

if (document.readyState === "loading") {
    document.addEventListener(
        "DOMContentLoaded",
        iniciarPaginaPago
    );

} else {
    iniciarPaginaPago();
}
