/* =====================================================
   ESSENZIA - MIGRACIÓN DE FAVORITOS
   Archivo: backend/db/migrar-favoritos.js
===================================================== */

const { db } = require("./conexion.js");

try {

    db.exec(`
        CREATE TABLE IF NOT EXISTS favoritos (

            id INTEGER PRIMARY KEY AUTOINCREMENT,

            usuario_id INTEGER NOT NULL,

            producto_id INTEGER NOT NULL,

            creado_en TEXT NOT NULL
                DEFAULT CURRENT_TIMESTAMP,

            UNIQUE (usuario_id, producto_id),

            FOREIGN KEY (usuario_id)
                REFERENCES usuarios(id)
                ON DELETE CASCADE,

            FOREIGN KEY (producto_id)
                REFERENCES productos(id)
                ON DELETE CASCADE

        );

        CREATE INDEX IF NOT EXISTS idx_favoritos_producto

        ON favoritos(producto_id);
    `);

    console.log(
        "Tabla favoritos creada correctamente."
    );

} catch (error) {

    console.error(
        "Error creando tabla favoritos:",
        error
    );

    process.exitCode = 1;

}