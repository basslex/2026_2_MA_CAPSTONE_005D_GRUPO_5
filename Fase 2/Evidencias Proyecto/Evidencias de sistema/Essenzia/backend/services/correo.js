/* =====================================================
   ESSENZIA - SERVICIO DE CORREO ELECTRÓNICO
   Archivo: backend/services/correo.js
===================================================== */

const nodemailer = require("nodemailer");

// =====================================================
// 1. CONFIGURACIÓN SMTP
// =====================================================

let transportador = null;

function obtenerTransportador() {

    if (transportador) {

        return transportador;

    }

    const host = process.env.SMTP_HOST;
    const puerto = Number(process.env.SMTP_PORT);
    const usuario = process.env.SMTP_USER;
    const password = process.env.SMTP_PASS;

    const seguro =
        process.env.SMTP_SECURE === "true";

    if (
        !host ||
        !puerto ||
        !usuario ||
        !password
    ) {

        throw new Error(
            "La configuración SMTP está incompleta."
        );

    }

    transportador = nodemailer.createTransport({

        host,

        port: puerto,

        secure: seguro,

        auth: {

            user: usuario,

            pass: password

        },

        connectionTimeout: 10000,

        greetingTimeout: 10000,

        socketTimeout: 20000,

        disableFileAccess: true,

        disableUrlAccess: true

    });

    return transportador;

}

// =====================================================
// 2. VERIFICAR CONEXIÓN SMTP
// =====================================================

async function verificarConexionCorreo() {

    await obtenerTransportador().verify();

    return true;

}

// =====================================================
// 3. ESCAPAR CONTENIDO HTML
// =====================================================

function escaparHTML(valor) {

    return String(valor ?? "")

        .replace(/&/g, "&amp;")

        .replace(/</g, "&lt;")

        .replace(/>/g, "&gt;")

        .replace(/"/g, "&quot;")

        .replace(/'/g, "&#39;");

}

// =====================================================
// 4. CONSTRUIR ENLACES SEGUROS
// =====================================================

function construirEnlace(pagina, token) {

    const frontend = process.env.FRONTEND_URL;

    if (!frontend) {

        throw new Error(
            "FRONTEND_URL no está configurada."
        );

    }

    const base = new URL(frontend);

    if (base.protocol !== "https:") {

        throw new Error(
            "Los enlaces de seguridad requieren HTTPS."
        );

    }

    const rutaBase =
        base.href.replace(/\/+$/, "") + "/";

    const enlace = new URL(
        `pages/auth/${pagina}`,
        rutaBase
    );

    enlace.hash = new URLSearchParams({

        token

    }).toString();

    return enlace.href;

}

// =====================================================
// 5. PLANTILLA VISUAL ESSENZIA
// =====================================================

function crearPlantilla({

    nombre,

    titulo,

    descripcion,

    textoBoton,

    enlace,

    aviso

}) {

    return `

    <!DOCTYPE html>

    <html lang="es">

    <body style="
        margin:0;
        padding:30px 15px;
        background:#f5f3ef;
        font-family:Arial,sans-serif;
        color:#181818;
    ">

        <div style="
            max-width:580px;
            margin:auto;
            background:#ffffff;
            border:1px solid #e7e2da;
            border-radius:12px;
            overflow:hidden;
        ">

            <div style="
                background:#173d39;
                padding:35px;
                text-align:center;
            ">

                <h1 style="
                    color:#d4b77c;
                    font-family:Georgia,serif;
                    font-size:36px;
                    font-weight:normal;
                    margin:0;
                ">
                    Essenzia.
                </h1>

                <p style="
                    color:#ffffff;
                    font-size:10px;
                    letter-spacing:3px;
                    margin-bottom:0;
                ">
                    PERFUMERÍA DE AUTOR
                </p>

            </div>

            <div style="padding:35px;">

                <p style="
                    color:#9b7a40;
                    font-size:11px;
                    letter-spacing:2px;
                    font-weight:bold;
                ">
                    SEGURIDAD DE TU CUENTA
                </p>

                <h2 style="
                    font-family:Georgia,serif;
                    font-size:28px;
                    color:#173d39;
                    font-weight:normal;
                ">
                    ${escaparHTML(titulo)}
                </h2>

                <p style="font-size:15px;">
                    Hola, ${escaparHTML(nombre)}.
                </p>

                <p style="
                    font-size:14px;
                    line-height:1.8;
                    color:#555555;
                ">
                    ${escaparHTML(descripcion)}
                </p>

                <div style="
                    text-align:center;
                    margin:35px 0;
                ">

                    <a
                        href="${escaparHTML(enlace)}"
                        style="
                            display:inline-block;
                            padding:16px 28px;
                            background:#173d39;
                            color:#ffffff;
                            text-decoration:none;
                            border-radius:6px;
                            font-size:14px;
                            font-weight:bold;
                        "
                    >
                        ${escaparHTML(textoBoton)}
                    </a>

                </div>

                <p style="
                    font-size:12px;
                    line-height:1.7;
                    color:#777777;
                ">
                    ${escaparHTML(aviso)}
                </p>

                <p style="
                    font-size:12px;
                    line-height:1.7;
                    color:#777777;
                ">
                    Si el botón no funciona, copia
                    el siguiente enlace en tu navegador:
                </p>

                <p style="
                    font-size:11px;
                    color:#173d39;
                    overflow-wrap:anywhere;
                    word-break:break-all;
                ">
                    ${escaparHTML(enlace)}
                </p>

            </div>

            <div style="
                padding:25px;
                background:#faf9f7;
                text-align:center;
                border-top:1px solid #e7e2da;
            ">

                <p style="
                    font-size:12px;
                    color:#777777;
                    line-height:1.7;
                    margin:0;
                ">
                    El arte de encontrar tu esencia.
                    <br>
                    © ${new Date().getFullYear()}
                    Essenzia · Perfumería de autor
                </p>

            </div>

        </div>

    </body>

    </html>

    `;

}

// =====================================================
// 6. ENVIAR CORREO
// =====================================================

async function enviarCorreo({

    destinatario,

    asunto,

    texto,

    html

}) {

    const resultado =
        await obtenerTransportador().sendMail({

            from: {

                name:
                    process.env.SMTP_FROM_NAME ||
                    "Essenzia",

                address: process.env.SMTP_USER

            },

            to: destinatario,

            subject: asunto,

            text: texto,

            html

        });

    return {

        messageId: resultado.messageId,

        aceptados: resultado.accepted,

        rechazados: resultado.rejected

    };

}

// =====================================================
// 7. CORREO DE VERIFICACIÓN
// =====================================================

async function enviarCorreoVerificacion({

    nombre,

    email,

    token

}) {

    const enlace = construirEnlace(

        "verificar-correo.html",

        token

    );

    const titulo = "Verifica tu correo electrónico";

    const descripcion =
        "Gracias por formar parte de Essenzia. " +
        "Confirma tu correo electrónico para " +
        "verificar la titularidad de tu cuenta.";

    const aviso =
        "Este enlace tiene una vigencia de 24 horas " +
        "y solo puede utilizarse una vez. " +
        "Si no creaste esta cuenta, puedes " +
        "ignorar este mensaje.";

    return enviarCorreo({

        destinatario: email,

        asunto: "Verifica tu cuenta Essenzia",

        texto: [
            `Hola, ${nombre}.`,
            descripcion,
            enlace,
            aviso
        ].join("\n\n"),

        html: crearPlantilla({

            nombre,

            titulo,

            descripcion,

            textoBoton: "Verificar mi correo",

            enlace,

            aviso

        })

    });

}

// =====================================================
// 8. CORREO DE RECUPERACIÓN DE CONTRASEÑA
// =====================================================

async function enviarCorreoRecuperacion({

    nombre,

    email,

    token

}) {

    const enlace = construirEnlace(

        "restablecer-password.html",

        token

    );

    const titulo = "Recupera tu contraseña";

    const descripcion =
        "Recibimos una solicitud para restablecer " +
        "la contraseña de tu cuenta Essenzia. " +
        "Utiliza el siguiente botón para crear " +
        "una nueva contraseña.";

    const aviso =
        "Este enlace tiene una vigencia de 30 minutos " +
        "y solo puede utilizarse una vez. " +
        "Si no solicitaste este cambio, ignora " +
        "este correo.";

    return enviarCorreo({

        destinatario: email,

        asunto: "Recupera tu contraseña | Essenzia",

        texto: [
            `Hola, ${nombre}.`,
            descripcion,
            enlace,
            aviso
        ].join("\n\n"),

        html: crearPlantilla({

            nombre,

            titulo,

            descripcion,

            textoBoton: "Restablecer contraseña",

            enlace,

            aviso

        })

    });

}

// =====================================================
// 9. EXPORTACIONES
// =====================================================

module.exports = {

    verificarConexionCorreo,

    enviarCorreo,

    enviarCorreoVerificacion,

    enviarCorreoRecuperacion

};