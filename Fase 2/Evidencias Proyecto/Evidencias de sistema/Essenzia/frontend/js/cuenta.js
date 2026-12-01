
/* =====================================================
   ESSENZIA - MI CUENTA
   Archivo: frontend/js/cuenta.js

   Funcionalidades:

   - Autenticación del usuario
   - Navegación entre paneles
   - Favoritos conectados a SQLite
   - Contador de favoritos
   - Datos personales
   - Actualización dinámica de la interfaz
===================================================== */

import {
    iniciarCuentaSesion
} from "./cuenta-sesion.js";

import {
    iniciarFavoritos,
    cargarFavoritos,
    crearBotonFavorito,
    actualizarBotonesFavoritos
} from "./favoritos.js";

import {
    cargarPedidos
} from "./pedidos-cliente.js";

import {
    iniciarCuentaSeguridad,
    actualizarSeguridad
} from "./cuenta-seguridad.js";

// =====================================================
// 1. CONFIGURACIÓN GENERAL
// =====================================================

const $ = selector => document.querySelector(selector);

const BASE = new URL("../", import.meta.url);

const paneles = [

    "resumen",

    "favoritos",

    "pedidos",

    "datos",

    "seguridad"

];

let panelActual = "resumen";

let usuario = null;

let inicializado = false;

let solicitudFavoritos = 0;

const formatoPrecio = new Intl.NumberFormat(

    "es-CL",

    {

        style: "currency",

        currency: "CLP",

        maximumFractionDigits: 0

    }

);

// =====================================================
// 2. ESCAPAR CONTENIDO HTML
// =====================================================

function escaparHTML(valor) {

    return String(valor ?? "")

        .replace(/&/g, "&amp;")

        .replace(/</g, "&lt;")

        .replace(/>/g, "&gt;")

        .replace(/"/g, "&quot;")

        .replace(/'/g, "&#39;");

}

// =====================================================
// 3. VALIDAR IDENTIFICADOR
// =====================================================

function validarId(valor) {

    const id = Number(valor);

    return Number.isSafeInteger(id) && id > 0

        ? id

        : null;

}

// =====================================================
// 4. NORMALIZAR IMAGEN
// =====================================================

function obtenerImagen(imagen) {

    const ruta = String(imagen || "")

        .replace(/\\/g, "/")

        .replace(/^\/+/, "")

        .replace(/^frontend\//, "");

    if (

        !ruta.startsWith("img/") ||

        ruta.includes("..") ||

        !/^img\/[a-zA-Z0-9_./% -]+\.(jpg|jpeg|png|webp|avif|gif)$/i.test(ruta)

    ) {

        return null;

    }

    try {

        const url = new URL(ruta, BASE);

        const carpetaImagenes = new URL(
            "img/",
            BASE
        );

        if (

            url.origin !== BASE.origin ||

            !url.pathname.startsWith(
                carpetaImagenes.pathname
            )

        ) {

            return null;

        }

        return url.href;

    } catch {

        return null;

    }

}

// =====================================================
// 5. MOSTRAR PANEL
// =====================================================

function mostrarPanel(nombre) {

    if (!paneles.includes(nombre)) return;

    panelActual = nombre;

    paneles.forEach(panel => {

        const seccion = $(`#panel-${panel}`);

        if (seccion) {

            seccion.hidden = panel !== nombre;

        }

    });

    document

        .querySelectorAll(".cuenta-menu [data-panel]")

        .forEach(boton => {

            const activo =

                boton.dataset.panel === nombre;

            boton.classList.toggle(

                "active",

                activo

            );

            if (activo) {

                boton.setAttribute(

                    "aria-current",

                    "page"

                );

            } else {

                boton.removeAttribute(

                    "aria-current"

                );

            }

        });

}

// =====================================================
// 6. CONFIGURAR NAVEGACIÓN
// =====================================================

function configurarNavegacion() {

    document
        .querySelectorAll("[data-panel]")
        .forEach(boton => {

            boton.addEventListener(
                "click",
                async () => {

                    const nombre =
                        boton.dataset.panel;

                    mostrarPanel(nombre);

                    if (
                        nombre === "favoritos" &&
                        usuario
                    ) {

                        await actualizarFavoritos();

                    }

                    if (
                        nombre === "pedidos" &&
                        usuario
                    ) {

                        await cargarPedidos();

                    }

                    if (
                        nombre === "seguridad" &&
                        usuario
                    ) {

                        await actualizarSeguridad();

                    }

                }
            );

        });

}

// =====================================================
// 7. ACTUALIZAR CONTADOR
// =====================================================

function actualizarContadorFavoritos(total) {

    const contador = $("#total-favoritos");

    if (contador) {

        contador.textContent = String(total);

    }

}

// =====================================================
// 8. MOSTRAR ESTADO VACÍO
// =====================================================

function mostrarFavoritosVacios() {

    const contenedor = $("#lista-favoritos");

    if (!contenedor) return;

    contenedor.innerHTML = `

        <div class="cuenta-vacio">

            <span>♡</span>

            <h3>Tu lista de deseos te espera</h3>

            <p>

                Todavía no tienes perfumes favoritos.

                Explora nuestro catálogo y guarda

                las fragancias que más te gusten.

            </p>

            <a

                href="../../index.html#catalogo"

                class="cuenta-button"

            >

                Explorar perfumes →

            </a>

        </div>

    `;

}

// =====================================================
// 9. MOSTRAR ERROR
// =====================================================

function mostrarErrorFavoritos() {

    const contenedor = $("#lista-favoritos");

    if (!contenedor) return;

    contenedor.innerHTML = `

        <div class="cuenta-vacio">

            <span>!</span>

            <h3>No pudimos cargar tus favoritos</h3>

            <p>

                Comprueba tu conexión e inténtalo

                nuevamente.

            </p>

            <button

                type="button"

                class="cuenta-button"

                id="reintentar-favoritos"

            >

                Reintentar

            </button>

        </div>

    `;

    $("#reintentar-favoritos")

        ?.addEventListener(

            "click",

            actualizarFavoritos

        );

}

// =====================================================
// 10. OBTENER ESTADO DE STOCK
// =====================================================

function obtenerEstadoStock(stock) {

    const cantidad = Number(stock);

    if (

        !Number.isSafeInteger(cantidad) ||

        cantidad < 0

    ) {

        return {

            texto: "Disponibilidad por confirmar",

            clase: "stock-agotado"

        };

    }

    if (cantidad === 0) {

        return {

            texto: "Agotado",

            clase: "stock-agotado"

        };

    }

    if (cantidad <= 5) {

        return {

            texto: `Últimas ${cantidad} unidades`,

            clase: "stock-bajo"

        };

    }

    return {

        texto: "Disponible",

        clase: "stock-disponible"

    };

}

// =====================================================
// 11. CREAR TARJETA DE FAVORITO
// =====================================================

function crearTarjetaFavorito(producto) {

    const id = validarId(producto.id);

    if (!id) return "";

    const imagen = obtenerImagen(producto.imagen);

    const stock = obtenerEstadoStock(producto.stock);

    const precio = Number(producto.precio);

    const precioTexto =

        Number.isSafeInteger(precio) && precio > 0

            ? formatoPrecio.format(precio)

            : "Precio no disponible";

    const detalleURL = new URL(

        `pages/catalogo/detalle.html?id=${id}`,

        BASE

    ).href;

    return `

        <article

            class="cuenta-favorito-card"

            data-producto-id="${id}"

        >

            <div class="cuenta-favorito-imagen">

                ${crearBotonFavorito(id)}

                ${imagen

                    ? `

                        <img

                            src="${escaparHTML(imagen)}"

                            alt="${escaparHTML(producto.nombre)}"

                            loading="lazy"

                        >

                    `

                    : `

                        <span class="favorito-sin-imagen">

                            ESSENZIA

                        </span>

                    `

                }

            </div>

            <div class="cuenta-favorito-info">

                <span class="cuenta-favorito-marca">

                    ${escaparHTML(producto.marca)}

                </span>

                <h3>

                    ${escaparHTML(producto.nombre)}

                </h3>

                <strong class="cuenta-favorito-precio">

                    ${escaparHTML(precioTexto)}

                </strong>

                <span

                    class="cuenta-favorito-stock ${stock.clase}"

                >

                    ${escaparHTML(stock.texto)}

                </span>

                <a

                    href="${escaparHTML(detalleURL)}"

                    class="cuenta-favorito-detalle"

                >

                    Ver perfume →

                </a>

            </div>

        </article>

    `;

}

// =====================================================
// 12. MOSTRAR FAVORITOS
// =====================================================

function mostrarFavoritos(productos) {

    const contenedor = $("#lista-favoritos");

    if (!contenedor) return;

    const favoritosValidos = productos.filter(

        producto => validarId(producto.id)

    );

    actualizarContadorFavoritos(

        favoritosValidos.length

    );

    if (favoritosValidos.length === 0) {

        mostrarFavoritosVacios();

        return;

    }

    contenedor.innerHTML = `

        <div class="cuenta-favoritos-grid">

            ${favoritosValidos

                .map(crearTarjetaFavorito)

                .join("")}

        </div>

    `;

    contenedor

        .querySelectorAll("img")

        .forEach(imagen => {

            const mostrarAlternativa = () => {

                const alternativa =

                    document.createElement("span");

                alternativa.className =

                    "favorito-sin-imagen";

                alternativa.textContent =

                    "ESSENZIA";

                imagen.replaceWith(alternativa);

            };

            imagen.addEventListener(

                "error",

                mostrarAlternativa,

                { once: true }

            );

            if (

                imagen.complete &&

                imagen.naturalWidth === 0

            ) {

                mostrarAlternativa();

            }

        });

    actualizarBotonesFavoritos();

}

// =====================================================
// 13. CONSULTAR FAVORITOS REALES
// =====================================================

async function actualizarFavoritos() {

    const solicitud = ++solicitudFavoritos;

    try {

        const productos = await cargarFavoritos();

        if (solicitud !== solicitudFavoritos) return;

        mostrarFavoritos(productos);

    } catch (error) {

        if (solicitud !== solicitudFavoritos) return;

        console.error(

            "Error consultando favoritos:",

            error

        );

        actualizarContadorFavoritos("—");

        mostrarErrorFavoritos();

    }

}

// =====================================================
// 14. SINCRONIZAR CAMBIOS
// =====================================================

function configurarSincronizacion() {

    window.addEventListener(

        "essenzia:favoritos-updated",

        async () => {

            await actualizarFavoritos();

        }

    );

    window.addEventListener(

        "pageshow",

        async evento => {

            if (!evento.persisted) return;

            usuario = await iniciarCuentaSesion();

            if (!usuario) return;

            iniciarCuentaSeguridad(usuario);

            await Promise.allSettled([

                actualizarFavoritos(),

                cargarPedidos()

            ]);

        }

    );

}

// =====================================================
// 15. OBTENER PANEL DESDE URL
// =====================================================

function obtenerPanelInicial() {

    const parametros = new URLSearchParams(

        window.location.search

    );

    const panel = parametros.get("panel");

    return paneles.includes(panel)

        ? panel

        : "resumen";

}

// =====================================================
// 16. INICIALIZAR MI CUENTA
// =====================================================

async function iniciarCuenta() {

    if (inicializado) return;

    inicializado = true;

    configurarNavegacion();

    mostrarPanel(
        obtenerPanelInicial()
    );

    usuario = await iniciarCuentaSesion();

    if (!usuario) return;

    iniciarCuentaSeguridad(usuario);

    configurarSincronizacion();

    await iniciarFavoritos();

    await Promise.allSettled([

        actualizarFavoritos(),

        cargarPedidos()

    ]);

    console.info(
        "Essenzia: Mi cuenta inicializada correctamente."
    );

}
// =====================================================
// 17. INICIO
// =====================================================

if (document.readyState === "loading") {

    document.addEventListener(

        "DOMContentLoaded",

        iniciarCuenta,

        { once: true }

    );

} else {

    iniciarCuenta();

}
