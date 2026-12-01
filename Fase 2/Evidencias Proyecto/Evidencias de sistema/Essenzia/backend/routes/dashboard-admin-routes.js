/* =====================================================
   ESSENZIA - DASHBOARD ADMINISTRATIVO
   Archivo: backend/routes/dashboard-admin-routes.js
===================================================== */

const express = require("express");
const { db } = require("../db/conexion.js");

const {
    requerirAutenticacion,
    requerirAdministrador
} = require("./auth-routes.js");

const router = express.Router();

// =====================================================
// 1. SEGURIDAD
// =====================================================

router.use(requerirAutenticacion);
router.use(requerirAdministrador);

// =====================================================
// 2. INDICADORES PRINCIPALES
// =====================================================

function obtenerIndicadores() {

    const pedidos = db.prepare(`
        SELECT
            COUNT(*) AS totalPedidos,

            COALESCE(SUM(
                CASE
                    WHEN estado_pago = 'aprobado'
                    THEN total
                    ELSE 0
                END
            ), 0) AS ventasAprobadas,

            COUNT(
                CASE
                    WHEN estado_pago = 'aprobado'
                    THEN 1
                END
            ) AS pedidosAprobados

        FROM pedidos
    `).get();

    const clientes = db.prepare(`
        SELECT COUNT(*) AS clientesRegistrados
        FROM usuarios
        WHERE rol = 'cliente'
    `).get();

    const productos = db.prepare(`
        SELECT
            COUNT(*) AS productosActivos,

            COALESCE(SUM(stock), 0)
                AS unidadesDisponibles,

            COUNT(
                CASE WHEN stock <= 0 THEN 1 END
            ) AS productosAgotados,

            COUNT(
                CASE
                    WHEN stock > 0 AND stock <= 5
                    THEN 1
                END
            ) AS productosStockBajo

        FROM productos
        WHERE activo = 1
    `).get();

    return {
        ...pedidos,
        ...clientes,
        ...productos,

        ticketPromedio:
            pedidos.pedidosAprobados > 0
                ? Math.round(
                    pedidos.ventasAprobadas /
                    pedidos.pedidosAprobados
                )
                : 0
    };
}

// =====================================================
// 3. VENTAS DE LOS ÚLTIMOS 7 DÍAS
// =====================================================

function obtenerVentasSemanales() {

    const hoy = new Intl.DateTimeFormat("en-CA", {
        timeZone: "America/Santiago",
        year: "numeric",
        month: "2-digit",
        day: "2-digit"
    }).formatToParts(new Date());

    const partes = Object.fromEntries(
        hoy.map(parte => [parte.type, parte.value])
    );

    const fechaBase = new Date(
        `${partes.year}-${partes.month}-${partes.day}T00:00:00Z`
    );

    const dias = [];

    for (let i = 6; i >= 0; i--) {

        const fecha = new Date(fechaBase);

        fecha.setUTCDate(
            fecha.getUTCDate() - i
        );

        dias.push({
            fecha: fecha.toISOString().slice(0, 10),
            total: 0,
            pedidos: 0
        });
    }

    const ventas = db.prepare(`
        SELECT total, creado_en
        FROM pedidos
        WHERE estado_pago = 'aprobado'
          AND creado_en >= datetime(?, '-1 day')
    `).all(dias[0].fecha);

    const formatoFecha = new Intl.DateTimeFormat("en-CA", {
        timeZone: "America/Santiago",
        year: "numeric",
        month: "2-digit",
        day: "2-digit"
    });

    for (const venta of ventas) {

        const textoFecha = String(venta.creado_en);

        const fecha = new Date(
            /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/
                .test(textoFecha)
                ? textoFecha.replace(" ", "T") + "Z"
                : textoFecha
        );

        if (Number.isNaN(fecha.getTime())) {
            continue;
        }

        const partesFecha = Object.fromEntries(
            formatoFecha.formatToParts(fecha)
                .map(parte => [parte.type, parte.value])
        );

        const clave =
            `${partesFecha.year}-${partesFecha.month}-${partesFecha.day}`;

        const dia = dias.find(
            elemento => elemento.fecha === clave
        );

        if (dia) {
            dia.total += Number(venta.total);
            dia.pedidos += 1;
        }
    }

    return dias;
}

// =====================================================
// 4. ESTADOS DE PAGO
// =====================================================

function obtenerEstadosPago() {

    return db.prepare(`
        SELECT
            estado_pago AS estado,
            COUNT(*) AS cantidad

        FROM pedidos

        GROUP BY estado_pago
        ORDER BY cantidad DESC
    `).all();
}

// =====================================================
// 5. ÚLTIMOS PEDIDOS
// =====================================================

function obtenerUltimosPedidos() {

    return db.prepare(`
        SELECT
            id,
            cliente_nombre AS cliente,
            total,
            estado_pago AS estadoPago,
            estado_preparacion AS preparacion,
            creado_en AS fecha

        FROM pedidos

        ORDER BY id DESC
        LIMIT 6
    `).all();
}

// =====================================================
// 6. PRODUCTOS MÁS VENDIDOS
// =====================================================

function obtenerProductosMasVendidos() {

    return db.prepare(`
        SELECT
            d.producto_id AS id,

            COALESCE(
                pr.nombre,
                MAX(d.nombre)
            ) AS nombre,

            COALESCE(
                pr.marca,
                MAX(d.marca)
            ) AS marca,

            SUM(d.cantidad) AS unidades,

            SUM(
                d.cantidad * d.precio
            ) AS ingresos

        FROM pedido_detalles d

        INNER JOIN pedidos p
            ON p.id = d.pedido_id

        LEFT JOIN productos pr
            ON pr.id = d.producto_id

        WHERE p.estado_pago = 'aprobado'

        GROUP BY d.producto_id

        ORDER BY
            unidades DESC,
            ingresos DESC,
            d.producto_id ASC

        LIMIT 5
    `).all();
}

// =====================================================
// 7. ALERTAS DE INVENTARIO
// =====================================================

function obtenerAlertasInventario() {

    return db.prepare(`
        SELECT
            id,
            nombre,
            marca,
            stock

        FROM productos

        WHERE activo = 1
          AND stock <= 5

        ORDER BY
            stock ASC,
            nombre ASC

        LIMIT 6
    `).all();
}

// =====================================================
// 8. ENDPOINT PRINCIPAL
// GET /api/admin/dashboard
// =====================================================

router.get("/", (req, res) => {

    try {

        res.set("Cache-Control", "no-store");

        return res.json({

            entorno: "TEST",

            actualizadoEn:
                new Date().toISOString(),

            indicadores:
                obtenerIndicadores(),

            ventasSemanales:
                obtenerVentasSemanales(),

            estadosPago:
                obtenerEstadosPago(),

            ultimosPedidos:
                obtenerUltimosPedidos(),

            productosMasVendidos:
                obtenerProductosMasVendidos(),

            alertasInventario:
                obtenerAlertasInventario()
        });

    } catch (error) {

        console.error(
            "Error consultando Dashboard:",
            error
        );

        return res.status(500).json({
            error:
                "No se pudo cargar el Dashboard administrativo."
        });
    }
});

module.exports = router;