/* =====================================================
   ESSENZIA - ARCHIVO PRINCIPAL
   Archivo: frontend/js/main.js

   FUNCIONALIDADES:
   - Catálogo conectado a SQLite
   - Encabezado reutilizable
   - Carrito persistente
   - Contador de bolsa sincronizado
   - Precios actualizados
   - Controles de cantidad
   - Apertura del carrito desde otras páginas
   - Checkout de Essenzia
   - Mercado Pago Checkout Pro
   - Protección contra clics duplicados
===================================================== */

import { iniciarCatalogo } from "./catalogo.js";

// =====================================================
// 1. CONFIGURACIÓN
// =====================================================

const $ = (selector) => document.querySelector(selector);

const API_URL =
    window.location.port === "5500"
        ? `${window.location.protocol}//${window.location.hostname}:3000`
        : window.location.origin;

const CLAVE_CARRITO = "essenzia-cart";

const MAX_UNIDADES = 20;

let productosDisponibles = [];

let catalogoCargado = false;

let cargandoCatalogo = null;

let procesandoPago = false;

// =====================================================
// 2. FORMATO DE PRECIOS
// =====================================================

const formatoPrecio = (precio) => {

    return new Intl.NumberFormat("es-CL", {
        style: "currency",
        currency: "CLP",
        maximumFractionDigits: 0
    }).format(precio);

};

// =====================================================
// 3. RECUPERAR CARRITO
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

        for (const [id, cantidad] of Object.entries(guardado)) {

            if (
                /^[1-9]\d*$/.test(id) &&
                Number.isSafeInteger(cantidad) &&
                cantidad > 0 &&
                cantidad <= MAX_UNIDADES
            ) {

                resultado[id] = cantidad;

            }
        }

        return resultado;

    } catch (error) {

        console.warn(
            "Error recuperando carrito:",
            error
        );

        return {};

    }
}

const carrito = cargarCarrito();

// =====================================================
// 4. RECARGAR CARRITO DESDE LOCALSTORAGE
// =====================================================

function recargarCarritoDesdeStorage() {

    const carritoActualizado = cargarCarrito();

    for (const id of Object.keys(carrito)) {

        delete carrito[id];

    }

    Object.assign(
        carrito,
        carritoActualizado
    );

    actualizarContador();

}

// =====================================================
// 5. OBTENER CATÁLOGO DESDE SQLITE
// =====================================================

async function cargarCatalogoActualizado() {

    if (cargandoCatalogo) {

        return cargandoCatalogo;

    }

    cargandoCatalogo = (async () => {

        const respuesta = await fetch(
            `${API_URL}/api/productos`,
            {
                method: "GET",
                cache: "no-store"
            }
        );

        if (!respuesta.ok) {

            throw new Error(
                "No se pudo consultar el catálogo de Essenzia."
            );

        }

        const datos = await respuesta.json();

        if (!Array.isArray(datos.productos)) {

            throw new Error(
                "El servidor devolvió un catálogo inválido."
            );

        }

        productosDisponibles = datos.productos.filter(

            (producto) =>

                Number.isSafeInteger(
                    Number(producto.id)
                ) &&

                Number.isSafeInteger(
                    Number(producto.precio)
                ) &&

                Number(producto.precio) > 0 &&

                Number(producto.activo) === 1

        );

        catalogoCargado = true;

        sincronizarCarrito();

        return productosDisponibles;

    })();

    try {

        return await cargandoCatalogo;

    } finally {

        cargandoCatalogo = null;

    }
}

// =====================================================
// 6. BUSCAR PRODUCTO
// =====================================================

function obtenerProducto(id) {

    return productosDisponibles.find(

        (producto) =>

            String(producto.id) === String(id)

    );

}

// =====================================================
// 7. SINCRONIZAR CARRITO
// =====================================================

function sincronizarCarrito() {

    if (!catalogoCargado) return;

    recargarCarritoDesdeStorage();

    let huboCambios = false;

    for (const id of Object.keys(carrito)) {

        if (!obtenerProducto(id)) {

            delete carrito[id];

            huboCambios = true;

        }

    }

    if (huboCambios) {

        console.info(
            "Se retiraron del carrito productos no disponibles."
        );

        guardarCarrito();

    } else {

        actualizarContador();

    }
}

// =====================================================
// 8. GUARDAR CARRITO
// =====================================================

function guardarCarrito() {

    try {

        localStorage.setItem(
            CLAVE_CARRITO,
            JSON.stringify(carrito)
        );

    } catch (error) {

        console.warn(
            "No se pudo guardar el carrito:",
            error
        );

    }

    actualizarContador();

}

// =====================================================
// 9. ACTUALIZAR CONTADOR DE LA BOLSA
// =====================================================

function actualizarContador() {

    const cantidadTotal = Object.values(carrito)

        .reduce(

            (total, cantidad) => total + cantidad,

            0

        );

    // Compatibilidad con el encabezado antiguo
    // y el nuevo encabezado reutilizable.

    const contadores = document.querySelectorAll(
        "#cart-count, #ez-cart-count"
    );

    contadores.forEach(contador => {

        contador.textContent = cantidadTotal;

    });

    const bolsa =
        $("#ez-bag") || $("#cart-button");

    if (bolsa) {

        bolsa.setAttribute(
            "aria-label",
            `Ver mi bolsa, ${cantidadTotal} unidades`
        );

    }

    // Notificar al encabezado reutilizable.

    window.dispatchEvent(

        new CustomEvent(
            "essenzia:cart-updated",
            {
                detail: {
                    cantidad: cantidadTotal
                }
            }
        )

    );

}

// =====================================================
// 10. CALCULAR TOTAL
// =====================================================

function calcularTotal() {

    return Object.entries(carrito).reduce(

        (total, [id, cantidad]) => {

            const producto = obtenerProducto(id);

            if (!producto) return total;

            return (

                total +

                Number(producto.precio) * cantidad

            );

        },

        0

    );

}

// =====================================================
// 11. MOSTRAR CARRITO
// =====================================================

async function mostrarCarrito() {

    const dialogo = $("#cart-dialog");

    const contenedor = $("#cart-items");

    const totalElemento = $("#cart-total");

    const botonPagar = $("#checkout-button");

    if (
        !dialogo ||
        !contenedor ||
        !totalElemento
    ) {

        console.warn(
            "Faltan elementos HTML del carrito."
        );

        return;

    }

    if (!dialogo.open) {

        dialogo.showModal();

    }

    contenedor.textContent =
        "Actualizando carrito...";

    totalElemento.textContent =
        "Total: —";

    if (botonPagar) {

        botonPagar.disabled = true;

    }

    // Actualizar precios y productos desde SQLite.

    try {

        await cargarCatalogoActualizado();

    } catch (error) {

        console.error(
            "Error actualizando carrito:",
            error
        );

        contenedor.textContent =

            "No se pudo consultar el catálogo. " +

            "Comprueba que el backend esté funcionando.";

        return;

    }

    const productos = Object.entries(carrito).filter(

        ([id, cantidad]) =>

            cantidad > 0 && obtenerProducto(id)

    );

    contenedor.replaceChildren();

    let hayProblemasStock = false;

    // =================================================
    // CARRITO VACÍO
    // =================================================

    if (productos.length === 0) {

        const mensaje = document.createElement("p");

        mensaje.className = "cart-empty";

        mensaje.textContent =
            "Tu carrito está vacío.";

        contenedor.appendChild(mensaje);

    } else {

        // =============================================
        // MOSTRAR PRODUCTOS
        // =============================================

        for (const [id, cantidad] of productos) {

            const perfume = obtenerProducto(id);

            const stock = Number(perfume.stock);

            const fila = document.createElement("div");

            fila.className = "cart-row";

            // INFORMACIÓN DEL PRODUCTO

            const informacion = document.createElement("div");

            informacion.className =
                "cart-product-info";

            const marca = document.createElement("strong");

            marca.textContent = perfume.marca;

            const nombre = document.createElement("span");

            nombre.textContent = perfume.nombre;

            const cantidadTexto = document.createElement("small");

            cantidadTexto.textContent =
                `Cantidad: ${cantidad}`;

            informacion.append(
                marca,
                nombre,
                cantidadTexto
            );

            // VALIDAR DISPONIBILIDAD

            if (
                !Number.isSafeInteger(stock) ||
                stock < cantidad
            ) {

                hayProblemasStock = true;

                const avisoStock =
                    document.createElement("small");

                avisoStock.style.color = "#b45309";

                avisoStock.style.fontWeight = "600";

                avisoStock.textContent =

                    stock === 0

                        ? "Producto agotado."

                        : Number.isSafeInteger(stock) && stock > 0

                            ? `Solo quedan ${stock} unidades disponibles.`

                            : "No se pudo verificar el stock.";

                informacion.appendChild(avisoStock);

            }

            // ACCIONES DEL PRODUCTO

            const acciones = document.createElement("div");

            acciones.className =
                "cart-product-actions";

            // PRECIO

            const precio = document.createElement("span");

            precio.textContent = formatoPrecio(

                Number(perfume.precio) * cantidad

            );

            // CONTROLES DE CANTIDAD

            const controles = document.createElement("div");

            controles.className =
                "cart-quantity-controls";

            // BOTÓN QUITAR

            const botonQuitar =
                document.createElement("button");

            botonQuitar.type = "button";

            botonQuitar.dataset.remove = id;

            botonQuitar.textContent = "−";

            botonQuitar.setAttribute(

                "aria-label",

                `Quitar una unidad de ${perfume.nombre}`

            );

            // INDICADOR DE CANTIDAD

            const indicador =
                document.createElement("span");

            indicador.className =
                "cart-quantity-value";

            indicador.textContent = cantidad;

            // BOTÓN AGREGAR

            const botonAgregar =
                document.createElement("button");

            botonAgregar.type = "button";

            botonAgregar.dataset.increase = id;

            botonAgregar.textContent = "+";

            botonAgregar.disabled =

                cantidad >= MAX_UNIDADES ||

                !Number.isSafeInteger(stock) ||

                cantidad >= stock;

            botonAgregar.setAttribute(

                "aria-label",

                `Agregar una unidad de ${perfume.nombre}`

            );

            // CONSTRUIR CONTROLES

            controles.append(

                botonQuitar,

                indicador,

                botonAgregar

            );

            acciones.append(

                precio,

                controles

            );

            fila.append(

                informacion,

                acciones

            );

            contenedor.appendChild(fila);

        }

    }

    // ACTUALIZAR TOTAL

    totalElemento.textContent =

        `Total: ${formatoPrecio(calcularTotal())}`;

    // HABILITAR O DESHABILITAR CHECKOUT

    if (botonPagar) {

        botonPagar.disabled =

            procesandoPago ||

            productos.length === 0 ||

            hayProblemasStock;

    }

    // MOSTRAR ADVERTENCIA GENERAL DE STOCK

    if (hayProblemasStock) {

        const advertencia =
            document.createElement("p");

        advertencia.className = "hint";

        advertencia.style.color = "#b45309";

        advertencia.textContent =

            "Ajusta las cantidades de los productos " +

            "según el stock disponible para continuar.";

        contenedor.appendChild(advertencia);

    }

}

// =====================================================
// 12. AGREGAR PRODUCTO AL CARRITO
// =====================================================

function agregarAlCarrito(id) {

    recargarCarritoDesdeStorage();

    if (!catalogoCargado) {

        console.warn(
            "El catálogo todavía no está disponible."
        );

        return false;

    }

    const producto = obtenerProducto(id);

    if (!producto) {

        alert(
            "Este producto ya no está disponible."
        );

        return false;

    }

    const stock = Number(producto.stock);

    const cantidadActual = carrito[id] || 0;

    // VALIDAR STOCK

    if (
        !Number.isSafeInteger(stock) ||
        stock <= 0
    ) {

        alert(
            "Este producto se encuentra agotado o no disponible."
        );

        return false;

    }

    if (cantidadActual >= stock) {

        alert(

            `Solo hay ${stock} unidades disponibles de ${producto.nombre}.`

        );

        return false;

    }

    // VALIDAR LÍMITE DE UNIDADES

    if (cantidadActual >= MAX_UNIDADES) {

        alert(

            `Puedes agregar como máximo ${MAX_UNIDADES} unidades.`

        );

        return false;

    }

    carrito[id] = cantidadActual + 1;

    guardarCarrito();

    return true;

}

// =====================================================
// 13. QUITAR UNA UNIDAD DEL CARRITO
// =====================================================

function quitarDelCarrito(id) {

    recargarCarritoDesdeStorage();

    if (!carrito[id]) return;

    carrito[id]--;

    if (carrito[id] <= 0) {

        delete carrito[id];

    }

    guardarCarrito();

}

// =====================================================
// 14. VALIDAR URL DE MERCADO PAGO
// =====================================================

function validarUrlMercadoPago(direccion) {

    if (
        typeof direccion !== "string" ||
        !direccion.trim()
    ) {

        throw new Error(
            "Mercado Pago no devolvió una URL válida."
        );

    }

    let url;

    try {

        url = new URL(direccion);

    } catch {

        throw new Error(
            "La URL de Mercado Pago no tiene un formato válido."
        );

    }

    const dominio = url.hostname.toLowerCase();

    const dominiosPermitidos = [

        "mercadopago.cl",

        "mercadopago.com",

        "mercadopago.com.ar",

        "mercadopago.com.br",

        "mercadopago.com.co",

        "mercadopago.com.mx",

        "mercadopago.com.pe",

        "mercadopago.com.uy"

    ];

    const permitido = dominiosPermitidos.some(

        (base) =>

            dominio === base ||

            dominio.endsWith(`.${base}`)

    );

    if (

        url.protocol !== "https:" ||

        !permitido ||

        url.username ||

        url.password

    ) {

        throw new Error(

            "La URL de pago no pertenece a un dominio autorizado."

        );

    }

    console.info(

        "Mercado Pago: dominio autorizado:",

        dominio

    );

    return url;

}

// =====================================================
// 15. RESTABLECER BOTÓN DE CHECKOUT
// =====================================================

function restablecerBotonPago() {

    procesandoPago = false;

    const boton = $("#checkout-button");

    if (!boton) return;

    boton.textContent =
        "Finalizar compra →";

    const tieneProductos = Object.values(carrito)

        .some(cantidad => cantidad > 0);

    boton.disabled = !tieneProductos;

}

// =====================================================
// 16. CONTINUAR AL CHECKOUT DE ESSENZIA
// =====================================================

async function pagarConMercadoPago(evento) {

    if (evento) {

        evento.preventDefault();

        evento.stopPropagation();

    }

    if (procesandoPago) {

        return;

    }

    const botonPagar = $("#checkout-button");

    procesandoPago = true;

    if (botonPagar) {

        botonPagar.disabled = true;

        botonPagar.textContent =
            "Preparando tu compra...";

    }

    try {

        // ACTUALIZAR CATÁLOGO Y EXISTENCIAS

        await cargarCatalogoActualizado();

        const productos = Object.entries(carrito)

            .filter(

                ([id, cantidad]) =>

                    cantidad > 0 &&

                    obtenerProducto(id)

            );

        if (productos.length === 0) {

            throw new Error(
                "Tu carrito está vacío."
            );

        }

        // VALIDAR STOCK ANTES DEL CHECKOUT

        for (const [id, cantidad] of productos) {

            const producto = obtenerProducto(id);

            const stock = Number(producto.stock);

            if (
                !Number.isSafeInteger(stock) ||
                stock < cantidad
            ) {

                throw new Error(

                    `No hay stock suficiente de ${producto.nombre}. ` +

                    "Ajusta las cantidades de tu carrito."

                );

            }

        }

        // CONSERVAR EL CARRITO ANTES DE NAVEGAR

        guardarCarrito();

        // REDIRIGIR AL CHECKOUT DE ESSENZIA

        window.location.assign(

            "/frontend/pages/checkout/checkout.html"

        );

    } catch (error) {

        console.error(

            "Error iniciando checkout:",

            error

        );

        alert(

            error.message ||

            "No se pudo iniciar el checkout."

        );

        restablecerBotonPago();

        await mostrarCarrito();

    }

}

// =====================================================
// 17. MENÚ MÓVIL
// =====================================================

function configurarMenuMovil() {

    // El nuevo encabezado administra su propio menú.
    // Esta función conserva compatibilidad con el anterior.

    const botonMenu = $("#menu-toggle");

    const navegacion = $("#nav");

    if (!botonMenu || !navegacion) return;

    botonMenu.addEventListener(

        "click",

        () => {

            const abierto =

                navegacion.classList.toggle("open");

            botonMenu.setAttribute(

                "aria-expanded",

                String(abierto)

            );

        }

    );

    document.querySelectorAll("[data-category]")

        .forEach((enlace) => {

            enlace.addEventListener(

                "click",

                () => {

                    navegacion.classList.remove("open");

                    botonMenu.setAttribute(

                        "aria-expanded",

                        "false"

                    );

                }

            );

        });

}

// =====================================================
// 18. BOTONES DEL CATÁLOGO
// =====================================================

function configurarBotonesCatalogo() {

    const contenedor = $("#product-grid");

    if (!contenedor) return;

    contenedor.addEventListener(

        "click",

        (evento) => {

            const boton = evento.target.closest(

                "[data-add]"

            );

            if (

                !boton ||

                !contenedor.contains(boton)

            ) {

                return;

            }

            evento.preventDefault();

            const agregado = agregarAlCarrito(

                boton.dataset.add

            );

            if (!agregado) return;

            // CONFIRMACIÓN VISUAL

            const textoOriginal = boton.textContent;

            boton.textContent = "¡Agregado! ✓";

            boton.disabled = true;

            setTimeout(() => {

                if (boton.isConnected) {

                    boton.textContent = textoOriginal;

                    boton.disabled = false;

                }

            }, 900);

        }

    );

}

// =====================================================
// 19. CONFIGURAR EVENTOS DEL CARRITO
// =====================================================

function configurarEventosCarrito() {

    const botonCerrar = $("#close-cart");

    const dialogo = $("#cart-dialog");

    const contenedor = $("#cart-items");

    const botonPagar = $("#checkout-button");

    // =============================================
    // ABRIR CARRITO DESDE EL ENCABEZADO
    // =============================================

    // Delegación de eventos:
    // Permite detectar el botón aunque el encabezado
    // se genere dinámicamente después de main.js.

    document.addEventListener(

        "click",

        async (evento) => {

            if (!(evento.target instanceof Element)) {

                return;

            }

            const botonCarrito = evento.target.closest(

                "#ez-bag, #cart-button"

            );

            if (!botonCarrito) return;

            evento.preventDefault();

            await mostrarCarrito();

        },

        true

    );

    // =============================================
    // CERRAR CARRITO
    // =============================================

    if (botonCerrar && dialogo) {

        botonCerrar.addEventListener(

            "click",

            (evento) => {

                evento.preventDefault();

                dialogo.close();

            }

        );

    }

    // =============================================
    // MODIFICAR CANTIDADES
    // =============================================

    if (contenedor) {

        contenedor.addEventListener(

            "click",

            async (evento) => {

                const botonQuitar =

                    evento.target.closest(

                        "[data-remove]"

                    );

                const botonAgregar =

                    evento.target.closest(

                        "[data-increase]"

                    );

                // QUITAR UNA UNIDAD

                if (botonQuitar) {

                    evento.preventDefault();

                    quitarDelCarrito(

                        botonQuitar.dataset.remove

                    );

                    await mostrarCarrito();

                    return;

                }

                // AGREGAR UNA UNIDAD

                if (botonAgregar) {

                    evento.preventDefault();

                    agregarAlCarrito(

                        botonAgregar.dataset.increase

                    );

                    await mostrarCarrito();

                }

            }

        );

    }

    // =============================================
    // FINALIZAR COMPRA
    // =============================================

    if (botonPagar) {

        botonPagar.type = "button";

        botonPagar.addEventListener(

            "click",

            pagarConMercadoPago

        );

    } else {

        console.warn(

            "No se encontró #checkout-button."

        );

    }

}

// =====================================================
// 20. PROCESAR ACCIONES DESDE LA URL
// =====================================================

async function procesarAccionesURL() {

    const url = new URL(window.location.href);

    const abrirCarrito =

        url.searchParams.get("carrito") === "1";

    if (abrirCarrito) {

        try {

            await mostrarCarrito();

            // Eliminar el parámetro después de abrir la bolsa.

            url.searchParams.delete("carrito");

            window.history.replaceState(

                window.history.state,

                "",

                url.href

            );

            console.info(

                "Essenzia: bolsa abierta desde otra página."

            );

        } catch (error) {

            console.error(

                "No se pudo abrir la bolsa:",

                error

            );

        }

    }

}

// =====================================================
// 21. INICIALIZAR APLICACIÓN
// =====================================================

async function iniciarAplicacion() {

    actualizarContador();

    configurarMenuMovil();

    configurarBotonesCatalogo();

    configurarEventosCarrito();

    try {

        // INICIALIZAR CATÁLOGO

        await iniciarCatalogo();

    } catch (error) {

        console.error(

            "No se pudo inicializar el catálogo:",

            error

        );

    }

    try {

        // CONSULTAR PRODUCTOS DESDE SQLITE

        await cargarCatalogoActualizado();

        // PROCESAR ACCIONES DE NAVEGACIÓN

        await procesarAccionesURL();

        // SINCRONIZAR CONTADOR DEL ENCABEZADO

        actualizarContador();

        console.info(

            "Essenzia: carrito sincronizado con SQLite."

        );

    } catch (error) {

        console.error(

            "No se pudo sincronizar el carrito:",

            error

        );

    }

}

// =====================================================
// 22. SINCRONIZAR CARRITO AL REGRESAR A LA PÁGINA
// =====================================================

window.addEventListener(

    "pageshow",

    () => {

        recargarCarritoDesdeStorage();

        restablecerBotonPago();

        const dialogo = $("#cart-dialog");

        if (dialogo && dialogo.open) {

            mostrarCarrito();

        }

        console.info(

            "Essenzia: carrito sincronizado al regresar."

        );

    }

);

// =====================================================
// 23. SINCRONIZAR CARRITO ENTRE PESTAÑAS
// =====================================================

window.addEventListener(

    "storage",

    evento => {

        if (

            evento.storageArea !== localStorage ||

            (

                evento.key !== CLAVE_CARRITO &&

                evento.key !== null

            )

        ) {

            return;

        }

        recargarCarritoDesdeStorage();

        const dialogo = $("#cart-dialog");

        if (dialogo && dialogo.open) {

            mostrarCarrito();

        } else {

            actualizarContador();

        }

    }

);

// =====================================================
// 24. DIAGNÓSTICO DE NAVEGACIÓN
// =====================================================

window.addEventListener(

    "pagehide",

    () => {

        console.info(

            "Essenzia: el navegador está saliendo de la página."

        );

    }

);

// =====================================================
// 25. EJECUTAR APLICACIÓN
// =====================================================

if (document.readyState === "loading") {

    document.addEventListener(

        "DOMContentLoaded",

        iniciarAplicacion,

        { once: true }

    );

} else {

    iniciarAplicacion();

}