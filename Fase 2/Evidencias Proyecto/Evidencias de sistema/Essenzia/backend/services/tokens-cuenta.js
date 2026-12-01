/* =====================================================
   ESSENZIA - SERVICIO DE TOKENS DE SEGURIDAD
   Archivo: backend/services/tokens-cuenta.js

   Funcionalidades:
   - Generación de tokens seguros.
   - Almacenamiento mediante SHA-256.
   - Verificación de correo electrónico.
   - Recuperación de contraseña.
   - Control de expiración.
   - Revocación de tokens anteriores.
   - Protección contra reutilización.
===================================================== */

const crypto = require("node:crypto");

const { db } = require("../db/conexion.js");

// =====================================================
// 1. CONFIGURACIÓN
// =====================================================

const TIPOS_TOKEN = Object.freeze({

    VERIFICACION_EMAIL: "verificacion_email",

    RECUPERACION_PASSWORD: "recuperacion_password"

});

const DURACION_TOKENS = Object.freeze({

    [TIPOS_TOKEN.VERIFICACION_EMAIL]:
        24 * 60 * 60 * 1000,

    [TIPOS_TOKEN.RECUPERACION_PASSWORD]:
        30 * 60 * 1000

});

const INTERVALO_EMISION = 60 * 1000;

const TOKEN_REGEX = /^[a-f0-9]{64}$/;

// =====================================================
// 2. VALIDAR TIPO DE TOKEN
// =====================================================

function validarTipoToken(tipo) {

    if (!Object.hasOwn(DURACION_TOKENS, tipo)) {

        throw new Error(
            "Tipo de token no permitido."
        );

    }

}

// =====================================================
// 3. VALIDAR IDENTIFICADOR DE USUARIO
// =====================================================

function validarUsuarioId(usuarioId) {

    if (
        !Number.isSafeInteger(usuarioId) ||
        usuarioId <= 0
    ) {

        throw new Error(
            "Identificador de usuario inválido."
        );

    }

}

// =====================================================
// 4. VALIDAR FORMATO DEL TOKEN
// =====================================================

function validarFormatoToken(token) {

    return (

        typeof token === "string" &&

        TOKEN_REGEX.test(token)

    );

}

// =====================================================
// 5. GENERAR TOKEN ALEATORIO
// =====================================================

function generarTokenSeguro() {

    return crypto
        .randomBytes(32)
        .toString("hex");

}

// =====================================================
// 6. GENERAR HASH SHA-256
// =====================================================

function generarHashToken(token) {

    if (!validarFormatoToken(token)) {

        throw new Error(
            "Formato de token inválido."
        );

    }

    return crypto

        .createHash("sha256")

        .update(token, "utf8")

        .digest("hex");

}

// =====================================================
// 7. REVOCAR TOKENS ANTERIORES
// =====================================================

function revocarTokensUsuario(usuarioId, tipo) {

    validarUsuarioId(usuarioId);

    validarTipoToken(tipo);

    const ahora = new Date().toISOString();

    const resultado = db.prepare(`

        UPDATE tokens_cuenta

        SET revocado_en = ?

        WHERE usuario_id = ?

          AND tipo = ?

          AND utilizado_en IS NULL

          AND revocado_en IS NULL

    `).run(

        ahora,

        usuarioId,

        tipo

    );

    return Number(resultado.changes);

}

// =====================================================
// 8. CREAR TOKEN DE SEGURIDAD
// =====================================================

function crearTokenCuenta(usuarioId, tipo) {

    validarUsuarioId(usuarioId);

    validarTipoToken(tipo);

    let transaccionActiva = false;

    try {

        db.exec("BEGIN IMMEDIATE;");

        transaccionActiva = true;

        const usuario = db.prepare(`

            SELECT
                id,
                activo,
                email_verificado,
                rol

            FROM usuarios

            WHERE id = ?

        `).get(usuarioId);

        if (!usuario || Number(usuario.activo) !== 1) {

            throw new Error(
                "Usuario no disponible."
            );

        }

        // No emitir verificaciones innecesarias.

        if (

            tipo === TIPOS_TOKEN.VERIFICACION_EMAIL &&

            Number(usuario.email_verificado) === 1

        ) {

            throw new Error(
                "El correo ya está verificado."
            );

        }

        // Protección contra emisiones repetidas.

        const ultimoToken = db.prepare(`

            SELECT creado_en

            FROM tokens_cuenta

            WHERE usuario_id = ?

              AND tipo = ?

            ORDER BY id DESC

            LIMIT 1

        `).get(usuarioId, tipo);

        const ahora = Date.now();

        if (ultimoToken) {

            const ultimaEmision = Date.parse(
                ultimoToken.creado_en
            );

            if (

                Number.isFinite(ultimaEmision) &&

                ahora - ultimaEmision < INTERVALO_EMISION

            ) {

                const error = new Error(
                    "Debes esperar antes de solicitar otro enlace."
                );

                error.code = "TOKEN_COOLDOWN";

                throw error;

            }

        }

        const token = generarTokenSeguro();

        const tokenHash = generarHashToken(token);

        const creadoEn = new Date(
            ahora
        ).toISOString();

        const expiraEn = new Date(

            ahora + DURACION_TOKENS[tipo]

        ).toISOString();

        // Invalidar enlaces anteriores.

        revocarTokensUsuario(

            usuarioId,

            tipo

        );

        // Guardar únicamente el hash.

        db.prepare(`

            INSERT INTO tokens_cuenta (

                usuario_id,

                tipo,

                token_hash,

                creado_en,

                expira_en

            )

            VALUES (?, ?, ?, ?, ?)

        `).run(

            usuarioId,

            tipo,

            tokenHash,

            creadoEn,

            expiraEn

        );

        db.exec("COMMIT;");

        transaccionActiva = false;

        return {

            token,

            tipo,

            expiraEn

        };

    } catch (error) {

        if (transaccionActiva) {

            db.exec("ROLLBACK;");

        }

        throw error;

    }

}

// =====================================================
// 9. BUSCAR TOKEN VÁLIDO
// =====================================================

function obtenerTokenValido(token, tipo) {

    validarTipoToken(tipo);

    if (!validarFormatoToken(token)) {

        return null;

    }

    const tokenHash = generarHashToken(token);

    const ahora = new Date().toISOString();

    const registro = db.prepare(`

        SELECT

            t.id,

            t.usuario_id,

            t.tipo,

            t.creado_en,

            t.expira_en,

            u.nombre,

            u.email,

            u.rol,

            u.email_verificado

        FROM tokens_cuenta t

        INNER JOIN usuarios u

            ON u.id = t.usuario_id

        WHERE t.token_hash = ?

          AND t.tipo = ?

          AND t.utilizado_en IS NULL

          AND t.revocado_en IS NULL

          AND t.expira_en > ?

          AND u.activo = 1

    `).get(

        tokenHash,

        tipo,

        ahora

    );

    return registro || null;

}

// =====================================================
// 10. CONSUMIR TOKEN Y EJECUTAR ACCIÓN
// =====================================================

function consumirTokenCuenta(

    token,

    tipo,

    accion

) {

    validarTipoToken(tipo);

    if (typeof accion !== "function") {

        throw new Error(
            "La acción del token debe ser una función."
        );

    }

    if (!validarFormatoToken(token)) {

        return null;

    }

    let transaccionActiva = false;

    try {

        db.exec("BEGIN IMMEDIATE;");

        transaccionActiva = true;

        const registro = obtenerTokenValido(

            token,

            tipo

        );

        if (!registro) {

            db.exec("ROLLBACK;");

            transaccionActiva = false;

            return null;

        }

        const ahora = new Date().toISOString();

        const resultado = db.prepare(`

            UPDATE tokens_cuenta

            SET utilizado_en = ?

            WHERE id = ?

              AND utilizado_en IS NULL

              AND revocado_en IS NULL

              AND expira_en > ?

        `).run(

            ahora,

            registro.id,

            ahora

        );

        if (Number(resultado.changes) !== 1) {

            throw new Error(
                "El token ya no está disponible."
            );

        }

        // Ejecutar la operación dentro de la misma
        // transacción que consume el token.

        const datos = accion(registro);

        if (

            datos &&

            typeof datos.then === "function"

        ) {

            throw new Error(
                "La acción del token debe ser síncrona."
            );

        }

        db.exec("COMMIT;");

        transaccionActiva = false;

        return {

            correcto: true,

            usuarioId: registro.usuario_id,

            datos

        };

    } catch (error) {

        if (transaccionActiva) {

            db.exec("ROLLBACK;");

        }

        throw error;

    }

}

// =====================================================
// 11. REVOCAR UN TOKEN ESPECÍFICO
// =====================================================

function revocarTokenCuenta(token, tipo) {

    validarTipoToken(tipo);

    if (!validarFormatoToken(token)) {

        return false;

    }

    const tokenHash = generarHashToken(token);

    const ahora = new Date().toISOString();

    const resultado = db.prepare(`

        UPDATE tokens_cuenta

        SET revocado_en = ?

        WHERE token_hash = ?

          AND tipo = ?

          AND utilizado_en IS NULL

          AND revocado_en IS NULL

    `).run(

        ahora,

        tokenHash,

        tipo

    );

    return Number(resultado.changes) === 1;

}

// =====================================================
// 12. LIMPIAR TOKENS ANTIGUOS
// =====================================================

function limpiarTokensAntiguos() {

    const fechaLimite = new Date(

        Date.now() - 30 * 24 * 60 * 60 * 1000

    ).toISOString();

    const resultado = db.prepare(`

        DELETE FROM tokens_cuenta

        WHERE expira_en < ?

    `).run(fechaLimite);

    return Number(resultado.changes);

}

// =====================================================
// 13. EXPORTACIONES
// =====================================================

module.exports = {

    TIPOS_TOKEN,

    DURACION_TOKENS,

    validarFormatoToken,

    generarTokenSeguro,

    generarHashToken,

    crearTokenCuenta,

    obtenerTokenValido,

    consumirTokenCuenta,

    revocarTokenCuenta,

    revocarTokensUsuario,

    limpiarTokensAntiguos

};