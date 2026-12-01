/* =====================================================
   ESSENZIA - GESTIÓN REAL DE PEDIDOS
   Archivo: frontend/js/admin/pedidos-admin.js

   Funcionalidades:
   - Consultar pedidos desde SQLite
   - Clientes registrados e invitados
   - Indicadores administrativos
   - Búsqueda y filtros
   - Detalle de productos comprados
   - Información de despacho
   - Actualización de preparación
   - Historial persistente
===================================================== */

// =====================================================
// 1. CONFIGURACIÓN
// =====================================================

const API_URL = window.location.port === "5500"
    ? `${window.location.protocol}//${window.location.hostname}:3000`
    : window.location.origin;

const API_PEDIDOS = `${API_URL}/api/admin/pedidos`;

const $ = selector => document.querySelector(selector);

const CLP = numero => new Intl.NumberFormat("es-CL", {
    style: "currency",
    currency: "CLP",
    maximumFractionDigits: 0
}).format(numero);

const ESTADOS_PREPARACION = [
    "Pendiente",
    "Preparando",
    "Enviado",
    "Entregado"
];

let pedidos = [];
let pedidoActual = null;
let cargando = false;
let guardando = false;
let solicitudDetalle = 0;
let inicializado = false;
let errorCarga = "";

// =====================================================
// 2. FUNCIONES AUXILIARES
// =====================================================

function escapar(valor) {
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

function normalizarTexto(valor) {
    return String(valor ?? "")
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .toLowerCase()
        .trim();
}

function formatearFecha(valor) {
    if (!valor) return "Sin fecha";

    const texto = String(valor);

    const coincidencia = texto.match(
        /^(\d{4})-(\d{2})-(\d{2})/
    );

    if (!coincidencia) {
        return texto;
    }

    return `${coincidencia[3]}/${coincidencia[2]}/${coincidencia[1]}`;
}

function formatearFechaHora(valor) {
    if (!valor) return "Sin fecha";

    const fecha = formatearFecha(valor);

    const hora = String(valor).match(
        /[T ](\d{2}:\d{2})/
    );

    return hora
        ? `${fecha} · ${hora[1]}`
        : fecha;
}

function nombrePago(estado) {

    const nombres = {
        aprobado: "Aprobado",
        pendiente: "Pendiente",
        rechazado: "Rechazado",
        revision: "En revisión",
        cancelado: "Cancelado",
        reembolsado: "Reembolsado"
    };

    return nombres[normalizarTexto(estado)]
        || estado
        || "Desconocido";
}

function clasePago(estado) {

    switch (normalizarTexto(estado)) {

        case "aprobado":
            return "activo";

        case "rechazado":
        case "cancelado":
        case "reembolsado":
            return "agotado";

        default:
            return "bajo";
    }
}

function clasePreparacion(estado) {

    switch (normalizarTexto(estado)) {

        case "preparando":
        case "enviado":
        case "entregado":
            return "activo";

        default:
            return "bajo";
    }
}

function estadoHTML(estado, clase) {
    return `
        <span class="status ${clase}">
            ${escapar(estado)}
        </span>
    `;
}

function modalidadHTML(modalidad) {

    const clase = modalidad === "Registrado"
        ? "registrado"
        : "invitado";

    return `
        <span class="pedido-modalidad ${clase}">
            ${escapar(modalidad || "Sin cuenta asociada")}
        </span>
    `;
}

function obtenerSiguienteEstado(estado) {

    const indice = ESTADOS_PREPARACION.indexOf(estado);

    if (
        indice === -1 ||
        indice >= ESTADOS_PREPARACION.length - 1
    ) {
        return null;
    }

    return ESTADOS_PREPARACION[indice + 1];
}

// =====================================================
// 3. CONEXIÓN CON EL BACKEND
// =====================================================

async function solicitarAPI(ruta = "", opciones = {}) {

    const respuesta = await fetch(
        `${API_PEDIDOS}${ruta}`,
        {
            ...opciones,
            credentials: "include",
            cache: "no-store",
            headers: {
                Accept: "application/json",
                ...(opciones.headers || {})
            }
        }
    );

    const datos = await respuesta.json().catch(() => null);

    if (respuesta.status === 401) {
        throw new Error(
            "Tu sesión ha expirado. Inicia sesión nuevamente."
        );
    }

    if (respuesta.status === 403) {
        throw new Error(
            "No tienes autorización para realizar esta operación."
        );
    }

    if (!respuesta.ok) {
        throw new Error(
            datos?.error ||
            "No se pudo completar la operación."
        );
    }

    if (!datos) {
        throw new Error(
            "El servidor devolvió una respuesta inválida."
        );
    }

    return datos;
}

// =====================================================
// 4. NORMALIZAR PEDIDOS
// =====================================================

function normalizarPedido(pedido) {

    return {
        id: Number(pedido.id),

        referencia: pedido.referencia || "",

        orderId:
            pedido.orderId ??
            pedido.mercado_pago_order_id ??
            "",

        usuarioId:
            pedido.usuarioId ??
            pedido.usuario_id ??
            null,

        modalidad:
            pedido.modalidad ||
            "Sin cuenta asociada",

        cliente:
            pedido.cliente ??
            pedido.cliente_nombre ??
            "Sin nombre",

        email:
            pedido.email ??
            pedido.cliente_email ??
            "",

        telefono:
            pedido.telefono ??
            pedido.cliente_telefono ??
            "",

        region: pedido.region || "",

        comuna: pedido.comuna || "",

        direccion: pedido.direccion || "",

        direccionAdicional:
            pedido.direccionAdicional ??
            pedido.direccion_adicional ??
            "",

        total: Number(pedido.total),

        pago: normalizarTexto(
            pedido.estadoPago ??
            pedido.estado_pago ??
            pedido.pago
        ),

        preparacion:
            pedido.preparacion ??
            pedido.estado_preparacion ??
            "Pendiente",

        stockDescontado: Number(
            pedido.stockDescontado ??
            pedido.stock_descontado ??
            0
        ),

        fecha:
            pedido.fecha ??
            pedido.creado_en ??
            "",

        actualizadoEn:
            pedido.actualizadoEn ??
            pedido.actualizado_en ??
            "",

        cantidadProductos:
            Number(pedido.cantidadProductos ?? 0),

        productos: Array.isArray(pedido.productos)
            ? pedido.productos
            : [],

        historial: Array.isArray(pedido.historial)
            ? pedido.historial
            : []
    };
}

// =====================================================
// 5. CARGAR PEDIDOS REALES
// =====================================================

async function cargarPedidos() {

    if (cargando) return;

    cargando = true;
    errorCarga = "";

    const boton = $("#actualizar-pedidos");

    if (boton) {
        boton.disabled = true;
        boton.textContent = "Actualizando...";
    }

    renderIndicadores();
    renderTabla();

    try {

        const datos = await solicitarAPI();

        if (!Array.isArray(datos.pedidos)) {
            throw new Error(
                "El listado de pedidos no es válido."
            );
        }

        pedidos = datos.pedidos
            .map(normalizarPedido)
            .filter(pedido =>
                Number.isSafeInteger(pedido.id) &&
                pedido.id > 0 &&
                Number.isSafeInteger(pedido.total) &&
                pedido.total >= 0
            );

    } catch (error) {

        console.error(
            "Error cargando pedidos:",
            error
        );

        errorCarga = error.message;

    } finally {

        cargando = false;

        if (boton) {
            boton.disabled = false;
            boton.textContent = "↻ Actualizar";
        }

        renderIndicadores();
        renderTabla();
    }
}

// =====================================================
// 6. CREAR VISTA PRINCIPAL
// =====================================================

function crearVista() {

    $("#admin-contenido").innerHTML = `

        <div class="pedidos-live-notice">
            <span class="pedidos-live-dot"></span>
            Pedidos registrados en la base de datos
        </div>

        <div
            id="pedidos-indicadores"
            class="kpi-grid"
        ></div>

        <section class="admin-card">

            <div class="pedidos-toolbar-heading">

                <div>
                    <h2>Gestión de pedidos</h2>

                    <p>
                        Consulta compras y administra
                        su preparación y despacho.
                    </p>
                </div>

                <button
                    id="actualizar-pedidos"
                    type="button"
                    class="admin-button secondary"
                >
                    ↻ Actualizar
                </button>

            </div>

            <div class="table-toolbar">

                <input
                    id="buscar-pedido"
                    class="admin-search"
                    type="search"
                    placeholder="Buscar pedido o cliente..."
                    aria-label="Buscar pedidos"
                >

                <select
                    id="filtro-pago"
                    class="admin-select"
                    aria-label="Filtrar por pago"
                >
                    <option value="">Todos los pagos</option>
                    <option value="aprobado">Aprobados</option>
                    <option value="pendiente">Pendientes</option>
                    <option value="rechazado">Rechazados</option>
                    <option value="revision">En revisión</option>
                    <option value="cancelado">Cancelados</option>
                    <option value="reembolsado">Reembolsados</option>
                </select>

                <select
                    id="filtro-preparacion"
                    class="admin-select"
                    aria-label="Filtrar preparación"
                >
                    <option value="">Todos los envíos</option>
                    <option value="Pendiente">Pendientes</option>
                    <option value="Preparando">Preparando</option>
                    <option value="Enviado">Enviados</option>
                    <option value="Entregado">Entregados</option>
                </select>

                <select
                    id="filtro-modalidad"
                    class="admin-select"
                    aria-label="Filtrar tipo de cliente"
                >
                    <option value="">Todos los clientes</option>
                    <option value="Registrado">Registrados</option>
                    <option value="Invitado">Invitados</option>
                    <option value="Sin cuenta asociada">
                        Sin cuenta asociada
                    </option>
                </select>

            </div>

            <p
                id="contador-pedidos"
                class="admin-eyebrow"
                aria-live="polite"
            ></p>

            <div id="tabla-pedidos"></div>

        </section>
    `;

    crearModal();
}

// =====================================================
// 7. INDICADORES ADMINISTRATIVOS
// =====================================================

function renderIndicadores() {

    const contenedor = $("#pedidos-indicadores");

    if (!contenedor) return;

    const aprobados = pedidos.filter(
        pedido => pedido.pago === "aprobado"
    ).length;

    const pendientes = pedidos.filter(
        pedido => pedido.pago === "pendiente"
    ).length;

    const porPreparar = pedidos.filter(
        pedido =>
            pedido.pago === "aprobado" &&
            pedido.stockDescontado === 1 &&
            pedido.preparacion === "Pendiente"
    ).length;

    const mostrar = valor =>
        cargando || errorCarga ? "—" : valor;

    contenedor.innerHTML = `

        <article class="kpi-card">
            <small>Pedidos consultados</small>
            <strong>${mostrar(pedidos.length)}</strong>
            <span>Compras registradas</span>
        </article>

        <article class="kpi-card">
            <small>Pagos aprobados</small>
            <strong>${mostrar(aprobados)}</strong>
            <span>Pagos confirmados</span>
        </article>

        <article class="kpi-card">
            <small>Pagos pendientes</small>
            <strong>${mostrar(pendientes)}</strong>
            <span>Esperando confirmación</span>
        </article>

        <article class="kpi-card">
            <small>Por preparar</small>
            <strong>${mostrar(porPreparar)}</strong>
            <span>Listos para preparación</span>
        </article>
    `;
}

// =====================================================
// 8. FILTRAR PEDIDOS
// =====================================================

function obtenerPedidosFiltrados() {

    const busqueda = normalizarTexto(
        $("#buscar-pedido").value
    );

    const filtroPago = $("#filtro-pago").value;

    const filtroPreparacion =
        $("#filtro-preparacion").value;

    const filtroModalidad =
        $("#filtro-modalidad").value;

    return pedidos.filter(pedido => {

        const texto = normalizarTexto(`
            ${pedido.id}
            #${pedido.id}
            ${pedido.referencia}
            ${pedido.cliente}
            ${pedido.email}
            ${pedido.telefono}
            ${pedido.comuna}
            ${pedido.modalidad}
        `);

        return (
            texto.includes(busqueda) &&

            (
                !filtroPago ||
                pedido.pago === filtroPago
            ) &&

            (
                !filtroPreparacion ||
                pedido.preparacion === filtroPreparacion
            ) &&

            (
                !filtroModalidad ||
                pedido.modalidad === filtroModalidad
            )
        );
    });
}

// =====================================================
// 9. RENDERIZAR TABLA
// =====================================================

function renderTabla() {

    const contenedor = $("#tabla-pedidos");

    if (!contenedor) return;

    if (cargando) {

        $("#contador-pedidos").textContent =
            "Consultando pedidos";

        contenedor.innerHTML = `
            <div class="empty-message">
                Cargando pedidos desde la base de datos...
            </div>
        `;

        return;
    }

    if (errorCarga) {

        $("#contador-pedidos").textContent =
            "Error de conexión";

        contenedor.innerHTML = `
            <div class="pedido-warning" role="alert">

                <p>${escapar(errorCarga)}</p>

                <button
                    type="button"
                    class="admin-button secondary"
                    data-reintentar-pedidos
                >
                    Reintentar
                </button>

            </div>
        `;

        return;
    }

    const lista = obtenerPedidosFiltrados();

    $("#contador-pedidos").textContent =
        `${lista.length} de ${pedidos.length} pedidos consultados`;

    const filas = lista.map(pedido => `

        <tr>

            <td>
                <strong>#${pedido.id}</strong>
            </td>

            <td>
                ${escapar(formatearFecha(pedido.fecha))}
            </td>

            <td>
                <strong>${escapar(pedido.cliente)}</strong>

                <div class="pedido-email">
                    ${escapar(pedido.email)}
                </div>
            </td>

            <td>
                ${modalidadHTML(pedido.modalidad)}
            </td>

            <td>
                <strong>${CLP(pedido.total)}</strong>
            </td>

            <td>
                ${estadoHTML(
                    nombrePago(pedido.pago),
                    clasePago(pedido.pago)
                )}
            </td>

            <td>
                ${estadoHTML(
                    pedido.preparacion,
                    clasePreparacion(pedido.preparacion)
                )}
            </td>

            <td>
                <button
                    type="button"
                    class="product-action"
                    data-ver-pedido="${pedido.id}"
                >
                    Ver detalle
                </button>
            </td>

        </tr>

    `).join("");

    contenedor.innerHTML = `

        <div class="table-wrap">

            <table class="admin-table">

                <thead>
                    <tr>
                        <th>Pedido</th>
                        <th>Fecha</th>
                        <th>Cliente</th>
                        <th>Modalidad</th>
                        <th>Total</th>
                        <th>Pago</th>
                        <th>Preparación</th>
                        <th>Acciones</th>
                    </tr>
                </thead>

                <tbody>

                    ${filas || `
                        <tr>
                            <td colspan="8">
                                <div class="empty-message">
                                    No se encontraron pedidos.
                                </div>
                            </td>
                        </tr>
                    `}

                </tbody>

            </table>

        </div>
    `;
}

// =====================================================
// 10. CREAR MODAL DE DETALLE
// =====================================================

function crearModal() {

    if ($("#modal-pedido")) return;

    const modal = document.createElement("div");

    modal.id = "modal-pedido";
    modal.className = "product-modal";
    modal.hidden = true;

    modal.innerHTML = `

        <div
            class="product-modal-dialog pedido-dialog"
            role="dialog"
            aria-modal="true"
            aria-labelledby="titulo-modal-pedido"
        >

            <div class="product-modal-header">

                <h2 id="titulo-modal-pedido">
                    Detalle del pedido
                </h2>

                <button
                    id="cerrar-modal-pedido"
                    type="button"
                    class="product-close"
                    aria-label="Cerrar detalle"
                >
                    ×
                </button>

            </div>

            <div id="contenido-detalle-pedido"></div>

        </div>
    `;

    document.body.appendChild(modal);

    $("#cerrar-modal-pedido").addEventListener(
        "click",
        cerrarModal
    );

    modal.addEventListener("click", evento => {

        if (evento.target === modal) {
            cerrarModal();
        }
    });

    document.addEventListener("keydown", evento => {

        if (
            evento.key === "Escape" &&
            !modal.hidden
        ) {
            cerrarModal();
        }
    });

    $("#contenido-detalle-pedido").addEventListener(
        "click",
        evento => {

            const botonGuardar = evento.target.closest(
                "#guardar-preparacion"
            );

            if (botonGuardar) {
                guardarPreparacion();
                return;
            }

            const botonReintentar = evento.target.closest(
                "[data-reintentar-detalle]"
            );

            if (botonReintentar) {
                abrirDetalle(
                    Number(botonReintentar.dataset.reintentarDetalle)
                );
            }
        }
    );
}

// =====================================================
// 11. CONSULTAR DETALLE REAL
// =====================================================

async function abrirDetalle(id) {

    id = Number(id);

    if (
        !Number.isSafeInteger(id) ||
        id <= 0 ||
        guardando
    ) {
        return;
    }

    const solicitud = ++solicitudDetalle;

    pedidoActual = null;

    $("#titulo-modal-pedido").textContent =
        `Pedido #${id}`;

    $("#contenido-detalle-pedido").innerHTML = `
        <div class="empty-message">
            Consultando detalle del pedido...
        </div>
    `;

    $("#modal-pedido").hidden = false;

    $("#cerrar-modal-pedido").focus();

    try {

        const datos = await solicitarAPI(`/${id}`);

        if (solicitud !== solicitudDetalle) return;

        if (!datos.pedido) {
            throw new Error(
                "No se encontró el detalle del pedido."
            );
        }

        const pedido = normalizarPedido(datos.pedido);

        if (pedido.id !== id) {
            throw new Error(
                "El detalle recibido no corresponde al pedido."
            );
        }

        pedidoActual = pedido;

        renderDetalle(pedido);

    } catch (error) {

        if (solicitud !== solicitudDetalle) return;

        console.error(
            "Error consultando detalle:",
            error
        );

        $("#contenido-detalle-pedido").innerHTML = `
            <div class="pedido-warning" role="alert">

                <p>${escapar(error.message)}</p>

                <button
                    type="button"
                    class="admin-button secondary"
                    data-reintentar-detalle="${id}"
                >
                    Reintentar
                </button>

            </div>
        `;
    }
}

// =====================================================
// 12. PROGRESO DE PREPARACIÓN
// =====================================================

function renderProgreso(estadoActual) {

    const indiceActual =
        ESTADOS_PREPARACION.indexOf(estadoActual);

    return `

        <div class="pedido-progress">

            ${ESTADOS_PREPARACION.map((estado, indice) => {

                let clase = "";

                if (indice < indiceActual) {
                    clase = "completado";
                }

                if (indice === indiceActual) {
                    clase = "actual";
                }

                return `

                    <div class="pedido-progress-step ${clase}">

                        <span class="pedido-progress-circle">
                            ${indice < indiceActual
                                ? "✓"
                                : indice + 1}
                        </span>

                        <small>${escapar(estado)}</small>

                    </div>
                `;

            }).join("")}

        </div>
    `;
}

// =====================================================
// 13. RENDERIZAR DETALLE DEL PEDIDO
// =====================================================

function renderDetalle(pedido) {

    const filasProductos = pedido.productos.map(producto => `

        <tr>

            <td>
                <strong>${escapar(producto.nombre)}</strong>

                <div class="pedido-email">
                    ${escapar(producto.marca)}
                </div>
            </td>

            <td>${escapar(producto.cantidad)}</td>

            <td>${CLP(producto.precio)}</td>

            <td>
                ${CLP(
                    Number(producto.precio) *
                    Number(producto.cantidad)
                )}
            </td>

        </tr>

    `).join("");

    const historial = pedido.historial.map(movimiento => `

        <div class="pedido-history-item">

            <small>
                ${escapar(formatearFechaHora(movimiento.fecha))}
            </small>

            <p>${escapar(movimiento.descripcion)}</p>

        </div>

    `).join("");

    const puedePreparar =
        pedido.pago === "aprobado" &&
        pedido.stockDescontado === 1;

    const siguienteEstado = obtenerSiguienteEstado(
        pedido.preparacion
    );

    $("#contenido-detalle-pedido").innerHTML = `

        <div class="pedido-info-grid">

            <div>
                <small>Cliente</small>
                <strong>${escapar(pedido.cliente)}</strong>
                <span>${escapar(pedido.email || "Sin correo")}</span>
            </div>

            <div>
                <small>Modalidad de compra</small>
                ${modalidadHTML(pedido.modalidad)}
            </div>

            <div>
                <small>Fecha del pedido</small>

                <strong>
                    ${escapar(formatearFechaHora(pedido.fecha))}
                </strong>
            </div>

            <div>
                <small>Estado del pago</small>

                ${estadoHTML(
                    nombrePago(pedido.pago),
                    clasePago(pedido.pago)
                )}
            </div>

            <div>
                <small>Estado de preparación</small>

                ${estadoHTML(
                    pedido.preparacion,
                    clasePreparacion(pedido.preparacion)
                )}
            </div>

            <div>
                <small>Inventario</small>

                ${estadoHTML(
                    pedido.stockDescontado === 1
                        ? "Descontado"
                        : "Sin descontar",

                    pedido.stockDescontado === 1
                        ? "activo"
                        : "bajo"
                )}
            </div>

        </div>

        <h3 class="pedido-section-title">
            Productos comprados
        </h3>

        <div class="table-wrap">

            <table class="admin-table">

                <thead>
                    <tr>
                        <th>Producto</th>
                        <th>Cantidad</th>
                        <th>Precio</th>
                        <th>Subtotal</th>
                    </tr>
                </thead>

                <tbody>

                    ${filasProductos || `
                        <tr>
                            <td colspan="4">
                                No hay productos registrados.
                            </td>
                        </tr>
                    `}

                </tbody>

            </table>

        </div>

        <div class="pedido-total">

            <span>Total del pedido</span>

            <strong>${CLP(pedido.total)}</strong>

        </div>

        <h3 class="pedido-section-title">
            Información de despacho
        </h3>

        <div class="pedido-info-grid">

            <div>
                <small>Destinatario</small>
                <strong>${escapar(pedido.cliente)}</strong>
            </div>

            <div>
                <small>Teléfono</small>

                <strong>
                    ${escapar(pedido.telefono || "Sin información")}
                </strong>
            </div>

            <div>
                <small>Región</small>

                <strong>
                    ${escapar(pedido.region || "Sin información")}
                </strong>
            </div>

            <div>
                <small>Comuna</small>

                <strong>
                    ${escapar(pedido.comuna || "Sin información")}
                </strong>
            </div>

            <div>
                <small>Dirección</small>

                <strong>
                    ${escapar(pedido.direccion || "Sin información")}
                </strong>
            </div>

            <div>
                <small>Información adicional</small>

                <strong>
                    ${escapar(
                        pedido.direccionAdicional ||
                        "Sin información adicional"
                    )}
                </strong>
            </div>

        </div>

        <h3 class="pedido-section-title">
            Gestión de preparación
        </h3>

        ${renderProgreso(pedido.preparacion)}

        ${
            !puedePreparar

                ? `
                    <p class="pedido-warning">
                        No se puede gestionar la preparación
                        mientras el pago y el inventario
                        no estén confirmados.
                    </p>
                `

                : pedido.preparacion === "Entregado"

                    ? `
                        <div class="pedido-success">
                            ✓ Este pedido ha sido entregado.
                        </div>
                    `

                    : siguienteEstado

                        ? `

                            <div class="pedido-preparacion">

                                <select
                                    id="nuevo-estado-preparacion"
                                    class="admin-select"
                                    aria-label="Nuevo estado de preparación"
                                >

                                    <option value="${escapar(pedido.preparacion)}">
                                        ${escapar(pedido.preparacion)}
                                        (actual)
                                    </option>

                                    <option
                                        value="${escapar(siguienteEstado)}"
                                        selected
                                    >
                                        ${escapar(siguienteEstado)}
                                    </option>

                                </select>

                                <button
                                    type="button"
                                    class="admin-button"
                                    id="guardar-preparacion"
                                    data-pedido="${pedido.id}"
                                >
                                    Guardar estado
                                </button>

                            </div>

                            <p class="inventory-help">
                                Los cambios se guardan en SQLite
                                y estarán disponibles en la cuenta
                                del cliente cuando corresponda.
                            </p>

                        `

                        : `
                            <p class="pedido-warning">
                                El estado actual requiere revisión.
                            </p>
                        `
        }

        <div
            id="feedback-preparacion"
            class="pedido-feedback"
            role="status"
            aria-live="polite"
        ></div>

        <h3 class="pedido-section-title">
            Historial del pedido
        </h3>

        <div class="pedido-history">

            ${historial || `
                <p class="inventory-help">
                    No hay movimientos registrados.
                </p>
            `}

        </div>

        <h3 class="pedido-section-title">
            Información de la transacción
        </h3>

        <div class="pedido-info-grid">

            <div>
                <small>Referencia Essenzia</small>

                <strong class="pedido-reference">
                    ${escapar(pedido.referencia || "Sin referencia")}
                </strong>
            </div>

            <div>
                <small>Orden Mercado Pago</small>

                <strong class="pedido-reference">
                    ${escapar(pedido.orderId || "Sin orden asociada")}
                </strong>
            </div>

            <div>
                <small>Última actualización</small>

                <strong>
                    ${escapar(
                        formatearFechaHora(pedido.actualizadoEn)
                    )}
                </strong>
            </div>

        </div>

        <p class="inventory-help">
            La preparación del pedido no modifica el estado
            del pago ni vuelve a descontar inventario.
        </p>
    `;
}

// =====================================================
// 14. MENSAJES DE PREPARACIÓN
// =====================================================

function mostrarFeedback(mensaje, error = false) {

    const contenedor = $("#feedback-preparacion");

    if (!contenedor) return;

    contenedor.textContent = mensaje;

    contenedor.className = error
        ? "pedido-feedback error"
        : "pedido-feedback success";
}

// =====================================================
// 15. GUARDAR PREPARACIÓN EN SQLITE
// =====================================================

async function guardarPreparacion() {

    if (guardando || !pedidoActual) return;

    const boton = $("#guardar-preparacion");

    const selector = $("#nuevo-estado-preparacion");

    if (!boton || !selector) return;

    const id = pedidoActual.id;

    const nuevoEstado = selector.value;

    const siguienteEstado = obtenerSiguienteEstado(
        pedidoActual.preparacion
    );

    if (
        pedidoActual.pago !== "aprobado" ||
        pedidoActual.stockDescontado !== 1
    ) {
        mostrarFeedback(
            "El pago y el inventario deben estar confirmados.",
            true
        );

        return;
    }

    if (nuevoEstado === pedidoActual.preparacion) {

        mostrarFeedback(
            "El pedido ya tiene este estado."
        );

        return;
    }

    if (nuevoEstado !== siguienteEstado) {

        mostrarFeedback(
            "Debes avanzar al siguiente estado.",
            true
        );

        return;
    }

    const confirmado = window.confirm(
        `¿Confirmas cambiar el pedido #${id} ` +
        `de "${pedidoActual.preparacion}" ` +
        `a "${nuevoEstado}"?\n\n` +
        "Este cambio no se puede revertir desde el panel."
    );

    if (!confirmado) return;

    guardando = true;

    boton.disabled = true;
    selector.disabled = true;

    boton.textContent = "Guardando...";

    $("#cerrar-modal-pedido").disabled = true;

    mostrarFeedback("Guardando estado...");

    let cambioConfirmado = false;

    try {

        await solicitarAPI(
            `/${id}/preparacion`,
            {
                method: "PATCH",

                headers: {
                    "Content-Type": "application/json"
                },

                body: JSON.stringify({
                    preparacion: nuevoEstado
                })
            }
        );

        cambioConfirmado = true;

        await cargarPedidos();

    } catch (error) {

        console.error(
            "Error guardando preparación:",
            error
        );

        mostrarFeedback(
            error.message +
            " Actualiza el pedido antes de reintentar.",
            true
        );

    } finally {

        guardando = false;

        boton.disabled = false;
        selector.disabled = false;

        boton.textContent = "Guardar estado";

        $("#cerrar-modal-pedido").disabled = false;
    }

    if (cambioConfirmado) {

        await abrirDetalle(id);

        if (pedidoActual?.id === id) {

            mostrarFeedback(
                "Estado de preparación actualizado correctamente."
            );
        }
    }
}

// =====================================================
// 16. CERRAR MODAL
// =====================================================

function cerrarModal() {

    if (guardando) return;

    solicitudDetalle++;

    pedidoActual = null;

    $("#modal-pedido").hidden = true;

    $("#contenido-detalle-pedido").innerHTML = "";
}

// =====================================================
// 17. CONFIGURAR EVENTOS
// =====================================================

function configurarEventos() {

    $("#buscar-pedido").addEventListener(
        "input",
        renderTabla
    );

    $("#filtro-pago").addEventListener(
        "change",
        renderTabla
    );

    $("#filtro-preparacion").addEventListener(
        "change",
        renderTabla
    );

    $("#filtro-modalidad").addEventListener(
        "change",
        renderTabla
    );

    $("#actualizar-pedidos").addEventListener(
        "click",
        cargarPedidos
    );

    $("#tabla-pedidos").addEventListener(
        "click",
        evento => {

            const boton = evento.target.closest(
                "[data-ver-pedido]"
            );

            if (boton) {

                abrirDetalle(
                    Number(boton.dataset.verPedido)
                );

                return;
            }

            const reintentar = evento.target.closest(
                "[data-reintentar-pedidos]"
            );

            if (reintentar) {
                cargarPedidos();
            }
        }
    );
}

// =====================================================
// 18. INICIALIZACIÓN
// =====================================================

export async function iniciarGestionPedidos() {

    if (
        inicializado ||
        !$("#admin-contenido")
    ) {
        return;
    }

    inicializado = true;

    crearVista();

    configurarEventos();

    await cargarPedidos();
}