
/* =====================================================
   ESSENZIA - ENCABEZADO REUTILIZABLE
   Archivo: frontend/js/components/header.js
===================================================== */

import { obtenerSesion } from "../sesion.js";

import {
    obtenerProductos,
    formatearPrecio,
    normalizarTexto
} from "../productos-api.js";

// =====================================================
// 1. CONFIGURACIÓN
// =====================================================

const BASE = new URL("../../", import.meta.url);

const CLAVE_CARRITO = "essenzia-cart";

const MAX_RESULTADOS = 6;

let productos = [];

let temporizador = null;

let solicitudActual = 0;

let header = null;

const $ = selector => document.querySelector(selector);

function ruta(archivo) {
    return new URL(archivo, BASE).href;
}

function escaparHTML(valor) {
    return String(valor ?? "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#39;");
}

// =====================================================
// 2. CREAR ENCABEZADO
// =====================================================

function crearHeader() {

    return `
        <header class="ez-header">

            <div class="ez-header-main">

                <!-- LOGO -->

                <a
                    class="ez-brand"
                    href="${ruta("index.html")}"
                    aria-label="Essenzia - Inicio"
                >
                    <img
                        src="${ruta("img/logo-essenzia.jpg")}"
                        alt="Essenzia"
                    >
                </a>

                <!-- BUSCADOR -->

                <div class="ez-search">

                    <div class="ez-search-field">

                        <svg
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            stroke-width="1.7"
                            aria-hidden="true"
                        >
                            <circle cx="11" cy="11" r="7"/>
                            <path d="m16 16 5 5"/>
                        </svg>

                        <input
                            id="ez-search-input"
                            type="search"
                            placeholder="Buscar fragancias..."
                            aria-label="Buscar fragancias"
                            aria-controls="ez-search-results"
                            autocomplete="off"
                        >

                    </div>

                    <div
                        class="ez-search-results"
                        id="ez-search-results"
                        aria-live="polite"
                        hidden
                    ></div>

                </div>

                <!-- ACCIONES -->

                <div class="ez-header-actions">

                    <!-- MI CUENTA -->

                    <a
                        class="ez-account"
                        id="ez-account"
                        href="${ruta("pages/auth/login.html")}"
                    >

                        <svg
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            stroke-width="1.7"
                            aria-hidden="true"
                        >
                            <circle cx="12" cy="8" r="4"/>
                            <path d="M4 21a8 8 0 0 1 16 0"/>
                        </svg>

                        <div class="ez-account-text">

                            <small>Bienvenido</small>

                            <strong id="ez-account-name">
                                Mi cuenta
                            </strong>

                        </div>

                    </a>

                    <!-- BOLSA -->

                    <a
                        class="ez-bag"
                        id="ez-bag"
                        href="${ruta("index.html?carrito=1")}"
                        aria-label="Ver mi bolsa"
                    >

                        <svg
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            stroke-width="1.7"
                            aria-hidden="true"
                        >
                            <path d="M4 7h16l1 14H3L4 7Z"/>
                            <path d="M8 9V6a4 4 0 0 1 8 0v3"/>
                        </svg>

                        <span>Bolsa</span>

                        <strong id="ez-cart-count">0</strong>

                    </a>

                </div>

                <!-- MENÚ MÓVIL -->

                <button
                    type="button"
                    class="ez-menu-toggle"
                    id="ez-menu-toggle"
                    aria-label="Abrir menú"
                    aria-expanded="false"
                    aria-controls="ez-nav"
                >
                    ☰
                </button>

            </div>

            <!-- NAVEGACIÓN -->

            <nav
                class="ez-nav"
                id="ez-nav"
                aria-label="Navegación principal"
            >

                <div class="ez-nav-inner">

                    <a href="${ruta("index.html")}">
                        Inicio
                    </a>

                    <a href="${ruta("index.html#catalogo")}">
                        Perfumes
                    </a>

                    <a href="${ruta("index.html?genero=mujer#catalogo")}">
                        Mujer
                    </a>

                    <a href="${ruta("index.html?genero=hombre#catalogo")}">
                        Hombre
                    </a>

                    <a href="${ruta("index.html?genero=unisex#catalogo")}">
                        Unisex
                    </a>


                    <a
                        class="ez-match-link"
                        href="${ruta("pages/match/match.html")}"
                    >
                        ✦ Essenzia Match
                    </a>

                </div>

            </nav>

        </header>
    `;
}

// =====================================================
// 3. CONFIGURAR CUENTA
// =====================================================

async function configurarCuenta() {

    const enlace = $("#ez-account");

    const nombre = $("#ez-account-name");

    const enlaceFooter = $("#footer-account");

    if (!enlace || !nombre) return;

    const usuario = await obtenerSesion();

    // USUARIO SIN SESIÓN

    if (!usuario) {

        const destino = ruta("pages/auth/login.html");

        enlace.href = destino;

        nombre.textContent = "Mi cuenta";

        enlace.setAttribute(
            "aria-label",
            "Iniciar sesión en Essenzia"
        );

        if (enlaceFooter) {

            enlaceFooter.href = destino;

        }

        return;

    }

    // USUARIO AUTENTICADO

    const destino = ruta("pages/cuenta/perfil.html");

    enlace.href = destino;

    nombre.textContent =
        usuario.nombre || "Mi cuenta";

    enlace.setAttribute(
        "aria-label",
        "Abrir mi cuenta"
    );

    if (enlaceFooter) {

        enlaceFooter.href = destino;

    }

}

// =====================================================
// 4. CONTADOR DEL CARRITO
// =====================================================

function actualizarContador() {

    const contador = $("#ez-cart-count");

    if (!contador) return;

    let total = 0;

    try {

        const carrito = JSON.parse(
            localStorage.getItem(CLAVE_CARRITO) || "{}"
        );

        if (
            carrito &&
            typeof carrito === "object" &&
            !Array.isArray(carrito)
        ) {

            total = Object.entries(carrito)
                .filter(([id, cantidad]) =>
                    /^[1-9]\d*$/.test(id) &&
                    Number.isSafeInteger(cantidad) &&
                    cantidad > 0 &&
                    cantidad <= 20
                )
                .reduce(
                    (suma, [, cantidad]) =>
                        suma + cantidad,
                    0
                );
        }

    } catch (error) {

        console.warn(
            "No se pudo consultar el carrito:",
            error
        );
    }

    contador.textContent = total;

    $("#ez-bag")?.setAttribute(
        "aria-label",
        `Ver mi bolsa, ${total} unidades`
    );
}

// =====================================================
// 5. PREPARAR TEXTO DE BÚSQUEDA
// =====================================================

function obtenerTextoProducto(producto) {

    const notas = producto.notas || {};

    return normalizarTexto([

        producto.nombre,
        producto.marca,
        producto.categoria,
        producto.genero,
        producto.familia,
        producto.descripcion,

        ...(Array.isArray(producto.ocasion)
            ? producto.ocasion : []),

        ...(Array.isArray(producto.clima)
            ? producto.clima : []),

        ...(Array.isArray(notas.salida)
            ? notas.salida : []),

        ...(Array.isArray(notas.corazon)
            ? notas.corazon : []),

        ...(Array.isArray(notas.fondo)
            ? notas.fondo : [])

    ].join(" "));
}

// =====================================================
// 6. BUSCAR PRODUCTOS
// =====================================================

function buscarProductos(consulta) {

    const texto = normalizarTexto(consulta);

    const palabras = texto
        .split(/\s+/)
        .filter(Boolean);

    return productos

        .filter(producto => {

            const contenido =
                obtenerTextoProducto(producto);

            return palabras.every(
                palabra => contenido.includes(palabra)
            );

        })

        .sort((a, b) => {

            const nombreA =
                normalizarTexto(a.nombre);

            const nombreB =
                normalizarTexto(b.nombre);

            const prioridadA =
                nombreA.startsWith(texto) ? 1 : 0;

            const prioridadB =
                nombreB.startsWith(texto) ? 1 : 0;

            return prioridadB - prioridadA;

        });
}

// =====================================================
// 7. MOSTRAR RESULTADOS
// =====================================================

function mostrarResultados(consulta) {

    const panel = $("#ez-search-results");

    if (!panel) return;

    const coincidencias = buscarProductos(consulta);

    const resultados = coincidencias.slice(
        0,
        MAX_RESULTADOS
    );

    panel.hidden = false;

    if (resultados.length === 0) {

        panel.innerHTML = `
            <div class="ez-search-message">

                <strong>No encontramos fragancias</strong>

                <p>
                    Prueba con otro nombre, marca
                    o nota olfativa.
                </p>

            </div>
        `;

        return;
    }

    const tarjetas = resultados.map(producto => {

        const disponible =
            Number(producto.stock) > 0;

        const imagen = ruta(producto.imagen || "");

        const enlace = ruta(
            `pages/catalogo/detalle.html?id=${
                encodeURIComponent(producto.id)
            }`
        );

        return `
            <a
                class="ez-search-item"
                href="${escaparHTML(enlace)}"
            >

                <img
                    src="${escaparHTML(imagen)}"
                    alt=""
                    loading="lazy"
                >

                <div class="ez-search-info">

                    <small>
                        ${escaparHTML(producto.marca)}
                    </small>

                    <strong>
                        ${escaparHTML(producto.nombre)}
                    </strong>

                    <span class="${
                        disponible
                            ? "ez-stock-available"
                            : "ez-stock-empty"
                    }">
                        ${
                            disponible
                                ? "Disponible"
                                : "Agotado"
                        }
                    </span>

                </div>

                <strong class="ez-search-price">
                    ${formatearPrecio(producto.precio)}
                </strong>

            </a>
        `;

    }).join("");

    panel.innerHTML = `
        <div class="ez-search-heading">
            ${coincidencias.length}
            ${
                coincidencias.length === 1
                    ? "fragancia encontrada"
                    : "fragancias encontradas"
            }
        </div>

        ${tarjetas}

        ${
            coincidencias.length > MAX_RESULTADOS
                ? `
                    <p class="ez-search-hint">
                        Escribe más detalles para
                        precisar tu búsqueda.
                    </p>
                `
                : ""
        }
    `;
}

// =====================================================
// 8. CONSULTAR CATÁLOGO ACTUALIZADO
// =====================================================

async function ejecutarBusqueda(consulta, solicitud) {

    const panel = $("#ez-search-results");

    if (!panel || solicitud !== solicitudActual) {
        return;
    }

    panel.hidden = false;

    panel.innerHTML = `
        <div class="ez-search-message">
            Buscando fragancias...
        </div>
    `;

    try {

        const datos = await obtenerProductos();

        if (solicitud !== solicitudActual) return;

        productos = datos;

        mostrarResultados(consulta);

    } catch (error) {

        if (solicitud !== solicitudActual) return;

        console.error(
            "Error buscando fragancias:",
            error
        );

        panel.innerHTML = `
            <div class="ez-search-message">

                <strong>
                    No pudimos consultar el catálogo
                </strong>

                <p>Inténtalo nuevamente.</p>

            </div>
        `;
    }
}

// =====================================================
// 9. CERRAR RESULTADOS
// =====================================================

function cerrarResultados() {

    solicitudActual++;

    clearTimeout(temporizador);

    const panel = $("#ez-search-results");

    if (panel) {
        panel.hidden = true;
    }
}

// =====================================================
// 10. CONFIGURAR BUSCADOR
// =====================================================

function configurarBuscador() {

    const input = $("#ez-search-input");

    if (!input) return;

    function programarBusqueda() {

        clearTimeout(temporizador);

        const consulta = input.value.trim();

        const solicitud = ++solicitudActual;

        if (consulta.length < 2) {

            cerrarResultados();

            return;
        }

        temporizador = setTimeout(() => {

            ejecutarBusqueda(
                consulta,
                solicitud
            );

        }, 300);
    }

    input.addEventListener(
        "input",
        programarBusqueda
    );

    input.addEventListener(
        "focus",
        programarBusqueda
    );

    input.addEventListener("keydown", evento => {

        if (evento.key === "Escape") {

            cerrarResultados();

            return;
        }

        if (evento.key === "Enter") {

            const panel = $("#ez-search-results");

            const primero = panel && !panel.hidden
                ? panel.querySelector(".ez-search-item")
                : null;

            if (primero) {

                evento.preventDefault();

                window.location.assign(primero.href);
            }
        }
    });

    document.addEventListener("click", evento => {

        if (!evento.target.closest(".ez-search")) {
            cerrarResultados();
        }
    });
}

// =====================================================
// 11. CONFIGURAR MENÚ MÓVIL
// =====================================================

function configurarMenu() {

    const boton = $("#ez-menu-toggle");

    const nav = $("#ez-nav");

    if (!boton || !nav) return;

    boton.addEventListener("click", () => {

        const abierto =
            nav.classList.toggle("ez-nav-open");

        boton.setAttribute(
            "aria-expanded",
            String(abierto)
        );

        boton.setAttribute(
            "aria-label",
            abierto ? "Cerrar menú" : "Abrir menú"
        );
    });
}

// =====================================================
// 12. IDENTIFICAR PÁGINA ACTUAL
// =====================================================

function marcarPaginaActual() {

    const actual = window.location.pathname;

    document.querySelectorAll(".ez-nav a")
        .forEach(enlace => {

            const destino = new URL(enlace.href);

            if (
                destino.pathname === actual &&
                !destino.search &&
                !destino.hash
            ) {

                enlace.classList.add("ez-nav-active");

                enlace.setAttribute(
                    "aria-current",
                    "page"
                );
            }
        });
}

// =====================================================
// 13. INICIALIZACIÓN
// =====================================================

function iniciarHeader() {

    const contenedor = $("#essenzia-header");

    if (!contenedor) return;

    contenedor.innerHTML = crearHeader();

    header = contenedor.querySelector(".ez-header");

    configurarCuenta();

    actualizarContador();

    configurarBuscador();

    configurarMenu();

    marcarPaginaActual();

    // Actualizar bolsa desde la misma página.

    window.addEventListener(
        "essenzia:cart-updated",
        actualizarContador
    );

    // Actualizar bolsa desde otras pestañas.

    window.addEventListener("storage", evento => {

        if (
            evento.key === CLAVE_CARRITO ||
            evento.key === null
        ) {
            actualizarContador();
        }
    });

    // Actualizar al regresar a la página.

    window.addEventListener("pageshow", () => {

        actualizarContador();

        configurarCuenta();
    });

    console.info(
        "Essenzia: encabezado inicializado."
    );
}

iniciarHeader();
