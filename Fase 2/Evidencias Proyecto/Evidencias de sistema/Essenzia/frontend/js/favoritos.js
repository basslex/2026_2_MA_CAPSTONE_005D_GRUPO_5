/* =====================================================
   ESSENZIA - SISTEMA DE FAVORITOS
   Archivo: frontend/js/favoritos.js

   - Favoritos asociados a la cuenta
   - Comunicación con SQLite mediante API
   - Sincronización de botones
   - Protección contra clics duplicados
   - Manejo de sesiones
===================================================== */

// =====================================================
// 1. CONFIGURACIÓN
// =====================================================

const API_URL =
    window.location.port === "5500"
        ? `${window.location.protocol}//${window.location.hostname}:3000`
        : window.location.origin;

const BASE = new URL("../", import.meta.url);

const favoritos = new Set();

const operacionesPendientes = new Set();

let autenticado = false;

let inicializado = false;

let solicitudActual = null;

// =====================================================
// 2. VALIDAR ID
// =====================================================

function validarId(valor) {

    const id = Number(valor);

    return Number.isSafeInteger(id) && id > 0
        ? id
        : null;

}

// =====================================================
// 3. MOSTRAR NOTIFICACIONES
// =====================================================

let temporizadorNotificacion = null;

function mostrarNotificacion(mensaje) {

    let notificacion = document.querySelector(
        "#favoritos-notificacion"
    );

    if (!notificacion) {

        notificacion = document.createElement("div");

        notificacion.id = "favoritos-notificacion";

        notificacion.className = "favoritos-notificacion";

        notificacion.setAttribute("role", "status");

        document.body.appendChild(notificacion);

    }

    notificacion.textContent = mensaje;

    notificacion.classList.add("visible");

    clearTimeout(temporizadorNotificacion);

    temporizadorNotificacion = setTimeout(() => {

        notificacion.classList.remove("visible");

    }, 3000);

}

// =====================================================
// 4. REALIZAR SOLICITUDES A LA API
// =====================================================

async function solicitarFavoritos(
    ruta = "",
    metodo = "GET"
) {

    const respuesta = await fetch(
        `${API_URL}/api/favoritos${ruta}`,
        {

            method: metodo,

            credentials: "include",

            cache: "no-store",

            headers: {

                Accept: "application/json"

            }

        }
    );

    if (respuesta.status === 401) {

        autenticado = false;

        favoritos.clear();

        actualizarBotonesFavoritos();

        return null;

    }

    const datos = await respuesta.json();

    if (!respuesta.ok) {

        throw new Error(
            datos.error ||
            "No se pudo completar la operación."
        );

    }

    return datos;

}

// =====================================================
// 5. CARGAR FAVORITOS DEL USUARIO
// =====================================================

export async function cargarFavoritos() {

    if (solicitudActual) {

        return solicitudActual;

    }

    solicitudActual = (async () => {

        try {

            const datos = await solicitarFavoritos();

            favoritos.clear();

            if (!datos) {

                autenticado = false;

                return [];

            }

            if (!Array.isArray(datos.favoritos)) {

                throw new Error(
                    "Respuesta de favoritos inválida."
                );

            }

            autenticado = true;

            for (const producto of datos.favoritos) {

                const id = validarId(producto.id);

                if (id) {

                    favoritos.add(id);

                }

            }

            return datos.favoritos;

        } catch (error) {

            console.error(
                "Error cargando favoritos:",
                error
            );

            throw error;

        } finally {

            actualizarBotonesFavoritos();

        }

    })();

    try {

        return await solicitudActual;

    } finally {

        solicitudActual = null;

    }

}

// =====================================================
// 6. COMPROBAR ESTADO DE FAVORITO
// =====================================================

export function esFavorito(productoId) {

    return favoritos.has(
        validarId(productoId)
    );

}

// =====================================================
// 7. CREAR BOTÓN DE FAVORITOS
// =====================================================

export function crearBotonFavorito(productoId) {

    const id = validarId(productoId);

    if (!id) return "";

    const guardado = esFavorito(id);

    return `

        <button
            type="button"
            class="favorito-btn ${guardado ? "activo" : ""}"
            data-favorito="${id}"
            aria-label="${guardado
                ? "Quitar de favoritos"
                : "Agregar a favoritos"}"
            aria-pressed="${guardado}"
            title="${guardado
                ? "Quitar de favoritos"
                : "Agregar a favoritos"}"
            ${operacionesPendientes.has(id) ? "disabled" : ""}
        >

            <svg
                xmlns="http://www.w3.org/2000/svg"
                width="21"
                height="21"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                stroke-width="1.8"
                stroke-linecap="round"
                stroke-linejoin="round"
                aria-hidden="true"
            >

                <path d="
                    M20.84 4.61
                    a5.5 5.5 0 0 0-7.78 0
                    L12 5.67
                    l-1.06-1.06
                    a5.5 5.5 0 0 0-7.78 7.78
                    l1.06 1.06
                    L12 21.23
                    l7.78-7.78
                    1.06-1.06
                    a5.5 5.5 0 0 0 0-7.78
                    z
                "/>

            </svg>

        </button>

    `;

}

// =====================================================
// 8. ACTUALIZAR BOTONES
// =====================================================

export function actualizarBotonesFavoritos() {

    document

        .querySelectorAll("[data-favorito]")

        .forEach(boton => {

            const id = validarId(
                boton.dataset.favorito
            );

            if (!id) return;

            const guardado = favoritos.has(id);

            boton.classList.toggle(
                "activo",
                guardado
            );

            boton.setAttribute(
                "aria-pressed",
                String(guardado)
            );

            const texto = guardado

                ? "Quitar de favoritos"

                : "Agregar a favoritos";

            boton.setAttribute(
                "aria-label",
                texto
            );

            boton.title = texto;

            boton.disabled =
                operacionesPendientes.has(id);

        });

}

// =====================================================
// 9. SOLICITAR INICIO DE SESIÓN
// =====================================================

function solicitarInicioSesion() {

    const continuar = window.confirm(

        "Debes iniciar sesión para guardar perfumes " +

        "en tus favoritos.\n\n" +

        "¿Quieres iniciar sesión ahora?"

    );

    if (!continuar) return;

    window.location.href = new URL(

        "pages/auth/login.html",

        BASE

    ).href;

}

// =====================================================
// 10. AGREGAR O ELIMINAR FAVORITO
// =====================================================

export async function alternarFavorito(productoId) {

    const id = validarId(productoId);

    if (!id) return;

    if (operacionesPendientes.has(id)) {

        return;

    }

    operacionesPendientes.add(id);

    actualizarBotonesFavoritos();

    try {

        if (solicitudActual) {

            await solicitudActual;

        }

        if (!autenticado) {

            await cargarFavoritos();

        }

        if (!autenticado) {

            solicitarInicioSesion();

            return;

        }

        const guardado = favoritos.has(id);

        const metodo = guardado

            ? "DELETE"

            : "POST";

        const datos = await solicitarFavoritos(

            `/${id}`,

            metodo

        );

        if (!datos) {

            solicitarInicioSesion();

            return;

        }

        if (datos.favorito === true) {

            favoritos.add(id);

            mostrarNotificacion(
                "Perfume agregado a tus favoritos."
            );

        } else if (datos.favorito === false) {

            favoritos.delete(id);

            mostrarNotificacion(
                "Perfume eliminado de tus favoritos."
            );

        } else {

            throw new Error(
                "Respuesta de favoritos inválida."
            );

        }

        window.dispatchEvent(

            new CustomEvent(

                "essenzia:favoritos-updated",

                {

                    detail: {

                        productoId: id,

                        favorito: favoritos.has(id),

                        total: favoritos.size

                    }

                }

            )

        );

    } catch (error) {

        console.error(
            "Error actualizando favorito:",
            error
        );

        mostrarNotificacion(
            error.message ||
            "No se pudo actualizar el favorito."
        );

    } finally {

        operacionesPendientes.delete(id);

        actualizarBotonesFavoritos();

    }

}

// =====================================================
// 11. CONFIGURAR EVENTOS
// =====================================================

function configurarEventos() {

    document.addEventListener(

        "click",

        async evento => {

            if (!(evento.target instanceof Element)) {

                return;

            }

            const boton = evento.target.closest(
                "[data-favorito]"
            );

            if (!boton || boton.disabled) return;

            evento.preventDefault();

            await alternarFavorito(
                boton.dataset.favorito
            );

        }

    );

    window.addEventListener(

        "pageshow",

        evento => {

            if (evento.persisted) {

                cargarFavoritos().catch(console.error);

            }

        }

    );

}

// =====================================================
// 12. INICIALIZAR SISTEMA
// =====================================================

export async function iniciarFavoritos() {

    if (inicializado) return;

    inicializado = true;

    configurarEventos();

    try {

        await cargarFavoritos();

    } catch (error) {

        console.error(
            "No se pudieron inicializar los favoritos:",
            error
        );

    }

}