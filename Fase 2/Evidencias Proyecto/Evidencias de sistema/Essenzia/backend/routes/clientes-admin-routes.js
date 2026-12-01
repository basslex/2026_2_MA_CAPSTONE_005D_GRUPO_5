/* =====================================================
   ESSENZIA - API ADMINISTRATIVA DE CLIENTES
   backend/routes/clientes-admin-routes.js
===================================================== */

const express = require("express");
const { db } = require("../db/conexion.js");

const {
    requerirAutenticacion,
    requerirAdministrador
} = require("./auth-routes.js");

const router = express.Router();

// =====================================================
// 1. SEGURIDAD
// =====================================================

router.use(
    requerirAutenticacion,
    requerirAdministrador
);

router.use((req, res, next) => {
    res.set("Cache-Control", "no-store");
    next();
});

// =====================================================
// 2. CONSULTAR CLIENTES Y PEDIDOS
// =====================================================

function obtenerClientes() {

    const usuarios = db.prepare(`
        SELECT
            id,
            nombre,
            email,
            activo
        FROM usuarios
        WHERE rol = 'cliente'
        ORDER BY id DESC
    `).all();

    const pedidos = db.prepare(`
        SELECT
            id,
            usuario_id AS usuarioId,
            cliente_nombre AS nombre,
            cliente_email AS email,
            cliente_telefono AS telefono,
            total,
            estado_pago AS estadoPago,
            estado_preparacion AS preparacion,
            creado_en AS fecha,

            CASE
                WHEN token_consulta_hash IS NOT NULL
                    THEN 1
                ELSE 0
            END AS tieneToken

        FROM pedidos
        ORDER BY id DESC
    `).all();

    const clientes = new Map();

    // =================================================
    // CLIENTES REGISTRADOS
    // =================================================

    for (const usuario of usuarios) {

        const clave = `registrado-${usuario.id}`;

        clientes.set(clave, {
            id: clave,
            usuarioId: usuario.id,
            nombre: usuario.nombre,
            email: usuario.email,
            telefono: "",
            modalidad: "Registrado",
            estado: usuario.activo === 1
                ? "Activo"
                : "Inactivo",
            pedidos: []
        });
    }

    // =================================================
    // ASOCIAR PEDIDOS
    // =================================================

    for (const pedido of pedidos) {

        let clave;

        if (pedido.usuarioId !== null) {

            clave = `registrado-${pedido.usuarioId}`;

            // Excluir cuentas administrativas u otras
            // cuentas que no pertenezcan a clientes.

            if (!clientes.has(clave)) {
                continue;
            }

        } else {

            // No atribuir pedidos antiguos sin
            // identificación de compra como invitado.

            if (pedido.tieneToken !== 1) {
                continue;
            }

            const email = String(pedido.email || "")
                .trim()
                .toLowerCase();

            clave = email
                ? `invitado-${email}`
                : `invitado-pedido-${pedido.id}`;

            if (!clientes.has(clave)) {

                clientes.set(clave, {
                    id: clave,
                    usuarioId: null,
                    nombre: pedido.nombre || "Invitado",
                    email: email,
                    telefono: pedido.telefono || "",
                    modalidad: "Invitado",
                    estado: "Sin cuenta",
                    pedidos: []
                });
            }
        }

        const cliente = clientes.get(clave);

        if (!cliente.telefono && pedido.telefono) {
            cliente.telefono = pedido.telefono;
        }

        cliente.pedidos.push({
            id: pedido.id,
            fecha: pedido.fecha,
            total: Number(pedido.total),
            estadoPago: pedido.estadoPago,
            preparacion: pedido.preparacion
        });
    }

    // =================================================
    // CALCULAR ESTADÍSTICAS
    // =================================================

    return Array.from(clientes.values()).map(cliente => {

        const aprobados = cliente.pedidos.filter(
            pedido => pedido.estadoPago === "aprobado"
        );

        const totalGastado = aprobados.reduce(
            (total, pedido) => total + pedido.total,
            0
        );

        return {
            ...cliente,
            cantidadPedidos: cliente.pedidos.length,
            pedidosAprobados: aprobados.length,
            totalGastado,
            ultimaCompra: cliente.pedidos[0]?.fecha || null
        };
    });
}

// =====================================================
// 3. GET /api/admin/clientes
// =====================================================

router.get("/", (req, res) => {

    try {

        const clientes = obtenerClientes();

        const registrados = clientes.filter(
            cliente => cliente.modalidad === "Registrado"
        );

        const invitados = clientes.filter(
            cliente => cliente.modalidad === "Invitado"
        );

        const indicadores = {

            registrados: registrados.length,

            conCompras: registrados.filter(
                cliente => cliente.pedidosAprobados > 0
            ).length,

            invitados: invitados.length,

            ventasAprobadas: clientes.reduce(
                (total, cliente) =>
                    total + cliente.totalGastado,
                0
            )
        };

        return res.json({
            total: clientes.length,
            indicadores,
            clientes
        });

    } catch (error) {

        console.error(
            "Error consultando clientes:",
            error
        );

        return res.status(500).json({
            error: "No se pudieron consultar los clientes."
        });
    }
});

// =====================================================
// 4. EXPORTACIÓN
// =====================================================

module.exports = router;