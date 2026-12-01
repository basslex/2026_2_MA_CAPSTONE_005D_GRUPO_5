/* =====================================================
   ESSENZIA - MODELO DE FAVORITOS
   Archivo: backend/db/favoritos.js
===================================================== */

const { db } = require("./conexion.js");

// =====================================================
// 1. OBTENER FAVORITOS DE UN USUARIO
// =====================================================

function obtenerFavoritos(usuarioId) {

    return db.prepare(`

        SELECT

            p.id,
            p.nombre,
            p.marca,
            p.categoria,
            p.genero,
            p.familia,
            p.precio,
            p.imagen,
            p.stock,
            f.creado_en

        FROM favoritos AS f

        INNER JOIN productos AS p

            ON p.id = f.producto_id

        WHERE f.usuario_id = ?

          AND p.activo = 1

        ORDER BY f.id DESC

    `).all(usuarioId);

}

// =====================================================
// 2. AGREGAR FAVORITO
// =====================================================

function agregarFavorito(usuarioId, productoId) {

    const resultado = db.prepare(`

        INSERT INTO favoritos (

            usuario_id,
            producto_id

        )

        SELECT ?, id

        FROM productos

        WHERE id = ?

          AND activo = 1

        ON CONFLICT(usuario_id, producto_id)

        DO NOTHING

    `).run(

        usuarioId,
        productoId

    );

    return resultado;

}

// =====================================================
// 3. ELIMINAR FAVORITO
// =====================================================

function eliminarFavorito(usuarioId, productoId) {

    return db.prepare(`

        DELETE FROM favoritos

        WHERE usuario_id = ?

          AND producto_id = ?

    `).run(

        usuarioId,
        productoId

    );

}

// =====================================================
// 4. COMPROBAR SI ES FAVORITO
// =====================================================

function esFavorito(usuarioId, productoId) {

    const favorito = db.prepare(`

        SELECT id

        FROM favoritos

        WHERE usuario_id = ?

          AND producto_id = ?

    `).get(

        usuarioId,
        productoId

    );

    return Boolean(favorito);

}

// =====================================================
// 5. EXPORTAR FUNCIONES
// =====================================================

module.exports = {

    obtenerFavoritos,

    agregarFavorito,

    eliminarFavorito,

    esFavorito

};