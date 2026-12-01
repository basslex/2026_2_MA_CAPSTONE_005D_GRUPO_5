/* =====================================================
   ESSENZIA - CONTROLADOR DE FAVORITOS
   Archivo: backend/routes/favoritos-routes.js
===================================================== */

const express = require("express");

const { db } = require("../db/conexion.js");

const {

    requerirAutenticacion

} = require("./auth-routes.js");

const {

    protegerEscritura

} = require("../config/seguridad.js");

const {

    obtenerFavoritos,

    agregarFavorito,

    eliminarFavorito,

    esFavorito

} = require("../db/favoritos.js");

const router = express.Router();

// =====================================================
// 1. PROTEGER RUTAS
// =====================================================

router.use((req, res, next) => {

    res.set("Cache-Control", "no-store");

    next();

});

router.use(requerirAutenticacion);

router.use(protegerEscritura);

// =====================================================
// 2. VALIDAR ID DE PRODUCTO
// =====================================================

function validarProductoId(valor) {

    if (!/^[1-9]\d*$/.test(String(valor))) {

        return null;

    }

    const id = Number(valor);

    if (

        !Number.isSafeInteger(id) ||

        id <= 0

    ) {

        return null;

    }

    return id;

}

// =====================================================
// 3. CONSULTAR FAVORITOS
// GET /api/favoritos
// =====================================================

router.get("/", (req, res) => {

    try {

        const usuarioId = req.usuario.id;

        const favoritos = obtenerFavoritos(

            usuarioId

        );

        return res.json({

            total: favoritos.length,

            favoritos

        });

    } catch (error) {

        console.error(

            "Error consultando favoritos:",

            error

        );

        return res.status(500).json({

            error: "No se pudieron consultar los favoritos."

        });

    }

});

// =====================================================
// 4. AGREGAR FAVORITO
// POST /api/favoritos/:productoId
// =====================================================

router.post("/:productoId", (req, res) => {

    try {

        const usuarioId = req.usuario.id;

        const productoId = validarProductoId(

            req.params.productoId

        );

        if (!productoId) {

            return res.status(400).json({

                error: "ID de producto inválido."

            });

        }

        const producto = db.prepare(`

            SELECT id

            FROM productos

            WHERE id = ?

              AND activo = 1

        `).get(productoId);

        if (!producto) {

            return res.status(404).json({

                error: "Producto no encontrado."

            });

        }

        agregarFavorito(

            usuarioId,

            productoId

        );

        return res.json({

            mensaje: "Producto guardado en favoritos.",

            productoId,

            favorito: true

        });

    } catch (error) {

        console.error(

            "Error agregando favorito:",

            error

        );

        return res.status(500).json({

            error: "No se pudo guardar el favorito."

        });

    }

});

// =====================================================
// 5. ELIMINAR FAVORITO
// DELETE /api/favoritos/:productoId
// =====================================================

router.delete("/:productoId", (req, res) => {

    try {

        const usuarioId = req.usuario.id;

        const productoId = validarProductoId(

            req.params.productoId

        );

        if (!productoId) {

            return res.status(400).json({

                error: "ID de producto inválido."

            });

        }

        eliminarFavorito(

            usuarioId,

            productoId

        );

        return res.json({

            mensaje: "Producto eliminado de favoritos.",

            productoId,

            favorito: false

        });

    } catch (error) {

        console.error(

            "Error eliminando favorito:",

            error

        );

        return res.status(500).json({

            error: "No se pudo eliminar el favorito."

        });

    }

});

// =====================================================
// 6. COMPROBAR FAVORITO
// GET /api/favoritos/:productoId
// =====================================================

router.get("/:productoId", (req, res) => {

    try {

        const usuarioId = req.usuario.id;

        const productoId = validarProductoId(

            req.params.productoId

        );

        if (!productoId) {

            return res.status(400).json({

                error: "ID de producto inválido."

            });

        }

        return res.json({

            productoId,

            favorito: esFavorito(

                usuarioId,

                productoId

            )

        });

    } catch (error) {

        console.error(

            "Error comprobando favorito:",

            error

        );

        return res.status(500).json({

            error: "No se pudo comprobar el favorito."

        });

    }

});

module.exports = router;