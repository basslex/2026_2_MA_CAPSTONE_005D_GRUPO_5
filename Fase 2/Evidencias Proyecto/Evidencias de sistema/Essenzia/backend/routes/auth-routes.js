
/* =====================================================
   ESSENZIA - AUTENTICACIÓN Y AUTORIZACIÓN
   Archivo: backend/routes/auth-routes.js

   Funcionalidades:
   - Registro de usuarios.
   - Inicio y cierre de sesión.
   - Contraseñas protegidas con Argon2id.
   - Sesiones persistentes en SQLite.
   - Autenticación obligatoria.
   - Autenticación opcional para checkout.
   - Protección de rutas administrativas.
   - Verificación de correo electrónico.
   - Recuperación de contraseña.
   - Restablecimiento de contraseña.
   - Cambio de contraseña.
   - Revocación de sesiones.
===================================================== */

const express = require("express");
const argon2 = require("argon2");

const {
    randomBytes,
    createHash
} = require("node:crypto");

const { db } = require("../db/conexion.js");

const {
    validarOrigen
} = require("../config/seguridad.js");

const {
    limiteLogin,
    limiteRegistro,
    limiteRecuperacion,
    limiteReenvioVerificacion,
    limiteVerificacion,
    limiteRestablecimiento,
    limiteCambioPassword
} = require("../config/limites.js");

const {
    TIPOS_TOKEN,
    validarFormatoToken,
    crearTokenCuenta,
    obtenerTokenValido,
    consumirTokenCuenta,
    revocarTokenCuenta,
    revocarTokensUsuario
} = require("../services/tokens-cuenta.js");

const {
    enviarCorreoVerificacion,
    enviarCorreoRecuperacion
} = require("../services/correo.js");

const router = express.Router();

// =====================================================
// 1. CONFIGURACIÓN
// =====================================================

const COOKIE_NAME = "essenzia_session";

const SESSION_MS = 7 * 24 * 60 * 60 * 1000;

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const TOKEN_SESION_REGEX = /^[a-f0-9]{64}$/;

const MIN_PASSWORD = 12;

const MAX_PASSWORD_BYTES = 1024;

// Evitar almacenar respuestas de autenticación en caché.

router.use((req, res, next) => {

    res.set("Cache-Control", "no-store");

    next();

});

// =====================================================
// 2. FUNCIONES AUXILIARES
// =====================================================

function hashToken(token) {

    return createHash("sha256")
        .update(token)
        .digest("hex");

}

function cookieOptions() {

    return {

        httpOnly: true,

        secure:
            process.env.NODE_ENV === "production" ||
            process.env.COOKIE_SECURE === "true",

        sameSite: "lax",

        path: "/"

    };

}

function obtenerCookie(req, nombre) {

    const cookies = (
        req.headers.cookie || ""
    ).split(";");

    for (const cookie of cookies) {

        const indice = cookie.indexOf("=");

        if (indice === -1) continue;

        const clave = cookie
            .slice(0, indice)
            .trim();

        const valor = cookie
            .slice(indice + 1)
            .trim();

        if (clave === nombre) {

            return valor;

        }

    }

    return null;

}

function usuarioPublico(usuario) {

    return {

        id: Number(usuario.id),

        nombre: usuario.nombre,

        email: usuario.email,

        rol: usuario.rol,

        emailVerificado:
            Number(usuario.email_verificado) === 1

    };

}

function normalizarEmail(email) {

    if (typeof email !== "string") {

        return null;

    }

    const limpio = email.trim().toLowerCase();

    if (
        limpio.length > 254 ||
        !EMAIL_REGEX.test(limpio)
    ) {

        return null;

    }

    return limpio;

}

function validarNuevaPassword(password, confirmar) {

    if (
        typeof password !== "string" ||
        typeof confirmar !== "string"
    ) {

        return "Completa todos los campos.";

    }

    if (password.length < MIN_PASSWORD) {

        return (
            "La contraseña debe tener al menos " +
            "12 caracteres."
        );

    }

    if (
        Buffer.byteLength(password, "utf8") >
        MAX_PASSWORD_BYTES
    ) {

        return "La contraseña es demasiado extensa.";

    }

    if (password !== confirmar) {

        return "Las contraseñas no coinciden.";

    }

    return null;

}

function revocarSesionesUsuario(usuarioId) {

    const resultado = db.prepare(`

        UPDATE sesiones

        SET revocado_en = ?

        WHERE usuario_id = ?

          AND revocado_en IS NULL

    `).run(

        new Date().toISOString(),

        usuarioId

    );

    return Number(resultado.changes);

}

// =====================================================
// 3. GENERAR TOKEN Y ENVIAR CORREO DE SEGURIDAD
// =====================================================

async function emitirCorreoCuenta(usuario, tipo) {

    let token = null;

    try {

        const resultado = crearTokenCuenta(

            Number(usuario.id),

            tipo

        );

        token = resultado.token;

        const datosCorreo = {

            nombre: usuario.nombre,

            email: usuario.email,

            token

        };

        let envio;

        if (
            tipo === TIPOS_TOKEN.VERIFICACION_EMAIL
        ) {

            envio = await enviarCorreoVerificacion(
                datosCorreo
            );

        } else if (
            tipo === TIPOS_TOKEN.RECUPERACION_PASSWORD
        ) {

            envio = await enviarCorreoRecuperacion(
                datosCorreo
            );

        } else {

            throw new Error(
                "Tipo de correo no permitido."
            );

        }

        if (
            !envio ||
            !Array.isArray(envio.aceptados) ||
            envio.aceptados.length === 0
        ) {

            throw new Error(
                "El correo no fue aceptado por SMTP."
            );

        }

        return {

            correcto: true

        };

    } catch (error) {

        // Si el envío falla, invalidar el enlace generado.

        if (token) {

            try {

                revocarTokenCuenta(
                    token,
                    tipo
                );

            } catch {

                console.error(
                    "No se pudo revocar el token de cuenta."
                );

            }

        }

        if (error.code === "TOKEN_COOLDOWN") {

            return {

                correcto: false,

                motivo: "TOKEN_COOLDOWN"

            };

        }

        // No registrar tokens ni credenciales SMTP.

        console.error(

            "Error enviando correo de seguridad:",

            error.code || "ERROR_CORREO"

        );

        return {

            correcto: false,

            motivo: "ERROR_CORREO"

        };

    }

}

// =====================================================
// 4. OBTENER USUARIO AUTENTICADO
// =====================================================

function obtenerUsuarioAutenticado(req) {

    const token = obtenerCookie(
        req,
        COOKIE_NAME
    );

    if (
        !token ||
        !TOKEN_SESION_REGEX.test(token)
    ) {

        return null;

    }

    return db.prepare(`

        SELECT

            u.id,

            u.nombre,

            u.email,

            u.rol,

            u.email_verificado

        FROM sesiones AS s

        INNER JOIN usuarios AS u

            ON u.id = s.usuario_id

        WHERE s.token_hash = ?

          AND s.revocado_en IS NULL

          AND s.expira_en > ?

          AND u.activo = 1

    `).get(

        hashToken(token),

        new Date().toISOString()

    ) || null;

}

// =====================================================
// 5. AUTENTICACIÓN OPCIONAL PARA CHECKOUT
// =====================================================

function autenticacionOpcional(req, res, next) {

    try {

        const usuario =
            obtenerUsuarioAutenticado(req);

        // Permitir compras con cuenta o como invitado.

        req.usuario = usuario || null;

        next();

    } catch (error) {

        console.error(

            "Error verificando autenticación opcional:",

            error

        );

        return res.status(500).json({

            error:
                "No se pudo verificar la sesión."

        });

    }

}

// =====================================================
// 6. AUTENTICACIÓN OBLIGATORIA
// =====================================================

function requerirAutenticacion(req, res, next) {

    try {

        const usuario =
            obtenerUsuarioAutenticado(req);

        if (!usuario) {

            return res.status(401).json({

                error:
                    "Debes iniciar sesión para continuar."

            });

        }

        req.usuario = usuario;

        next();

    } catch (error) {

        console.error(

            "Error de autenticación:",

            error

        );

        return res.status(500).json({

            error:
                "No se pudo verificar la sesión."

        });

    }

}

// =====================================================
// 7. AUTORIZACIÓN ADMINISTRATIVA
// =====================================================

function requerirAdministrador(req, res, next) {

    if (!req.usuario) {

        return res.status(401).json({

            error: "Debes iniciar sesión."

        });

    }

    if (req.usuario.rol !== "admin") {

        return res.status(403).json({

            error:
                "No tienes permisos de administrador."

        });

    }

    next();

}

// =====================================================
// 8. REGISTRO DE USUARIOS
// POST /api/auth/registro
// =====================================================

router.post(

    "/registro",

    validarOrigen,

    limiteRegistro,

    async (req, res) => {

        try {

            const {

                nombre,

                email,

                password,

                confirmar

            } = req.body || {};

            if (
                typeof nombre !== "string" ||
                typeof email !== "string" ||
                typeof password !== "string" ||
                typeof confirmar !== "string"
            ) {

                return res.status(400).json({

                    error:
                        "Completa todos los campos."

                });

            }

            const nombreLimpio = nombre.trim();

            const emailLimpio =
                normalizarEmail(email);

            // Validar nombre.

            if (
                nombreLimpio.length < 2 ||
                nombreLimpio.length > 100
            ) {

                return res.status(400).json({

                    error:
                        "El nombre debe tener entre " +
                        "2 y 100 caracteres."

                });

            }

            // Validar correo.

            if (!emailLimpio) {

                return res.status(400).json({

                    error:
                        "Ingresa un correo electrónico válido."

                });

            }

            // Validar contraseña.

            const errorPassword =
                validarNuevaPassword(
                    password,
                    confirmar
                );

            if (errorPassword) {

                return res.status(400).json({

                    error: errorPassword

                });

            }

            // Comprobar si el correo ya existe.

            const existente = db.prepare(`

                SELECT id

                FROM usuarios

                WHERE email = ?

            `).get(emailLimpio);

            if (existente) {

                return res.status(409).json({

                    error:
                        "Este correo ya está registrado."

                });

            }

            // Proteger contraseña con Argon2id.

            const passwordHash = await argon2.hash(

                password,

                {

                    type: argon2.argon2id

                }

            );

            // Registrar usuario.

            const resultado = db.prepare(`

                INSERT INTO usuarios (

                    nombre,

                    email,

                    password_hash,

                    rol,

                    email_verificado

                )

                VALUES (?, ?, ?, 'cliente', 0)

            `).run(

                nombreLimpio,

                emailLimpio,

                passwordHash

            );

            const usuarioCreado = {

                id: Number(
                    resultado.lastInsertRowid
                ),

                nombre: nombreLimpio,

                email: emailLimpio,

                rol: "cliente",

                email_verificado: 0

            };

            // Enviar correo de verificación.

            const envio = await emitirCorreoCuenta(

                usuarioCreado,

                TIPOS_TOKEN.VERIFICACION_EMAIL

            );

            return res.status(201).json({

                mensaje: envio.correcto

                    ? "Cuenta creada correctamente. " +
                      "Revisa tu correo para verificarla."

                    : "Cuenta creada correctamente. " +
                      "Puedes solicitar otro correo de " +
                      "verificación desde Mi cuenta.",

                correoEnviado: envio.correcto,

                usuario:
                    usuarioPublico(usuarioCreado)

            });

        } catch (error) {

            if (

                error.code ===
                    "SQLITE_CONSTRAINT_UNIQUE" ||

                String(error.message).includes(
                    "UNIQUE constraint failed"
                )

            ) {

                return res.status(409).json({

                    error:
                        "Este correo ya está registrado."

                });

            }

            console.error(

                "Error en registro:",

                error

            );

            return res.status(500).json({

                error:
                    "No se pudo registrar el usuario."

            });

        }

    }

);

// =====================================================
// 9. INICIO DE SESIÓN
// POST /api/auth/login
// =====================================================

router.post(

    "/login",

    validarOrigen,

    limiteLogin,

    async (req, res) => {

        try {

            const {

                email,

                password

            } = req.body || {};

            if (
                typeof email !== "string" ||
                typeof password !== "string"
            ) {

                return res.status(400).json({

                    error:
                        "Ingresa tu correo y contraseña."

                });

            }

            const emailLimpio =
                normalizarEmail(email);

            if (

                !emailLimpio ||

                !password ||

                Buffer.byteLength(
                    password,
                    "utf8"
                ) > MAX_PASSWORD_BYTES

            ) {

                return res.status(400).json({

                    error:
                        "Credenciales inválidas."

                });

            }

            // Buscar usuario.

            const usuario = db.prepare(`

                SELECT *

                FROM usuarios

                WHERE email = ?

            `).get(emailLimpio);

            if (

                !usuario ||

                Number(usuario.activo) !== 1

            ) {

                return res.status(401).json({

                    error:
                        "Correo o contraseña incorrectos."

                });

            }

            // Comprobar contraseña.

            const passwordCorrecta =
                await argon2.verify(

                    usuario.password_hash,

                    password

                );

            if (!passwordCorrecta) {

                return res.status(401).json({

                    error:
                        "Correo o contraseña incorrectos."

                });

            }

            // Generar token de sesión.

            const token = randomBytes(32)
                .toString("hex");

            const tokenHash = hashToken(token);

            const expiracion = new Date(

                Date.now() + SESSION_MS

            ).toISOString();

            // Crear sesión únicamente si la contraseña
            // sigue vigente y la cuenta continúa activa.

            const resultado = db.prepare(`

                INSERT INTO sesiones (

                    usuario_id,

                    token_hash,

                    expira_en

                )

                SELECT

                    id,

                    ?,

                    ?

                FROM usuarios

                WHERE id = ?

                  AND activo = 1

                  AND password_hash = ?

            `).run(

                tokenHash,

                expiracion,

                usuario.id,

                usuario.password_hash

            );

            if (Number(resultado.changes) !== 1) {

                return res.status(401).json({

                    error:
                        "Las credenciales han cambiado. " +
                        "Inténtalo nuevamente."

                });

            }

            const usuarioVigente = db.prepare(`

                SELECT

                    id,

                    nombre,

                    email,

                    rol,

                    email_verificado

                FROM usuarios

                WHERE id = ?

            `).get(usuario.id);

            // Enviar cookie segura.

            res.cookie(

                COOKIE_NAME,

                token,

                {

                    ...cookieOptions(),

                    maxAge: SESSION_MS

                }

            );

            return res.json({

                mensaje:
                    "Inicio de sesión exitoso.",

                usuario:
                    usuarioPublico(usuarioVigente)

            });

        } catch (error) {

            console.error(

                "Error en login:",

                error

            );

            return res.status(500).json({

                error:
                    "No se pudo iniciar sesión."

            });

        }

    }

);

// =====================================================
// 10. CONSULTAR USUARIO AUTENTICADO
// GET /api/auth/me
// =====================================================

router.get("/me", (req, res) => {

    try {

        const usuario =
            obtenerUsuarioAutenticado(req);

        if (!usuario) {

            return res.status(401).json({

                error:
                    "No hay una sesión activa."

            });

        }

        return res.json({

            usuario: usuarioPublico(usuario)

        });

    } catch (error) {

        console.error(

            "Error consultando sesión:",

            error

        );

        return res.status(500).json({

            error:
                "No se pudo consultar la sesión."

        });

    }

});

// =====================================================
// 11. CERRAR SESIÓN
// POST /api/auth/logout
// =====================================================

router.post(

    "/logout",

    validarOrigen,

    (req, res) => {

        try {

            const token = obtenerCookie(

                req,

                COOKIE_NAME

            );

            if (

                token &&

                TOKEN_SESION_REGEX.test(token)

            ) {

                db.prepare(`

                    UPDATE sesiones

                    SET revocado_en = ?

                    WHERE token_hash = ?

                      AND revocado_en IS NULL

                `).run(

                    new Date().toISOString(),

                    hashToken(token)

                );

            }

            res.clearCookie(

                COOKIE_NAME,

                cookieOptions()

            );

            return res.json({

                mensaje:
                    "Sesión cerrada correctamente."

            });

        } catch (error) {

            console.error(

                "Error cerrando sesión:",

                error

            );

            return res.status(500).json({

                error:
                    "No se pudo cerrar la sesión."

            });

        }

    }

);

// =====================================================
// 12. RUTA ADMINISTRATIVA PROTEGIDA
// GET /api/auth/admin/verificar
// =====================================================

router.get(

    "/admin/verificar",

    requerirAutenticacion,

    requerirAdministrador,

    (req, res) => {

        return res.json({

            mensaje:
                "Acceso administrativo autorizado.",

            usuario:
                usuarioPublico(req.usuario)

        });

    }

);

// =====================================================
// 13. SOLICITAR RECUPERACIÓN DE CONTRASEÑA
// POST /api/auth/solicitar-recuperacion
// =====================================================

router.post(

    "/solicitar-recuperacion",

    validarOrigen,

    limiteRecuperacion,

    (req, res) => {

        try {

            const email = normalizarEmail(
                req.body?.email
            );

            if (!email) {

                return res.status(400).json({

                    error:
                        "Ingresa un correo electrónico válido."

                });

            }

            // La recuperación pública está disponible
            // únicamente para cuentas de clientes.

            const usuario = db.prepare(`

                SELECT

                    id,

                    nombre,

                    email

                FROM usuarios

                WHERE email = ?

                  AND activo = 1

                  AND rol = 'cliente'

            `).get(email);

            // Respuesta genérica para evitar revelar
            // si una cuenta está registrada.

            res.json({

                mensaje:

                    "Si existe una cuenta asociada " +

                    "a este correo, recibirás las " +

                    "instrucciones para recuperar " +

                    "tu contraseña."

            });

            // Enviar el correo después de responder.

            if (usuario) {

                void emitirCorreoCuenta(

                    usuario,

                    TIPOS_TOKEN.RECUPERACION_PASSWORD

                ).catch(() => {

                    console.error(
                        "Error enviando recuperación."
                    );

                });

            }

        } catch (error) {

            console.error(

                "Error solicitando recuperación:",

                error.code || "ERROR_RECUPERACION"

            );

            if (!res.headersSent) {

                return res.status(500).json({

                    error:
                        "No se pudo procesar la solicitud."

                });

            }

        }

    }

);

// =====================================================
// 14. RESTABLECER CONTRASEÑA
// POST /api/auth/restablecer-password
// =====================================================

router.post(

    "/restablecer-password",

    validarOrigen,

    limiteRestablecimiento,

    async (req, res) => {

        try {

            const {

                token,

                password,

                confirmar

            } = req.body || {};

            if (!validarFormatoToken(token)) {

                return res.status(400).json({

                    error:
                        "El enlace es inválido o ha expirado."

                });

            }

            const errorPassword =
                validarNuevaPassword(

                    password,

                    confirmar

                );

            if (errorPassword) {

                return res.status(400).json({

                    error: errorPassword

                });

            }

            const tipo =
                TIPOS_TOKEN.RECUPERACION_PASSWORD;

            const registro = obtenerTokenValido(

                token,

                tipo

            );

            if (

                !registro ||

                registro.rol !== "cliente"

            ) {

                return res.status(400).json({

                    error:
                        "El enlace es inválido o ha expirado."

                });

            }

            // Generar el hash antes de iniciar
            // la transacción SQLite.

            const passwordHash = await argon2.hash(

                password,

                {

                    type: argon2.argon2id

                }

            );

            const usuarioSesion =
                obtenerUsuarioAutenticado(req);

            // Consumir el token y actualizar la
            // contraseña dentro de la misma transacción.

            const resultado = consumirTokenCuenta(

                token,

                tipo,

                datos => {

                    const usuarioId =
                        Number(datos.usuario_id);

                    if (datos.rol !== "cliente") {

                        throw new Error(
                            "Operación no autorizada."
                        );

                    }

                    const actualizacion = db.prepare(`

                        UPDATE usuarios

                        SET

                            password_hash = ?,

                            actualizado_en =
                                CURRENT_TIMESTAMP

                        WHERE id = ?

                          AND activo = 1

                          AND rol = 'cliente'

                    `).run(

                        passwordHash,

                        usuarioId

                    );

                    if (

                        Number(
                            actualizacion.changes
                        ) !== 1

                    ) {

                        throw new Error(

                            "No se pudo actualizar " +

                            "la contraseña."

                        );

                    }

                    // Invalidar todas las sesiones.

                    revocarSesionesUsuario(
                        usuarioId
                    );

                    // Invalidar otros enlaces pendientes.

                    revocarTokensUsuario(

                        usuarioId,

                        tipo

                    );

                    return true;

                }

            );

            if (!resultado) {

                return res.status(400).json({

                    error:

                        "El enlace es inválido, ha " +

                        "expirado o ya fue utilizado."

                });

            }

            // Limpiar la cookie si pertenece a la
            // cuenta cuya contraseña fue restablecida.

            if (

                !usuarioSesion ||

                Number(usuarioSesion.id) ===
                    Number(resultado.usuarioId)

            ) {

                res.clearCookie(

                    COOKIE_NAME,

                    cookieOptions()

                );

            }

            return res.json({

                mensaje:

                    "Contraseña restablecida correctamente. " +

                    "Ya puedes iniciar sesión con tu " +

                    "nueva contraseña."

            });

        } catch (error) {

            console.error(

                "Error restableciendo contraseña:",

                error.code ||
                    "ERROR_RESTABLECIMIENTO"

            );

            return res.status(500).json({

                error:
                    "No se pudo restablecer la contraseña."

            });

        }

    }

);

// =====================================================
// 15. VERIFICAR CORREO ELECTRÓNICO
// POST /api/auth/verificar-email
// =====================================================

router.post(

    "/verificar-email",

    validarOrigen,

    limiteVerificacion,

    (req, res) => {

        try {

            const { token } = req.body || {};

            if (!validarFormatoToken(token)) {

                return res.status(400).json({

                    error:
                        "El enlace de verificación no es válido."

                });

            }

            const tipo =
                TIPOS_TOKEN.VERIFICACION_EMAIL;

            const resultado = consumirTokenCuenta(

                token,

                tipo,

                datos => {

                    const usuarioId =
                        Number(datos.usuario_id);

                    const actualizacion = db.prepare(`

                        UPDATE usuarios

                        SET

                            email_verificado = 1,

                            actualizado_en =
                                CURRENT_TIMESTAMP

                        WHERE id = ?

                          AND activo = 1

                    `).run(usuarioId);

                    if (

                        Number(
                            actualizacion.changes
                        ) !== 1

                    ) {

                        throw new Error(

                            "No se pudo verificar " +

                            "la cuenta."

                        );

                    }

                    revocarTokensUsuario(

                        usuarioId,

                        tipo

                    );

                    return true;

                }

            );

            if (!resultado) {

                return res.status(400).json({

                    error:

                        "El enlace ha expirado, es " +

                        "inválido o ya fue utilizado."

                });

            }

            return res.json({

                mensaje:

                    "Tu correo electrónico ha sido " +

                    "verificado correctamente.",

                emailVerificado: true

            });

        } catch (error) {

            console.error(

                "Error verificando correo:",

                error.code || "ERROR_VERIFICACION"

            );

            return res.status(500).json({

                error:
                    "No se pudo verificar el correo."

            });

        }

    }

);

// =====================================================
// 16. REENVIAR CORREO DE VERIFICACIÓN
// POST /api/auth/reenviar-verificacion
// =====================================================

router.post(

    "/reenviar-verificacion",

    validarOrigen,

    requerirAutenticacion,

    limiteReenvioVerificacion,

    async (req, res) => {

        try {

            const usuario = req.usuario;

            if (

                Number(usuario.email_verificado) === 1

            ) {

                return res.json({

                    mensaje:

                        "Tu correo electrónico " +

                        "ya está verificado.",

                    emailVerificado: true

                });

            }

            const envio = await emitirCorreoCuenta(

                usuario,

                TIPOS_TOKEN.VERIFICACION_EMAIL

            );

            if (!envio.correcto) {

                if (
                    envio.motivo === "TOKEN_COOLDOWN"
                ) {

                    return res.status(429).json({

                        error:

                            "Debes esperar al menos " +

                            "un minuto antes de " +

                            "solicitar otro enlace."

                    });

                }

                return res.status(503).json({

                    error:

                        "No se pudo enviar el correo. " +

                        "Inténtalo nuevamente más tarde."

                });

            }

            return res.json({

                mensaje:

                    "Hemos enviado un nuevo enlace " +

                    "de verificación a tu correo.",

                emailVerificado: false

            });

        } catch (error) {

            console.error(

                "Error reenviando verificación:",

                error.code || "ERROR_REENVIO"

            );

            return res.status(500).json({

                error:

                    "No se pudo enviar la verificación."

            });

        }

    }

);

// =====================================================
// 17. CAMBIAR CONTRASEÑA DESDE MI CUENTA
// POST /api/auth/cambiar-password
// =====================================================

router.post(

    "/cambiar-password",

    validarOrigen,

    requerirAutenticacion,

    limiteCambioPassword,

    async (req, res) => {

        let transaccionActiva = false;

        try {

            const {

                passwordActual,

                password,

                confirmar

            } = req.body || {};

            if (

                typeof passwordActual !== "string" ||

                !passwordActual ||

                Buffer.byteLength(

                    passwordActual,

                    "utf8"

                ) > MAX_PASSWORD_BYTES

            ) {

                return res.status(400).json({

                    error:

                        "Ingresa tu contraseña actual."

                });

            }

            const errorPassword =
                validarNuevaPassword(

                    password,

                    confirmar

                );

            if (errorPassword) {

                return res.status(400).json({

                    error: errorPassword

                });

            }

            if (passwordActual === password) {

                return res.status(400).json({

                    error:

                        "La nueva contraseña debe ser " +

                        "diferente de la actual."

                });

            }

            const usuarioId =
                Number(req.usuario.id);

            const usuario = db.prepare(`

                SELECT

                    id,

                    password_hash

                FROM usuarios

                WHERE id = ?

                  AND activo = 1

            `).get(usuarioId);

            if (!usuario) {

                return res.status(401).json({

                    error:

                        "La cuenta no está disponible."

                });

            }

            // Verificar la contraseña actual.

            const correcta = await argon2.verify(

                usuario.password_hash,

                passwordActual

            );

            if (!correcta) {

                return res.status(403).json({

                    error:

                        "La contraseña actual es incorrecta."

                });

            }

            // Generar nuevo hash.

            const nuevoHash = await argon2.hash(

                password,

                {

                    type: argon2.argon2id

                }

            );

            // Iniciar transacción.

            db.exec("BEGIN IMMEDIATE;");

            transaccionActiva = true;

            // Comprobar que la sesión sigue activa.

            const sesionVigente =
                obtenerUsuarioAutenticado(req);

            if (

                !sesionVigente ||

                Number(sesionVigente.id) !== usuarioId

            ) {

                db.exec("ROLLBACK;");

                transaccionActiva = false;

                return res.status(401).json({

                    error:

                        "Tu sesión ya no está activa."

                });

            }

            // Actualizar únicamente si la contraseña
            // no fue modificada durante la solicitud.

            const resultado = db.prepare(`

                UPDATE usuarios

                SET

                    password_hash = ?,

                    actualizado_en =
                        CURRENT_TIMESTAMP

                WHERE id = ?

                  AND activo = 1

                  AND password_hash = ?

            `).run(

                nuevoHash,

                usuarioId,

                usuario.password_hash

            );

            if (Number(resultado.changes) !== 1) {

                db.exec("ROLLBACK;");

                transaccionActiva = false;

                return res.status(409).json({

                    error:

                        "La contraseña ha cambiado. " +

                        "Inténtalo nuevamente."

                });

            }

            // Cerrar todas las sesiones anteriores.

            revocarSesionesUsuario(
                usuarioId
            );

            // Invalidar enlaces de recuperación.

            revocarTokensUsuario(

                usuarioId,

                TIPOS_TOKEN.RECUPERACION_PASSWORD

            );

            db.exec("COMMIT;");

            transaccionActiva = false;

            res.clearCookie(

                COOKIE_NAME,

                cookieOptions()

            );

            return res.json({

                mensaje:

                    "Contraseña actualizada correctamente. " +

                    "Debes iniciar sesión nuevamente.",

                requiereLogin: true

            });

        } catch (error) {

            if (transaccionActiva) {

                try {

                    db.exec("ROLLBACK;");

                } catch {

                    console.error(

                        "No se pudo revertir " +

                        "la transacción."

                    );

                }

            }

            console.error(

                "Error cambiando contraseña:",

                error.code || "ERROR_CAMBIO_PASSWORD"

            );

            return res.status(500).json({

                error:

                    "No se pudo cambiar la contraseña."

            });

        }

    }

);

// =====================================================
// 18. EXPORTACIONES
// =====================================================

module.exports = router;

module.exports.requerirAutenticacion =
    requerirAutenticacion;

module.exports.requerirAdministrador =
    requerirAdministrador;

module.exports.autenticacionOpcional =
    autenticacionOpcional;
