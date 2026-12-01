/* =====================================================
   ESSENZIA - DASHBOARD ADMINISTRATIVO
   Archivo: frontend/js/admin/dashboard-admin.js
===================================================== */

// =====================================================
// 1. CONFIGURACIÓN
// =====================================================

const API_URL =
    window.location.port === "5500"
        ? `${window.location.protocol}//${window.location.hostname}:3000`
        : window.location.origin;

const formatoPrecio = new Intl.NumberFormat("es-CL", {
    style: "currency",
    currency: "CLP",
    maximumFractionDigits: 0
});

const formatoNumero = new Intl.NumberFormat("es-CL");

let cargando = false;

// =====================================================
// 2. FUNCIONES AUXILIARES
// =====================================================

function escaparHTML(valor) {

    return String(valor ?? "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#39;");
}

function precio(valor) {

    return formatoPrecio.format(
        Number(valor) || 0
    );
}

function numero(valor) {

    return formatoNumero.format(
        Number(valor) || 0
    );
}

function formatearFecha(valor) {

    if (!valor) {
        return "—";
    }

    const texto = String(valor);

    const fecha = new Date(
        /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/
            .test(texto)
            ? texto.replace(" ", "T") + "Z"
            : texto
    );

    if (Number.isNaN(fecha.getTime())) {
        return "—";
    }

    return fecha.toLocaleDateString("es-CL", {
        timeZone: "America/Santiago"
    });
}

function etiquetaEstado(estado) {

    const estados = {
        aprobado: "Aprobado",
        pendiente: "Pendiente",
        rechazado: "Rechazado",
        revision: "En revisión",
        cancelado: "Cancelado",
        preparando: "Preparando",
        enviado: "Enviado",
        entregado: "Entregado",
        pagado: "Pagado"
    };

    const clave = String(estado || "")
        .trim()
        .toLowerCase();

    return estados[clave] ||
        String(estado || "Sin estado");
}

function claseEstado(estado) {

    const clave = String(estado || "")
        .trim()
        .toLowerCase();

    if (
        [
            "aprobado",
            "preparando",
            "enviado",
            "entregado",
            "pagado"
        ].includes(clave)
    ) {
        return "aprobado";
    }

    if (
        ["pendiente", "revision"].includes(clave)
    ) {
        return "pendiente";
    }

    if (
        ["rechazado", "cancelado"].includes(clave)
    ) {
        return "rechazado";
    }

    return "";
}

function estadoHTML(estado) {

    return `
        <span class="status ${claseEstado(estado)}">
            ${escaparHTML(etiquetaEstado(estado))}
        </span>
    `;
}

// =====================================================
// 3. CONSULTAR API
// =====================================================

async function obtenerDashboard() {

    const respuesta = await fetch(
        `${API_URL}/api/admin/dashboard`,
        {
            credentials: "include",
            cache: "no-store"
        }
    );

    if (respuesta.status === 401) {

        window.location.replace(
            "../auth/login.html"
        );

        throw new Error(
            "Tu sesión ha expirado."
        );
    }

    if (respuesta.status === 403) {

        throw new Error(
            "No tienes permisos de administrador."
        );
    }

    if (!respuesta.ok) {

        throw new Error(
            "No se pudo consultar el Dashboard."
        );
    }

    return respuesta.json();
}

// =====================================================
// 4. TARJETAS DE INDICADORES
// =====================================================

function tarjetaIndicador(titulo, valor, detalle) {

    return `
        <article class="kpi-card dashboard-kpi">

            <small>
                ${escaparHTML(titulo)}
            </small>

            <strong>
                ${escaparHTML(valor)}
            </strong>

            <span>
                ${escaparHTML(detalle)}
            </span>

        </article>
    `;
}

function renderIndicadores(indicadores) {

    return `
        <section class="kpi-grid">

            ${tarjetaIndicador(
                "Ventas aprobadas",
                precio(indicadores.ventasAprobadas),
                "Total histórico en CLP"
            )}

            ${tarjetaIndicador(
                "Pedidos realizados",
                numero(indicadores.totalPedidos),
                `${numero(indicadores.pedidosAprobados)} aprobados`
            )}

            ${tarjetaIndicador(
                "Clientes registrados",
                numero(indicadores.clientesRegistrados),
                "Cuentas de clientes"
            )}

            ${tarjetaIndicador(
                "Productos activos",
                numero(indicadores.productosActivos),
                `${numero(indicadores.unidadesDisponibles)} unidades disponibles`
            )}

        </section>
    `;
}

// =====================================================
// 5. GRÁFICO DE VENTAS
// =====================================================

function renderGraficoVentas(ventas) {

    const maximo = Math.max(
        1,
        ...ventas.map(
            dia => Number(dia.total) || 0
        )
    );

    const total = ventas.reduce(
        (acumulado, dia) =>
            acumulado + Number(dia.total || 0),
        0
    );

    const columnas = ventas.map(dia => {

        const monto = Number(dia.total) || 0;

        const altura = Math.max(
            0,
            Math.min(100, monto / maximo * 100)
        );

        const fecha = String(dia.fecha);

        const etiqueta =
            `${fecha.slice(8, 10)}/${fecha.slice(5, 7)}`;

        return `
            <div class="dashboard-chart-column">

                <span class="dashboard-chart-value">
                    ${precio(monto)}
                </span>

                <div class="dashboard-chart-track">

                    <div
                        class="dashboard-chart-bar"
                        style="height: ${altura}%"
                        title="${escaparHTML(
                            `${precio(monto)} · ${dia.pedidos} pedidos`
                        )}"
                    ></div>

                </div>

                <small>
                    ${escaparHTML(etiqueta)}
                </small>

            </div>
        `;

    }).join("");

    return `
        <section class="admin-card">

            <div class="dashboard-card-heading">

                <div>

                    <h2>Evolución de ventas</h2>

                    <p>
                        Pedidos aprobados de los últimos 7 días.
                    </p>

                </div>

                <span class="dashboard-period">
                    Últimos 7 días
                </span>

            </div>

            <div class="dashboard-sales-total">

                <small>Total del período</small>

                <strong>${precio(total)}</strong>

            </div>

            <div class="dashboard-chart">
                ${columnas}
            </div>

            ${
                total === 0
                    ? `
                        <p class="dashboard-muted">
                            No hay ventas aprobadas en este período.
                        </p>
                    `
                    : ""
            }

        </section>
    `;
}

// =====================================================
// 6. ESTADOS DE PAGO
// =====================================================

function renderEstadosPago(estados, indicadores) {

    const total = Number(
        indicadores.totalPedidos
    ) || 0;

    const colores = {
        aprobado: "#287c57",
        pendiente: "#d4af37",
        rechazado: "#b54747",
        revision: "#c47f5a",
        cancelado: "#888888"
    };

    const filas = estados.map(item => {

        const cantidad = Number(
            item.cantidad
        ) || 0;

        const porcentaje = total > 0
            ? Math.max(
                0,
                Math.min(100, cantidad / total * 100)
            )
            : 0;

        const color =
            colores[item.estado] || "#888888";

        return `
            <div class="dashboard-payment-item">

                <div class="dashboard-payment-heading">

                    <span>
                        ${escaparHTML(
                            etiquetaEstado(item.estado)
                        )}
                    </span>

                    <strong>
                        ${numero(cantidad)}
                        (${porcentaje.toFixed(1)}%)
                    </strong>

                </div>

                <div class="dashboard-progress">

                    <div
                        class="dashboard-progress-fill"
                        style="
                            width: ${porcentaje}%;
                            background: ${color};
                        "
                    ></div>

                </div>

            </div>
        `;

    }).join("");

    return `
        <section class="admin-card">

            <div class="dashboard-card-heading">

                <div>

                    <h2>Estado de pagos</h2>

                    <p>Distribución histórica de pedidos.</p>

                </div>

            </div>

            <div class="dashboard-payment-list">

                ${
                    filas ||
                    `
                        <p class="empty-message">
                            No hay pedidos registrados.
                        </p>
                    `
                }

            </div>

            <div class="dashboard-ticket">

                <span>Ticket promedio aprobado</span>

                <strong>
                    ${precio(indicadores.ticketPromedio)}
                </strong>

            </div>

        </section>
    `;
}

// =====================================================
// 7. ÚLTIMOS PEDIDOS
// =====================================================

function renderUltimosPedidos(pedidos) {

    const filas = pedidos.map(pedido => `

        <tr>

            <td>
                <strong>#${numero(pedido.id)}</strong>
            </td>

            <td>
                ${escaparHTML(
                    pedido.cliente || "Sin nombre"
                )}
            </td>

            <td>
                ${formatearFecha(pedido.fecha)}
            </td>

            <td>
                <strong>
                    ${precio(pedido.total)}
                </strong>
            </td>

            <td>
                ${estadoHTML(pedido.estadoPago)}
            </td>

            <td>
                ${estadoHTML(pedido.preparacion)}
            </td>

        </tr>

    `).join("");

    return `
        <section class="admin-card dashboard-orders">

            <div class="dashboard-card-heading">

                <div>

                    <h2>Últimos pedidos</h2>

                    <p>
                        Actividad reciente de la tienda.
                    </p>

                </div>

                <a
                    href="./pedidos.html"
                    class="admin-button secondary"
                >
                    Ver todos →
                </a>

            </div>

            <div class="table-wrap">

                <table class="admin-table">

                    <thead>

                        <tr>
                            <th>Pedido</th>
                            <th>Cliente</th>
                            <th>Fecha</th>
                            <th>Total</th>
                            <th>Pago</th>
                            <th>Preparación</th>
                        </tr>

                    </thead>

                    <tbody>

                        ${
                            filas ||
                            `
                                <tr>
                                    <td colspan="6"
                                        class="empty-message">
                                        No hay pedidos registrados.
                                    </td>
                                </tr>
                            `
                        }

                    </tbody>

                </table>

            </div>

        </section>
    `;
}

// =====================================================
// 8. PRODUCTOS MÁS VENDIDOS
// =====================================================

function renderProductosMasVendidos(productos) {

    const filas = productos.map(
        (producto, indice) => `

        <div class="dashboard-ranking-row">

            <span class="dashboard-ranking-position">
                ${indice + 1}
            </span>

            <div class="dashboard-ranking-product">

                <strong>
                    ${escaparHTML(producto.nombre)}
                </strong>

                <small>
                    ${escaparHTML(producto.marca)}
                </small>

            </div>

            <div class="dashboard-ranking-result">

                <strong>
                    ${numero(producto.unidades)} ud.
                </strong>

                <small>
                    ${precio(producto.ingresos)}
                </small>

            </div>

        </div>
    `).join("");

    return `
        <section class="admin-card">

            <div class="dashboard-card-heading">

                <div>

                    <h2>Productos más vendidos</h2>

                    <p>
                        Ranking histórico de ventas aprobadas.
                    </p>

                </div>

            </div>

            ${
                filas ||
                `
                    <p class="empty-message">
                        Todavía no hay productos vendidos.
                    </p>
                `
            }

        </section>
    `;
}

// =====================================================
// 9. ALERTAS DE INVENTARIO
// =====================================================

function renderAlertasInventario(
    productos,
    indicadores
) {

    const filas = productos.map(producto => {

        const stock = Number(producto.stock);

        const agotado = stock <= 0;

        return `
            <div class="dashboard-inventory-row">

                <div>

                    <strong>
                        ${escaparHTML(producto.nombre)}
                    </strong>

                    <small>
                        ${escaparHTML(producto.marca)}
                    </small>

                </div>

                <span class="status ${
                    agotado ? "agotado" : "bajo"
                }">

                    ${
                        agotado
                            ? "Agotado"
                            : `${numero(stock)} unidades`
                    }

                </span>

            </div>
        `;

    }).join("");

    return `
        <section class="admin-card">

            <div class="dashboard-card-heading">

                <div>

                    <h2>Alertas de inventario</h2>

                    <p>
                        Productos que requieren atención.
                    </p>

                </div>

                <a
                    href="./inventario.html"
                    class="admin-button secondary"
                >
                    Inventario →
                </a>

            </div>

            <div class="dashboard-stock-summary">

                <div class="dashboard-stock-box exhausted">

                    <strong>
                        ${numero(
                            indicadores.productosAgotados
                        )}
                    </strong>

                    <span>Agotados</span>

                </div>

                <div class="dashboard-stock-box low">

                    <strong>
                        ${numero(
                            indicadores.productosStockBajo
                        )}
                    </strong>

                    <span>Stock bajo</span>

                </div>

            </div>

            ${
                filas ||
                `
                    <p class="empty-message">
                        No hay alertas de inventario.
                    </p>
                `
            }

        </section>
    `;
}

// =====================================================
// 10. CONSTRUIR DASHBOARD
// =====================================================

function renderDashboard(contenedor, datos) {

    const indicadores = datos.indicadores;

    const actualizado = new Date(
        datos.actualizadoEn
    ).toLocaleString("es-CL", {
        timeZone: "America/Santiago"
    });

    contenedor.innerHTML = `

        <div class="admin-heading">

            <div>

                <span class="admin-eyebrow">
                    Gestión de Essenzia
                </span>

                <h1>Dashboard</h1>

                <p>
                    Resumen comercial y operativo de la tienda.
                </p>

            </div>

            <div class="dashboard-heading-actions">

                <span class="demo-label">
                    Entorno TEST
                </span>

                <button
                    type="button"
                    class="admin-button secondary"
                    id="dashboard-refresh"
                >
                    ↻ Actualizar
                </button>

            </div>

        </div>

        <div class="pedidos-live-notice">

            <span class="pedidos-live-dot"></span>

            Gestión conectada a SQLite.
            Última actualización:
            ${escaparHTML(actualizado)}

        </div>

        ${renderIndicadores(indicadores)}

        <div class="dashboard-grid">

            ${renderGraficoVentas(
                datos.ventasSemanales
            )}

            ${renderEstadosPago(
                datos.estadosPago,
                indicadores
            )}

        </div>

        ${renderUltimosPedidos(
            datos.ultimosPedidos
        )}

        <div class="dashboard-grid dashboard-bottom-grid">

            ${renderProductosMasVendidos(
                datos.productosMasVendidos
            )}

            ${renderAlertasInventario(
                datos.alertasInventario,
                indicadores
            )}

        </div>

        <p class="dashboard-footer-note">

            Los ingresos consideran únicamente pedidos
            con pago aprobado. Los datos corresponden
            al entorno de pruebas de Essenzia.

        </p>

    `;

    contenedor
        .querySelector("#dashboard-refresh")
        .addEventListener("click", () => {

            cargarDashboard(contenedor);

        });
}

// =====================================================
// 11. CARGAR Y ACTUALIZAR
// =====================================================

async function cargarDashboard(contenedor) {

    if (cargando) {
        return;
    }

    cargando = true;

    const boton = contenedor.querySelector(
        "#dashboard-refresh"
    );

    if (boton) {

        boton.disabled = true;
        boton.textContent = "Actualizando...";

    } else {

        contenedor.innerHTML = `

            <div class="admin-heading">

                <div>

                    <span class="admin-eyebrow">
                        Gestión de Essenzia
                    </span>

                    <h1>Dashboard</h1>

                </div>

            </div>

            <section class="admin-card">

                <p class="empty-message">
                    Consultando información desde SQLite...
                </p>

            </section>

        `;
    }

    try {

        const datos = await obtenerDashboard();

        renderDashboard(
            contenedor,
            datos
        );

    } catch (error) {

        console.error(
            "Error cargando Dashboard:",
            error
        );

        contenedor.innerHTML = `

            <div class="admin-heading">

                <h1>Dashboard</h1>

            </div>

            <section class="admin-card">

                <h2>No se pudo cargar la información</h2>

                <p class="dashboard-muted">
                    ${escaparHTML(error.message)}
                </p>

                <button
                    type="button"
                    class="admin-button"
                    id="dashboard-retry"
                >
                    Reintentar
                </button>

            </section>

        `;

        contenedor
            .querySelector("#dashboard-retry")
            .addEventListener("click", () => {

                cargarDashboard(contenedor);

            });

    } finally {

        cargando = false;
    }
}

// =====================================================
// 12. INICIALIZACIÓN
// =====================================================

export function iniciarGestionDashboard() {

    const contenedor = document.querySelector(
        ".admin-content"
    );

    if (!contenedor) {

        console.error(
            "Dashboard: no existe .admin-content."
        );

        return;
    }

    cargarDashboard(contenedor);
}