/* =====================================================
   ESSENZIA - PANEL ADMINISTRATIVO
   Archivo: frontend/js/admin/admin.js

   MÓDULOS:
   - Dashboard
   - Productos
   - Inventario
   - Pedidos
   - Clientes
   - Reportes

   Los módulos consultan información mediante la API
   del backend conectado a SQLite.
===================================================== */

import {
    iniciarGestionProductos
} from "./productos-admin.js";

import {
    iniciarGestionInventario
} from "./inventario-admin.js";

import {
    iniciarGestionPedidos
} from "./pedidos-admin.js";

import {
    iniciarGestionClientes
} from "./clientes-admin.js";

import {
    iniciarGestionReportes
} from "./reportes-admin.js";

import {
    iniciarGestionDashboard
} from "./dashboard-admin.js";

// =====================================================
// 1. CONFIGURACIÓN GENERAL
// =====================================================

const $ = selector => document.querySelector(selector);

const API_AUTH =
    window.location.port === "5500"
        ? `${window.location.protocol}//${window.location.hostname}:3000/api/auth`
        : `${window.location.origin}/api/auth`;

// =====================================================
// 2. UTILIDADES
// =====================================================

function escaparHTML(valor) {

    return String(valor ?? "").replace(
        /[&<>"']/g,
        caracter => ({
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#39;"
        })[caracter]
    );

}

// =====================================================
// 3. CONFIGURACIÓN DE NAVEGACIÓN
// =====================================================

const secciones = [
    {
        id: "dashboard",
        nombre: "Dashboard",
        icono: "◈"
    },
    {
        id: "productos",
        nombre: "Productos",
        icono: "◉"
    },
    {
        id: "inventario",
        nombre: "Inventario",
        icono: "▤"
    },
    {
        id: "pedidos",
        nombre: "Pedidos",
        icono: "▣"
    },
    {
        id: "clientes",
        nombre: "Clientes",
        icono: "♙"
    },
    {
        id: "reportes",
        nombre: "Reportes",
        icono: "▥"
    }
];

// =====================================================
// 4. ESTRUCTURA PRINCIPAL DEL ADMINISTRADOR
// =====================================================

function crearLayout(pagina) {

    const paginaActual = secciones.find(
        seccion => seccion.id === pagina
    ) || secciones[0];

    document.title =
        `${paginaActual.nombre} | Admin Essenzia`;

    const navegacion = secciones.map(seccion => {

        const activo = pagina === seccion.id;

        return `
            <a
                href="${seccion.id}.html"
                class="${activo ? "active" : ""}"
                ${activo ? 'aria-current="page"' : ""}
            >
                <span aria-hidden="true">
                    ${seccion.icono}
                </span>

                ${escaparHTML(seccion.nombre)}
            </a>
        `;

    }).join("");

    $("#admin-app").innerHTML = `

        <div class="admin-layout">

            <!-- MENÚ LATERAL -->

            <aside class="admin-sidebar">

                <a
                    class="admin-brand"
                    href="dashboard.html"
                >

                    <img
                        src="../../img/logo-essenzia.jpg"
                        alt="Essenzia"
                    >

                    <small>
                        PANEL ADMINISTRATIVO
                    </small>

                </a>

                <nav
                    class="admin-nav"
                    aria-label="Administración"
                >
                    ${navegacion}
                </nav>

                <div class="admin-sidebar-footer">

                    <a href="../../index.html">
                        ← Volver a Essenzia
                    </a>

                </div>

            </aside>

            <!-- CONTENIDO PRINCIPAL -->

            <div class="admin-main">

                <header class="admin-topbar">

                    <div>

                        <strong>
                            Essenzia · Administración
                        </strong>

                        <small>
                            Sistema de gestión comercial
                        </small>

                    </div>

                    <div
                        class="admin-avatar"
                        aria-label="Administrador"
                    >
                        A
                    </div>

                </header>

                <main class="admin-content">

                    <div class="admin-heading">

                        <div>

                            <span class="admin-eyebrow">
                                GESTIÓN DE ESSENZIA
                            </span>

                            <h1>
                                ${escaparHTML(paginaActual.nombre)}
                            </h1>

                            <p id="descripcion-pagina"></p>

                        </div>

                        <span class="demo-label">
                            Sistema de gestión
                        </span>

                    </div>

                    <div id="admin-contenido"></div>

                </main>

            </div>

        </div>

    `;

}

// =====================================================
// 5. FUNCIONES DE CONTENIDO
// =====================================================

function establecerDescripcion(texto) {

    const elemento = $("#descripcion-pagina");

    if (elemento) {
        elemento.textContent = texto;
    }

}

function establecerContenido(html) {

    const elemento = $("#admin-contenido");

    if (elemento) {
        elemento.innerHTML = html;
    }

}

// =====================================================
// 6. ESTRUCTURA DEL MÓDULO DE PRODUCTOS
// =====================================================

function renderProductos() {

    establecerDescripcion(
        "Administra el catálogo de perfumes de Essenzia."
    );

    establecerContenido(`

        <section class="admin-card">

            <!-- HERRAMIENTAS -->

            <div class="table-toolbar">

                <input
                    id="buscar-producto"
                    class="admin-search"
                    type="search"
                    placeholder="Buscar perfume o marca..."
                    aria-label="Buscar productos"
                >

                <select
                    id="filtro-categoria"
                    class="admin-select"
                    aria-label="Filtrar categoría"
                >

                    <option value="">
                        Todas las categorías
                    </option>

                    <option value="disenador">
                        Diseñador
                    </option>

                    <option value="arabe">
                        Árabe
                    </option>

                    <option value="nicho">
                        Nicho
                    </option>

                </select>

                <button
                    id="nuevo-producto"
                    class="admin-button"
                    type="button"
                >
                    + Nuevo producto
                </button>

            </div>

            <!-- CONTADOR -->

            <p
                id="contador-productos"
                class="admin-eyebrow"
            ></p>

            <!-- TABLA -->

            <div id="tabla-productos"></div>

        </section>

    `);

    /*
        La consulta de productos, los filtros,
        los formularios y las operaciones CRUD
        se gestionan desde productos-admin.js.
    */

}

// =====================================================
// 7. VERIFICACIÓN DE SESIÓN Y PERMISOS
// =====================================================

async function verificarAdministrador() {

    const contenedor = $("#admin-app");

    if (!contenedor) {
        return null;
    }

    contenedor.textContent =
        "Verificando permisos de administración...";

    try {

        const respuesta = await fetch(`${API_AUTH}/me`, {
            method: "GET",
            credentials: "include",
            cache: "no-store"
        });

        // Usuario sin sesión iniciada.

        if (respuesta.status === 401) {

            window.location.replace("../auth/login.html");

            return null;

        }

        // Error del servidor.

        if (!respuesta.ok) {

            throw new Error(
                `Error HTTP ${respuesta.status}`
            );

        }

        const datos = await respuesta.json();

        const usuario = datos.usuario;

        // Comprobar que exista el usuario.

        if (!usuario) {

            window.location.replace("../auth/login.html");

            return null;

        }

        // Comprobar permisos administrativos.

        if (usuario.rol !== "admin") {

            contenedor.innerHTML = `

                <main style="
                    max-width: 560px;
                    margin: 80px auto;
                    padding: 24px;
                    font-family: Arial, sans-serif;
                    text-align: center;
                ">

                    <h1>Acceso restringido</h1>

                    <p>
                        Tu cuenta no tiene permisos
                        para administrar Essenzia.
                    </p>

                    <a href="../../index.html">
                        Volver a la tienda
                    </a>

                </main>

            `;

            return null;

        }

        return usuario;

    } catch (error) {

        console.error(
            "Error al verificar administrador:",
            error
        );

        contenedor.innerHTML = `

            <main style="
                max-width: 560px;
                margin: 80px auto;
                padding: 24px;
                font-family: Arial, sans-serif;
                text-align: center;
            ">

                <h1>No se pudo verificar la sesión</h1>

                <p>
                    Comprueba que el backend
                    esté funcionando.
                </p>

                <a href="../../index.html">
                    Volver a la tienda
                </a>

            </main>

        `;

        return null;

    }

}

// =====================================================
// 8. INFORMACIÓN DEL ADMINISTRADOR
// =====================================================

function configurarAdministrador(usuario) {

    const avatar = $(".admin-avatar");

    if (!avatar) return;

    const nombre =
        String(usuario.nombre || "").trim() ||
        "Administrador";

    avatar.textContent =
        nombre.charAt(0).toUpperCase();

    avatar.setAttribute(
        "aria-label",
        `Administrador: ${nombre}`
    );

    avatar.title = nombre;

}

// =====================================================
// 9. CARGAR MÓDULO ADMINISTRATIVO
// =====================================================

async function cargarModulo(pagina) {

    switch (pagina) {

        case "dashboard":

            await iniciarGestionDashboard();

            break;

        case "productos":

            renderProductos();

            await iniciarGestionProductos();

            break;

        case "inventario":

            await iniciarGestionInventario();

            break;

        case "pedidos":

            await iniciarGestionPedidos();

            break;

        case "clientes":

            await iniciarGestionClientes();

            break;

        case "reportes":

            await iniciarGestionReportes();

            break;

        default:

            await iniciarGestionDashboard();

            break;

    }

}

// =====================================================
// 10. INICIALIZACIÓN DEL PANEL ADMINISTRATIVO
// =====================================================

async function iniciarAdmin() {

    const contenedor = $("#admin-app");

    if (!contenedor) {

        console.error(
            "Essenzia Admin: no existe #admin-app."
        );

        return;

    }

    // Verificar sesión y permisos.

    const usuario = await verificarAdministrador();

    if (!usuario) {
        return;
    }

    // Identificar sección actual.

    const paginaSolicitada =
        document.body.dataset.adminPage || "dashboard";

    const pagina = secciones.some(
        seccion => seccion.id === paginaSolicitada
    )
        ? paginaSolicitada
        : "dashboard";

    // Crear estructura administrativa.

    crearLayout(pagina);

    // Configurar información del administrador.

    configurarAdministrador(usuario);

    // Inicializar módulo correspondiente.

    try {

        await cargarModulo(pagina);

        console.info(
            `Essenzia Admin: sección "${pagina}" inicializada.`
        );

    } catch (error) {

        console.error(
            `Error al inicializar "${pagina}":`,
            error
        );

        establecerContenido(`

            <section class="admin-card">

                <h2>No se pudo cargar esta sección</h2>

                <p>
                    Comprueba la conexión con el servidor
                    e intenta nuevamente.
                </p>

                <button
                    id="reintentar-modulo"
                    class="admin-button"
                    type="button"
                >
                    Reintentar
                </button>

            </section>

        `);

        $("#reintentar-modulo")?.addEventListener(
            "click",
            () => window.location.reload()
        );

    }

}

// =====================================================
// 11. INICIAR CUANDO EL DOM ESTÉ DISPONIBLE
// =====================================================

if (document.readyState === "loading") {

    document.addEventListener(
        "DOMContentLoaded",
        iniciarAdmin,
        { once: true }
    );

} else {

    iniciarAdmin();

}