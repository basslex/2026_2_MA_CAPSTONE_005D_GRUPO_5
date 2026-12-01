/* =====================================================
   ESSENZIA - LIMITACIÓN DE SOLICITUDES
   Archivo: backend/config/limites.js
===================================================== */

const { rateLimit } = require("express-rate-limit");

// =====================================================
// 1. INICIO DE SESIÓN
// =====================================================

const limiteLogin = rateLimit({

    windowMs: 15 * 60 * 1000,

    limit: 10,

    standardHeaders: "draft-7",

    legacyHeaders: false,

    skipSuccessfulRequests: true,

    message: {

        error:
            "Demasiados intentos de inicio de sesión. " +
            "Inténtalo nuevamente en 15 minutos."

    }

});

// =====================================================
// 2. REGISTRO DE USUARIOS
// =====================================================

const limiteRegistro = rateLimit({

    windowMs: 60 * 60 * 1000,

    limit: 5,

    standardHeaders: "draft-7",

    legacyHeaders: false,

    message: {

        error:
            "Demasiadas solicitudes de registro. " +
            "Inténtalo nuevamente más tarde."

    }

});

// =====================================================
// 3. CREACIÓN DE ÓRDENES DE PAGO
// =====================================================

const limiteCheckout = rateLimit({

    windowMs: 15 * 60 * 1000,

    limit: 10,

    standardHeaders: "draft-7",

    legacyHeaders: false,

    message: {

        error:
            "Demasiadas solicitudes de compra. " +
            "Inténtalo nuevamente más tarde."

    }

});

// =====================================================
// 4. RECUPERACIÓN DE CONTRASEÑA
// =====================================================

const limiteRecuperacion = rateLimit({

    windowMs: 60 * 60 * 1000,

    limit: 5,

    standardHeaders: "draft-7",

    legacyHeaders: false,

    message: {

        error:
            "Demasiadas solicitudes de recuperación. " +
            "Inténtalo nuevamente más tarde."

    }

});

// =====================================================
// 5. REENVÍO DE CORREO DE VERIFICACIÓN
// =====================================================

const limiteReenvioVerificacion = rateLimit({

    windowMs: 60 * 60 * 1000,

    limit: 5,

    standardHeaders: "draft-7",

    legacyHeaders: false,

    message: {

        error:
            "Demasiadas solicitudes de verificación. " +
            "Inténtalo nuevamente más tarde."

    }

});

// =====================================================
// 6. VERIFICACIÓN DE CORREO
// =====================================================

const limiteVerificacion = rateLimit({

    windowMs: 15 * 60 * 1000,

    limit: 10,

    standardHeaders: "draft-7",

    legacyHeaders: false,

    message: {

        error:
            "Demasiados intentos de verificación. " +
            "Inténtalo nuevamente en 15 minutos."

    }

});

// =====================================================
// 7. RESTABLECIMIENTO DE CONTRASEÑA
// =====================================================

const limiteRestablecimiento = rateLimit({

    windowMs: 15 * 60 * 1000,

    limit: 10,

    standardHeaders: "draft-7",

    legacyHeaders: false,

    message: {

        error:
            "Demasiados intentos de restablecimiento. " +
            "Inténtalo nuevamente en 15 minutos."

    }

});

// =====================================================
// 8. CAMBIO DE CONTRASEÑA
// =====================================================

const limiteCambioPassword = rateLimit({

    windowMs: 15 * 60 * 1000,

    limit: 5,

    standardHeaders: "draft-7",

    legacyHeaders: false,

    message: {

        error:
            "Demasiados intentos de cambio de contraseña. " +
            "Inténtalo nuevamente en 15 minutos."

    }

});

// =====================================================
// 9. EXPORTACIONES
// =====================================================

module.exports = {

    limiteLogin,

    limiteRegistro,

    limiteCheckout,

    limiteRecuperacion,

    limiteReenvioVerificacion,

    limiteVerificacion,

    limiteRestablecimiento,

    limiteCambioPassword

};