// =====================================================
// ESSENZIA - CONFIGURACIÓN CENTRALIZADA DE SEGURIDAD
// =====================================================

const PORT = Number(process.env.PORT) || 3000;

const FRONTEND_URL = process.env.FRONTEND_URL || "";

// =====================================================
// 1. ORÍGENES AUTORIZADOS
// =====================================================

const ORIGENES_PERMITIDOS = new Set([
    "http://localhost:5500",
    "http://127.0.0.1:5500",
    `http://localhost:${PORT}`,
    `http://127.0.0.1:${PORT}`
]);

if (FRONTEND_URL) {
    const url = new URL(FRONTEND_URL);

    if (url.protocol !== "https:") {
        throw new Error(
            "FRONTEND_URL debe utilizar HTTPS."
        );
    }

    ORIGENES_PERMITIDOS.add(url.origin);
}

// =====================================================
// 2. VALIDAR ORIGEN DE LA SOLICITUD
// =====================================================

function validarOrigen(req, res, next) {
    const origen = req.get("Origin");

    if (
        !origen ||
        !ORIGENES_PERMITIDOS.has(origen)
    ) {
        return res.status(403).json({
            error: "Origen no autorizado."
        });
    }

    return next();
}

// =====================================================
// 3. PROTEGER OPERACIONES DE ESCRITURA
// =====================================================

function protegerEscritura(req, res, next) {
    const metodosLectura = [
        "GET",
        "HEAD",
        "OPTIONS"
    ];

    if (metodosLectura.includes(req.method)) {
        return next();
    }

    return validarOrigen(req, res, next);
}

// =====================================================
// 4. EXPORTACIONES
// =====================================================

module.exports = {
    ORIGENES_PERMITIDOS,
    validarOrigen,
    protegerEscritura
};