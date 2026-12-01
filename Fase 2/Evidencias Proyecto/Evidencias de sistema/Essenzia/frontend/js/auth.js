/* =====================================================
   ESSENZIA - AUTENTICACIÓN DE USUARIOS
   Archivo: frontend/js/auth.js
===================================================== */

const API_URL =
    window.location.port === "5500"
        ? `${window.location.protocol}//${window.location.hostname}:3000`
        : window.location.origin;

const TOKEN_REGEX = /^[a-f0-9]{64}$/;
const MIN_PASSWORD = 12;
const MAX_PASSWORD_BYTES = 1024;

// =====================================================
// 1. FUNCIONES AUXILIARES
// =====================================================

function $(selector) {
    return document.querySelector(selector);
}

function mostrarMensaje(mensaje, tipo = "error") {

    const elemento = $("#auth-message");

    if (!elemento) return;

    elemento.textContent = mensaje;
    elemento.className = `auth-message ${tipo}`;

}

function mostrarElemento(selector, visible = true) {

    const elemento = $(selector);

    if (elemento) {
        elemento.hidden = !visible;
    }

}

// =====================================================
// 2. SOLICITUDES AL BACKEND
// =====================================================

async function solicitarAPI(ruta, opciones = {}) {

    const respuesta = await fetch(`${API_URL}${ruta}`, {

        ...opciones,

        credentials: "include",

        cache: "no-store",

        headers: {
            "Content-Type": "application/json",
            ...opciones.headers
        }

    });

    let datos;

    try {

        datos = await respuesta.json();

    } catch {

        datos = {
            error: "El servidor devolvió una respuesta inesperada."
        };

    }

    return { respuesta, datos };

}

// =====================================================
// 3. CONTROL DE BOTONES
// =====================================================

function configurarBotonCarga(formulario, texto) {

    const boton = formulario.querySelector(
        'button[type="submit"]'
    );

    if (!boton) return () => {};

    const textoOriginal = boton.textContent.trim();

    boton.disabled = true;
    boton.textContent = texto;

    formulario.setAttribute("aria-busy", "true");

    return () => {

        boton.disabled = false;
        boton.textContent = textoOriginal;

        formulario.removeAttribute("aria-busy");

    };

}

// =====================================================
// 4. VALIDACIÓN DE CONTRASEÑAS
// =====================================================

function validarPassword(password, confirmar) {

    if (password.length < MIN_PASSWORD) {

        return "La contraseña debe tener al menos 12 caracteres.";

    }

    const longitudBytes =
        new TextEncoder().encode(password).length;

    if (longitudBytes > MAX_PASSWORD_BYTES) {

        return "La contraseña es demasiado extensa.";

    }

    if (password !== confirmar) {

        return "Las contraseñas no coinciden.";

    }

    return null;

}

// =====================================================
// 5. REGISTRO DE USUARIOS
// =====================================================

function configurarRegistro() {

    const formulario = $("#registro-form");

    if (!formulario) return;

    let procesando = false;

    formulario.addEventListener("submit", async evento => {

        evento.preventDefault();

        if (procesando) return;

        if (!formulario.reportValidity()) return;

        const nombre = $("#registro-nombre").value.trim();

        const email = $("#registro-email").value.trim();

        const password = $("#registro-password").value;

        const confirmar = $("#registro-confirmar").value;

        const errorPassword =
            validarPassword(password, confirmar);

        if (errorPassword) {

            mostrarMensaje(errorPassword);
            return;

        }

        procesando = true;

        const restaurarBoton = configurarBotonCarga(
            formulario,
            "Creando cuenta..."
        );

        mostrarMensaje(
            "Estamos preparando tu cuenta...",
            "info"
        );

        try {

            const { respuesta, datos } = await solicitarAPI(
                "/api/auth/registro",
                {
                    method: "POST",
                    body: JSON.stringify({
                        nombre,
                        email,
                        password,
                        confirmar
                    })
                }
            );

            if (!respuesta.ok) {

                mostrarMensaje(
                    datos.error || "No se pudo crear la cuenta."
                );

                return;

            }

            formulario.reset();

            mostrarElemento("#registro-form", false);

            mostrarElemento("#registro-exitoso", true);

            const correoDestino = $("#registro-correo-destino");

            if (correoDestino) {

                correoDestino.textContent =
                    datos.usuario?.email || email;

            }

            const instrucciones =
                $("#registro-instrucciones");

            if (instrucciones) {

                instrucciones.textContent =
                    datos.correoEnviado === true
                        ? "Revisa tu bandeja de entrada y confirma tu correo electrónico. Recuerda revisar también la carpeta de spam."
                        : "Tu cuenta está creada. Inicia sesión y solicita un enlace de verificación desde Mis datos.";

            }

            mostrarMensaje(
                datos.mensaje || "Cuenta creada correctamente.",
                "success"
            );

        } catch (error) {

            console.error("Error de registro:", error);

            mostrarMensaje(
                "No se pudo conectar con el servidor."
            );

        } finally {

            procesando = false;
            restaurarBoton();

        }

    });

}

// =====================================================
// 6. INICIO DE SESIÓN
// =====================================================

function configurarLogin() {

    const formulario = $("#login-form");

    if (!formulario) return;

    let procesando = false;

    formulario.addEventListener("submit", async evento => {

        evento.preventDefault();

        if (procesando) return;

        if (!formulario.reportValidity()) return;

        const email = $("#login-email").value.trim();

        const password = $("#login-password").value;

        procesando = true;

        const restaurarBoton = configurarBotonCarga(
            formulario,
            "Iniciando sesión..."
        );

        mostrarMensaje(
            "Verificando credenciales...",
            "info"
        );

        try {

            const { respuesta, datos } = await solicitarAPI(
                "/api/auth/login",
                {
                    method: "POST",
                    body: JSON.stringify({
                        email,
                        password
                    })
                }
            );

            if (!respuesta.ok) {

                mostrarMensaje(
                    datos.error || "No se pudo iniciar sesión."
                );

                return;

            }

            mostrarMensaje(
                `¡Bienvenido, ${datos.usuario?.nombre || "Cliente"}!`,
                "success"
            );

            window.location.href = "../../index.html";

        } catch (error) {

            console.error("Error de login:", error);

            mostrarMensaje(
                "No se pudo conectar con el servidor."
            );

        } finally {

            procesando = false;
            restaurarBoton();

        }

    });

}

// =====================================================
// 7. RECUPERACIÓN DE CONTRASEÑA
// =====================================================

function configurarRecuperacion() {

    const formulario = $("#recuperacion-form");

    if (!formulario) return;

    let procesando = false;

    formulario.addEventListener("submit", async evento => {

        evento.preventDefault();

        if (procesando) return;

        if (!formulario.reportValidity()) return;

        const email = $("#recuperacion-email").value.trim();

        procesando = true;

        const restaurarBoton = configurarBotonCarga(
            formulario,
            "Procesando solicitud..."
        );

        mostrarMensaje(
            "Estamos procesando tu solicitud...",
            "info"
        );

        try {

            const { respuesta, datos } = await solicitarAPI(
                "/api/auth/solicitar-recuperacion",
                {
                    method: "POST",
                    body: JSON.stringify({ email })
                }
            );

            if (!respuesta.ok) {

                mostrarMensaje(
                    datos.error || "No se pudo procesar la solicitud."
                );

                return;

            }

            mostrarMensaje(
                datos.mensaje ||
                "Si existe una cuenta asociada a este correo, " +
                "recibirás las instrucciones de recuperación. " +
                "Revisa también tu carpeta de spam.",
                "success"
            );

            formulario.reset();

        } catch (error) {

            console.error(
                "Error solicitando recuperación:",
                error
            );

            mostrarMensaje(
                "No se pudo conectar con el servidor. " +
                "Inténtalo nuevamente."
            );

        } finally {

            procesando = false;
            restaurarBoton();

        }

    });

}

// =====================================================
// 8. OBTENER TOKEN SEGURO
// =====================================================

function obtenerTokenEnlace() {

    const fragmento = window.location.hash.slice(1);

    const parametros = new URLSearchParams(fragmento);

    const tokens = parametros.getAll("token");

    const token = tokens.length === 1
        ? tokens[0]
        : null;

    // Retirar el token de la barra de direcciones.
    // Se conserva únicamente en memoria.

    if (window.location.hash) {

        window.history.replaceState(
            null,
            "",
            window.location.pathname +
            window.location.search
        );

    }

    if (!token || !TOKEN_REGEX.test(token)) {

        return null;

    }

    return token;

}

// =====================================================
// 9. ENLACE DE RECUPERACIÓN INVÁLIDO
// =====================================================

function mostrarEnlaceInvalido(mensaje) {

    mostrarElemento("#restablecimiento-form", false);

    mostrarElemento("#restablecimiento-aviso", false);

    mostrarElemento("#restablecimiento-invalido", true);

    mostrarMensaje(mensaje, "error");

}

// =====================================================
// 10. RESTABLECIMIENTO DE CONTRASEÑA
// =====================================================

function configurarRestablecimiento() {

    const formulario = $("#restablecimiento-form");

    if (!formulario) return;

    let token = obtenerTokenEnlace();

    if (!token) {

        mostrarEnlaceInvalido(
            "El enlace de recuperación no es válido. " +
            "Solicita uno nuevo."
        );

        return;

    }

    mostrarElemento("#restablecimiento-form", true);

    let procesando = false;

    formulario.addEventListener("submit", async evento => {

        evento.preventDefault();

        if (procesando || !token) return;

        if (!formulario.reportValidity()) return;

        const password =
            $("#restablecimiento-password").value;

        const confirmar =
            $("#restablecimiento-confirmar").value;

        const errorPassword =
            validarPassword(password, confirmar);

        if (errorPassword) {

            mostrarMensaje(errorPassword);
            return;

        }

        procesando = true;

        const restaurarBoton = configurarBotonCarga(
            formulario,
            "Actualizando contraseña..."
        );

        mostrarMensaje(
            "Estamos actualizando tu contraseña...",
            "info"
        );

        try {

            const { respuesta, datos } = await solicitarAPI(
                "/api/auth/restablecer-password",
                {
                    method: "POST",
                    body: JSON.stringify({
                        token,
                        password,
                        confirmar
                    })
                }
            );

            if (!respuesta.ok) {

                const mensaje = datos.error ||
                    "No se pudo actualizar la contraseña.";

                const enlaceInvalido =
                    respuesta.status === 400 &&
                    /enlace|expirado|utilizado/i.test(mensaje);

                if (enlaceInvalido) {

                    token = null;

                    formulario.reset();

                    mostrarEnlaceInvalido(mensaje);

                    return;

                }

                mostrarMensaje(mensaje);

                return;

            }

            token = null;

            formulario.reset();

            mostrarElemento("#restablecimiento-form", false);

            mostrarElemento("#restablecimiento-aviso", false);

            mostrarElemento("#restablecimiento-exitoso", true);

            mostrarMensaje(
                "Tu contraseña se ha actualizado correctamente.",
                "success"
            );

        } catch (error) {

            console.error(
                "Error restableciendo contraseña:",
                error
            );

            mostrarMensaje(
                "No se pudo confirmar el cambio. " +
                "Comprueba tu conexión e inténtalo nuevamente."
            );

        } finally {

            procesando = false;
            restaurarBoton();

        }

    });

}

// =====================================================
// 11. VERIFICACIÓN DE CORREO ELECTRÓNICO
// =====================================================

function configurarVerificacion() {

    const formulario = $("#verificacion-form");

    if (!formulario) return;

    let token = obtenerTokenEnlace();

    let procesando = false;

    function mostrarVerificacionInvalida(mensaje) {

        mostrarElemento("#verificacion-form", false);

        mostrarElemento("#verificacion-exitosa", false);

        mostrarElemento("#verificacion-invalida", true);

        mostrarMensaje(mensaje, "error");

    }

    if (!token) {

        mostrarVerificacionInvalida(
            "El enlace de verificación no es válido. " +
            "Solicita uno nuevo desde Mi cuenta."
        );

        return;

    }

    mostrarElemento("#verificacion-form", true);

    formulario.addEventListener("submit", async evento => {

        evento.preventDefault();

        if (procesando || !token) return;

        procesando = true;

        const restaurarBoton = configurarBotonCarga(
            formulario,
            "Verificando correo..."
        );

        mostrarMensaje(
            "Estamos verificando tu correo electrónico...",
            "info"
        );

        try {

            const { respuesta, datos } = await solicitarAPI(
                "/api/auth/verificar-email",
                {
                    method: "POST",
                    body: JSON.stringify({ token })
                }
            );

            if (!respuesta.ok) {

                const mensaje = datos.error ||
                    "No se pudo verificar el correo.";

                if (respuesta.status === 400) {

                    token = null;

                    mostrarVerificacionInvalida(mensaje);

                    return;

                }

                mostrarMensaje(mensaje);

                return;

            }

            if (datos.emailVerificado !== true) {

                mostrarMensaje(
                    "No se pudo confirmar la verificación."
                );

                return;

            }

            token = null;

            mostrarElemento("#verificacion-form", false);

            mostrarElemento("#verificacion-invalida", false);

            mostrarElemento("#verificacion-exitosa", true);

            const titulo = $("#verificacion-titulo");

            const descripcion =
                $("#verificacion-descripcion");

            if (titulo) {

                titulo.textContent = "Verificación completada";

            }

            if (descripcion) {

                descripcion.textContent =
                    "Gracias por confirmar tu cuenta Essenzia.";

            }

            mostrarMensaje(
                datos.mensaje ||
                "Tu correo electrónico ha sido verificado.",
                "success"
            );

        } catch (error) {

            console.error(
                "Error verificando correo:",
                error
            );

            mostrarMensaje(
                "No se pudo conectar con el servidor. " +
                "Inténtalo nuevamente."
            );

        } finally {

            procesando = false;
            restaurarBoton();

        }

    });

}

// =====================================================
// 12. INICIALIZACIÓN
// =====================================================

function iniciarAuth() {

    configurarRegistro();

    configurarLogin();

    configurarRecuperacion();

    configurarRestablecimiento();

    configurarVerificacion();

}

if (document.readyState === "loading") {

    document.addEventListener(
        "DOMContentLoaded",
        iniciarAuth
    );

} else {

    iniciarAuth();

}