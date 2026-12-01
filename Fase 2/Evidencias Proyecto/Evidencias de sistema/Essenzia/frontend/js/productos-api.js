
/* =====================================================
   ESSENZIA - SERVICIO DE CATÁLOGO
   Archivo: frontend/js/productos-api.js
===================================================== */

const API_URL =
    window.location.port === "5500"
        ? `${window.location.protocol}//${window.location.hostname}:3000`
        : window.location.origin;

// =====================================================
// CONSULTA GENERAL
// =====================================================

async function consultarAPI(ruta) {
    const respuesta = await fetch(`${API_URL}${ruta}`, {
        method: "GET",
        cache: "no-store",
        headers: {
            Accept: "application/json"
        }
    });

    if (!respuesta.ok) {
        const error = new Error(
            respuesta.status === 404
                ? "Producto no encontrado."
                : "No se pudo consultar el catálogo."
        );

        error.status = respuesta.status;
        throw error;
    }

    return respuesta.json();
}

// =====================================================
// OBTENER CATÁLOGO ACTUALIZADO
// =====================================================

export async function obtenerProductos() {
    const datos = await consultarAPI("/api/productos");

    if (!Array.isArray(datos.productos)) {
        throw new Error("El catálogo recibido no es válido.");
    }

    return datos.productos;
}

// =====================================================
// OBTENER PRODUCTO POR ID
// =====================================================

export async function obtenerProductoPorId(id) {
    const productoId = Number(id);

    if (!Number.isSafeInteger(productoId) || productoId <= 0) {
        throw new Error("ID de producto inválido.");
    }

    const datos = await consultarAPI(
        `/api/productos/${productoId}`
    );

    if (!datos.producto) {
        throw new Error("Producto no encontrado.");
    }

    return datos.producto;
}

// =====================================================
// FORMATEAR PRECIOS EN PESOS CHILENOS
// =====================================================

export function formatearPrecio(precio) {
    return new Intl.NumberFormat("es-CL", {
        style: "currency",
        currency: "CLP",
        maximumFractionDigits: 0
    }).format(precio);
}

// =====================================================
// NORMALIZAR TEXTO PARA BÚSQUEDAS
// =====================================================

export function normalizarTexto(texto) {
    return String(texto ?? "")
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .toLowerCase()
        .trim();
}
