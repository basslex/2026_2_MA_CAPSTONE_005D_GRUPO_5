
/* =====================================================
   ESSENZIA - WEBHOOK DE MERCADO PAGO
   Archivo: backend/routes/webhook-routes.js

   Funcionalidades:
   - Recibir notificaciones
   - Validar firma HMAC SHA256
   - Validar tipo de evento
   - Validar identificador de orden
   - Verificar pagos con Mercado Pago
   - Actualizar pedidos e inventario
===================================================== */

const express = require("express");

const {
    validarWebhookMercadoPago
} = require("../utils/validar-webhook.js");

const {
    verificarOrdenMercadoPago
} = require("../services/verificar-pago.js");

const router = express.Router();

// =====================================================
// 1. RECIBIR NOTIFICACIONES
// =====================================================

router.post("/", async (req, res) => {
    try {

        // Comprobar configuración del webhook.

        if (!process.env.MP_WEBHOOK_SECRET) {
            console.error(
                "Webhook: falta MP_WEBHOOK_SECRET."
            );

            return res.sendStatus(503);
        }

        // Obtener información de la notificación.

        const orderId = req.query["data.id"];

        const tipoQuery = req.query.type;

        const tipoBody = req.body?.type;

        const tipoEvento =
            tipoQuery ?? tipoBody;

        const accion = req.body?.action;

        // Diagnóstico seguro.

        console.log(
            "=== NOTIFICACIÓN MERCADO PAGO ==="
        );

        console.log(
            "Fecha:",
            new Date().toISOString()
        );

        console.log(
            "Tipo:",
            tipoEvento
        );

        console.log(
            "Acción:",
            accion
        );

        console.log(
            "Data ID:",
            orderId
        );

        console.log(
            "Tiene x-signature:",
            Boolean(req.get("x-signature"))
        );

        console.log(
            "Tiene x-request-id:",
            Boolean(req.get("x-request-id"))
        );

        console.log(
            "================================="
        );

        // =============================================
        // 2. VALIDAR FIRMA
        // =============================================

        const firmaValida =
            validarWebhookMercadoPago(req);

        if (!firmaValida) {
            console.warn(
                "Webhook rechazado: firma inválida."
            );

            return res.sendStatus(401);
        }

        // =============================================
        // 3. VALIDAR TIPO DE EVENTO
        // =============================================

        if (
            tipoQuery !== undefined &&
            tipoBody !== undefined &&
            tipoQuery !== tipoBody
        ) {
            console.warn(
                "Webhook: tipos de evento inconsistentes."
            );

            return res.sendStatus(400);
        }

        if (tipoEvento !== "order") {
            console.log(
                "Webhook: evento no gestionado."
            );

            return res.sendStatus(200);
        }

        // =============================================
        // 4. VALIDAR IDENTIFICADOR
        // =============================================

        if (
            typeof orderId !== "string" ||
            !/^ORD[A-Z0-9]{10,80}$/i.test(orderId)
        ) {
            console.warn(
                "Webhook: identificador inválido."
            );

            return res.sendStatus(400);
        }

        // Conservar el identificador original de la orden.
        // Las minúsculas solo se utilizan para la firma.

        const bodyId = req.body?.data?.id;

        if (
            bodyId !== undefined &&
            (
                typeof bodyId !== "string" ||
                bodyId.toLowerCase() !==
                    orderId.toLowerCase()
            )
        ) {
            console.warn(
                "Webhook: identificadores inconsistentes."
            );

            return res.sendStatus(400);
        }

        console.log(
            "Webhook autenticado. Orden:",
            orderId
        );

        // =============================================
        // 5. VERIFICAR PAGO CON MERCADO PAGO
        // =============================================

        const resultado =
            await verificarOrdenMercadoPago(
                orderId
            );

        // =============================================
        // 6. REGISTRAR RESULTADO
        // =============================================

        console.log(
            "=== WEBHOOK PROCESADO ==="
        );

        console.log(
            "Pedido:",
            resultado.pedidoId
        );

        console.log(
            "Orden:",
            resultado.orderId
        );

        console.log(
            "Estado:",
            resultado.estado
        );

        console.log(
            "Moneda confirmada:",
            resultado.monedaConfirmada
        );

        console.log(
            "========================="
        );

        return res.sendStatus(200);

    } catch (error) {
        console.error(
            "Error procesando webhook:",
            error.message
        );

        return res.sendStatus(500);
    }
});

module.exports = router;
