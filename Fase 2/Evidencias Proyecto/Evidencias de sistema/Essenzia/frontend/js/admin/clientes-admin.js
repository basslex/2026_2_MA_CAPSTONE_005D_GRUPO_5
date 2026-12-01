/* =====================================================
   ESSENZIA - GESTIÓN DE CLIENTES
   frontend/js/admin/clientes-admin.js

   Conexión real con SQLite mediante API REST.
===================================================== */

const $ = selector => document.querySelector(selector);

const API_URL =
    window.location.port === "5500"
        ? `${window.location.protocol}//${window.location.hostname}:3000`
        : window.location.origin;

const API_CLIENTES = `${API_URL}/api/admin/clientes`;

let clientes = [];
let indicadores = null;
let cargando = false;
let errorCarga = false;

// =====================================================
// 1. UTILIDADES
// =====================================================

const CLP = numero => new Intl.NumberFormat("es-CL", {
    style: "currency",
    currency: "CLP",
    maximumFractionDigits: 0
}).format(Number(numero) || 0);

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

function normalizar(valor) {

    return String(valor ?? "")
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .toLowerCase()
        .trim();
}

function formatearFecha(fecha) {

    if (!fecha) return "Sin pedidos";

    const coincidencia = String(fecha).match(
        /^(\d{4})-(\d{2})-(\d{2})/
    );

    if (!coincidencia) return "No disponible";

    const [, anio, mes, dia] = coincidencia;

    return `${dia}/${mes}/${anio}`;
}

function estadoHTML(estado) {

    const estados = {
        activo: ["Activo", "activo"],
        inactivo: ["Inactivo", "agotado"],
        aprobado: ["Aprobado", "activo"],
        pendiente: ["Pendiente", "bajo"],
        rechazado: ["Rechazado", "agotado"],
        revision: ["En revisión", "bajo"],
        registrado: ["Registrado", "activo"],
        invitado: ["Invitado", "bajo"],
        preparando: ["Preparando", "activo"],
        enviado: ["Enviado", "activo"],
        entregado: ["Entregado", "activo"]
    };

    const [texto, clase] =
        estados[normalizar(estado)] ||
        [estado || "No disponible", "bajo"];

    return `
        <span class="status ${clase}">
            ${escapar(texto)}
        </span>
    `;
}

// =====================================================
// 2. CONSULTAR API
// =====================================================

async function cargarClientes() {

    if (cargando) return;

    cargando = true;
    errorCarga = false;

    const boton = $("#actualizar-clientes");

    boton.disabled = true;
    boton.textContent = "Consultando...";

    $("#tabla-clientes").innerHTML = `
        <p class="empty-message">
            Consultando clientes registrados...
        </p>
    `;

    try {

        const respuesta = await fetch(API_CLIENTES, {
            method: "GET",
            credentials: "include",
            cache: "no-store"
        });

        if (respuesta.status === 401) {

            window.location.replace(
                "../auth/login.html"
            );

            return;
        }

        if (respuesta.status === 403) {

            throw new Error(
                "No tienes permisos administrativos."
            );
        }

        if (!respuesta.ok) {

            throw new Error(
                `Error HTTP ${respuesta.status}`
            );
        }

        const datos = await respuesta.json();

        if (
            !Array.isArray(datos.clientes) ||
            !datos.indicadores
        ) {
            throw new Error(
                "Respuesta de clientes inválida."
            );
        }

        clientes = datos.clientes;
        indicadores = datos.indicadores;

    } catch (error) {

        console.error(
            "Error cargando clientes:",
            error
        );

        clientes = [];
        indicadores = null;
        errorCarga = true;

    } finally {

        cargando = false;

        boton.disabled = false;
        boton.textContent = "↻ Actualizar";

        renderIndicadores();
        renderTabla();
    }
}

// =====================================================
// 3. CREAR VISTA
// =====================================================

function crearVista() {

    $("#admin-contenido").innerHTML = `

        <div class="admin-notice">
            Consulta clientes y compras desde SQLite.
        </div>

        <div
            id="clientes-indicadores"
            class="kpi-grid"
        ></div>

        <section class="admin-card">

            <div class="table-toolbar">

                <div>
                    <h2>Gestión de clientes</h2>

                    <p class="inventory-help">
                        Consulta cuentas, clientes invitados
                        e historial de compras.
                    </p>
                </div>

                <button
                    id="actualizar-clientes"
                    type="button"
                    class="product-action"
                >
                    ↻ Actualizar
                </button>

            </div>

            <div class="table-toolbar">

                <input
                    id="buscar-cliente"
                    class="admin-search"
                    type="search"
                    placeholder="Buscar nombre o correo..."
                    aria-label="Buscar clientes"
                >

                <select
                    id="filtro-modalidad"
                    class="admin-select"
                    aria-label="Modalidad del cliente"
                >
                    <option value="">
                        Todas las modalidades
                    </option>

                    <option value="Registrado">
                        Registrados
                    </option>

                    <option value="Invitado">
                        Invitados
                    </option>
                </select>

                <select
                    id="filtro-cliente"
                    class="admin-select"
                    aria-label="Filtrar compras"
                >
                    <option value="">
                        Todos los clientes
                    </option>

                    <option value="con-compras">
                        Con compras aprobadas
                    </option>

                    <option value="sin-compras">
                        Sin compras aprobadas
                    </option>
                </select>

            </div>

            <p
                id="contador-clientes"
                class="admin-eyebrow"
            ></p>

            <div id="tabla-clientes"></div>

        </section>
    `;

    crearModal();
}

// =====================================================
// 4. INDICADORES
// =====================================================

function tarjetaKPI(titulo, valor, descripcion) {

    return `
        <article class="kpi-card">

            <small>${escapar(titulo)}</small>

            <strong>${escapar(valor)}</strong>

            <span>${escapar(descripcion)}</span>

        </article>
    `;
}

function renderIndicadores() {

    $("#clientes-indicadores").innerHTML = `

        ${tarjetaKPI(
            "Clientes registrados",
            indicadores?.registrados ?? "—",
            "Cuentas de clientes"
        )}

        ${tarjetaKPI(
            "Registrados con compras",
            indicadores?.conCompras ?? "—",
            "Con pagos aprobados"
        )}

        ${tarjetaKPI(
            "Clientes invitados",
            indicadores?.invitados ?? "—",
            "Contactos sin cuenta asociada"
        )}

        ${tarjetaKPI(
            "Ventas asociadas",
            indicadores
                ? CLP(indicadores.ventasAprobadas)
                : "—",
            "Pedidos con pago aprobado"
        )}
    `;
}

// =====================================================
// 5. FILTRAR Y MOSTRAR CLIENTES
// =====================================================

function renderTabla() {

    if (cargando) return;

    if (errorCarga) {

        $("#contador-clientes").textContent = "";

        $("#tabla-clientes").innerHTML = `
            <p class="empty-message">
                No se pudieron consultar los clientes.
                Comprueba el servidor y presiona Actualizar.
            </p>
        `;

        return;
    }

    const busqueda = normalizar(
        $("#buscar-cliente").value
    );

    const modalidad = $("#filtro-modalidad").value;

    const filtro = $("#filtro-cliente").value;

    const lista = clientes.filter(cliente => {

        const texto = normalizar(`
            ${cliente.nombre}
            ${cliente.email}
            ${cliente.telefono}
        `);

        const tieneCompras =
            cliente.pedidosAprobados > 0;

        const coincideBusqueda =
            texto.includes(busqueda);

        const coincideModalidad =
            !modalidad ||
            cliente.modalidad === modalidad;

        const coincideCompras =
            !filtro ||
            (
                filtro === "con-compras" &&
                tieneCompras
            ) ||
            (
                filtro === "sin-compras" &&
                !tieneCompras
            );

        return (
            coincideBusqueda &&
            coincideModalidad &&
            coincideCompras
        );
    });

    $("#contador-clientes").textContent =
        `${lista.length} de ${clientes.length} clientes`;

    const filas = lista.map(cliente => `

        <tr>

            <td>
                ${cliente.usuarioId
                    ? `#${escapar(cliente.usuarioId)}`
                    : "—"}
            </td>

            <td>
                <strong>
                    ${escapar(cliente.nombre)}
                </strong>
            </td>

            <td>
                ${escapar(cliente.email || "Sin correo")}
            </td>

            <td>
                ${estadoHTML(cliente.modalidad)}
            </td>

            <td>
                ${escapar(cliente.cantidadPedidos)}
            </td>

            <td>
                <strong>
                    ${CLP(cliente.totalGastado)}
                </strong>
            </td>

            <td>
                ${formatearFecha(cliente.ultimaCompra)}
            </td>

            <td>

                <button
                    type="button"
                    class="product-action"
                    data-ver-cliente="${escapar(cliente.id)}"
                >
                    Ver perfil
                </button>

            </td>

        </tr>

    `).join("");

    $("#tabla-clientes").innerHTML = `

        <div class="table-wrap">

            <table class="admin-table">

                <thead>

                    <tr>
                        <th>ID</th>
                        <th>Cliente</th>
                        <th>Correo</th>
                        <th>Modalidad</th>
                        <th>Pedidos</th>
                        <th>Total gastado</th>
                        <th>Último pedido</th>
                        <th>Acciones</th>
                    </tr>

                </thead>

                <tbody>

                    ${filas || `
                        <tr>
                            <td colspan="8">
                                No se encontraron clientes.
                            </td>
                        </tr>
                    `}

                </tbody>

            </table>

        </div>
    `;
}

// =====================================================
// 6. MODAL DEL CLIENTE
// =====================================================

function crearModal() {

    if ($("#modal-cliente")) return;

    const modal = document.createElement("div");

    modal.id = "modal-cliente";
    modal.className = "product-modal";
    modal.hidden = true;

    modal.innerHTML = `

        <div
            class="product-modal-dialog cliente-dialog"
            role="dialog"
            aria-modal="true"
            aria-labelledby="titulo-modal-cliente"
        >

            <div class="product-modal-header">

                <h2 id="titulo-modal-cliente">
                    Perfil del cliente
                </h2>

                <button
                    id="cerrar-modal-cliente"
                    type="button"
                    class="product-close"
                    aria-label="Cerrar perfil"
                >
                    ×
                </button>

            </div>

            <div id="contenido-perfil-cliente"></div>

        </div>
    `;

    document.body.appendChild(modal);

    $("#cerrar-modal-cliente").addEventListener(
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
}

// =====================================================
// 7. MOSTRAR PERFIL E HISTORIAL
// =====================================================

function abrirPerfil(id) {

    const cliente = clientes.find(
        cliente => cliente.id === id
    );

    if (!cliente) return;

    $("#titulo-modal-cliente").textContent =
        cliente.nombre;

    const filasPedidos = cliente.pedidos.map(
        pedido => `

            <tr>

                <td>
                    <strong>
                        #${escapar(pedido.id)}
                    </strong>
                </td>

                <td>
                    ${formatearFecha(pedido.fecha)}
                </td>

                <td>
                    ${CLP(pedido.total)}
                </td>

                <td>
                    ${estadoHTML(pedido.estadoPago)}
                </td>

                <td>
                    ${estadoHTML(pedido.preparacion)}
                </td>

            </tr>

        `
    ).join("");

    $("#contenido-perfil-cliente").innerHTML = `

        <div class="cliente-profile-header">

            <div class="cliente-avatar">

                ${escapar(
                    String(cliente.nombre || "C")
                        .charAt(0)
                        .toUpperCase()
                )}

            </div>

            <div>

                <h3>${escapar(cliente.nombre)}</h3>

                <p>
                    ${escapar(
                        cliente.email || "Sin correo"
                    )}
                </p>

                ${estadoHTML(cliente.modalidad)}

            </div>

        </div>

        <div class="cliente-info-grid">

            <div>

                <small>Identificador</small>

                <strong>
                    ${cliente.usuarioId
                        ? `#${escapar(cliente.usuarioId)}`
                        : "Sin cuenta"}
                </strong>

            </div>

            <div>

                <small>Teléfono de contacto</small>

                <strong>
                    ${escapar(
                        cliente.telefono ||
                        "No registrado"
                    )}
                </strong>

            </div>

            <div>

                <small>Estado de la cuenta</small>

                <strong>
                    ${estadoHTML(cliente.estado)}
                </strong>

            </div>

            <div>

                <small>Pedidos realizados</small>

                <strong>
                    ${escapar(cliente.cantidadPedidos)}
                </strong>

            </div>

            <div>

                <small>Compras aprobadas</small>

                <strong>
                    ${escapar(cliente.pedidosAprobados)}
                </strong>

            </div>

            <div>

                <small>Último pedido</small>

                <strong>
                    ${formatearFecha(
                        cliente.ultimaCompra
                    )}
                </strong>

            </div>

        </div>

        <div class="cliente-summary">

            <span>Total de compras aprobadas</span>

            <strong>
                ${CLP(cliente.totalGastado)}
            </strong>

        </div>

        <h3 class="cliente-section-title">
            Historial de pedidos
        </h3>

        <div class="table-wrap">

            <table class="admin-table">

                <thead>

                    <tr>
                        <th>Pedido</th>
                        <th>Fecha</th>
                        <th>Total</th>
                        <th>Pago</th>
                        <th>Preparación</th>
                    </tr>

                </thead>

                <tbody>

                    ${filasPedidos || `
                        <tr>
                            <td colspan="5">
                                Este cliente no tiene pedidos.
                            </td>
                        </tr>
                    `}

                </tbody>

            </table>

        </div>

        <p class="inventory-help">
            Información consultada desde SQLite.
            El total gastado considera únicamente
            pedidos con pago aprobado.
        </p>
    `;

    $("#modal-cliente").hidden = false;

    $("#cerrar-modal-cliente").focus();
}

function cerrarModal() {

    $("#modal-cliente").hidden = true;
}

// =====================================================
// 8. INICIALIZACIÓN
// =====================================================

export async function iniciarGestionClientes() {

    if (!$("#admin-contenido")) return;

    crearVista();

    renderIndicadores();

    $("#buscar-cliente").addEventListener(
        "input",
        renderTabla
    );

    $("#filtro-cliente").addEventListener(
        "change",
        renderTabla
    );

    $("#filtro-modalidad").addEventListener(
        "change",
        renderTabla
    );

    $("#actualizar-clientes").addEventListener(
        "click",
        cargarClientes
    );

    $("#tabla-clientes").addEventListener(
        "click",
        evento => {

            const boton = evento.target.closest(
                "[data-ver-cliente]"
            );

            if (!boton) return;

            abrirPerfil(boton.dataset.verCliente);
        }
    );

    await cargarClientes();
}