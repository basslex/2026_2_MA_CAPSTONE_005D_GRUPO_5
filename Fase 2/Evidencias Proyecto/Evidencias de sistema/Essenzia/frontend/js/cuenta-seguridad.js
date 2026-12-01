
/* =====================================================
   ESSENZIA - SEGURIDAD DE MI CUENTA
   Archivo: frontend/js/cuenta-seguridad.js
===================================================== */

import { obtenerSesion } from "./sesion.js";

// =====================================================
// 1. CONFIGURACIÓN
// =====================================================

const API_URL =
    window.location.port === "5500"
        ? `${window.location.protocol}//${window.location.hostname}:3000`
        : window.location.origin;

const MIN_PASSWORD = 12;

const MAX_PASSWORD_BYTES = 1024;

const $ = selector => document.querySelector(selector);

let inicializado = false;

let enviandoVerificacion = false;

let cambiandoPassword = false;

let usuarioActual = null;

let cooldownHasta = 0;

let temporizador = null;

// =====================================================
// 2. MENSAJES
// =====================================================

function mostrarMensaje(
    selector,
    mensaje,
    tipo = "error"
) {

    const elemento = $(selector);

    if (!elemento) return;

    elemento.textContent = mensaje;

    elemento.className =
        `seguridad-mensaje ${tipo}`;

}

// =====================================================
// 3. CONSULTAR API
// =====================================================

async function solicitarAPI(ruta, cuerpo = {}) {

    const respuesta = await fetch(
        `${API_URL}${ruta}`,
        {
            method: "POST",

            credentials: "include",

            cache: "no-store",

            headers: {
                "Content-Type": "application/json"
            },

            body: JSON.stringify(cuerpo)
        }
    );

    let datos = {};

    try {

        datos = await respuesta.json();

    } catch {

        datos = {};

    }

    return { respuesta, datos };

}

// =====================================================
// 4. COMPROBAR VERIFICACIÓN
// =====================================================

function correoVerificado(usuario) {

    return (
        usuario?.emailVerificado === true ||
        Number(usuario?.emailVerificado) === 1
    );

}

// =====================================================
// 5. ACTUALIZAR BOTÓN DE REENVÍO
// =====================================================

function actualizarBotonVerificacion() {

    const boton = $("#reenviar-verificacion");

    if (!boton) return;

    boton.hidden =
        !usuarioActual ||
        correoVerificado(usuarioActual);

    const segundos = Math.max(
        0,
        Math.ceil(
            (cooldownHasta - Date.now()) / 1000
        )
    );

    boton.disabled =
        enviandoVerificacion ||
        segundos > 0 ||
        boton.hidden;

    if (enviandoVerificacion) {

        boton.textContent = "Enviando correo...";

    } else if (segundos > 0) {

        boton.textContent =
            `Reenviar en ${segundos} s`;

    } else {

        boton.textContent =
            "Enviar correo de verificación";

    }

    if (
        (segundos === 0 || boton.hidden) &&
        temporizador !== null
    ) {

        clearInterval(temporizador);

        temporizador = null;

    }

}

// =====================================================
// 6. TIEMPO DE ESPERA ENTRE ENVÍOS
// =====================================================

function iniciarCooldown(segundos = 60) {

    cooldownHasta =
        Date.now() + segundos * 1000;

    if (temporizador !== null) {

        clearInterval(temporizador);

    }

    temporizador = setInterval(
        actualizarBotonVerificacion,
        1000
    );

    actualizarBotonVerificacion();

}

// =====================================================
// 7. MOSTRAR ESTADO DEL CORREO
// =====================================================

function mostrarEstadoCorreo(usuario) {

    usuarioActual = usuario;

    const email = $("#seguridad-email");

    const estado = $("#seguridad-estado");

    const descripcion =
        $("#seguridad-descripcion");

    const datoVerificacion =
        $("#dato-verificacion");

    const verificado =
        correoVerificado(usuario);

    if (email) {

        email.textContent =
            usuario.email || "No disponible";

    }

    if (estado) {

        estado.textContent = verificado
            ? "✓ Correo verificado"
            : "Correo pendiente de verificación";

        estado.className =
            "seguridad-estado " +
            (verificado
                ? "verificado"
                : "pendiente");

    }

    if (descripcion) {

        descripcion.textContent = verificado
            ? "Tu correo electrónico ha sido confirmado correctamente."
            : "Verifica tu correo para confirmar que te pertenece y proteger tu cuenta.";

    }

    if (datoVerificacion) {

        datoVerificacion.textContent =
            verificado
                ? "Verificado"
                : "Pendiente de verificación";

    }

    actualizarBotonVerificacion();

}

// =====================================================
// 8. ACTUALIZIZAR ESTADO DESDE EL SERVIDOR
// =====================================================

export async function actualizarSeguridad() {

    const usuario = await obtenerSesion();

    if (!usuario) {

        usuarioActual = null;

        actualizarBotonVerificacion();

        mostrarMensaje(
            "#verificacion-mensaje",
            "No se pudo comprobar tu sesión. Recarga la página."
        );

        return null;

    }

    mostrarEstadoCorreo(usuario);

    return usuario;

}

// =====================================================
// 9. REENVIAR CORREO DE VERIFICACIÓN
// =====================================================

async function reenviarVerificacion() {

    if (
        enviandoVerificacion ||
        !usuarioActual ||
        correoVerificado(usuarioActual) ||
        Date.now() < cooldownHasta
    ) {

        return;

    }

    enviandoVerificacion = true;

    actualizarBotonVerificacion();

    mostrarMensaje(
        "#verificacion-mensaje",
        "Preparando tu correo de verificación...",
        "info"
    );

    try {

        const { respuesta, datos } =
            await solicitarAPI(
                "/api/auth/reenviar-verificacion"
            );

        if (respuesta.status === 401) {

            window.location.replace(
                "../auth/login.html"
            );

            return;

        }

        if (!respuesta.ok) {

            mostrarMensaje(
                "#verificacion-mensaje",
                datos.error ||
                "No se pudo enviar el correo."
            );

            if (respuesta.status === 429) {

                const espera = Number(
                    respuesta.headers.get(
                        "Retry-After"
                    )
                );

                iniciarCooldown(
                    Number.isFinite(espera) &&
                    espera > 0
                        ? Math.ceil(espera)
                        : 60
                );

            }

            return;

        }

        if (datos.emailVerificado === true) {

            await actualizarSeguridad();

            mostrarMensaje(
                "#verificacion-mensaje",
                "Tu correo ya está verificado.",
                "success"
            );

            return;

        }

        mostrarMensaje(
            "#verificacion-mensaje",
            datos.mensaje ||
            "Revisa tu bandeja de entrada y la carpeta de spam.",
            "success"
        );

        iniciarCooldown(60);

    } catch {

        mostrarMensaje(
            "#verificacion-mensaje",
            "No se pudo conectar con el servidor."
        );

    } finally {

        enviandoVerificacion = false;

        actualizarBotonVerificacion();

    }

}

// =====================================================
// 10. VALIDAR CONTRASEÑAS
// =====================================================

function validarPasswords(
    passwordActual,
    password,
    confirmar
) {

    if (!passwordActual) {

        return "Ingresa tu contraseña actual.";

    }

    if (password.length < MIN_PASSWORD) {

        return (
            "La nueva contraseña debe tener " +
            "al menos 12 caracteres."
        );

    }

    const encoder = new TextEncoder();

    if (
        encoder.encode(password).length >
            MAX_PASSWORD_BYTES ||
        encoder.encode(passwordActual).length >
            MAX_PASSWORD_BYTES
    ) {

        return "La contraseña es demasiado extensa.";

    }

    if (password !== confirmar) {

        return "Las contraseñas no coinciden.";

    }

    if (passwordActual === password) {

        return (
            "La nueva contraseña debe ser " +
            "diferente de la actual."
        );

    }

    return null;

}

// =====================================================
// 11. MOSTRAR U OCULTAR CONTRASEÑAS
// =====================================================

function configurarVisibilidad() {

    const checkbox = $("#mostrar-passwords");

    if (!checkbox) return;

    checkbox.addEventListener(
        "change",
        () => {

            const tipo = checkbox.checked
                ? "text"
                : "password";

            [
                "#password-actual",
                "#password-nueva",
                "#password-confirmar"
            ].forEach(selector => {

                const input = $(selector);

                if (input) {

                    input.type = tipo;

                }

            });

        }
    );

}

// =====================================================
// 12. LIMPIAR FORMULARIO
// =====================================================

function limpiarFormulario(formulario) {

    formulario.reset();

    [
        "#password-actual",
        "#password-nueva",
        "#password-confirmar"
    ].forEach(selector => {

        const input = $(selector);

        if (input) {

            input.type = "password";

        }

    });

}

// =====================================================
// 13. CAMBIAR CONTRASEÑA
// =====================================================

async function cambiarPassword(evento) {

    evento.preventDefault();

    if (cambiandoPassword) return;

    const formulario = evento.currentTarget;

    if (!formulario.reportValidity()) return;

    const passwordActual =
        $("#password-actual").value;

    const password =
        $("#password-nueva").value;

    const confirmar =
        $("#password-confirmar").value;

    const error = validarPasswords(
        passwordActual,
        password,
        confirmar
    );

    if (error) {

        mostrarMensaje(
            "#password-mensaje",
            error
        );

        return;

    }

    const boton = $("#actualizar-password");

    cambiandoPassword = true;

    let cambioExitoso = false;

    boton.disabled = true;

    boton.textContent =
        "Actualizando contraseña...";

    formulario.setAttribute(
        "aria-busy",
        "true"
    );

    mostrarMensaje(
        "#password-mensaje",
        "Estamos actualizando tu contraseña...",
        "info"
    );

    try {

        const { respuesta, datos } =
            await solicitarAPI(
                "/api/auth/cambiar-password",
                {
                    passwordActual,
                    password,
                    confirmar
                }
            );

        if (respuesta.status === 401) {

            limpiarFormulario(formulario);

            window.location.replace(
                "../auth/login.html"
            );

            return;

        }

        if (!respuesta.ok) {

            mostrarMensaje(
                "#password-mensaje",
                datos.error ||
                "No se pudo actualizar la contraseña."
            );

            return;

        }

        cambioExitoso = true;

        limpiarFormulario(formulario);

        usuarioActual = null;

        actualizarBotonVerificacion();

        formulario
            .querySelectorAll("input, button")
            .forEach(elemento => {

                elemento.disabled = true;

            });

        mostrarMensaje(
            "#password-mensaje",
            datos.mensaje ||
            "Contraseña actualizada. Inicia sesión nuevamente.",
            "success"
        );

        boton.textContent =
            "Contraseña actualizada";

        setTimeout(() => {

            window.location.replace(
                "../auth/login.html"
            );

        }, 1800);

    } catch {

        mostrarMensaje(
            "#password-mensaje",
            "No se pudo confirmar el cambio. Comprueba tu conexión antes de volver a intentarlo."
        );

    } finally {

        formulario.removeAttribute(
            "aria-busy"
        );

        if (!cambioExitoso) {

            cambiandoPassword = false;

            boton.disabled = false;

            boton.textContent =
                "Actualizar contraseña";

        }

    }

}

// =====================================================
// 14. INICIALIZAR SEGURIDAD
// =====================================================

export function iniciarCuentaSeguridad(usuario) {

    if (!usuario) return;

    mostrarEstadoCorreo(usuario);

    if (inicializado) return;

    inicializado = true;

    $("#reenviar-verificacion")
        ?.addEventListener(
            "click",
            reenviarVerificacion
        );

    $("#cambiar-password-form")
        ?.addEventListener(
            "submit",
            cambiarPassword
        );

    configurarVisibilidad();

    window.addEventListener(
        "focus",
        () => {

            if (
                !$("#panel-seguridad")?.hidden &&
                !cambiandoPassword &&
                !enviandoVerificacion
            ) {

                void actualizarSeguridad();

            }

        }
    );

}
