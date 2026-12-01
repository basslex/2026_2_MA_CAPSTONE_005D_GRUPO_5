
/* =====================================================
   ESSENZIA - CHECKOUT
   Archivo: frontend/js/checkout.js

   Funcionalidades:
   - Compra como invitado.
   - Compra con cuenta registrada.
   - Inicio de sesión integrado.
   - Detección de sesión existente.
   - Recuperación del carrito.
   - Catálogo actualizado desde SQLite.
   - Validación de stock.
   - Validación de datos de contacto y despacho.
   - Creación de órdenes en Mercado Pago.
   - Almacenamiento del token privado de invitado.
   - Protección contra clics duplicados.
===================================================== */

// =====================================================
// 1. CONFIGURACIÓN
// =====================================================

const API_URL =
    window.location.port === "5500"
        ? `${window.location.protocol}//${window.location.hostname}:3000`
        : window.location.origin;

const CLAVE_CARRITO = "essenzia-cart";

const CLAVE_ULTIMA_ORDEN = "essenzia-ultima-orden";

const PREFIJO_TOKEN = "essenzia-checkout-token:";
const PREFIJO_CARRITO_ORDEN = "essenzia-checkout-cart:";

const MAX_UNIDADES = 20;

const MAX_PRODUCTOS = 30;

const $ = (selector) => document.querySelector(selector);

const $$ = (selector) =>
    document.querySelectorAll(selector);

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const ORDER_ID_REGEX = /^ORD[A-Z0-9]{10,80}$/i;

const TOKEN_REGEX = /^[a-f0-9]{64}$/;

// =====================================================
// 2. ESTADO DEL CHECKOUT
// =====================================================

let usuarioActual = null;

let modalidadActual = "invitado";

let productosCheckout = [];

let totalCheckout = 0;

let carritoValido = false;

let procesandoPago = false;

let procesandoLogin = false;

let inicializando = true;

let sessionComprobada = false;

// =====================================================
// 3. REGIONES DE CHILE
// =====================================================

const REGIONES = [
    "Arica y Parinacota",
    "Tarapacá",
    "Antofagasta",
    "Atacama",
    "Coquimbo",
    "Valparaíso",
    "Metropolitana de Santiago",
    "Libertador General Bernardo O'Higgins",
    "Maule",
    "Ñuble",
    "Biobío",
    "La Araucanía",
    "Los Ríos",
    "Los Lagos",
    "Aysén del General Carlos Ibáñez del Campo",
    "Magallanes y de la Antártica Chilena"
];

function cargarRegiones() {
    const select = $("#region");

    for (const region of REGIONES) {
        const opcion = document.createElement("option");

        opcion.value = region;
        opcion.textContent = region;

        select.appendChild(opcion);
    }
}

// =====================================================
// 4. FUNCIONES AUXILIARES
// =====================================================

function formatoPrecio(precio) {
    return new Intl.NumberFormat("es-CL", {
        style: "currency",
        currency: "CLP",
        maximumFractionDigits: 0
    }).format(precio);
}

function mostrarError(mensaje) {
    const elemento = $("#checkout-error");

    elemento.textContent = mensaje;

    elemento.hidden = false;

    elemento.scrollIntoView({
        behavior: "smooth",
        block: "center"
    });
}

function ocultarError() {
    const elemento = $("#checkout-error");

    elemento.textContent = "";

    elemento.hidden = true;
}

function mostrarErrorLogin(mensaje) {
    const elemento = $("#login-error");

    elemento.textContent = mensaje;

    elemento.hidden = false;
}

function ocultarErrorLogin() {
    const elemento = $("#login-error");

    elemento.textContent = "";

    elemento.hidden = true;
}

async function consultarAPI(ruta, opciones = {}) {
    const respuesta = await fetch(
        `${API_URL}${ruta}`,
        {
            credentials: "include",
            cache: "no-store",
            ...opciones
        }
    );

    let datos;

    try {
        datos = await respuesta.json();

    } catch {
        throw new Error(
            "El servidor devolvió una respuesta inválida."
        );
    }

    return {
        respuesta,
        datos
    };
}

// =====================================================
// 5. RECUPERAR CARRITO
// =====================================================

function cargarCarrito() {
    try {
        const guardado = JSON.parse(
            localStorage.getItem(CLAVE_CARRITO) || "{}"
        );

        if (
            !guardado ||
            typeof guardado !== "object" ||
            Array.isArray(guardado)
        ) {
            return {};
        }

        const resultado = {};

        for (
            const [id, cantidad]
            of Object.entries(guardado)
        ) {
            if (
                /^[1-9]\d*$/.test(id) &&
                Number.isSafeInteger(Number(id)) &&
                Number.isSafeInteger(cantidad) &&
                cantidad > 0 &&
                cantidad <= MAX_UNIDADES
            ) {
                resultado[id] = cantidad;
            }
        }

        return resultado;

    } catch (error) {
        console.error(
            "Error recuperando carrito:",
            error
        );

        return {};
    }
}

// =====================================================
// 6. VALIDAR IMÁGENES
// =====================================================

function obtenerRutaImagen(imagen) {
    if (
        typeof imagen !== "string" ||
        !imagen.trim()
    ) {
        return null;
    }

    const ruta = imagen.trim();

    try {
        let url;

        if (
            ruta.startsWith("http://") ||
            ruta.startsWith("https://")
        ) {
            url = new URL(ruta);

        } else if (ruta.startsWith("/")) {
            url = new URL(
                ruta,
                window.location.origin
            );

        } else {
            const limpia = ruta.replace(
                /^(\.\.\/|\.\/)+/,
                ""
            );

            const relativa = limpia.startsWith("img/")
                ? `../../${limpia}`
                : `../../img/${limpia}`;

            url = new URL(
                relativa,
                window.location.href
            );
        }

        if (
            !["http:", "https:"].includes(url.protocol)
        ) {
            return null;
        }

        return url.href;

    } catch {
        return null;
    }
}

function crearImagenPlaceholder() {
    const placeholder =
        document.createElement("div");

    placeholder.className =
        "summary-product-image product-image-placeholder";

    placeholder.textContent = "E";

    placeholder.setAttribute(
        "aria-hidden",
        "true"
    );

    return placeholder;
}

function crearImagenProducto(producto) {
    const ruta = obtenerRutaImagen(
        producto.imagen
    );

    if (!ruta) {
        return crearImagenPlaceholder();
    }

    const imagen = document.createElement("img");

    imagen.className = "summary-product-image";

    imagen.src = ruta;

    imagen.alt = producto.nombre;

    imagen.loading = "lazy";

    imagen.referrerPolicy = "no-referrer";

    imagen.addEventListener(
        "error",
        () => {
            imagen.replaceWith(
                crearImagenPlaceholder()
            );
        },
        { once: true }
    );

    return imagen;
}

// =====================================================
// 7. CARGAR PRODUCTOS ACTUALIZADOS
// =====================================================

async function cargarProductosCheckout() {
    carritoValido = false;

    actualizarBotonPago();

    const carrito = cargarCarrito();

    const entradas = Object.entries(carrito);

    productosCheckout = [];

    totalCheckout = 0;

    if (entradas.length === 0) {
        renderizarResumen();

        mostrarError(
            "Tu carrito está vacío. Agrega productos antes de continuar."
        );

        return false;
    }

    if (entradas.length > MAX_PRODUCTOS) {
        renderizarResumen();

        mostrarError(
            "El carrito supera el máximo de productos permitido."
        );

        return false;
    }

    const { respuesta, datos } =
        await consultarAPI("/api/productos");

    if (
        !respuesta.ok ||
        !Array.isArray(datos.productos)
    ) {
        throw new Error(
            "No se pudo cargar el catálogo de Essenzia."
        );
    }

    const catalogo = new Map(
        datos.productos.map(
            producto => [
                Number(producto.id),
                producto
            ]
        )
    );

    const problemas = [];

    for (const [id, cantidad] of entradas) {
        const producto = catalogo.get(Number(id));

        if (
            !producto ||
            Number(producto.activo) !== 1
        ) {
            problemas.push(
                `El producto ${id} ya no está disponible.`
            );

            continue;
        }

        const precio = Number(producto.precio);

        const stock = Number(producto.stock);

        if (
            !Number.isSafeInteger(precio) ||
            precio <= 0
        ) {
            problemas.push(
                `El precio de ${producto.nombre} no es válido.`
            );

            continue;
        }

        if (
            !Number.isSafeInteger(stock) ||
            stock < cantidad
        ) {
            problemas.push(
                `No hay stock suficiente de ${producto.nombre}.`
            );

            continue;
        }

        const subtotal = precio * cantidad;

        if (!Number.isSafeInteger(subtotal)) {
            problemas.push(
                "Se encontró un subtotal inválido."
            );

            continue;
        }

        productosCheckout.push({
            id: Number(producto.id),

            nombre: String(
                producto.nombre || "Perfume"
            ),

            marca: String(
                producto.marca || ""
            ),

            imagen: producto.imagen,

            precio,

            cantidad,

            stock,

            subtotal
        });

        totalCheckout += subtotal;
    }

    renderizarResumen();

    if (problemas.length > 0) {
        mostrarError(
            problemas.join(" ") +
            " Regresa al carrito para actualizarlo."
        );

        return false;
    }

    if (
        productosCheckout.length === 0 ||
        !Number.isSafeInteger(totalCheckout) ||
        totalCheckout <= 0
    ) {
        mostrarError(
            "No hay productos válidos para comprar."
        );

        return false;
    }

    carritoValido = true;

    actualizarBotonPago();

    return true;
}

// =====================================================
// 8. RENDERIZAR RESUMEN
// =====================================================

function renderizarResumen() {
    const contenedor = $("#summary-products");

    contenedor.replaceChildren();

    if (productosCheckout.length === 0) {
        const mensaje = document.createElement("p");

        mensaje.className = "empty-message";

        mensaje.textContent =
            "No hay productos disponibles en tu pedido.";

        contenedor.appendChild(mensaje);
    }

    for (const producto of productosCheckout) {
        const fila = document.createElement("article");

        fila.className = "summary-product";

        const imagen = crearImagenProducto(producto);

        const informacion =
            document.createElement("div");

        informacion.className =
            "summary-product-info";

        const marca = document.createElement("span");

        marca.className = "summary-product-brand";

        marca.textContent = producto.marca;

        const nombre = document.createElement("p");

        nombre.className = "summary-product-name";

        nombre.textContent = producto.nombre;

        const cantidad = document.createElement("p");

        cantidad.className =
            "summary-product-quantity";

        cantidad.textContent =
            `Cantidad: ${producto.cantidad}`;

        const precio = document.createElement("span");

        precio.className =
            "summary-product-price";

        precio.textContent = formatoPrecio(
            producto.subtotal
        );

        informacion.append(
            marca,
            nombre,
            cantidad
        );

        fila.append(
            imagen,
            informacion,
            precio
        );

        contenedor.appendChild(fila);
    }

    const cantidadTotal = productosCheckout.reduce(
        (total, producto) =>
            total + producto.cantidad,
        0
    );

    $("#summary-count").textContent =
        `${cantidadTotal} ${
            cantidadTotal === 1
                ? "producto"
                : "productos"
        }`;

    $("#summary-subtotal").textContent =
        formatoPrecio(totalCheckout);

    $("#summary-total").textContent =
        formatoPrecio(totalCheckout);
}

// =====================================================
// 9. COMPROBAR SESIÓN
// =====================================================

async function comprobarSesion() {
    sessionComprobada = false;

    const { respuesta, datos } =
        await consultarAPI("/api/auth/me");

    if (respuesta.status === 401) {
        usuarioActual = null;

        sessionComprobada = true;

        return null;
    }

    if (!respuesta.ok) {
        throw new Error(
            "No se pudo comprobar la sesión."
        );
    }

    if (
        !datos.usuario ||
        !Number.isSafeInteger(
            Number(datos.usuario.id)
        )
    ) {
        throw new Error(
            "La información de sesión no es válida."
        );
    }

    usuarioActual = datos.usuario;

    sessionComprobada = true;

    return usuarioActual;
}

// =====================================================
// 10. PRECARGAR DATOS DEL USUARIO
// =====================================================

function precargarDatosUsuario() {
    if (!usuarioActual) {
        return;
    }

    $("#nombre").value =
        usuarioActual.nombre || "";

    $("#email").value =
        usuarioActual.email || "";

    // Estos campos se utilizarán cuando implementemos
    // las direcciones guardadas en el perfil.

    if (usuarioActual.telefono) {
        $("#telefono").value =
            usuarioActual.telefono;
    }

    if (
        usuarioActual.region &&
        REGIONES.includes(usuarioActual.region)
    ) {
        $("#region").value =
            usuarioActual.region;
    }

    if (usuarioActual.comuna) {
        $("#comuna").value =
            usuarioActual.comuna;
    }

    if (usuarioActual.direccion) {
        $("#direccion").value =
            usuarioActual.direccion;
    }

    if (usuarioActual.direccionAdicional) {
        $("#direccion-adicional").value =
            usuarioActual.direccionAdicional;
    }
}

// =====================================================
// 11. ACTUALIZAR MODALIDAD DE COMPRA
// =====================================================

function cambiarModalidad(
    modalidad,
    precargar = true
) {
    modalidadActual =
        modalidad === "cuenta"
            ? "cuenta"
            : "invitado";

    const radio = document.querySelector(
        `input[name="modalidad"][value="${modalidadActual}"]`
    );

    if (radio) {
        radio.checked = true;
    }

    actualizarInterfazSesion();

    if (
        modalidadActual === "cuenta" &&
        usuarioActual &&
        precargar
    ) {
        precargarDatosUsuario();
    }

    actualizarBotonPago();
}

function actualizarInterfazSesion() {
    const mensaje = $("#session-message");

    const panelLogin = $("#login-panel");

    mensaje.classList.remove("authenticated");

    if (modalidadActual === "invitado") {
        panelLogin.hidden = true;

        mensaje.textContent =
            "Puedes comprar sin registrarte. " +
            "Este pedido no se asociará a una cuenta.";

        return;
    }

    if (usuarioActual) {
        panelLogin.hidden = true;

        mensaje.classList.add("authenticated");

        mensaje.textContent =
            `Sesión activa: ${usuarioActual.nombre}. ` +
            "Puedes editar los datos de este pedido.";

        return;
    }

    panelLogin.hidden = false;

    mensaje.textContent =
        "Inicia sesión para asociar el pedido a tu cuenta.";
}

// =====================================================
// 12. LOGIN INTEGRADO
// =====================================================

async function iniciarSesion(evento) {
    evento.preventDefault();

    if (
        procesandoLogin ||
        procesandoPago ||
        inicializando
    ) {
        return;
    }

    ocultarErrorLogin();

    const formulario = $("#login-form");

    if (!formulario.reportValidity()) {
        return;
    }

    const email = $("#login-email")
        .value.trim().toLowerCase();

    const password = $("#login-password").value;

    if (
        !EMAIL_REGEX.test(email) ||
        !password
    ) {
        mostrarErrorLogin(
            "Ingresa un correo y contraseña válidos."
        );

        return;
    }

    procesandoLogin = true;

    const boton = $("#login-button");

    boton.disabled = true;

    boton.textContent = "Iniciando sesión...";

    actualizarBotonPago();

    try {
        const { respuesta, datos } =
            await consultarAPI(
                "/api/auth/login",
                {
                    method: "POST",

                    headers: {
                        "Content-Type":
                            "application/json"
                    },

                    body: JSON.stringify({
                        email,
                        password
                    })
                }
            );

        if (!respuesta.ok) {
            throw new Error(
                datos.error ||
                "No se pudo iniciar sesión."
            );
        }

        await comprobarSesion();

        if (!usuarioActual) {
            throw new Error(
                "No se pudo establecer una sesión válida."
            );
        }

        formulario.reset();

        cambiarModalidad("cuenta");

    } catch (error) {
        mostrarErrorLogin(error.message);

    } finally {
        procesandoLogin = false;

        boton.disabled = false;

        boton.textContent = "Iniciar sesión";

        actualizarBotonPago();
    }
}

// =====================================================
// 13. VALIDAR DATOS DEL CHECKOUT
// =====================================================

function obtenerDatosCheckout() {
    return {
        nombre: $("#nombre").value.trim(),

        email: $("#email")
            .value.trim().toLowerCase(),

        telefono: $("#telefono").value.trim(),

        region: $("#region").value,

        comuna: $("#comuna").value.trim(),

        direccion: $("#direccion").value.trim(),

        direccionAdicional:
            $("#direccion-adicional").value.trim()
    };
}

function validarDatosCheckout(cliente) {
    if (
        cliente.nombre.length < 2 ||
        cliente.nombre.length > 120
    ) {
        throw new Error(
            "Ingresa un nombre completo válido."
        );
    }

    if (
        cliente.email.length < 5 ||
        cliente.email.length > 254 ||
        !EMAIL_REGEX.test(cliente.email)
    ) {
        throw new Error(
            "Ingresa un correo electrónico válido."
        );
    }

    const digitos = cliente.telefono
        .replace(/\D/g, "").length;

    if (
        cliente.telefono.length < 8 ||
        cliente.telefono.length > 25 ||
        !/^\+?[\d\s()-]+$/.test(cliente.telefono) ||
        digitos < 8 ||
        digitos > 15
    ) {
        throw new Error(
            "Ingresa un número de teléfono válido."
        );
    }

    if (!REGIONES.includes(cliente.region)) {
        throw new Error(
            "Selecciona una región válida."
        );
    }

    if (
        cliente.comuna.length < 2 ||
        cliente.comuna.length > 100
    ) {
        throw new Error(
            "Ingresa una comuna válida."
        );
    }

    if (
        cliente.direccion.length < 5 ||
        cliente.direccion.length > 250
    ) {
        throw new Error(
            "Ingresa una dirección válida."
        );
    }

    if (
        cliente.direccionAdicional.length > 300
    ) {
        throw new Error(
            "La información adicional es demasiado extensa."
        );
    }

    return true;
}

// =====================================================
// 14. VALIDAR URL DE MERCADO PAGO
// =====================================================

function validarUrlMercadoPago(valor) {
    try {
        const url = new URL(valor);

        const dominio = url.hostname.toLowerCase();

        const dominiosPermitidos = [
            "mercadopago.com",
            "mercadopago.cl",
            "mercadopago.com.ar",
            "mercadopago.com.br",
            "mercadopago.com.mx",
            "mercadopago.com.co",
            "mercadopago.com.pe",
            "mercadopago.com.uy"
        ];

        const dominioValido =
            dominiosPermitidos.some(
                permitido =>
                    dominio === permitido ||
                    dominio.endsWith(`.${permitido}`)
            );

        return (
            url.protocol === "https:" &&
            !url.username &&
            !url.password &&
            !url.port &&
            dominioValido
        );

    } catch {
        return false;
    }
}

// =====================================================
// 15. GUARDAR INFORMACIÓN PRIVADA DEL PEDIDO
// =====================================================

function guardarDatosOrden(datos) {
    if (
        typeof datos.orderId !== "string" ||
        !ORDER_ID_REGEX.test(datos.orderId)
    ) {
        throw new Error(
            "El identificador de la orden no es válido."
        );
    }

    if (datos.modalidad === "invitado") {
        if (
            typeof datos.tokenConsulta !== "string" ||
            !TOKEN_REGEX.test(datos.tokenConsulta)
        ) {
            throw new Error(
                "No se recibió el token privado del pedido."
            );
        }

        const expiracion = Date.parse(
            datos.tokenConsultaExpiraEn
        );

        if (
            !Number.isFinite(expiracion) ||
            expiracion <= Date.now()
        ) {
            throw new Error(
                "El token de consulta no tiene una vigencia válida."
            );
        }

        // Guardar el token por identificador de orden.
        // No incluirlo en la URL ni en la consola.

        sessionStorage.setItem(
            `${PREFIJO_TOKEN}${datos.orderId}`,

            JSON.stringify({
                token: datos.tokenConsulta,

                expiraEn:
                    datos.tokenConsultaExpiraEn
            })
        );
    }

    sessionStorage.setItem(
        CLAVE_ULTIMA_ORDEN,
        datos.orderId
    );
}

// =====================================================
// 16. ACTUALIZAR BOTÓN DE PAGO
// =====================================================

function actualizarBotonPago() {
    const boton = $("#checkout-button");

    const requiereLogin =
        modalidadActual === "cuenta" &&
        !usuarioActual;

    boton.disabled =
        inicializando ||
        !sessionComprobada ||
        !carritoValido ||
        procesandoPago ||
        procesandoLogin ||
        requiereLogin;

    if (procesandoPago) {
        boton.textContent =
            "Preparando tu pago...";

        return;
    }

    if (inicializando) {
        boton.textContent =
            "Cargando checkout...";

        return;
    }

    if (!sessionComprobada) {
        boton.textContent =
            "No se pudo comprobar la sesión";

        return;
    }

    if (requiereLogin) {
        boton.textContent =
            "Inicia sesión para continuar";

        return;
    }

    if (!carritoValido) {
        boton.textContent =
            "Revisa tu carrito";

        return;
    }

    boton.textContent =
        "Continuar a Mercado Pago →";
}

// =====================================================
// 17. BLOQUEAR FORMULARIO DURANTE EL PAGO
// =====================================================

function bloquearFormulario(bloquear) {
    const campos = $$(
        "#checkout-form input, " +
        "#checkout-form select, " +
        "#checkout-form textarea, " +
        'input[name="modalidad"]'
    );

    for (const campo of campos) {
        campo.disabled = bloquear;
    }
}

// =====================================================
// 18. CREAR ORDEN DE MERCADO PAGO
// =====================================================

async function pagarConMercadoPago(evento) {
    evento.preventDefault();

    if (
        procesandoPago ||
        procesandoLogin ||
        inicializando ||
        !sessionComprobada ||
        !carritoValido
    ) {
        return;
    }

    ocultarError();

    const formulario = $("#checkout-form");

    if (!formulario.reportValidity()) {
        return;
    }

    if (
        modalidadActual === "cuenta" &&
        !usuarioActual
    ) {
        mostrarError(
            "Debes iniciar sesión para comprar con tu cuenta."
        );

        return;
    }

    let cliente;

    try {
        cliente = obtenerDatosCheckout();

        validarDatosCheckout(cliente);

    } catch (error) {
        mostrarError(error.message);

        return;
    }

    const modalidad = modalidadActual;

    const totalAnterior = totalCheckout;

    const productosAnteriores = JSON.stringify(
        productosCheckout.map(producto => ({
            id: producto.id,
            cantidad: producto.cantidad,
            precio: producto.precio
        }))
    );

    procesandoPago = true;

    bloquearFormulario(true);

    actualizarBotonPago();

    let redirigiendo = false;

    try {
        // Comprobar precios y stock nuevamente.

        const carritoActualizado =
            await cargarProductosCheckout();

        if (!carritoActualizado) {
            return;
        }

        const productosActuales = JSON.stringify(
            productosCheckout.map(producto => ({
                id: producto.id,
                cantidad: producto.cantidad,
                precio: producto.precio
            }))
        );

        if (
            totalAnterior !== totalCheckout ||
            productosAnteriores !== productosActuales
        ) {
            mostrarError(
                "El contenido o precio del carrito cambió. " +
                "Revisa el nuevo resumen antes de continuar."
            );

            return;
        }

        // Verificar que el navegador permita almacenar
        // el token antes de crear una orden.

        const clavePrueba =
            "essenzia-checkout-storage-test";

        sessionStorage.setItem(
            clavePrueba,
            "1"
        );

        sessionStorage.removeItem(clavePrueba);

        // Solo enviamos ID y cantidad.
        // El precio definitivo se calcula en el backend.

        const productos = productosCheckout.map(
            producto => ({
                id: producto.id,

                cantidad: producto.cantidad
            })
        );

        const { respuesta, datos } =
            await consultarAPI(
                "/api/pagos/crear",
                {
                    method: "POST",

                    headers: {
                        "Content-Type":
                            "application/json"
                    },

                    body: JSON.stringify({
                        modalidad,
                        productos,
                        cliente
                    })
                }
            );

        // Si expiró la sesión, no convertir
        // automáticamente la compra en invitado.

        if (respuesta.status === 401) {
            usuarioActual = null;

            cambiarModalidad("cuenta", false);

            throw new Error(
                "Tu sesión expiró. Inicia sesión nuevamente."
            );
        }

        if (!respuesta.ok) {
            throw new Error(
                datos.error ||
                "No se pudo crear la orden de pago."
            );
        }

        if (
            typeof datos.checkoutUrl !== "string" ||
            !validarUrlMercadoPago(datos.checkoutUrl)
        ) {
            throw new Error(
                "La dirección de pago recibida no es válida."
            );
        }

        if (datos.modalidad !== modalidad) {
            throw new Error(
                "La modalidad de compra recibida no coincide."
            );
        }

        if (Number(datos.total) !== totalCheckout) {
            throw new Error(
                "El total cambió durante la creación de la orden. " +
                "Recarga el checkout antes de continuar."
            );
        }

        // Guardar identificador y token privado.

        guardarDatosOrden(datos);

// Guardar los productos asociados a esta orden.
sessionStorage.setItem(
    `${PREFIJO_CARRITO_ORDEN}${datos.orderId}`,
    JSON.stringify({
        orderId: datos.orderId,
        total: totalCheckout,
        productos: productos.map(producto => ({
            id: producto.id,
            cantidad: producto.cantidad
        }))
    })
);

        // No vaciar el carrito todavía.
        // Solo se hará después de confirmar el pago.

        $("#checkout-button").textContent =
            "Redirigiendo a Mercado Pago...";

        window.location.assign(
            datos.checkoutUrl
        );

        redirigiendo = true;

    } catch (error) {
        mostrarError(
            error.message ||
            "Ocurrió un error al preparar tu compra."
        );

    } finally {
        if (!redirigiendo) {
            procesandoPago = false;

            bloquearFormulario(false);

            actualizarBotonPago();
        }
    }
}

// =====================================================
// 19. REGISTRAR EVENTOS
// =====================================================

function registrarEventos() {
    for (
        const radio
        of $$('input[name="modalidad"]')
    ) {
        radio.addEventListener(
            "change",
            evento => {
                if (procesandoPago) {
                    return;
                }

                cambiarModalidad(
                    evento.target.value
                );
            }
        );
    }

    $("#login-form").addEventListener(
        "submit",
        iniciarSesion
    );

    $("#checkout-form").addEventListener(
        "submit",
        pagarConMercadoPago
    );

    // Restaurar el formulario si el usuario vuelve
    // desde Mercado Pago utilizando el navegador.

    window.addEventListener(
        "pageshow",
        evento => {
            if (evento.persisted) {
                window.location.reload();
            }
        }
    );
}

// =====================================================
// 20. INICIALIZAR CHECKOUT
// =====================================================

async function iniciarCheckout() {
    inicializando = true;

    actualizarBotonPago();

    cargarRegiones();

    registrarEventos();

    try {
        await comprobarSesion();

        if (usuarioActual) {
            cambiarModalidad("cuenta");

        } else {
            cambiarModalidad("invitado");
        }

        await cargarProductosCheckout();

    } catch (error) {
        mostrarError(
            error.message ||
            "No se pudo inicializar el checkout."
        );

        if (!carritoValido) {
            renderizarResumen();
        }

    } finally {
        inicializando = false;

        actualizarBotonPago();
    }
}

if (document.readyState === "loading") {
    document.addEventListener(
        "DOMContentLoaded",
        iniciarCheckout
    );

} else {
    iniciarCheckout();
}
