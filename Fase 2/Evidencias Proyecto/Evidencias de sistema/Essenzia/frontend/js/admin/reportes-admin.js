
/* =====================================================
   ESSENZIA - REPORTES ADMINISTRATIVOS
   Archivo: frontend/js/admin/reportes-admin.js

   - Conexión con SQLite mediante API
   - Filtros por rango de fechas
   - Indicadores comerciales
   - Evolución mensual de ventas
   - Ventas por categoría
   - Ranking de productos
   - Estados de pago
   - Exportación CSV
===================================================== */

const $ = selector => document.querySelector(selector);

const API_URL = window.location.port === "5500"
    ? `${window.location.protocol}//${window.location.hostname}:3000`
    : window.location.origin;

const CLP = numero => new Intl.NumberFormat("es-CL", {
    style: "currency",
    currency: "CLP",
    maximumFractionDigits: 0
}).format(Number(numero) || 0);

const CATEGORIAS = {
    disenador: "Diseñador",
    arabe: "Árabe",
    nicho: "Nicho",
    sin_categoria: "Sin categoría"
};

const COLORES = {
    disenador: "#d4af37",
    arabe: "#0f0f0f",
    nicho: "#c47f5a",
    sin_categoria: "#999999"
};

const ESTADOS = {
    aprobado: "Aprobado",
    pendiente: "Pendiente",
    rechazado: "Rechazado",
    revision: "En revisión",
    cancelado: "Cancelado",
    reembolsado: "Reembolsado"
};

const COLORES_ESTADOS = {
    aprobado: "#267956",
    pendiente: "#d4af37",
    rechazado: "#c24141",
    revision: "#c47f5a",
    cancelado: "#888888",
    reembolsado: "#526b9c"
};

// =====================================================
// 1. ESTADO DEL MÓDULO
// =====================================================

let reporteActual = null;
let cargando = false;

// =====================================================
// 2. FUNCIONES AUXILIARES
// =====================================================

function escapar(valor) {
    return String(valor ?? "").replace(/[&<>"']/g, caracter => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;"
    })[caracter]);
}

function numero(valor) {
    const resultado = Number(valor);

    return Number.isFinite(resultado)
        ? resultado
        : 0;
}

function formatearMes(mes) {
    if (!/^\d{4}-\d{2}$/.test(String(mes))) {
        return String(mes ?? "");
    }

    const fecha = new Date(`${mes}-01T12:00:00Z`);

    if (Number.isNaN(fecha.getTime())) {
        return String(mes);
    }

    const texto = new Intl.DateTimeFormat("es-CL", {
        month: "long",
        year: "numeric",
        timeZone: "UTC"
    }).format(fecha);

    return texto.charAt(0).toUpperCase() + texto.slice(1);
}

function fechaValida(valor) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(valor)) {
        return false;
    }

    const fecha = new Date(`${valor}T00:00:00Z`);

    return (
        !Number.isNaN(fecha.getTime()) &&
        fecha.toISOString().slice(0, 10) === valor
    );
}

function porcentaje(valor, total) {
    if (total <= 0) return 0;

    return Math.max(
        0,
        Math.min(100, (valor / total) * 100)
    );
}

// =====================================================
// 3. CREAR VISTA PRINCIPAL
// =====================================================

function crearVista() {

    $("#admin-contenido").innerHTML = `

        <section class="admin-card reportes-toolbar">

            <div>
                <h2>Estadísticas de ventas</h2>

                <p class="reportes-subtitle">
                    Análisis comercial de Essenzia.
                    Información consultada desde SQLite.
                </p>
            </div>

            <div class="reportes-filtros-fecha">

                <div class="reportes-campo-fecha">
                    <label for="reporte-desde">
                        Desde
                    </label>

                    <input
                        type="date"
                        id="reporte-desde"
                        class="admin-select"
                    >
                </div>

                <div class="reportes-campo-fecha">
                    <label for="reporte-hasta">
                        Hasta
                    </label>

                    <input
                        type="date"
                        id="reporte-hasta"
                        class="admin-select"
                    >
                </div>

                <button
                    type="button"
                    id="aplicar-reporte"
                    class="admin-button"
                >
                    Aplicar filtros
                </button>

                <button
                    type="button"
                    id="limpiar-reporte"
                    class="admin-button"
                >
                    Todo el historial
                </button>

                <button
                    type="button"
                    id="exportar-reporte"
                    class="admin-button"
                    disabled
                >
                    ↓ Exportar CSV
                </button>

            </div>

        </section>

        <div
            id="reportes-estado"
            class="reportes-estado"
            role="status"
            aria-live="polite"
        >
            Consultando información...
        </div>

        <div id="reportes-resultados" hidden>

            <div
                id="reportes-indicadores"
                class="kpi-grid"
            ></div>

            <div class="dashboard-grid">

                <section class="admin-card">
                    <h2>Evolución de ventas</h2>

                    <p class="reportes-subtitle">
                        Ingresos mensuales de pedidos aprobados.
                    </p>

                    <div id="grafico-ventas-reporte"></div>
                </section>

                <section class="admin-card">
                    <h2>Ventas por categoría</h2>

                    <p class="reportes-subtitle">
                        Distribución de ingresos por tipo de perfume.
                    </p>

                    <div id="grafico-categorias"></div>
                </section>

            </div>

            <div class="dashboard-grid">

                <section class="admin-card">
                    <h2>Productos más vendidos</h2>

                    <p class="reportes-subtitle">
                        Ranking según unidades vendidas.
                    </p>

                    <div id="ranking-productos"></div>
                </section>

                <section class="admin-card">
                    <h2>Estados de pago</h2>

                    <p class="reportes-subtitle">
                        Distribución de todos los pedidos del período.
                    </p>

                    <div id="reportes-estados-pago"></div>
                </section>

            </div>

            <section class="admin-card">

                <h2>Resumen mensual</h2>

                <p class="reportes-subtitle">
                    Detalle de ventas aprobadas por mes.
                </p>

                <div id="tabla-resumen-reporte"></div>

            </section>

            <p class="reportes-nota-final">
                Los ingresos consideran únicamente pedidos
                con pago aprobado. Las fechas corresponden
                a la creación de los pedidos según SQLite.
                Información del entorno de pruebas de Essenzia.
            </p>

        </div>

    `;
}

// =====================================================
// 4. MENSAJES DE ESTADO
// =====================================================

function mostrarEstado(mensaje, tipo = "info") {

    const elemento = $("#reportes-estado");

    if (!elemento) return;

    elemento.textContent = mensaje;

    elemento.className =
        `reportes-estado reportes-estado-${tipo}`;
}

function configurarCarga(estado) {

    cargando = estado;

    $("#aplicar-reporte").disabled = estado;
    $("#limpiar-reporte").disabled = estado;
    $("#reporte-desde").disabled = estado;
    $("#reporte-hasta").disabled = estado;

    $("#exportar-reporte").disabled =
        estado || !reporteActual;

    $("#aplicar-reporte").textContent = estado
        ? "Consultando..."
        : "Aplicar filtros";
}

// =====================================================
// 5. CONSULTAR API
// =====================================================

async function cargarReporte() {

    if (cargando) return;

    const desde = $("#reporte-desde").value;
    const hasta = $("#reporte-hasta").value;

    if (
        (desde && !hasta) ||
        (!desde && hasta)
    ) {
        mostrarEstado(
            "Debes seleccionar ambas fechas.",
            "error"
        );

        return;
    }

    if (
        desde &&
        hasta &&
        (!fechaValida(desde) || !fechaValida(hasta))
    ) {
        mostrarEstado(
            "El rango de fechas no es válido.",
            "error"
        );

        return;
    }

    if (desde && hasta && desde > hasta) {

        mostrarEstado(
            "La fecha inicial no puede superar la fecha final.",
            "error"
        );

        return;
    }

    reporteActual = null;

    configurarCarga(true);

    $("#reportes-resultados").hidden = true;

    mostrarEstado(
        "Consultando estadísticas desde SQLite..."
    );

    try {

        const url = new URL(
            `${API_URL}/api/admin/reportes`
        );

        if (desde && hasta) {

            url.searchParams.set("desde", desde);
            url.searchParams.set("hasta", hasta);

        }

        const respuesta = await fetch(url, {
            method: "GET",
            credentials: "include",
            cache: "no-store"
        });

        if (respuesta.status === 401) {
            throw new Error(
                "Tu sesión ha expirado. Inicia sesión nuevamente."
            );
        }

        if (respuesta.status === 403) {
            throw new Error(
                "No tienes permisos para consultar reportes."
            );
        }

        if (!respuesta.ok) {

            const error = await respuesta.json()
                .catch(() => ({}));

            throw new Error(
                error.error ||
                "No se pudo consultar el reporte."
            );
        }

        const datos = await respuesta.json();

        if (
            !datos.resumen ||
            datos.moneda !== "CLP" ||
            !Array.isArray(datos.evolucion) ||
            !Array.isArray(datos.categorias) ||
            !Array.isArray(datos.ranking) ||
            !Array.isArray(datos.estadosPago)
        ) {
            throw new Error(
                "La respuesta del servidor no es válida."
            );
        }

        reporteActual = datos;

        renderizarReporte();

        $("#reportes-resultados").hidden = false;

        const fechaActualizacion =
            new Date(datos.generadoEn);

        const fechaTexto =
            Number.isNaN(fechaActualizacion.getTime())
                ? ""
                : fechaActualizacion.toLocaleString("es-CL");

        mostrarEstado(
            "● Gestión conectada a SQLite." +
            (
                fechaTexto
                    ? ` Última actualización: ${fechaTexto}`
                    : ""
            ),
            "success"
        );

    } catch (error) {

        console.error(
            "Error consultando reportes:",
            error
        );

        reporteActual = null;

        $("#reportes-resultados").hidden = true;

        mostrarEstado(
            error.message ||
            "No se pudo cargar el reporte.",
            "error"
        );

    } finally {

        configurarCarga(false);

    }

}

// =====================================================
// 6. INDICADORES PRINCIPALES
// =====================================================

function renderIndicadores() {

    const resumen = reporteActual.resumen;

    $("#reportes-indicadores").innerHTML = `

        <article class="kpi-card">

            <small>Ingresos aprobados</small>

            <strong>
                ${CLP(resumen.ventas)}
            </strong>

            <span>
                Ventas del período en CLP
            </span>

        </article>

        <article class="kpi-card">

            <small>Pedidos aprobados</small>

            <strong>
                ${numero(resumen.pedidos)}
            </strong>

            <span>
                Compras con pago confirmado
            </span>

        </article>

        <article class="kpi-card">

            <small>Ticket promedio</small>

            <strong>
                ${CLP(resumen.ticketPromedio)}
            </strong>

            <span>
                Ingreso promedio por pedido
            </span>

        </article>

        <article class="kpi-card">

            <small>Unidades vendidas</small>

            <strong>
                ${numero(resumen.unidadesVendidas)}
            </strong>

            <span>
                Productos en pedidos aprobados
            </span>

        </article>

    `;

}

// =====================================================
// 7. EVOLUCIÓN MENSUAL DE VENTAS
// =====================================================

function renderGraficoVentas() {

    const datos = reporteActual.evolucion;

    const contenedor = $("#grafico-ventas-reporte");

    if (!datos.length) {

        contenedor.innerHTML = `
            <p class="reportes-vacio">
                No existen ventas aprobadas en este período.
            </p>
        `;

        return;
    }

    const maximo = Math.max(
        1,
        ...datos.map(registro => numero(registro.ventas))
    );

    const columnas = datos.map(registro => {

        const altura = porcentaje(
            numero(registro.ventas),
            maximo
        );

        return `

            <div class="reportes-chart-column">

                <div class="reportes-chart-value">
                    ${CLP(registro.ventas)}
                </div>

                <div class="reportes-chart-track">

                    <div
                        class="reportes-chart-bar"
                        style="height: ${altura}%"
                        title="${CLP(registro.ventas)}"
                    ></div>

                </div>

                <small>
                    ${escapar(formatearMes(registro.mes))}
                </small>

            </div>

        `;

    }).join("");

    contenedor.innerHTML = `

        <div class="reportes-total-periodo">

            <small>Total del período</small>

            <strong>
                ${CLP(reporteActual.resumen.ventas)}
            </strong>

        </div>

        <div class="reportes-chart">
            ${columnas}
        </div>

    `;

}

// =====================================================
// 8. VENTAS POR CATEGORÍA
// =====================================================

function renderCategorias() {

    const categorias = new Map([
        ["disenador", 0],
        ["arabe", 0],
        ["nicho", 0]
    ]);

    for (const registro of reporteActual.categorias) {

        const clave = String(
            registro.categoria || "sin_categoria"
        );

        categorias.set(
            clave,
            (categorias.get(clave) || 0) +
            numero(registro.ventas)
        );

    }

    const total = [...categorias.values()]
        .reduce((suma, valor) => suma + valor, 0);

    const contenido = [...categorias.entries()]
        .map(([categoria, ventas]) => {

            const avance = porcentaje(ventas, total);

            const nombre = Object.hasOwn(
                CATEGORIAS,
                categoria
            )
                ? CATEGORIAS[categoria]
                : categoria;

            const color = Object.hasOwn(
                COLORES,
                categoria
            )
                ? COLORES[categoria]
                : "#999999";

            return `

                <div class="reportes-category-item">

                    <div class="reportes-category-heading">

                        <span>

                            <i
                                class="reportes-category-dot"
                                style="background: ${color}"
                            ></i>

                            ${escapar(nombre)}

                        </span>

                        <strong>
                            ${CLP(ventas)}
                        </strong>

                    </div>

                    <div class="reportes-progress">

                        <div
                            class="reportes-progress-fill"
                            style="
                                width: ${avance}%;
                                background: ${color};
                            "
                        ></div>

                    </div>

                    <small>
                        ${avance.toFixed(1)}% de las ventas
                    </small>

                </div>

            `;

        }).join("");

    $("#grafico-categorias").innerHTML = `

        <div class="reportes-categories">
            ${contenido}
        </div>

    `;

}

// =====================================================
// 9. RANKING DE PRODUCTOS
// =====================================================

function renderRanking() {

    const ranking = reporteActual.ranking.slice(0, 10);

    const maximo = Math.max(
        1,
        ...ranking.map(producto =>
            numero(producto.unidades)
        )
    );

    const filas = ranking.map((producto, indice) => {

        const avance = porcentaje(
            numero(producto.unidades),
            maximo
        );

        return `

            <div class="reportes-ranking-row">

                <span class="reportes-ranking-position">
                    ${indice + 1}
                </span>

                <div class="reportes-ranking-product">

                    <strong>
                        ${escapar(producto.nombre)}
                    </strong>

                    <small>
                        ${escapar(producto.marca)}
                    </small>

                    <div class="reportes-progress">

                        <div
                            class="reportes-progress-fill"
                            style="
                                width: ${avance}%;
                                background: #d4af37;
                            "
                        ></div>

                    </div>

                </div>

                <div class="reportes-ranking-resultado">

                    <strong class="reportes-ranking-units">
                        ${numero(producto.unidades)} uds.
                    </strong>

                    <small>
                        ${CLP(producto.ventas)}
                    </small>

                </div>

            </div>

        `;

    }).join("");

    $("#ranking-productos").innerHTML = filas || `

        <p class="reportes-vacio">
            No hay productos vendidos en este período.
        </p>

    `;

}

// =====================================================
// 10. ESTADOS DE PAGO
// =====================================================

function renderEstadosPago() {

    const estados = reporteActual.estadosPago;

    const total = estados.reduce(
        (suma, registro) =>
            suma + numero(registro.cantidad),
        0
    );

    const filas = estados.map(registro => {

        const estado = String(registro.estado ?? "");

        const cantidad = numero(registro.cantidad);

        const avance = porcentaje(cantidad, total);

        const nombre = Object.hasOwn(ESTADOS, estado)
            ? ESTADOS[estado]
            : estado;

        const color = Object.hasOwn(
            COLORES_ESTADOS,
            estado
        )
            ? COLORES_ESTADOS[estado]
            : "#999999";

        return `

            <div class="reportes-category-item">

                <div class="reportes-category-heading">

                    <span>
                        ${escapar(nombre)}
                    </span>

                    <strong>
                        ${cantidad} (${avance.toFixed(1)}%)
                    </strong>

                </div>

                <div class="reportes-progress">

                    <div
                        class="reportes-progress-fill"
                        style="
                            width: ${avance}%;
                            background: ${color};
                        "
                    ></div>

                </div>

            </div>

        `;

    }).join("");

    $("#reportes-estados-pago").innerHTML = `

        <div class="reportes-total-periodo">

            <small>Total de pedidos</small>

            <strong>${total}</strong>

        </div>

        <div class="reportes-categories">

            ${filas || `
                <p class="reportes-vacio">
                    No existen pedidos en este período.
                </p>
            `}

        </div>

    `;

}

// =====================================================
// 11. TABLA DE RESUMEN MENSUAL
// =====================================================

function renderTablaResumen() {

    const datos = reporteActual.evolucion;

    const resumen = reporteActual.resumen;

    const filas = datos.map(registro => `

        <tr>

            <td>
                ${escapar(formatearMes(registro.mes))}
            </td>

            <td>
                ${numero(registro.pedidos)}
            </td>

            <td>
                ${CLP(registro.ventas)}
            </td>

            <td>
                ${CLP(registro.ticketPromedio)}
            </td>

        </tr>

    `).join("");

    $("#tabla-resumen-reporte").innerHTML = `

        <div class="table-wrap">

            <table class="admin-table">

                <thead>

                    <tr>
                        <th>Mes</th>
                        <th>Pedidos aprobados</th>
                        <th>Ingresos</th>
                        <th>Ticket promedio</th>
                    </tr>

                </thead>

                <tbody>

                    ${filas || `
                        <tr>
                            <td colspan="4">
                                No hay ventas en este período.
                            </td>
                        </tr>
                    `}

                </tbody>

                <tfoot>

                    <tr class="reportes-fila-total">

                        <td>
                            <strong>Total del período</strong>
                        </td>

                        <td>
                            <strong>
                                ${numero(resumen.pedidos)}
                            </strong>
                        </td>

                        <td>
                            <strong>
                                ${CLP(resumen.ventas)}
                            </strong>
                        </td>

                        <td>
                            <strong>
                                ${CLP(resumen.ticketPromedio)}
                            </strong>
                        </td>

                    </tr>

                </tfoot>

            </table>

        </div>

    `;

}

// =====================================================
// 12. EXPORTACIÓN CSV
// =====================================================

function escaparCSV(valor) {

    const texto = String(valor ?? "");

    const seguro = /^[\s]*[=+\-@]/.test(texto)
        ? "'" + texto
        : texto;

    return `"${seguro.replace(/"/g, '""')}"`;

}

function exportarCSV() {

    if (!reporteActual || cargando) return;

    const resumen = reporteActual.resumen;

    const periodo = reporteActual.periodo || {};

    const filas = [

        ["ESSENZIA - REPORTE COMERCIAL"],

        ["Entorno", "TEST"],

        [
            "Desde",
            periodo.desde || "Inicio del historial"
        ],

        [
            "Hasta",
            periodo.hasta || "Todo el historial"
        ],

        [],

        ["INDICADORES PRINCIPALES"],

        ["Ingresos CLP", numero(resumen.ventas)],

        ["Pedidos aprobados", numero(resumen.pedidos)],

        [
            "Ticket promedio CLP",
            numero(resumen.ticketPromedio)
        ],

        [
            "Unidades vendidas",
            numero(resumen.unidadesVendidas)
        ],

        [],

        ["RESUMEN MENSUAL"],

        [
            "Mes",
            "Pedidos aprobados",
            "Ingresos CLP",
            "Ticket promedio CLP"
        ]

    ];

    for (const registro of reporteActual.evolucion) {

        filas.push([
            formatearMes(registro.mes),
            numero(registro.pedidos),
            numero(registro.ventas),
            numero(registro.ticketPromedio)
        ]);

    }

    filas.push(
        [],
        ["VENTAS POR CATEGORIA"],
        ["Categoria", "Unidades", "Ingresos CLP"]
    );

    for (const registro of reporteActual.categorias) {

        const categoria = String(registro.categoria ?? "");

        filas.push([

            Object.hasOwn(CATEGORIAS, categoria)
                ? CATEGORIAS[categoria]
                : categoria,

            numero(registro.unidades),

            numero(registro.ventas)

        ]);

    }

    filas.push(
        [],
        ["PRODUCTOS MAS VENDIDOS"],
        [
            "ID",
            "Producto",
            "Marca",
            "Unidades",
            "Ingresos CLP"
        ]
    );

    for (const producto of reporteActual.ranking) {

        filas.push([
            producto.id,
            producto.nombre,
            producto.marca,
            numero(producto.unidades),
            numero(producto.ventas)
        ]);

    }

    filas.push(
        [],
        ["ESTADOS DE PAGO"],
        ["Estado", "Cantidad"]
    );

    for (const registro of reporteActual.estadosPago) {

        const estado = String(registro.estado ?? "");

        filas.push([

            Object.hasOwn(ESTADOS, estado)
                ? ESTADOS[estado]
                : estado,

            numero(registro.cantidad)

        ]);

    }

    const contenido = filas
        .map(fila => fila.map(escaparCSV).join(";"))
        .join("\r\n");

    const archivo = new Blob(
        ["\uFEFF" + contenido],
        {
            type: "text/csv;charset=utf-8;"
        }
    );

    const url = URL.createObjectURL(archivo);

    const enlace = document.createElement("a");

    const nombrePeriodo =
        periodo.desde && periodo.hasta
            ? `${periodo.desde}_${periodo.hasta}`
            : "historico";

    enlace.href = url;

    enlace.download =
        `essenzia-reporte-${nombrePeriodo}.csv`;

    document.body.appendChild(enlace);

    enlace.click();

    enlace.remove();

    setTimeout(() => {
        URL.revokeObjectURL(url);
    }, 1000);

}

// =====================================================
// 13. RENDERIZAR REPORTE COMPLETO
// =====================================================

function renderizarReporte() {

    if (!reporteActual) return;

    renderIndicadores();

    renderGraficoVentas();

    renderCategorias();

    renderRanking();

    renderEstadosPago();

    renderTablaResumen();

}

// =====================================================
// 14. CONFIGURAR EVENTOS
// =====================================================

function configurarEventos() {

    $("#aplicar-reporte").addEventListener(
        "click",
        cargarReporte
    );

    $("#limpiar-reporte").addEventListener(
        "click",
        () => {

            $("#reporte-desde").value = "";

            $("#reporte-hasta").value = "";

            cargarReporte();

        }
    );

    $("#exportar-reporte").addEventListener(
        "click",
        exportarCSV
    );

}

// =====================================================
// 15. INICIALIZACIÓN
// =====================================================

export function iniciarGestionReportes() {

    if (!$("#admin-contenido")) return;

    reporteActual = null;

    cargando = false;

    crearVista();

    configurarEventos();

    cargarReporte();

}
