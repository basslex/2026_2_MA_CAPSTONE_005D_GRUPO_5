
/* =====================================================
   ESSENZIA - SESIÓN DE MI CUENTA
   Archivo: frontend/js/cuenta-sesion.js
===================================================== */

import {
    obtenerSesion,
    cerrarSesion
} from "./sesion.js";

const $ = selector => document.querySelector(selector);

let usuarioActual = null;

let cerrandoSesion = false;

// =====================================================
// 1. ACTUALIZAR TEXTO
// =====================================================

function actualizarTexto(selector, valor) {

    const elemento = $(selector);

    if (elemento) {

        elemento.textContent = valor;

    }

}

// =====================================================
// 2. MOSTRAR INFORMACIÓN DEL USUARIO
// =====================================================

function mostrarUsuario(usuario) {

    const nombre = String(
        usuario.nombre || "Cliente"
    );

    const email = String(
        usuario.email || "No disponible"
    );

    actualizarTexto(
        "#usuario-nombre",
        nombre
    );

    actualizarTexto(
        "#usuario-email",
        email
    );

    actualizarTexto(
        "#usuario-inicial",
        nombre.charAt(0).toUpperCase()
    );

    actualizarTexto(
        "#cuenta-bienvenida",
        `Bienvenido, ${nombre}`
    );

    actualizarTexto(
        "#dato-nombre",
        nombre
    );

    actualizarTexto(
        "#dato-email",
        email
    );

    actualizarTexto(
        "#dato-rol",
        usuario.rol === "admin"
            ? "Administrador"
            : "Cliente"
    );

    actualizarTexto(
        "#dato-verificacion",
        usuario.emailVerificado
            ? "Verificado"
            : "Pendiente de verificación"
    );

}

// =====================================================
// 3. CONFIGURAR ACCESO ADMINISTRATIVO
// =====================================================

function configurarAccesoAdmin(usuario) {

    const menu = $(".cuenta-menu");

    const enlaceExistente = $("#enlace-admin");

    if (usuario.rol !== "admin") {

        enlaceExistente?.remove();

        return;

    }

    if (!menu || enlaceExistente) return;

    const enlace = document.createElement("a");

    enlace.id = "enlace-admin";

    enlace.className = "menu-item";

    enlace.href = "../admin/dashboard.html";

    enlace.textContent = "◈ Panel administrativo";

    menu.appendChild(enlace);

}

// =====================================================
// 4. CERRAR SESIÓN
// =====================================================

async function gestionarCierreSesion(evento) {

    evento.preventDefault();

    if (cerrandoSesion) return;

    const acceso = $("#cuenta-acceso");

    if (!acceso) return;

    cerrandoSesion = true;

    acceso.style.pointerEvents = "none";

    acceso.setAttribute("aria-disabled", "true");

    acceso.textContent = "Cerrando sesión...";

    try {

        await cerrarSesion();

        usuarioActual = null;

        window.location.replace(
            "../../index.html"
        );

    } catch (error) {

        console.error(
            "Error cerrando sesión:",
            error
        );

        acceso.textContent = "Cerrar sesión";

        acceso.style.pointerEvents = "";

        acceso.removeAttribute("aria-disabled");

        alert(
            "No se pudo cerrar la sesión. " +
            "Inténtalo nuevamente."
        );

    } finally {

        cerrandoSesion = false;

    }

}

// =====================================================
// 5. CONFIGURAR BOTÓN DE SESIÓN
// =====================================================

function configurarBotonSesion() {

    const acceso = $("#cuenta-acceso");

    if (!acceso) return;

    acceso.textContent = "Cerrar sesión";

    acceso.href = "#cerrar-sesion";

    acceso.removeEventListener(
        "click",
        gestionarCierreSesion
    );

    acceso.addEventListener(
        "click",
        gestionarCierreSesion
    );

}

// =====================================================
// 6. OBTENER USUARIO ACTUAL
// =====================================================

export function obtenerUsuarioActual() {

    return usuarioActual;

}

// =====================================================
// 7. INICIALIZAR SESIÓN
// =====================================================

export async function iniciarCuentaSesion() {

    const usuario = await obtenerSesion();

    if (!usuario) {

        usuarioActual = null;

        window.location.replace(
            "../auth/login.html"
        );

        return null;

    }

    usuarioActual = usuario;

    mostrarUsuario(usuario);

    configurarBotonSesion();

    configurarAccesoAdmin(usuario);

    return usuario;

}
