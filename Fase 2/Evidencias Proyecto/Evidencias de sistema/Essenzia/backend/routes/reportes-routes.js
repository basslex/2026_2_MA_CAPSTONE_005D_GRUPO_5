
/* =====================================================
   ESSENZIA - API DE REPORTES ADMINISTRATIVOS
   Archivo: backend/routes/reportes-routes.js
===================================================== */

const express = require("express");

const { db } = require("../db/conexion.js");

const {
    requerirAutenticacion,
    requerirAdministrador
} = require("./auth-routes.js");

const router = express.Router();

// =====================================================
// 1. PROTECCIÓN DE RUTAS
// =====================================================

router.use(
    requerirAutenticacion,
    requerirAdministrador
);

// =====================================================
// 2. VALIDACIÓN DE FECHAS
// =====================================================

function fechaValida(valor) {
    if (
        typeof valor !== "string" ||
        !/^\d{4}-\d{2}-\d{2}$/.test(valor)
    ) {
        return false;
    }

    const fecha = new Date(`${valor}T00:00:00Z`);

    return (
        !Number.isNaN(fecha.getTime()) &&
        fecha.toISOString().slice(0, 10) === valor
    );
}

// =====================================================
// 3. OBTENER REPORTE COMERCIAL
// =====================================================

router.get("/", (req, res) => {

    try {

        const { desde, hasta } = req.query;

        const tieneDesde = desde !== undefined;
        const tieneHasta = hasta !== undefined;

        if (
            tieneDesde !== tieneHasta ||
            (tieneDesde && !fechaValida(desde)) ||
            (tieneHasta && !fechaValida(hasta))
        ) {
            return res.status(400).json({
                error: "Debes proporcionar un rango de fechas válido."
            });
        }

        if (tieneDesde && desde > hasta) {
            return res.status(400).json({
                error: "La fecha inicial no puede superar la fecha final."
            });
        }

        // Solo pedidos con pago aprobado.

        let filtro = `
            WHERE p.estado_pago = 'aprobado'
        `;

        const parametros = [];

        if (tieneDesde && tieneHasta) {
            filtro += `
                AND DATE(p.creado_en) >= ?
                AND DATE(p.creado_en) <= ?
            `;

            parametros.push(desde, hasta);
        }

        // =============================================
        // 4. INDICADORES PRINCIPALES
        // =============================================

        const resumen = db.prepare(`
            SELECT
                COUNT(p.id) AS pedidos,
                COALESCE(SUM(p.total), 0) AS ventas,
                COALESCE(
                    ROUND(AVG(p.total)),
                    0
                ) AS ticketPromedio

            FROM pedidos p

            ${filtro}
        `).get(...parametros);

        const cantidades = db.prepare(`
            SELECT
                COALESCE(
                    SUM(d.cantidad),
                    0
                ) AS unidadesVendidas

            FROM pedido_detalles d

            INNER JOIN pedidos p
                ON p.id = d.pedido_id

            ${filtro}
        `).get(...parametros);

        // =============================================
        // 5. EVOLUCIÓN MENSUAL DE VENTAS
        // =============================================

        const evolucion = db.prepare(`
            SELECT
                STRFTIME(
                    '%Y-%m',
                    p.creado_en
                ) AS mes,

                COUNT(p.id) AS pedidos,

                COALESCE(
                    SUM(p.total),
                    0
                ) AS ventas,

                COALESCE(
                    ROUND(AVG(p.total)),
                    0
                ) AS ticketPromedio

            FROM pedidos p

            ${filtro}

            GROUP BY STRFTIME(
                '%Y-%m',
                p.creado_en
            )

            ORDER BY mes ASC
        `).all(...parametros);

        // =============================================
        // 6. VENTAS POR CATEGORÍA
        // =============================================

        const categorias = db.prepare(`
            SELECT
                COALESCE(
                    NULLIF(TRIM(pr.categoria), ''),
                    'sin_categoria'
                ) AS categoria,

                COALESCE(
                    SUM(d.cantidad),
                    0
                ) AS unidades,

                COALESCE(
                    SUM(d.cantidad * d.precio),
                    0
                ) AS ventas

            FROM pedido_detalles d

            INNER JOIN pedidos p
                ON p.id = d.pedido_id

            LEFT JOIN productos pr
                ON pr.id = d.producto_id

            ${filtro}

            GROUP BY COALESCE(
                NULLIF(TRIM(pr.categoria), ''),
                'sin_categoria'
            )

            ORDER BY ventas DESC
        `).all(...parametros);

        // =============================================
        // 7. PRODUCTOS MÁS VENDIDOS
        // =============================================

        const ranking = db.prepare(`
            SELECT
                d.producto_id AS id,
                d.nombre,
                d.marca,

                COALESCE(
                    SUM(d.cantidad),
                    0
                ) AS unidades,

                COALESCE(
                    SUM(d.cantidad * d.precio),
                    0
                ) AS ventas

            FROM pedido_detalles d

            INNER JOIN pedidos p
                ON p.id = d.pedido_id

            ${filtro}

            GROUP BY
                d.producto_id,
                d.nombre,
                d.marca

            ORDER BY
                unidades DESC,
                ventas DESC,
                d.producto_id ASC
        `).all(...parametros);

        // =============================================
        // 8. DISTRIBUCIÓN DE ESTADOS DE PAGO
        // =============================================

        let filtroEstados = "WHERE 1 = 1";

        if (tieneDesde && tieneHasta) {
            filtroEstados += `
                AND DATE(p.creado_en) >= ?
                AND DATE(p.creado_en) <= ?
            `;
        }

        const estadosPago = db.prepare(`
            SELECT
                p.estado_pago AS estado,
                COUNT(p.id) AS cantidad

            FROM pedidos p

            ${filtroEstados}

            GROUP BY p.estado_pago

            ORDER BY cantidad DESC
        `).all(...parametros);

        // =============================================
        // 9. RANGO HISTÓRICO DISPONIBLE
        // =============================================

        const rangoDisponible = db.prepare(`
            SELECT
                MIN(DATE(creado_en)) AS desde,
                MAX(DATE(creado_en)) AS hasta

            FROM pedidos
        `).get();

        // =============================================
        // 10. RESPUESTA
        // =============================================

        res.set("Cache-Control", "no-store");

        return res.json({

            moneda: "CLP",

            generadoEn: new Date().toISOString(),

            periodo: {
                desde: desde || null,
                hasta: hasta || null
            },

            rangoDisponible,

            resumen: {
                ventas: Number(resumen.ventas),
                pedidos: Number(resumen.pedidos),

                ticketPromedio:
                    Number(resumen.ticketPromedio),

                unidadesVendidas:
                    Number(cantidades.unidadesVendidas)
            },

            evolucion,

            categorias,

            ranking,

            estadosPago

        });

    } catch (error) {

        console.error(
            "Error generando reportes administrativos:",
            error
        );

        return res.status(500).json({
            error: "No se pudo generar el reporte."
        });

    }

});

// =====================================================
// 11. EXPORTACIÓN DEL ROUTER
// =====================================================

module.exports = router;
