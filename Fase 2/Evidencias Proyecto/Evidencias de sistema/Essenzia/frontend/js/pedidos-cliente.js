
/* =====================================================
   ESSENZIA - HISTORIAL DE PEDIDOS DEL CLIENTE
   Archivo: frontend/js/pedidos-cliente.js
===================================================== */

const API_URL =
    window.location.port === "5500"
        ? `${window.location.protocol}//${window.location.hostname}:3000`
        : window.location.origin;

const $ = selector => document.querySelector(selector);

const formatoPrecio = new Intl.NumberFormat("es-CL", {
    style: "currency",
    currency: "CLP",
    maximumFractionDigits: 0
});

let paginaActual = 1;
let totalPaginas = 1;
let solicitudActual = 0;

// =====================================================
// 1. UTILIDADES
// =====================================================

function escaparHTML(valor) {

    return String(valor ?? "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#39;");

}

function formatearPrecio(valor) {

    const precio = Number(valor);

    return Number.isFinite(precio)
        ? formatoPrecio.format(precio)
        : "No disponible";

}

function formatearFecha(valor) {

    if (!valor) return "No disponible";

    const coincidencia = String(valor).match(
        /^(\d{4})-(\d{2})-(\d{2})/
    );

    if (!coincidencia) return "No disponible";

    return `${coincidencia[3]}/${coincidencia[2]}/${coincidencia[1]}`;

}

function normalizarTexto(valor) {

    return String(valor || "")
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .toLowerCase()
        .trim();

}

// =====================================================
// 2. CONSULTAR API
// =====================================================

async function solicitarPedidos(ruta = "") {

    const respuesta = await fetch(
        `${API_URL}/api/mis-pedidos${ruta}`,
        {
            credentials: "include",
            cache: "no-store",
            headers: {
                Accept: "application/json"
            }
        }
    );

    if (respuesta.status === 401) {

        window.location.replace("../auth/login.html");

        throw new Error("Sesión expirada.");

    }

    const datos = await respuesta.json();

    if (!respuesta.ok) {

        throw new Error(
            datos.error || "No se pudieron consultar los pedidos."
        );

    }

    return datos;

}

// =====================================================
// 3. ESTADOS DE PAGO
// =====================================================

function obtenerEstadoPago(estado) {

    const estados = {

        aprobado: {
            texto: "Pago aprobado",
            clase: "estado-exitoso"
        },

        pendiente: {
            texto: "Pago pendiente",
            clase: "estado-pendiente"
        },

        rechazado: {
            texto: "Pago rechazado",
            clase: "estado-error"
        },

        revision: {
            texto: "Pago en revisión",
            clase: "estado-pendiente"
        },

        cancelado: {
            texto: "Pago cancelado",
            clase: "estado-error"
        },

        reembolsado: {
            texto: "Pago reembolsado",
            clase: "estado-neutro"
        }

    };

    return estados[normalizarTexto(estado)] || {

        texto: estado || "Estado no disponible",
        clase: "estado-neutro"

    };

}

// =====================================================
// 4. ESTADOS DE PREPARACIÓN
// =====================================================

function obtenerEstadoPreparacion(estado) {

    const estados = {

        pendiente: {
            texto: "Pendiente de preparación",
            clase: "estado-pendiente"
        },

        "en preparacion": {
            texto: "En preparación",
            clase: "estado-proceso"
        },

        preparado: {
            texto: "Pedido preparado",
            clase: "estado-proceso"
        },

        enviado: {
            texto: "Pedido enviado",
            clase: "estado-proceso"
        },

        entregado: {
            texto: "Pedido entregado",
            clase: "estado-exitoso"
        },

        cancelado: {
            texto: "Pedido cancelado",
            clase: "estado-error"
        }

    };

    return estados[normalizarTexto(estado)] || {

        texto: estado || "Estado no disponible",
        clase: "estado-neutro"

    };

}

// =====================================================
// 5. GENERAR ETIQUETA DE ESTADO
// =====================================================

function crearEtiqueta(estado) {

    return `
        <span class="pedido-estado ${estado.clase}">
            ${escaparHTML(estado.texto)}
        </span>
    `;

}

// =====================================================
// 6. ACTUALIZAR CONTADOR
// =====================================================

function actualizarContador(total) {

    const contador = $("#total-pedidos");

    if (contador) {

        contador.textContent = String(total);

    }

}

// =====================================================
// 7. CREAR TARJETA DE PEDIDO
// =====================================================

function crearTarjetaPedido(pedido) {

    const id = Number(pedido.id);

    if (!Number.isSafeInteger(id) || id <= 0) {
        return "";
    }

    const pago = obtenerEstadoPago(pedido.estadoPago);

    const preparacion = obtenerEstadoPreparacion(
        pedido.preparacion
    );

    return `

        <article class="pedido-card">

            <div class="pedido-card-header">

                <div>

                    <span class="pedido-label">
                        COMPRA ESSENZIA
                    </span>

                    <h3>Pedido #${id}</h3>

                    <span class="pedido-fecha">
                        ${formatearFecha(pedido.fecha)}
                    </span>

                </div>

                ${crearEtiqueta(pago)}

            </div>

            <div class="pedido-card-body">

                <div class="pedido-dato">

                    <span>Productos</span>

                    <strong>
                        ${escaparHTML(pedido.cantidadProductos)}
                    </strong>

                </div>

                <div class="pedido-dato">

                    <span>Total del pedido</span>

                    <strong class="pedido-total">
                        ${formatearPrecio(pedido.total)}
                    </strong>

                </div>

            </div>

            <div class="pedido-card-footer">

                ${crearEtiqueta(preparacion)}

                <button
                    type="button"
                    class="pedido-button"
                    data-ver-pedido="${id}"
                >
                    Ver detalle →
                </button>

            </div>

        </article>

    `;

}

// =====================================================
// 8. MOSTRAR ESTADO VACÍO
// =====================================================

function mostrarPedidosVacios() {

    const contenedor = $("#lista-pedidos");

    if (!contenedor) return;

    contenedor.innerHTML = `

        <div class="cuenta-vacio">

            <span>▣</span>

            <h3>Aún no tienes pedidos</h3>

            <p>
                Tus compras aparecerán aquí una vez
                que realices un pedido en Essenzia.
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

function mostrarErrorPedidos() {

    const contenedor = $("#lista-pedidos");

    if (!contenedor) return;

    contenedor.innerHTML = `

        <div class="cuenta-vacio">

            <span>!</span>

            <h3>No pudimos cargar tus pedidos</h3>

            <p>
                Comprueba tu conexión e inténtalo nuevamente.
            </p>

            <button
                type="button"
                class="pedido-button"
                id="reintentar-pedidos"
            >
                Reintentar
            </button>

        </div>

    `;

    $("#reintentar-pedidos")?.addEventListener(
        "click",
        () => cargarPedidos(paginaActual)
    );

}

// =====================================================
// 10. PAGINACIÓN
// =====================================================

function crearPaginacion() {

    if (totalPaginas <= 1) return "";

    return `

        <div class="pedidos-paginacion">

            <button
                type="button"
                id="pedidos-anterior"
                ${paginaActual <= 1 ? "disabled" : ""}
            >
                ← Anterior
            </button>

            <span>
                Página ${paginaActual} de ${totalPaginas}
            </span>

            <button
                type="button"
                id="pedidos-siguiente"
                ${paginaActual >= totalPaginas ? "disabled" : ""}
            >
                Siguiente →
            </button>

        </div>

    `;

}

function configurarPaginacion() {

    $("#pedidos-anterior")?.addEventListener(
        "click",
        () => cargarPedidos(paginaActual - 1)
    );

    $("#pedidos-siguiente")?.addEventListener(
        "click",
        () => cargarPedidos(paginaActual + 1)
    );

}

// =====================================================
// 11. MOSTRAR LISTADO
// =====================================================

function mostrarPedidos(pedidos) {

    const contenedor = $("#lista-pedidos");

    if (!contenedor) return;

    if (pedidos.length === 0) {

        mostrarPedidosVacios();

        return;

    }

    contenedor.innerHTML = `

        <div class="pedidos-lista">

            ${pedidos.map(crearTarjetaPedido).join("")}

        </div>

        ${crearPaginacion()}

    `;

    contenedor.querySelectorAll("[data-ver-pedido]")
        .forEach(boton => {

            boton.addEventListener("click", () => {

                mostrarDetallePedido(
                    Number(boton.dataset.verPedido)
                );

            });

        });

    configurarPaginacion();

}

// =====================================================
// 12. CARGAR PEDIDOS
// =====================================================

export async function cargarPedidos(pagina = 1) {

    if (!Number.isSafeInteger(pagina) || pagina < 1) {
        return;
    }

    const solicitud = ++solicitudActual;

    const contenedor = $("#lista-pedidos");

    if (!contenedor) return;

    contenedor.innerHTML = `

        <div class="cuenta-vacio">

            <span>▣</span>

            <h3>Cargando tus pedidos...</h3>

            <p>Consultando tu historial de compras.</p>

        </div>

    `;

    try {

        const datos = await solicitarPedidos(
            `?pagina=${pagina}&limite=20`
        );

        if (solicitud !== solicitudActual) return;

        if (!Array.isArray(datos.pedidos)) {

            throw new Error("Respuesta de pedidos inválida.");

        }

        paginaActual = Number(datos.pagina) || 1;

        totalPaginas = Number(datos.totalPaginas) || 1;

        actualizarContador(datos.total);

        mostrarPedidos(datos.pedidos);

    } catch (error) {

        if (solicitud !== solicitudActual) return;

        console.error("Error cargando pedidos:", error);

        actualizarContador("—");

        mostrarErrorPedidos();

    }

}

// =====================================================
// 13. GENERAR PRODUCTOS DEL PEDIDO
// =====================================================

function crearProductosPedido(productos) {

    if (!Array.isArray(productos) || productos.length === 0) {

        return "<p>No hay productos disponibles.</p>";

    }

    return productos.map(producto => `

        <div class="pedido-producto">

            <div>

                <span class="pedido-label">
                    ${escaparHTML(producto.marca)}
                </span>

                <h4>
                    ${escaparHTML(producto.nombre)}
                </h4>

                <small>
                    Cantidad: ${escaparHTML(producto.cantidad)}
                    · ${formatearPrecio(producto.precio)} c/u
                </small>

            </div>

            <strong>
                ${formatearPrecio(producto.subtotal)}
            </strong>

        </div>

    `).join("");

}

// =====================================================
// 14. GENERAR INFORMACIÓN DE DESPACHO
// =====================================================

function crearInformacionDespacho(pedido) {

    const ubicacion = [

        pedido.comuna,
        pedido.region

    ].filter(Boolean).join(", ");

    return `

        <div class="pedido-despacho">

            <h3>Información de despacho</h3>

            <div class="pedido-despacho-grid">

                <div>
                    <span>Destinatario</span>
                    <strong>
                        ${escaparHTML(pedido.cliente || "No registrado")}
                    </strong>
                </div>

                <div>
                    <span>Correo electrónico</span>
                    <strong>
                        ${escaparHTML(pedido.email || "No registrado")}
                    </strong>
                </div>

                <div>
                    <span>Teléfono</span>
                    <strong>
                        ${escaparHTML(pedido.telefono || "No registrado")}
                    </strong>
                </div>

                <div>
                    <span>Región y comuna</span>
                    <strong>
                        ${escaparHTML(ubicacion || "No registrada")}
                    </strong>
                </div>

                <div>
                    <span>Dirección</span>
                    <strong>
                        ${escaparHTML(pedido.direccion || "No registrada")}
                    </strong>
                </div>

                <div>
                    <span>Información adicional</span>
                    <strong>
                        ${escaparHTML(pedido.direccionAdicional || "Sin información adicional")}
                    </strong>
                </div>

            </div>

        </div>

    `;

}

// =====================================================
// 15. RENDERIZAR DETALLE
// =====================================================

function renderizarDetallePedido(pedido) {

    const contenedor = $("#lista-pedidos");

    if (!contenedor) return;

    const pago = obtenerEstadoPago(pedido.estadoPago);

    const preparacion = obtenerEstadoPreparacion(
        pedido.preparacion
    );

    contenedor.innerHTML = `

        <div class="pedido-detalle">

            <button
                type="button"
                class="pedido-volver"
                id="volver-pedidos"
            >
                ← Volver a mis pedidos
            </button>

            <div class="pedido-detalle-header">

                <div>

                    <span class="pedido-label">
                        DETALLE DE COMPRA
                    </span>

                    <h2>
                        Pedido #${escaparHTML(pedido.id)}
                    </h2>

                    <p>
                        Fecha: ${formatearFecha(pedido.fecha)}
                    </p>

                </div>

                <div class="pedido-estados">

                    ${crearEtiqueta(pago)}

                    ${crearEtiqueta(preparacion)}

                </div>

            </div>

            <div class="pedido-productos">

                <h3>Productos de tu compra</h3>

                ${crearProductosPedido(pedido.productos)}

                <div class="pedido-resumen-total">

                    <span>Total del pedido</span>

                    <strong>
                        ${formatearPrecio(pedido.total)}
                    </strong>

                </div>

            </div>

            ${crearInformacionDespacho(pedido)}

            <p class="pedido-nota">

                Referencia:
                ${escaparHTML(pedido.referencia || "No disponible")}

            </p>

        </div>

    `;

    $("#volver-pedidos")?.addEventListener(
        "click",
        () => cargarPedidos(paginaActual)
    );

}

// =====================================================
// 16. CONSULTAR DETALLE DEL PEDIDO
// =====================================================

async function mostrarDetallePedido(id) {

    if (!Number.isSafeInteger(id) || id <= 0) return;

    const contenedor = $("#lista-pedidos");

    if (!contenedor) return;

    const solicitud = ++solicitudActual;

    contenedor.innerHTML = `

        <div class="cuenta-vacio">

            <h3>Cargando pedido #${id}...</h3>

        </div>

    `;

    try {

        const datos = await solicitarPedidos(`/${id}`);

        if (solicitud !== solicitudActual) return;

        if (!datos.pedido || Number(datos.pedido.id) !== id) {

            throw new Error("Detalle de pedido inválido.");

        }

        renderizarDetallePedido(datos.pedido);

    } catch (error) {

        if (solicitud !== solicitudActual) return;

        console.error("Error consultando pedido:", error);

        contenedor.innerHTML = `

            <div class="cuenta-vacio">

                <h3>No pudimos consultar este pedido</h3>

                <button
                    type="button"
                    class="pedido-button"
                    id="volver-pedidos"
                >
                    Volver a mis pedidos
                </button>

            </div>

        `;

        $("#volver-pedidos")?.addEventListener(
            "click",
            () => cargarPedidos(paginaActual)
        );

    }

}
