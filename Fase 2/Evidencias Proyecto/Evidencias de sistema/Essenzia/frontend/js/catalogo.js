/* =====================================================
   ESSENZIA - CATÁLOGO PREMIUM
   Archivo: frontend/js/catalogo.js

   FUNCIONALIDADES:
   - Catálogo conectado a SQLite
   - Precios actualizados
   - Control de disponibilidad
   - Buscador de fragancias
   - Filtros combinados
   - Ordenamiento de productos
   - Carga progresiva
   - Integración con favoritos
   - Integración con carrito
===================================================== */

import {
    crearBotonFavorito,
    iniciarFavoritos
} from "./favoritos.js";

// =====================================================
// 1. CONFIGURACIÓN
// =====================================================

const API_URL =
    window.location.port === "5500"
        ? `${window.location.protocol}//${window.location.hostname}:3000/api/productos`
        : `${window.location.origin}/api/productos`;

const BASE = new URL("../", import.meta.url);

const $ = selector => document.querySelector(selector);

const PRODUCTOS_POR_PAGINA = 12;

const SELECTORES_FILTROS = [
    "#category",
    "#gender",
    "#family",
    "#occasion",
    "#climate",
    "#availability",
    "#sort-products"
];

let perfumes = [];
let cargando = false;
let errorCarga = null;
let solicitudCatalogo = null;
let inicializado = false;
let busquedaActual = "";
let limiteVisible = PRODUCTOS_POR_PAGINA;

// =====================================================
// 2. FORMATO DE PRECIOS
// =====================================================

const formatoPrecio = precio => {

    return new Intl.NumberFormat("es-CL", {
        style: "currency",
        currency: "CLP",
        maximumFractionDigits: 0
    }).format(Number(precio) || 0);

};

// =====================================================
// 3. NOMBRES PARA MOSTRAR
// =====================================================

const nombresCategorias = {
    disenador: "Diseñador",
    arabe: "Árabe",
    nicho: "Nicho"
};

const nombresGeneros = {
    hombre: "Hombre",
    mujer: "Mujer",
    unisex: "Unisex"
};

const nombresFamilias = {
    floral: "Floral",
    citrica: "Cítrica",
    amaderada: "Amaderada",
    aromatica: "Aromática",
    gourmand: "Gourmand",
    acuatica: "Acuática",
    oriental: "Oriental"
};

// =====================================================
// 4. NORMALIZAR TEXTO
// =====================================================

function normalizarTexto(valor) {

    return String(valor ?? "")
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .toLowerCase()
        .trim();

}

// =====================================================
// 5. NORMALIZAR LISTAS
// =====================================================

function normalizarLista(valor) {

    if (Array.isArray(valor)) {

        return valor
            .map(normalizarTexto)
            .filter(Boolean);

    }

    if (typeof valor === "string") {

        try {

            const convertido = JSON.parse(valor);

            if (Array.isArray(convertido)) {

                return convertido
                    .map(normalizarTexto)
                    .filter(Boolean);

            }

        } catch {

            return valor
                .split(",")
                .map(normalizarTexto)
                .filter(Boolean);

        }

    }

    return [];

}

// =====================================================
// 6. ESCAPAR HTML
// =====================================================

function escaparHTML(valor) {

    return String(valor ?? "")
        .replaceAll("&", "&amp;")
        .replaceAll("<", "&lt;")
        .replaceAll(">", "&gt;")
        .replaceAll('"', "&quot;")
        .replaceAll("'", "&#39;");

}

// =====================================================
// 7. VALIDAR COLORES
// =====================================================

function validarColor(valor, predeterminado) {

    const color = String(valor ?? "").trim();

    return /^#[a-f0-9]{6}$/i.test(color)
        ? color
        : predeterminado;

}

// =====================================================
// 8. NORMALIZAR IMAGEN
// =====================================================

function normalizarImagen(valor) {

    let ruta = String(valor ?? "")
        .trim()
        .replaceAll("\\", "/")
        .replace(/^\/+/, "")
        .replace(/^frontend\//, "");

    try {

        ruta = decodeURIComponent(ruta);

    } catch {

        return "";

    }

    if (
        !/^img\/[a-zA-Z0-9_./ -]+\.(jpg|jpeg|png|webp|avif|gif)$/i.test(ruta) ||
        ruta.includes("..")
    ) {

        return "";

    }

    return new URL(ruta, BASE).href;

}

// =====================================================
// 9. NORMALIZAR PRODUCTO
// =====================================================

function normalizarProducto(producto) {

    let datosExtra = producto.datos_extra || {};

    if (typeof datosExtra === "string") {

        try {

            datosExtra = JSON.parse(datosExtra);

        } catch {

            datosExtra = {};

        }

    }

    if (
        !datosExtra ||
        typeof datosExtra !== "object" ||
        Array.isArray(datosExtra)
    ) {

        datosExtra = {};

    }

    const stock = Number(producto.stock);

    return {

        ...datosExtra,
        ...producto,

        id: Number(producto.id),

        nombre: String(producto.nombre || ""),

        marca: String(producto.marca || ""),

        categoria: normalizarTexto(
            producto.categoria
        ),

        genero: normalizarTexto(
            producto.genero
        ),

        familia: normalizarTexto(
            producto.familia
        ),

        precio: Number(producto.precio),

        stock:
            Number.isSafeInteger(stock) && stock >= 0
                ? stock
                : 0,

        imagen: normalizarImagen(
            producto.imagen
        ),

        descripcion: String(
            producto.descripcion || ""
        ),

        ocasion: normalizarLista(
            producto.ocasion ?? datosExtra.ocasion
        ),

        clima: normalizarLista(
            producto.clima ?? datosExtra.clima
        ),

        shade: validarColor(
            producto.shade ?? datosExtra.shade,
            "#e8e3da"
        ),

        liquid: validarColor(
            producto.liquid ?? datosExtra.liquid,
            "#d4af37"
        ),

        activo: Number(producto.activo) === 1

    };

}

// =====================================================
// 10. CARGAR PRODUCTOS DESDE SQLITE
// =====================================================

export async function cargarProductos() {

    if (solicitudCatalogo) {

        return solicitudCatalogo;

    }

    cargando = true;
    errorCarga = null;

    renderizarCatalogo();

    solicitudCatalogo = (async () => {

        try {

            const respuesta = await fetch(API_URL, {

                method: "GET",

                headers: {
                    Accept: "application/json"
                },

                cache: "no-store"

            });

            if (!respuesta.ok) {

                throw new Error(
                    `Error HTTP ${respuesta.status}`
                );

            }

            const datos = await respuesta.json();

            const lista = Array.isArray(datos)
                ? datos
                : Array.isArray(datos.productos)
                    ? datos.productos
                    : null;

            if (!lista) {

                throw new Error(
                    "La API no devolvió una lista válida."
                );

            }

            perfumes = lista

                .filter(producto =>
                    producto &&
                    typeof producto === "object"
                )

                .map(normalizarProducto)

                .filter(producto =>
                    producto.activo &&
                    Number.isSafeInteger(producto.id) &&
                    producto.id > 0 &&
                    Number.isSafeInteger(producto.precio) &&
                    producto.precio > 0
                );

            console.info(
                `Essenzia: ${perfumes.length} productos activos cargados desde SQLite.`
            );

            return perfumes;

        } catch (error) {

            console.error(
                "Error cargando catálogo:",
                error
            );

            errorCarga =
                "No pudimos cargar los perfumes. " +
                "Comprueba que el backend esté funcionando.";

            perfumes = [];

            return [];

        } finally {

            cargando = false;

            renderizarCatalogo();

        }

    })();

    try {

        return await solicitudCatalogo;

    } finally {

        solicitudCatalogo = null;

    }

}

// =====================================================
// 11. CREAR NUEVOS CONTROLES DEL CATÁLOGO
// =====================================================

function crearControlesCatalogo() {

    const filtros = $("#catalogo .filters");

    const contenedor = $("#product-grid");

    if (!contenedor) return;

    if (filtros) {

        // FILTRO DE DISPONIBILIDAD

        if (!$("#availability")) {

            const disponibilidad =
                document.createElement("label");

            disponibilidad.innerHTML = `

                Disponibilidad

                <select id="availability">

                    <option value="">
                        Todos los productos
                    </option>

                    <option value="disponible">
                        En stock
                    </option>

                    <option value="agotado">
                        Agotados
                    </option>

                </select>

            `;

            filtros.appendChild(disponibilidad);

        }

        // ORDENAMIENTO

        if (!$("#sort-products")) {

            const ordenamiento =
                document.createElement("label");

            ordenamiento.innerHTML = `

                Ordenar por

                <select id="sort-products">

                    <option value="">
                        Orden del catálogo
                    </option>

                    <option value="disponibles">
                        Disponibles primero
                    </option>

                    <option value="precio-asc">
                        Menor precio
                    </option>

                    <option value="precio-desc">
                        Mayor precio
                    </option>

                    <option value="nombre-asc">
                        Nombre: A - Z
                    </option>

                    <option value="nombre-desc">
                        Nombre: Z - A
                    </option>

                </select>

            `;

            filtros.appendChild(ordenamiento);

        }

        // LIMPIAR FILTROS

        if (!$("#catalog-clear")) {

            const botonLimpiar =
                document.createElement("button");

            botonLimpiar.type = "button";

            botonLimpiar.id = "catalog-clear";

            botonLimpiar.className = "catalog-clear";

            botonLimpiar.textContent = "Limpiar filtros";

            filtros.appendChild(botonLimpiar);

        }

    }

    // PAGINACIÓN PROGRESIVA

    if (!$("#catalog-pagination")) {

        const paginacion =
            document.createElement("div");

        paginacion.id = "catalog-pagination";

        paginacion.className = "catalog-pagination";

        paginacion.hidden = true;

        paginacion.innerHTML = `

            <p
                id="catalog-pagination-text"
                aria-live="polite"
            ></p>

            <div
                class="catalog-progress"
                aria-hidden="true"
            >

                <div
                    id="catalog-progress-fill"
                    class="catalog-progress-fill"
                    style="width:0%"
                ></div>

            </div>

            <button
                type="button"
                id="catalog-load-more"
                class="catalog-load-more"
            >

                Ver más perfumes ↓

            </button>

        `;

        contenedor.insertAdjacentElement(
            "afterend",
            paginacion
        );

    }

    $("#result-count")?.setAttribute(
        "aria-live",
        "polite"
    );

}

// =====================================================
// 12. OBTENER FILTROS
// =====================================================

function obtenerFiltros() {

    return {

        busqueda: normalizarTexto(
            busquedaActual
        ),

        categoria: normalizarTexto(
            $("#category")?.value || ""
        ),

        genero: normalizarTexto(
            $("#gender")?.value || ""
        ),

        familia: normalizarTexto(
            $("#family")?.value || ""
        ),

        ocasion: normalizarTexto(
            $("#occasion")?.value || ""
        ),

        clima: normalizarTexto(
            $("#climate")?.value || ""
        ),

        disponibilidad:
            $("#availability")?.value || "",

        orden:
            $("#sort-products")?.value || ""

    };

}

// =====================================================
// 13. FILTRAR PERFUMES
// =====================================================

function filtrarPerfumes(filtros) {

    const palabras = filtros.busqueda
        .split(/\s+/)
        .filter(Boolean);

    return perfumes.filter(perfume => {

        const textoBusqueda = normalizarTexto(

            [

                perfume.nombre,

                perfume.marca,

                perfume.categoria,

                perfume.genero,

                perfume.familia,

                perfume.descripcion,

                nombresCategorias[perfume.categoria],

                nombresFamilias[perfume.familia],

                ...perfume.ocasion,

                ...perfume.clima,

                ...normalizarLista(
                    perfume.notas?.salida
                ),

                ...normalizarLista(
                    perfume.notas?.corazon
                ),

                ...normalizarLista(
                    perfume.notas?.fondo
                )

            ].join(" ")

        );

        const coincideBusqueda =

            palabras.every(palabra =>
                textoBusqueda.includes(palabra)
            );

        const coincideCategoria =

            !filtros.categoria ||
            perfume.categoria === filtros.categoria;

        const coincideGenero =

            !filtros.genero ||
            perfume.genero === filtros.genero;

        const coincideFamilia =

            !filtros.familia ||
            perfume.familia === filtros.familia;

        const coincideOcasion =

            !filtros.ocasion ||
            perfume.ocasion.includes(filtros.ocasion);

        const coincideClima =

            !filtros.clima ||
            perfume.clima.includes(filtros.clima);

        const coincideDisponibilidad =

            !filtros.disponibilidad ||

            (
                filtros.disponibilidad === "disponible" &&
                perfume.stock > 0
            ) ||

            (
                filtros.disponibilidad === "agotado" &&
                perfume.stock === 0
            );

        return (

            coincideBusqueda &&
            coincideCategoria &&
            coincideGenero &&
            coincideFamilia &&
            coincideOcasion &&
            coincideClima &&
            coincideDisponibilidad

        );

    });

}

// =====================================================
// 14. ORDENAR PERFUMES
// =====================================================

function ordenarPerfumes(productos, orden) {

    const resultados = [...productos];

    switch (orden) {

        case "precio-asc":

            resultados.sort(
                (a, b) => a.precio - b.precio
            );

            break;

        case "precio-desc":

            resultados.sort(
                (a, b) => b.precio - a.precio
            );

            break;

        case "nombre-asc":

            resultados.sort(
                (a, b) => a.nombre.localeCompare(
                    b.nombre,
                    "es",
                    { sensitivity: "base" }
                )
            );

            break;

        case "nombre-desc":

            resultados.sort(
                (a, b) => b.nombre.localeCompare(
                    a.nombre,
                    "es",
                    { sensitivity: "base" }
                )
            );

            break;

        case "disponibles":

            resultados.sort(
                (a, b) =>
                    Number(b.stock > 0) -
                    Number(a.stock > 0)
            );

            break;

        default:

            resultados.sort(
                (a, b) => a.id - b.id
            );

            break;

    }

    return resultados;

}

// =====================================================
// 15. ESTADO DE STOCK
// =====================================================

function obtenerEstadoStock(stock) {

    if (stock <= 0) {

        return {

            texto: "Producto agotado",

            clase: "stock-agotado",

            disponible: false

        };

    }

    if (stock <= 5) {

        return {

            texto:
                stock === 1
                    ? "Última unidad disponible"
                    : `Últimas ${stock} unidades disponibles`,

            clase: "stock-bajo",

            disponible: true

        };

    }

    return {

        texto: "Disponible",

        clase: "stock-disponible",

        disponible: true

    };

}

// =====================================================
// 16. CREAR TARJETA DE PERFUME
// =====================================================

function crearTarjeta(perfume) {

    const categoria =
        nombresCategorias[perfume.categoria] ||
        perfume.categoria;

    const genero =
        nombresGeneros[perfume.genero] ||
        perfume.genero;

    const familia =
        nombresFamilias[perfume.familia] ||
        perfume.familia;

    const estadoStock =
        obtenerEstadoStock(perfume.stock);

    const imagen = escaparHTML(perfume.imagen);

    const nombre = escaparHTML(perfume.nombre);

    const marca = escaparHTML(perfume.marca);

    const enlaceDetalle = escaparHTML(

        new URL(
            `pages/catalogo/detalle.html?id=${perfume.id}`,
            BASE
        ).href

    );

    return `

        <article class="product-card">

            <div
                class="product-art"
                style="
                    --shade:${perfume.shade};
                    --liquid:${perfume.liquid};
                "
            >

                <span class="product-badge">

                    ${escaparHTML(categoria)}

                </span>

                ${crearBotonFavorito(perfume.id)}

                ${imagen ? `

                    <img
                        class="product-image"
                        src="${imagen}"
                        alt="${marca} ${nombre}"
                        loading="lazy"
                        decoding="async"
                    >

                ` : ""}

                <div
                    class="mini-bottle"
                    style="display:${imagen ? "none" : "flex"};"
                >

                    <span>ESSENZIA</span>

                </div>

            </div>

            <div class="product-info">

                <small class="product-family">

                    ${escaparHTML(familia.toUpperCase())}

                    ·

                    ${escaparHTML(genero.toUpperCase())}

                </small>

                <p class="product-brand">

                    ${marca}

                </p>

                <h3 class="product-name">

                    ${nombre}

                </h3>

                <p class="product-price">

                    ${formatoPrecio(perfume.precio)}

                </p>

                <p class="product-stock ${estadoStock.clase}">

                    ${escaparHTML(estadoStock.texto)}

                </p>

                <div class="product-actions">

                    <a
                        class="product-details"
                        href="${enlaceDetalle}"
                    >

                        Ver detalles

                    </a>

                    <button
                        type="button"
                        class="product-add"
                        data-add="${perfume.id}"
                        ${estadoStock.disponible ? "" : "disabled"}
                    >

                        ${estadoStock.disponible
                            ? "Agregar al carrito +"
                            : "Agotado"
                        }

                    </button>

                </div>

            </div>

        </article>

    `;

}

// =====================================================
// 17. ACTUALIZAR PAGINACIÓN
// =====================================================

function actualizarPaginacion(total, visibles) {

    const paginacion = $("#catalog-pagination");

    const texto = $("#catalog-pagination-text");

    const progreso = $("#catalog-progress-fill");

    const boton = $("#catalog-load-more");

    if (!paginacion) return;

    if (total <= 0) {

        paginacion.hidden = true;

        return;

    }

    paginacion.hidden = false;

    if (texto) {

        texto.textContent =
            `Mostrando ${visibles} de ${total} perfumes`;

    }

    if (progreso) {

        const porcentaje =
            Math.min(100, (visibles / total) * 100);

        progreso.style.width = `${porcentaje}%`;

    }

    if (boton) {

        boton.hidden = visibles >= total;

        boton.disabled = visibles >= total;

    }

}

// =====================================================
// 18. CONFIGURAR IMÁGENES ALTERNATIVAS
// =====================================================

function configurarImagenes(contenedor) {

    contenedor

        .querySelectorAll(".product-image")

        .forEach(imagen => {

            if (imagen.dataset.fallbackReady) {

                return;

            }

            imagen.dataset.fallbackReady = "true";

            const mostrarAlternativa = () => {

                imagen.style.display = "none";

                const alternativa = imagen
                    .closest(".product-art")
                    ?.querySelector(".mini-bottle");

                if (alternativa) {

                    alternativa.style.display = "flex";

                }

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

}

// =====================================================
// 19. RENDERIZAR CATÁLOGO
// =====================================================

export function renderizarCatalogo() {

    const contenedor = $("#product-grid");

    const contador = $("#result-count");

    if (!contenedor) return;

    // ESTADO DE CARGA

    if (cargando) {

        contenedor.innerHTML = `

            <div class="sin-resultados">

                <h3>Cargando perfumes...</h3>

                <p>
                    Estamos preparando nuestra colección.
                </p>

            </div>

        `;

        if (contador) {

            contador.textContent = "Cargando...";

        }

        actualizarPaginacion(0, 0);

        return;

    }

    // ESTADO DE ERROR

    if (errorCarga) {

        contenedor.innerHTML = `

            <div class="sin-resultados">

                <h3>
                    No se pudo cargar el catálogo
                </h3>

                <p>
                    ${escaparHTML(errorCarga)}
                </p>

                <button
                    type="button"
                    id="reintentar-catalogo"
                    class="product-add"
                >

                    Reintentar

                </button>

            </div>

        `;

        if (contador) {

            contador.textContent =
                "Catálogo no disponible";

        }

        actualizarPaginacion(0, 0);

        return;

    }

    // FILTRAR Y ORDENAR

    const filtros = obtenerFiltros();

    const resultados = ordenarPerfumes(

        filtrarPerfumes(filtros),

        filtros.orden

    );

    const visibles = resultados.slice(
        0,
        limiteVisible
    );

    // CONTADOR

    if (contador) {

        contador.textContent =
            `${resultados.length} de ${perfumes.length} perfumes encontrados`;

    }

    // SIN RESULTADOS

    if (resultados.length === 0) {

        contenedor.innerHTML = `

            <div class="sin-resultados">

                <h3>No encontramos perfumes</h3>

                <p>

                    Prueba cambiando los filtros
                    o buscando otra fragancia.

                </p>

                <button
                    type="button"
                    class="product-add"
                    id="limpiar-filtros-catalogo"
                >

                    Ver todos los perfumes

                </button>

            </div>

        `;

        actualizarPaginacion(0, 0);

        return;

    }

    // MOSTRAR PRODUCTOS

    contenedor.innerHTML = visibles

        .map(crearTarjeta)

        .join("");

    configurarImagenes(contenedor);

    actualizarPaginacion(
        resultados.length,
        visibles.length
    );

}

// =====================================================
// 20. CARGAR MÁS PERFUMES
// =====================================================

function cargarMasPerfumes() {

    if (cargando || errorCarga) return;

    const contenedor = $("#product-grid");

    if (!contenedor) return;

    const filtros = obtenerFiltros();

    const resultados = ordenarPerfumes(
        filtrarPerfumes(filtros),
        filtros.orden
    );

    const cantidadAnterior =
        Math.min(limiteVisible, resultados.length);

    if (cantidadAnterior >= resultados.length) {

        return;

    }

    limiteVisible += PRODUCTOS_POR_PAGINA;

    const nuevosProductos = resultados.slice(
        cantidadAnterior,
        limiteVisible
    );

    contenedor.insertAdjacentHTML(

        "beforeend",

        nuevosProductos
            .map(crearTarjeta)
            .join("")

    );

    configurarImagenes(contenedor);

    actualizarPaginacion(

        resultados.length,

        Math.min(
            limiteVisible,
            resultados.length
        )

    );

}

// =====================================================
// 21. DESPLAZARSE AL CATÁLOGO
// =====================================================

function irAlCatalogo() {

    const catalogo =
        $("#catalogo") ||
        $("#product-grid");

    if (!catalogo) return;

    const reducirMovimiento = window.matchMedia(
        "(prefers-reduced-motion: reduce)"
    ).matches;

    catalogo.scrollIntoView({

        behavior:
            reducirMovimiento
                ? "instant"
                : "smooth",

        block: "start"

    });

}

// =====================================================
// 22. RESTABLECER PAGINACIÓN
// =====================================================

function aplicarFiltros() {

    limiteVisible = PRODUCTOS_POR_PAGINA;

    renderizarCatalogo();

}

// =====================================================
// 23. ACTUALIZAR BUSCADOR
// =====================================================

function actualizarBuscador(valor) {

    busquedaActual = String(valor ?? "");

    aplicarFiltros();

}

// =====================================================
// 24. LIMPIAR FILTROS
// =====================================================

function limpiarFiltros(renderizar = true) {

    busquedaActual = "";

    limiteVisible = PRODUCTOS_POR_PAGINA;

    const selectores = [

        "#search",

        "#ez-search-input",

        ...SELECTORES_FILTROS

    ];

    selectores.forEach(selector => {

        const elemento = $(selector);

        if (
            elemento instanceof HTMLInputElement ||
            elemento instanceof HTMLSelectElement
        ) {

            elemento.value = "";

        }

    });

    if (renderizar) {

        renderizarCatalogo();

    }

}

// =====================================================
// 25. FILTRAR POR GÉNERO
// =====================================================

function seleccionarGenero(genero) {

    const valor = normalizarTexto(genero);

    const generosPermitidos = [

        "",

        "hombre",

        "mujer",

        "unisex"

    ];

    if (!generosPermitidos.includes(valor)) {

        return false;

    }

    const filtroGenero = $("#gender");

    if (!filtroGenero) {

        return false;

    }

    limpiarFiltros(false);

    filtroGenero.value = valor;

    aplicarFiltros();

    return true;

}

// =====================================================
// 26. PROCESAR PARÁMETROS DE LA URL
// =====================================================

function procesarFiltrosURL() {

    const parametros = new URLSearchParams(
        window.location.search
    );

    // OBTENER GÉNERO

    const genero =
        parametros.get("genero") ??
        parametros.get("gender");

    // OBTENER TIPO DE PERFUME

    const categoria =
        parametros.get("categoria") ??
        parametros.get("category");

    // OBTENER BÚSQUEDA

    const busqueda =
        parametros.get("buscar") ??
        parametros.get("search") ??
        parametros.get("q");

    // APLICAR GÉNERO

    if (genero !== null) {

        seleccionarGenero(genero);

    }

    // APLICAR TIPO DE PERFUME

    if (categoria !== null) {

        const valor = normalizarTexto(categoria);

        const categoriasPermitidas = [
            "",
            "disenador",
            "arabe",
            "nicho"
        ];

        const filtroCategoria = $("#category");

        if (
            filtroCategoria &&
            categoriasPermitidas.includes(valor)
        ) {

            filtroCategoria.value = valor;

        }

    }

    // APLICAR BÚSQUEDA

    if (busqueda !== null) {

        busquedaActual = busqueda.trim();

        const buscador =
            $("#ez-search-input") ||
            $("#search");

        if (buscador instanceof HTMLInputElement) {

            buscador.value = busquedaActual;

        }

    }

    limiteVisible = PRODUCTOS_POR_PAGINA;

    renderizarCatalogo();

}

// =====================================================
// 27. CONFIGURAR EVENTOS
// =====================================================

function configurarFiltros() {

    // BUSCADOR

    document.addEventListener(

        "input",

        evento => {

            const elemento = evento.target;

            if (!(elemento instanceof Element)) {

                return;

            }

            if (
                elemento.matches(
                    "#search, #ez-search-input"
                )
            ) {

                actualizarBuscador(elemento.value);

            }

        }

    );

    // FILTROS Y ORDENAMIENTO

    document.addEventListener(

        "change",

        evento => {

            const elemento = evento.target;

            if (!(elemento instanceof Element)) {

                return;

            }

            if (
                elemento.matches(
                    SELECTORES_FILTROS.join(", ")
                )
            ) {

                aplicarFiltros();

            }

        }

    );

    // ENTER EN EL BUSCADOR

    document.addEventListener(

        "keydown",

        evento => {

            const elemento = evento.target;

            if (!(elemento instanceof Element)) {

                return;

            }

            if (

                evento.key === "Enter" &&

                !evento.defaultPrevented &&

                elemento.matches(
                    "#search, #ez-search-input"
                )

            ) {

                evento.preventDefault();

                actualizarBuscador(elemento.value);

                irAlCatalogo();

            }

        }

    );

    // BOTONES Y CATEGORÍAS

    document.addEventListener(

        "click",

        evento => {

            if (!(evento.target instanceof Element)) {

                return;

            }

            // CARGAR MÁS PRODUCTOS

            if (
                evento.target.closest(
                    "#catalog-load-more"
                )
            ) {

                evento.preventDefault();

                cargarMasPerfumes();

                return;

            }

            // REINTENTAR CARGA

            if (
                evento.target.closest(
                    "#reintentar-catalogo"
                )
            ) {

                evento.preventDefault();

                cargarProductos();

                return;

            }

            // LIMPIAR FILTROS

            if (
                evento.target.closest(
                    "#catalog-clear, #limpiar-filtros-catalogo"
                )
            ) {

                evento.preventDefault();

                limpiarFiltros();

                return;

            }

            // NAVEGACIÓN POR CATEGORÍAS

            const enlace = evento.target.closest(
                "[data-category], [data-gender]"
            );

            if (!enlace) return;

            const genero =

                enlace.dataset.gender ??
                enlace.dataset.category;

            if (genero === undefined) return;

            const aplicado =
                seleccionarGenero(genero);

            if (!aplicado) return;

            evento.preventDefault();

            irAlCatalogo();

        }

    );

}

// =====================================================
// 28. ACTUALIZAR CATÁLOGO AL REGRESAR
// =====================================================

function configurarActualizacion() {

    window.addEventListener(

        "pageshow",

        evento => {

            if (evento.persisted) {

                cargarProductos();

            }

        }

    );

    window.addEventListener(

        "popstate",

        () => {

            limpiarFiltros(false);

            procesarFiltrosURL();

            renderizarCatalogo();

        }

    );

}

// =====================================================
// 29. INICIALIZAR CATÁLOGO
// =====================================================

export async function iniciarCatalogo() {

    const contenedor = $("#product-grid");

    if (!contenedor) return;

    if (inicializado) {

        return cargarProductos();

    }

    inicializado = true;

    crearControlesCatalogo();

    configurarFiltros();

    configurarActualizacion();

    procesarFiltrosURL();

    await cargarProductos();

    await iniciarFavoritos();

    console.info(

        "Essenzia: catálogo premium inicializado correctamente."

    );

}