/* =====================================================
   ESSENZIA - RUTAS ADMINISTRATIVAS DE PEDIDOS
   Archivo: backend/routes/pedidos-routes.js
===================================================== */

const express = require("express");

const {
    requerirAutenticacion,
    requerirAdministrador
} = require("./auth-routes.js");

const {
    listarPedidos,
    obtenerDetallePedido,
    actualizarPreparacionPedido
} = require("../db/pedidos.js");

const {
    protegerEscritura
} = require("../config/seguridad.js");

const router = express.Router();

// =====================================================
// PROTECCIÓN DE RUTAS
// =====================================================

router.use(
    requerirAutenticacion,
    requerirAdministrador,
    protegerEscritura
);

// =====================================================
// LISTAR PEDIDOS REALES
// =====================================================

router.get("/", (req, res) => {

    try {
        const pedidos = listarPedidos();

        return res.json({
            total: pedidos.length,
            pedidos
        });

    } catch (error) {

        console.error(
            "Error consultando pedidos:",
            error
        );

        return res.status(500).json({
            error: "No se pudieron consultar los pedidos."
        });
    }
});

// =====================================================
// CONSULTAR DETALLE E HISTORIAL
// =====================================================

router.get("/:id", (req, res) => {

    const id = Number(req.params.id);

    if (!Number.isSafeInteger(id) || id <= 0) {
        return res.status(400).json({
            error: "Identificador de pedido inválido."
        });
    }

    try {
        const pedido = obtenerDetallePedido(id);

        if (!pedido) {
            return res.status(404).json({
                error: "Pedido no encontrado."
            });
        }

        return res.json({ pedido });

    } catch (error) {

        console.error(
            "Error consultando pedido:",
            error
        );

        return res.status(500).json({
            error: "No se pudo consultar el pedido."
        });
    }
});

// =====================================================
// ACTUALIZAR PREPARACIÓN
// =====================================================

router.patch("/:id/preparacion", (req, res) => {

    const id = Number(req.params.id);

    const nuevoEstado = req.body?.preparacion;

    if (!Number.isSafeInteger(id) || id <= 0) {
        return res.status(400).json({
            error: "Identificador de pedido inválido."
        });
    }

    const estadosPermitidos = [
        "Pendiente",
        "Preparando",
        "Enviado",
        "Entregado"
    ];

    if (!estadosPermitidos.includes(nuevoEstado)) {
        return res.status(400).json({
            error: "Estado de preparación inválido."
        });
    }

    try {

        const resultado = actualizarPreparacionPedido(
            id,
            nuevoEstado
        );

        if (!resultado.ok) {
            return res.status(resultado.status).json({
                error: resultado.error
            });
        }

        return res.json({
            mensaje: resultado.actualizado
                ? "Estado de preparación actualizado."
                : "El pedido ya tiene este estado.",
            actualizado: resultado.actualizado,
            preparacion: resultado.preparacion
        });

    } catch (error) {

        console.error(
            "Error actualizando preparación:",
            error
        );

        return res.status(500).json({
            error: "No se pudo actualizar la preparación."
        });
    }
});

module.exports = router;