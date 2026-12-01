
/* =====================================================
   ESSENZIA - MODELO DE PEDIDOS DEL CLIENTE
   Archivo: backend/db/pedidos-cliente.js

   Funcionalidades:
   - Consultar pedidos propios.
   - Contabilizar pedidos.
   - Consultar productos comprados.
   - Consultar información de despacho.
   - Consultar estados de pago y preparación.
===================================================== */

const { db } = require("./conexion.js");

// =====================================================
// 1. VALIDAR IDENTIFICADORES
// =====================================================

function validarId(valor) {

    return Number.isSafeInteger(valor) && valor > 0;

}

// =====================================================
// 2. CONTABILIZAR PEDIDOS DEL CLIENTE
// =====================================================

function contarPedidosCliente(usuarioId) {

    if (!validarId(usuarioId)) {

        throw new Error("Usuario inválido.");

    }

    const resultado = db.prepare(`
        SELECT COUNT(*) AS total
        FROM pedidos
        WHERE usuario_id = ?
    `).get(usuarioId);

    return Number(resultado.total);

}

// =====================================================
// 3. LISTAR PEDIDOS DEL CLIENTE
// =====================================================

function listarPedidosCliente(
    usuarioId,
    limite = 20,
    desplazamiento = 0
) {

    if (!validarId(usuarioId)) {

        throw new Error("Usuario inválido.");

    }

    if (
        !Number.isSafeInteger(limite) ||
        limite < 1 ||
        limite > 100 ||
        !Number.isSafeInteger(desplazamiento) ||
        desplazamiento < 0
    ) {

        throw new Error("Paginación inválida.");

    }

    return db.prepare(`
        SELECT
            p.id,
            p.referencia,
            p.total,
            p.estado_pago AS estadoPago,
            p.estado_preparacion AS preparacion,
            p.creado_en AS fecha,
            p.actualizado_en AS actualizadoEn,

            COALESCE(
                SUM(d.cantidad),
                0
            ) AS cantidadProductos

        FROM pedidos p

        LEFT JOIN pedido_detalles d
            ON d.pedido_id = p.id

        WHERE p.usuario_id = ?

        GROUP BY p.id

        ORDER BY p.id DESC

        LIMIT ? OFFSET ?
    `).all(
        usuarioId,
        limite,
        desplazamiento
    );

}

// =====================================================
// 4. OBTENER DETALLE DE UN PEDIDO PROPIO
// =====================================================

function obtenerPedidoCliente(usuarioId, pedidoId) {

    if (
        !validarId(usuarioId) ||
        !validarId(pedidoId)
    ) {

        return null;

    }

    // Verificar la propiedad directamente en SQLite.

    const pedido = db.prepare(`
        SELECT
            id,
            referencia,

            cliente_nombre AS cliente,
            cliente_email AS email,
            cliente_telefono AS telefono,

            region,
            comuna,
            direccion,
            direccion_adicional AS direccionAdicional,

            total,

            estado_pago AS estadoPago,
            estado_preparacion AS preparacion,

            creado_en AS fecha,
            actualizado_en AS actualizadoEn

        FROM pedidos

        WHERE id = ?
          AND usuario_id = ?
    `).get(
        pedidoId,
        usuarioId
    );

    if (!pedido) {

        return null;

    }

    // Recuperar los precios originales de la compra.

    const productos = db.prepare(`
        SELECT
            producto_id AS productoId,
            nombre,
            marca,
            cantidad,
            precio,
            cantidad * precio AS subtotal

        FROM pedido_detalles

        WHERE pedido_id = ?

        ORDER BY id ASC
    `).all(pedidoId);

    return {

        ...pedido,

        productos

    };

}

// =====================================================
// 5. EXPORTACIONES
// =====================================================

module.exports = {

    contarPedidosCliente,

    listarPedidosCliente,

    obtenerPedidoCliente

};
