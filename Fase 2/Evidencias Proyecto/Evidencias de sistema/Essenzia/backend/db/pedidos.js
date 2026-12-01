
/* =====================================================
   ESSENZIA - GESTIÓN DE PEDIDOS
   Archivo: backend/db/pedidos.js

   Funcionalidades:
   - Compras como invitado.
   - Compras con cuenta registrada.
   - Registro de información de contacto.
   - Registro de información de despacho.
   - Almacenamiento seguro de tokens de consulta.
   - Registro de productos comprados.
   - Asociación de órdenes de Mercado Pago.
   - Actualización de estados de pago.
   - Descuento automático de inventario.
   - Protección contra descuentos duplicados.
   - Historial de pedidos e inventario.

   ENTORNO: TEST
===================================================== */

const { db } = require("./conexion.js");

// =====================================================
// 1. CONSULTAS PREPARADAS
// =====================================================

const insertarPedido = db.prepare(`
    INSERT INTO pedidos (
        referencia,
        usuario_id,
        cliente_nombre,
        cliente_email,
        cliente_telefono,
        region,
        comuna,
        direccion,
        direccion_adicional,
        token_consulta_hash,
        token_consulta_expira_en,
        total,
        estado_pago,
        estado_preparacion
    )
    VALUES (
        ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?,
        'pendiente',
        'Pendiente'
    )
`);

const insertarDetalle = db.prepare(`
    INSERT INTO pedido_detalles (
        pedido_id,
        producto_id,
        nombre,
        marca,
        cantidad,
        precio
    )
    VALUES (?, ?, ?, ?, ?, ?)
`);

const insertarHistorial = db.prepare(`
    INSERT INTO pedido_historial (
        pedido_id,
        descripcion
    )
    VALUES (?, ?)
`);

// =====================================================
// 2. CREAR PEDIDO
// =====================================================

function crearPedido({
    referencia,
    total,
    productos,
    usuarioId = null,
    clienteNombre,
    clienteEmail,
    clienteTelefono,
    region,
    comuna,
    direccion,
    direccionAdicional = "",
    tokenConsultaHash = null,
    tokenConsultaExpiraEn = null
}) {
    // ================================================
    // VALIDAR DATOS GENERALES
    // ================================================

    if (
        typeof referencia !== "string" ||
        !referencia.trim() ||
        !Number.isSafeInteger(total) ||
        total <= 0 ||
        !Array.isArray(productos) ||
        productos.length === 0
    ) {
        throw new Error(
            "Datos generales del pedido inválidos."
        );
    }

    // ================================================
    // VALIDAR USUARIO
    // ================================================

    if (
        usuarioId !== null &&
        (
            !Number.isSafeInteger(usuarioId) ||
            usuarioId <= 0
        )
    ) {
        throw new Error(
            "Identificador de usuario inválido."
        );
    }

    // ================================================
    // VALIDAR DATOS DE CONTACTO Y DESPACHO
    // ================================================

    const campos = [
        [clienteNombre, "Nombre", 2, 120],
        [clienteEmail, "Correo electrónico", 5, 254],
        [clienteTelefono, "Teléfono", 8, 25],
        [region, "Región", 2, 100],
        [comuna, "Comuna", 2, 100],
        [direccion, "Dirección", 5, 250]
    ];

    for (
        const [valor, nombre, minimo, maximo]
        of campos
    ) {
        if (
            typeof valor !== "string" ||
            valor.trim().length < minimo ||
            valor.trim().length > maximo
        ) {
            throw new Error(
                `${nombre}: información inválida.`
            );
        }
    }

    // ================================================
    // VALIDAR CORREO ELECTRÓNICO
    // ================================================

    const emailNormalizado =
        clienteEmail.trim().toLowerCase();

    const emailValido =
        /^[^\s@]+@[^\s@]+\.[^\s@]+$/
            .test(emailNormalizado);

    if (!emailValido) {
        throw new Error(
            "Correo electrónico inválido."
        );
    }

    // ================================================
    // VALIDAR TELÉFONO
    // ================================================

    const telefonoNormalizado =
        clienteTelefono.trim();

    const cantidadDigitos =
        telefonoNormalizado.replace(/\D/g, "").length;

    if (
        !/^\+?[\d\s()-]+$/.test(telefonoNormalizado) ||
        cantidadDigitos < 8 ||
        cantidadDigitos > 15
    ) {
        throw new Error(
            "Número de teléfono inválido."
        );
    }

    // ================================================
    // VALIDAR INFORMACIÓN ADICIONAL
    // ================================================

    if (
        typeof direccionAdicional !== "string" ||
        direccionAdicional.length > 300
    ) {
        throw new Error(
            "Información adicional inválida."
        );
    }

    // ================================================
    // VALIDAR TOKEN PRIVADO DEL INVITADO
    // ================================================

    if (usuarioId === null) {
        if (
            typeof tokenConsultaHash !== "string" ||
            !/^[a-f0-9]{64}$/.test(tokenConsultaHash) ||
            typeof tokenConsultaExpiraEn !== "string" ||
            !Number.isFinite(
                Date.parse(tokenConsultaExpiraEn)
            ) ||
            Date.parse(tokenConsultaExpiraEn) <= Date.now()
        ) {
            throw new Error(
                "Token de consulta de invitado inválido."
            );
        }

    } else {
        // Los clientes registrados consultarán sus
        // pedidos mediante su sesión autenticada.

        tokenConsultaHash = null;
        tokenConsultaExpiraEn = null;
    }

    // ================================================
    // REGISTRAR PEDIDO MEDIANTE TRANSACCIÓN
    // ================================================

    let transaccionAbierta = false;

    try {
        db.exec("BEGIN IMMEDIATE");

        transaccionAbierta = true;

        const resultado = insertarPedido.run(
            referencia,
            usuarioId,
            clienteNombre.trim(),
            emailNormalizado,
            telefonoNormalizado,
            region.trim(),
            comuna.trim(),
            direccion.trim(),
            direccionAdicional.trim(),
            tokenConsultaHash,
            tokenConsultaExpiraEn,
            total
        );

        const pedidoId = Number(
            resultado.lastInsertRowid
        );

        // ============================================
        // REGISTRAR PRODUCTOS DEL PEDIDO
        // ============================================

        for (const producto of productos) {
            insertarDetalle.run(
                pedidoId,
                producto.id,
                producto.nombre,
                producto.marca,
                producto.cantidad,
                producto.precio
            );
        }

        // ============================================
        // REGISTRAR HISTORIAL
        // ============================================

        const modalidad = usuarioId === null
            ? "invitado"
            : "usuario registrado";

        insertarHistorial.run(
            pedidoId,
            `Pedido creado como ${modalidad}. Pendiente de pago.`
        );

        db.exec("COMMIT");

        transaccionAbierta = false;

        return pedidoId;

    } catch (error) {
        if (transaccionAbierta) {
            try {
                db.exec("ROLLBACK");

            } catch (rollbackError) {
                console.error(
                    "Error revirtiendo creación de pedido:",
                    rollbackError
                );
            }
        }

        throw error;
    }
}

// =====================================================
// 3. ASOCIAR ORDEN DE MERCADO PAGO
// =====================================================

function asociarOrdenMercadoPago(pedidoId, orderId) {
    if (
        !Number.isSafeInteger(pedidoId) ||
        pedidoId <= 0 ||
        typeof orderId !== "string" ||
        !orderId.trim()
    ) {
        throw new Error(
            "Datos de asociación de orden inválidos."
        );
    }

    const resultado = db.prepare(`
        UPDATE pedidos
        SET mercado_pago_order_id = ?,
            actualizado_en = CURRENT_TIMESTAMP
        WHERE id = ?
          AND mercado_pago_order_id IS NULL
    `).run(
        orderId,
        pedidoId
    );

    if (resultado.changes !== 1) {
        throw new Error(
            "No se pudo asociar la orden de Mercado Pago."
        );
    }
}

// =====================================================
// 4. BUSCAR PEDIDO POR ORDEN DE MERCADO PAGO
// =====================================================

function obtenerPedidoPorOrden(orderId) {
    return db.prepare(`
        SELECT *
        FROM pedidos
        WHERE mercado_pago_order_id = ?
    `).get(orderId);
}

// =====================================================
// 5. ACTUALIZAR ESTADO DE PAGO
// =====================================================

function actualizarEstadoPago(pedidoId, estado) {
    const estadosValidos = [
        "pendiente",
        "rechazado",
        "revision"
    ];

    if (!estadosValidos.includes(estado)) {
        throw new Error(
            "Estado de pago inválido."
        );
    }

    let transaccionAbierta = false;

    try {
        db.exec("BEGIN IMMEDIATE");

        transaccionAbierta = true;

        const pedido = db.prepare(`
            SELECT
                estado_pago,
                stock_descontado
            FROM pedidos
            WHERE id = ?
        `).get(pedidoId);

        if (!pedido) {
            throw new Error(
                "Pedido no encontrado."
            );
        }

        let nuevoEstado = estado;

        // ============================================
        // PROTEGER PEDIDOS CON STOCK DESCONTADO
        // ============================================

        if (pedido.stock_descontado === 1) {
            nuevoEstado =
                estado === "revision"
                    ? "revision"
                    : pedido.estado_pago;
        }

        // ============================================
        // PROTEGER PEDIDOS APROBADOS
        // ============================================

        if (
            pedido.estado_pago === "aprobado" &&
            nuevoEstado !== "revision"
        ) {
            nuevoEstado = "aprobado";
        }

        // ============================================
        // ACTUALIZAR ESTADO SI EXISTE UN CAMBIO
        // ============================================

        if (pedido.estado_pago !== nuevoEstado) {
            db.prepare(`
                UPDATE pedidos
                SET estado_pago = ?,
                    actualizado_en = CURRENT_TIMESTAMP
                WHERE id = ?
            `).run(
                nuevoEstado,
                pedidoId
            );

            insertarHistorial.run(
                pedidoId,
                `Pago: ${pedido.estado_pago} → ${nuevoEstado}`
            );
        }

        db.exec("COMMIT");

        transaccionAbierta = false;

        return nuevoEstado;

    } catch (error) {
        if (transaccionAbierta) {
            try {
                db.exec("ROLLBACK");

            } catch (rollbackError) {
                console.error(
                    "Error revirtiendo estado de pago:",
                    rollbackError
                );
            }
        }

        throw error;
    }
}

// =====================================================
// 6. CONFIRMAR PAGO Y DESCONTAR INVENTARIO
// =====================================================

function confirmarPagoYDescontarInventario(pedidoId) {
    if (
        !Number.isSafeInteger(pedidoId) ||
        pedidoId <= 0
    ) {
        throw new Error(
            "Identificador de pedido inválido."
        );
    }

    let transaccionAbierta = false;

    try {
        db.exec("BEGIN IMMEDIATE");

        transaccionAbierta = true;

        const pedido = db.prepare(`
            SELECT
                id,
                estado_pago,
                stock_descontado
            FROM pedidos
            WHERE id = ?
        `).get(pedidoId);

        if (!pedido) {
            throw new Error(
                "Pedido no encontrado."
            );
        }

        // ============================================
        // EVITAR DESCUENTOS DUPLICADOS
        // ============================================

        if (pedido.stock_descontado === 1) {
            db.exec("COMMIT");

            transaccionAbierta = false;

            // No descontar nuevamente el inventario.
            // Conservar el estado actual del pedido.

            return pedido.estado_pago;
        }

        // ============================================
        // OBTENER PRODUCTOS DEL PEDIDO
        // ============================================

        const detalles = db.prepare(`
            SELECT
                producto_id AS productoId,
                SUM(cantidad) AS cantidad
            FROM pedido_detalles
            WHERE pedido_id = ?
            GROUP BY producto_id
        `).all(pedidoId);

        if (detalles.length === 0) {
            throw new Error(
                "El pedido no tiene productos registrados."
            );
        }

        const productos = [];

        let stockInsuficiente = false;

        // ============================================
        // COMPROBAR STOCK ANTES DE DESCONTAR
        // ============================================

        for (const detalle of detalles) {
            const producto = db.prepare(`
                SELECT
                    id,
                    nombre,
                    stock
                FROM productos
                WHERE id = ?
            `).get(detalle.productoId);

            if (
                !producto ||
                !Number.isSafeInteger(detalle.cantidad) ||
                detalle.cantidad <= 0 ||
                !Number.isSafeInteger(producto.stock) ||
                producto.stock < detalle.cantidad
            ) {
                stockInsuficiente = true;

                break;
            }

            productos.push({
                ...producto,
                cantidad: detalle.cantidad
            });
        }

        // ============================================
        // STOCK INSUFICIENTE
        // ============================================

        if (stockInsuficiente) {
            if (pedido.estado_pago !== "revision") {
                db.prepare(`
                    UPDATE pedidos
                    SET estado_pago = 'revision',
                        actualizado_en = CURRENT_TIMESTAMP
                    WHERE id = ?
                `).run(pedidoId);

                insertarHistorial.run(
                    pedidoId,
                    "Pago acreditado. Stock insuficiente: " +
                    "requiere revisión manual."
                );
            }

            db.exec("COMMIT");

            transaccionAbierta = false;

            return "revision";
        }

        // ============================================
        // DESCONTAR PRODUCTOS DEL INVENTARIO
        // ============================================

        for (const producto of productos) {
            const stockAnterior = producto.stock;

            const stockNuevo =
                stockAnterior - producto.cantidad;

            const resultado = db.prepare(`
                UPDATE productos
                SET stock = ?,
                    actualizado_en = CURRENT_TIMESTAMP
                WHERE id = ?
                  AND stock = ?
                  AND stock >= ?
            `).run(
                stockNuevo,
                producto.id,
                stockAnterior,
                producto.cantidad
            );

            if (resultado.changes !== 1) {
                throw new Error(
                    "No se pudo actualizar el stock " +
                    `del producto ${producto.id}.`
                );
            }

            // ========================================
            // REGISTRAR MOVIMIENTO DE INVENTARIO
            // ========================================

            db.prepare(`
                INSERT INTO movimientos_inventario (
                    producto_id,
                    usuario_id,
                    tipo,
                    cantidad,
                    stock_anterior,
                    stock_nuevo,
                    motivo
                )
                VALUES (
                    ?,
                    NULL,
                    'salida',
                    ?,
                    ?,
                    ?,
                    ?
                )
            `).run(
                producto.id,
                producto.cantidad,
                stockAnterior,
                stockNuevo,
                `Venta automática - Pedido #${pedidoId}`
            );
        }

        // ============================================
        // APROBAR PEDIDO
        // ============================================

        const actualizacion = db.prepare(`
            UPDATE pedidos
            SET estado_pago = 'aprobado',
                stock_descontado = 1,
                actualizado_en = CURRENT_TIMESTAMP
            WHERE id = ?
              AND stock_descontado = 0
        `).run(pedidoId);

        if (actualizacion.changes !== 1) {
            throw new Error(
                "No se pudo confirmar el descuento " +
                "del pedido."
            );
        }

        // ============================================
        // REGISTRAR HISTORIAL
        // ============================================

        insertarHistorial.run(
            pedidoId,
            "Pago acreditado. Inventario " +
            "descontado automáticamente."
        );

        db.exec("COMMIT");

        transaccionAbierta = false;

        return "aprobado";

    } catch (error) {
        if (transaccionAbierta) {
            try {
                db.exec("ROLLBACK");

            } catch (rollbackError) {
                console.error(
                    "Error revirtiendo venta:",
                    rollbackError
                );
            }
        }

        throw error;
    }
}

// =====================================================
// 7. LISTAR PEDIDOS
// =====================================================

function listarPedidos() {
    return db.prepare(`
        SELECT
            p.id,
            p.referencia,
            p.mercado_pago_order_id AS orderId,
            p.usuario_id AS usuarioId,

            CASE
                WHEN p.usuario_id IS NULL
                 AND p.token_consulta_hash IS NOT NULL
                    THEN 'Invitado'
                WHEN p.usuario_id IS NULL
                    THEN 'Sin cuenta asociada'
                ELSE 'Registrado'
            END AS modalidad,

            p.cliente_nombre AS cliente,
            p.cliente_email AS email,
            p.cliente_telefono AS telefono,
            p.region,
            p.comuna,
            p.direccion,
            p.direccion_adicional AS direccionAdicional,
            p.total,
            p.estado_pago AS estadoPago,
            p.estado_preparacion AS preparacion,
            p.stock_descontado AS stockDescontado,
            p.creado_en AS fecha,
            COUNT(d.id) AS cantidadProductos

        FROM pedidos p

        LEFT JOIN pedido_detalles d
            ON d.pedido_id = p.id

        GROUP BY p.id

        ORDER BY p.id DESC

        LIMIT 200
    `).all();
}

// =====================================================
// 8. OBTENER DETALLE E HISTORIAL DEL PEDIDO
// =====================================================

function obtenerDetallePedido(id) {
    const pedido = db.prepare(`
        SELECT
            id,
            referencia,
            mercado_pago_order_id,
            usuario_id,
            cliente_nombre,
            cliente_email,
            cliente_telefono,
            region,
            comuna,
            direccion,
            direccion_adicional,
            total,
            estado_pago,
            estado_preparacion,
            stock_descontado,
            creado_en,
            actualizado_en,

            CASE
                WHEN usuario_id IS NULL
                 AND token_consulta_hash IS NOT NULL
                    THEN 'Invitado'
                WHEN usuario_id IS NULL
                    THEN 'Sin cuenta asociada'
                ELSE 'Registrado'
            END AS modalidad

        FROM pedidos

        WHERE id = ?
    `).get(id);

    if (!pedido) {
        return null;
    }

    // ================================================
    // OBTENER PRODUCTOS DEL PEDIDO
    // ================================================

    const productos = db.prepare(`
        SELECT
            producto_id AS productoId,
            nombre,
            marca,
            cantidad,
            precio

        FROM pedido_detalles

        WHERE pedido_id = ?

        ORDER BY id
    `).all(id);

    // ================================================
    // OBTENER HISTORIAL
    // ================================================

    const historial = db.prepare(`
        SELECT
            descripcion,
            creado_en AS fecha

        FROM pedido_historial

        WHERE pedido_id = ?

        ORDER BY id DESC
    `).all(id);

    return {
        ...pedido,
        productos,
        historial
    };
}

// =====================================================
// 9. EXPORTACIONES
// =====================================================
// =====================================================
// ACTUALIZAR ESTADO DE PREPARACIÓN
// =====================================================

function actualizarPreparacionPedido(id, nuevoEstado) {

    const estados = [
        "Pendiente",
        "Preparando",
        "Enviado",
        "Entregado"
    ];

    if (
        !Number.isSafeInteger(id) ||
        id <= 0 ||
        !estados.includes(nuevoEstado)
    ) {
        return {
            ok: false,
            status: 400,
            error: "Datos de preparación inválidos."
        };
    }

    let transaccionAbierta = false;

    try {
        db.exec("BEGIN IMMEDIATE");
        transaccionAbierta = true;

        const pedido = db.prepare(`
            SELECT
                id,
                estado_pago,
                estado_preparacion,
                stock_descontado
            FROM pedidos
            WHERE id = ?
        `).get(id);

        if (!pedido) {
            db.exec("ROLLBACK");
            transaccionAbierta = false;

            return {
                ok: false,
                status: 404,
                error: "Pedido no encontrado."
            };
        }

        if (
            pedido.estado_pago !== "aprobado" ||
            Number(pedido.stock_descontado) !== 1
        ) {
            db.exec("ROLLBACK");
            transaccionAbierta = false;

            return {
                ok: false,
                status: 409,
                error: "El pedido debe tener su pago e inventario confirmados."
            };
        }

        const estadoAnterior = pedido.estado_preparacion;

        if (estadoAnterior === nuevoEstado) {
            db.exec("COMMIT");
            transaccionAbierta = false;

            return {
                ok: true,
                actualizado: false,
                preparacion: nuevoEstado
            };
        }

        const indiceAnterior = estados.indexOf(estadoAnterior);
        const indiceNuevo = estados.indexOf(nuevoEstado);

        if (
            indiceAnterior === -1 ||
            indiceNuevo !== indiceAnterior + 1
        ) {
            db.exec("ROLLBACK");
            transaccionAbierta = false;

            return {
                ok: false,
                status: 409,
                error: "Debes avanzar al siguiente estado de preparación."
            };
        }

        const resultado = db.prepare(`
            UPDATE pedidos
            SET
                estado_preparacion = ?,
                actualizado_en = CURRENT_TIMESTAMP
            WHERE id = ?
              AND estado_pago = 'aprobado'
              AND stock_descontado = 1
              AND estado_preparacion = ?
        `).run(
            nuevoEstado,
            id,
            estadoAnterior
        );

        if (resultado.changes !== 1) {
            throw new Error(
                "No se pudo actualizar la preparación."
            );
        }

        db.prepare(`
            INSERT INTO pedido_historial (
                pedido_id,
                descripcion
            )
            VALUES (?, ?)
        `).run(
            id,
            `Preparación: ${estadoAnterior} → ${nuevoEstado}`
        );

        db.exec("COMMIT");
        transaccionAbierta = false;

        return {
            ok: true,
            actualizado: true,
            preparacion: nuevoEstado
        };

    } catch (error) {

        if (transaccionAbierta) {
            try {
                db.exec("ROLLBACK");
            } catch (rollbackError) {
                console.error(
                    "Error revirtiendo preparación:",
                    rollbackError
                );
            }
        }

        throw error;
    }
}

module.exports = {
    crearPedido,
    asociarOrdenMercadoPago,
    obtenerPedidoPorOrden,
    actualizarEstadoPago,
    confirmarPagoYDescontarInventario,
    listarPedidos,
    obtenerDetallePedido,
    actualizarPreparacionPedido
};
