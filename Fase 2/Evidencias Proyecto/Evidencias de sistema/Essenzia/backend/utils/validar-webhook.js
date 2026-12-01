
/* =====================================================
   ESSENZIA - VALIDACIÓN DE WEBHOOKS
   Archivo: backend/utils/validar-webhook.js

   - Validación HMAC SHA256
   - Normalización de identificadores
   - Comparación en tiempo constante
   - Diagnóstico seguro de firmas
===================================================== */

const {
    createHmac,
    timingSafeEqual
} = require("node:crypto");

// =====================================================
// 1. EXTRAER COMPONENTES DE LA FIRMA
// =====================================================

function extraerFirma(firma) {
    const partes = Object.create(null);

    for (const parte of firma.split(",")) {
        const indice = parte.indexOf("=");

        if (indice <= 0) {
            return null;
        }

        const clave = parte
            .slice(0, indice)
            .trim();

        const valor = parte
            .slice(indice + 1)
            .trim();

        if (
            !clave ||
            !valor ||
            Object.hasOwn(partes, clave)
        ) {
            return null;
        }

        partes[clave] = valor;
    }

    return partes;
}

// =====================================================
// 2. GENERAR FIRMA HMAC SHA256
// =====================================================

function generarFirma(
    secreto,
    dataId,
    requestId,
    timestamp
) {
    const manifest =
        `id:${dataId};` +
        `request-id:${requestId};` +
        `ts:${timestamp};`;

    return createHmac("sha256", secreto)
        .update(manifest, "utf8")
        .digest();
}

// =====================================================
// 3. COMPARAR FIRMAS
// =====================================================

function compararFirmas(recibida, esperada) {
    return (
        recibida.length === esperada.length &&
        timingSafeEqual(recibida, esperada)
    );
}

// =====================================================
// 4. VALIDAR NOTIFICACIÓN DE MERCADO PAGO
// =====================================================

function validarWebhookMercadoPago(req) {
    const secreto = process.env.MP_WEBHOOK_SECRET;

    if (!secreto) {
        throw new Error(
            "MP_WEBHOOK_SECRET no está configurado."
        );
    }

    const firma = req.get("x-signature");

    const requestId = req.get("x-request-id");

    const dataId = req.query["data.id"];

    // Validar encabezados y parámetros.

    if (
        typeof firma !== "string" ||
        typeof requestId !== "string" ||
        typeof dataId !== "string" ||
        !firma ||
        !requestId ||
        !dataId
    ) {
        console.warn(
            "Webhook: faltan parámetros de autenticación."
        );

        return false;
    }

    // Extraer timestamp y firma.

    const partes = extraerFirma(firma);

    if (!partes) {
        console.warn(
            "Webhook: encabezado x-signature inválido."
        );

        return false;
    }

    const ts = partes.ts;
    const v1 = partes.v1;

    // Validar formato.

    if (
        !/^\d{10,16}$/.test(ts || "") ||
        !/^[a-f0-9]{64}$/i.test(v1 || "")
    ) {
        console.warn(
            "Webhook: formato de firma inválido."
        );

        return false;
    }

    const firmaRecibida = Buffer.from(
        v1,
        "hex"
    );

    // Identificador normalizado.

    const dataIdNormalizado =
        dataId.toLowerCase();

    // Firma utilizando minúsculas.

    const firmaNormalizada = generarFirma(
        secreto,
        dataIdNormalizado,
        requestId,
        ts
    );

    // Firma utilizando el ID original.

    const firmaOriginal = generarFirma(
        secreto,
        dataId,
        requestId,
        ts
    );

    const coincideNormalizada = compararFirmas(
        firmaRecibida,
        firmaNormalizada
    );

    const coincideOriginal = compararFirmas(
        firmaRecibida,
        firmaOriginal
    );

    // Diagnóstico sin exponer credenciales.

    console.log(
        "=== VALIDACIÓN DE FIRMA WEBHOOK ==="
    );

    console.log(
        "Data ID original:",
        dataId
    );

    console.log(
        "Data ID normalizado:",
        dataIdNormalizado
    );

    console.log(
        "Timestamp presente:",
        Boolean(ts)
    );

    console.log(
        "Coincide usando minúsculas:",
        coincideNormalizada
    );

    console.log(
        "Coincide usando ID original:",
        coincideOriginal
    );

    console.log(
        "=================================="
    );

    // Solo aceptar firmas criptográficamente válidas.

    return (
        coincideNormalizada ||
        coincideOriginal
    );
}

module.exports = {
    validarWebhookMercadoPago
};
