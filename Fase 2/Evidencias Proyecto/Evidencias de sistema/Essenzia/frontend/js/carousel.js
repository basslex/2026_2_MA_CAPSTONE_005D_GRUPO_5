
/* =====================================================
   ESSENZIA - CARRUSEL PRINCIPAL
   Archivo: frontend/js/carousel.js
===================================================== */

// =====================================================
// 1. CONFIGURACIÓN
// =====================================================

const INTERVALO_CARRUSEL = 6000;

const DISTANCIA_DESLIZAMIENTO = 50;

// =====================================================
// 2. INICIALIZAR CARRUSEL
// =====================================================

function iniciarCarrusel() {

    const carrusel = document.querySelector(
        "#essenzia-carousel"
    );

    if (!carrusel) return;

    const diapositivas = Array.from(
        carrusel.querySelectorAll(".ez-carousel-slide")
    );

    const indicadores = Array.from(
        carrusel.querySelectorAll(".ez-carousel-dot")
    );

    const anterior = carrusel.querySelector(
        ".ez-carousel-prev"
    );

    const siguiente = carrusel.querySelector(
        ".ez-carousel-next"
    );

    const botonPausa = carrusel.querySelector(
        ".ez-carousel-pause"
    );

    const pista = carrusel.querySelector(
        ".ez-carousel-track"
    );

    const total = diapositivas.length;

    if (total === 0) return;

    if (carrusel.dataset.inicializado === "true") {
        return;
    }

    carrusel.dataset.inicializado = "true";

    // =================================================
    // 3. ESTADO DEL CARRUSEL
    // =================================================

    let indiceActual = 0;

    let temporizador = null;

    let cursorEncima = false;

    let focoDentro = false;

    let gestoActivo = false;

    let inicioX = 0;

    let inicioY = 0;

    const movimientoReducido = window.matchMedia(
        "(prefers-reduced-motion: reduce)"
    );

    let pausaManual = movimientoReducido.matches;

    // =================================================
    // 4. MOSTRAR DIAPOSITIVA
    // =================================================

    function mostrarDiapositiva(indice) {

        indiceActual = ((indice % total) + total) % total;

        diapositivas.forEach((diapositiva, posicion) => {

            const activa = posicion === indiceActual;

            diapositiva.classList.toggle(
                "is-active",
                activa
            );

            diapositiva.setAttribute(
                "aria-hidden",
                String(!activa)
            );

            diapositiva.inert = !activa;

        });

        indicadores.forEach((indicador, posicion) => {

            const activo = posicion === indiceActual;

            indicador.classList.toggle(
                "is-active",
                activo
            );

            if (activo) {

                indicador.setAttribute(
                    "aria-current",
                    "true"
                );

            } else {

                indicador.removeAttribute(
                    "aria-current"
                );

            }

        });

    }

    // =================================================
    // 5. DETENER REPRODUCCIÓN AUTOMÁTICA
    // =================================================

    function detenerReproduccion() {

        if (temporizador !== null) {

            clearInterval(temporizador);

            temporizador = null;

        }

    }

    // =================================================
    // 6. COMPROBAR SI PUEDE REPRODUCIRSE
    // =================================================

    function puedeReproducirse() {

        return (
            total > 1 &&
            !pausaManual &&
            !cursorEncima &&
            !focoDentro &&
            !gestoActivo &&
            !document.hidden &&
            !movimientoReducido.matches
        );

    }

    // =================================================
    // 7. REPRODUCCIÓN AUTOMÁTICA
    // =================================================

    function iniciarReproduccion() {

        detenerReproduccion();

        const reproducir = puedeReproducirse();

        pista?.setAttribute(
            "aria-live",
            reproducir ? "off" : "polite"
        );

        if (!reproducir) return;

        temporizador = setInterval(() => {

            mostrarDiapositiva(indiceActual + 1);

        }, INTERVALO_CARRUSEL);

    }

    // =================================================
    // 8. NAVEGACIÓN MANUAL
    // =================================================

    function navegar(indice) {

        mostrarDiapositiva(indice);

        iniciarReproduccion();

    }

    anterior?.addEventListener("click", () => {

        navegar(indiceActual - 1);

    });

    siguiente?.addEventListener("click", () => {

        navegar(indiceActual + 1);

    });

    // =================================================
    // 9. INDICADORES
    // =================================================

    indicadores.forEach((indicador, posicion) => {

        indicador.addEventListener("click", () => {

            navegar(posicion);

        });

    });

    // =================================================
    // 10. ACTUALIZAR BOTÓN DE PAUSA
    // =================================================

    function actualizarBotonPausa() {

        if (!botonPausa) return;

        const pausado =
            pausaManual || movimientoReducido.matches;

        botonPausa.textContent = pausado ? "▶" : "Ⅱ";

        botonPausa.disabled =
            movimientoReducido.matches;

        const etiqueta = movimientoReducido.matches
            ? "Reproducción automática desactivada"
            : pausado
                ? "Reproducir carrusel"
                : "Pausar carrusel";

        botonPausa.setAttribute(
            "aria-label",
            etiqueta
        );

        botonPausa.title = etiqueta;

    }

    botonPausa?.addEventListener("click", () => {

        if (movimientoReducido.matches) return;

        pausaManual = !pausaManual;

        actualizarBotonPausa();

        iniciarReproduccion();

    });

    // =================================================
    // 11. PAUSAR AL PASAR EL CURSOR
    // =================================================

    carrusel.addEventListener("mouseenter", () => {

        cursorEncima = true;

        iniciarReproduccion();

    });

    carrusel.addEventListener("mouseleave", () => {

        cursorEncima = false;

        iniciarReproduccion();

    });

    // =================================================
    // 12. PAUSAR DURANTE NAVEGACIÓN CON TECLADO
    // =================================================

    carrusel.addEventListener("focusin", () => {

        focoDentro = true;

        iniciarReproduccion();

    });

    carrusel.addEventListener("focusout", evento => {

        if (
            evento.relatedTarget &&
            carrusel.contains(evento.relatedTarget)
        ) {
            return;
        }

        focoDentro = false;

        iniciarReproduccion();

    });

    // =================================================
    // 13. NAVEGACIÓN MEDIANTE TECLADO
    // =================================================

    carrusel.addEventListener("keydown", evento => {

        if (
            evento.altKey ||
            evento.ctrlKey ||
            evento.metaKey
        ) {
            return;
        }

        switch (evento.key) {

            case "ArrowLeft":

                evento.preventDefault();

                navegar(indiceActual - 1);

                break;

            case "ArrowRight":

                evento.preventDefault();

                navegar(indiceActual + 1);

                break;

            case "Home":

                evento.preventDefault();

                navegar(0);

                break;

            case "End":

                evento.preventDefault();

                navegar(total - 1);

                break;

        }

    });

    // =================================================
    // 14. NAVEGACIÓN TÁCTIL
    // =================================================

    carrusel.addEventListener("touchstart", evento => {

        if (evento.touches.length !== 1) {

            gestoActivo = false;

            iniciarReproduccion();

            return;

        }

        inicioX = evento.touches[0].clientX;

        inicioY = evento.touches[0].clientY;

        gestoActivo = true;

        iniciarReproduccion();

    }, { passive: true });

    carrusel.addEventListener("touchend", evento => {

        if (!gestoActivo) return;

        const toque = evento.changedTouches[0];

        gestoActivo = false;

        if (!toque) {

            iniciarReproduccion();

            return;

        }

        const distanciaX = toque.clientX - inicioX;

        const distanciaY = toque.clientY - inicioY;

        const desplazamientoHorizontal =
            Math.abs(distanciaX) >
            Math.abs(distanciaY) * 1.3;

        if (
            desplazamientoHorizontal &&
            Math.abs(distanciaX) >=
                DISTANCIA_DESLIZAMIENTO
        ) {

            if (distanciaX < 0) {

                navegar(indiceActual + 1);

            } else {

                navegar(indiceActual - 1);

            }

        } else {

            iniciarReproduccion();

        }

    }, { passive: true });

    carrusel.addEventListener("touchcancel", () => {

        gestoActivo = false;

        iniciarReproduccion();

    }, { passive: true });

    // =================================================
    // 15. VISIBILIDAD DE LA PESTAÑA
    // =================================================

    document.addEventListener(
        "visibilitychange",
        iniciarReproduccion
    );

    // =================================================
    // 16. PREFERENCIAS DE MOVIMIENTO
    // =================================================

    movimientoReducido.addEventListener("change", () => {

        if (movimientoReducido.matches) {

            pausaManual = true;

        }

        actualizarBotonPausa();

        iniciarReproduccion();

    });

    // =================================================
    // 17. REGRESO A LA PÁGINA
    // =================================================

    window.addEventListener("pagehide", () => {

        detenerReproduccion();

    });

    window.addEventListener("pageshow", () => {

        cursorEncima = carrusel.matches(":hover");

        focoDentro = carrusel.contains(
            document.activeElement
        );

        gestoActivo = false;

        iniciarReproduccion();

    });

    // =================================================
    // 18. ESTADO INICIAL
    // =================================================

    mostrarDiapositiva(0);

    actualizarBotonPausa();

    iniciarReproduccion();

    console.info(
        `Essenzia: carrusel inicializado (${total} banners).`
    );

}

// =====================================================
// 19. EJECUTAR AL CARGAR LA PÁGINA
// =====================================================

if (document.readyState === "loading") {

    document.addEventListener(
        "DOMContentLoaded",
        iniciarCarrusel,
        { once: true }
    );

} else {

    iniciarCarrusel();

}
