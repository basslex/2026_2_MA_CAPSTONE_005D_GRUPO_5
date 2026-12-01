
/* =====================================================
   ESSENZIA - RUTAS DE PEDIDOS DEL CLIENTE
   Archivo: backend/routes/pedidos-cliente-routes.js
===================================================== */

const express = require("express");

const {

    requerirAutenticacion

} = require("./auth-routes.js");

const {

    contarPedidosCliente,

    listarPedidosCliente,

    obtenerPedidoCliente

} = require("../db/pedidos-cliente.js");

const router = express.Router();

// =====================================================
// 1. SEGURIDAD
// =====================================================

// Evitar almacenar respuestas privadas en caché.

router.use((req, res, next) => {

    res.set("Cache-Control", "private, no-store");

    next();

});

// Todas las rutas requieren autenticación.

router.use(requerirAutenticacion);

// =====================================================
// 2. LISTAR PEDIDOS PROPIOS
// GET /api/mis-pedidos
// =====================================================

router.get("/", (req, res) => {

    try {

        const usuarioId = Number(req.usuario.id);

        const pagina = Number(
            req.query.pagina ?? 1
        );

        const limite = Number(
            req.query.limite ?? 20
        );

        if (
            !Number.isSafeInteger(pagina) ||
            pagina < 1 ||
            !Number.isSafeInteger(limite) ||
            limite < 1 ||
            limite > 100
        ) {

            return res.status(400).json({

                error: "Paginación inválida."

            });

        }

        const desplazamiento =
            (pagina - 1) * limite;

        if (!Number.isSafeInteger(desplazamiento)) {

            return res.status(400).json({

                error: "Página inválida."

            });

        }

        const total = contarPedidosCliente(
            usuarioId
        );

        const pedidos = listarPedidosCliente(

            usuarioId,

            limite,

            desplazamiento

        );

        return res.json({

            total,

            pagina,

            limite,

            totalPaginas: Math.ceil(
                total / limite
            ),

            pedidos

        });

    } catch (error) {

        console.error(

            "Error consultando pedidos del cliente:",

            error

        );

        return res.status(500).json({

            error: "No se pudieron consultar tus pedidos."

        });

    }

});

// =====================================================
// 3. CONSULTAR DETALLE DE UN PEDIDO PROPIO
// GET /api/mis-pedidos/:id
// =====================================================

router.get("/:id", (req, res) => {

    try {

        const usuarioId = Number(req.usuario.id);

        const pedidoId = Number(req.params.id);

        if (
            !Number.isSafeInteger(pedidoId) ||
            pedidoId <= 0
        ) {

            return res.status(400).json({

                error: "Identificador de pedido inválido."

            });

        }

        const pedido = obtenerPedidoCliente(

            usuarioId,

            pedidoId

        );

        if (!pedido) {

            return res.status(404).json({

                error: "Pedido no encontrado."

            });

        }

        return res.json({

            pedido

        });

    } catch (error) {

        console.error(

            "Error consultando detalle del cliente:",

            error

        );

        return res.status(500).json({

            error: "No se pudo consultar el pedido."

        });

    }

});

// =====================================================
// 4. EXPORTAR ROUTER
// =====================================================

module.exports = router;
