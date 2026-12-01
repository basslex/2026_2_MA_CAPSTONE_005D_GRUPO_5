/* =====================================================
   ESSENZIA - MIGRACIÓN DE SEGURIDAD DE CUENTAS
   Archivo: backend/db/migrar-seguridad-cuentas.js

   Funcionalidades:
   - Crear tabla de tokens de seguridad.
   - Verificación de correo electrónico.
   - Recuperación de contraseña.
   - Control de expiración de tokens.
   - Control de tokens utilizados y revocados.
   - Conservar los datos existentes.
===================================================== */

const { db } = require("./conexion.js");

let transaccionActiva = false;

try {

    console.log(
        "Iniciando migración de seguridad de cuentas..."
    );

    db.exec("BEGIN IMMEDIATE;");

    transaccionActiva = true;

    // =====================================================
    // 1. CREAR TABLA DE TOKENS
    // =====================================================

    db.exec(`

        CREATE TABLE IF NOT EXISTS tokens_cuenta (

            id INTEGER PRIMARY KEY AUTOINCREMENT,

            usuario_id INTEGER NOT NULL,

            tipo TEXT NOT NULL
                CHECK (
                    tipo IN (
                        'verificacion_email',
                        'recuperacion_password'
                    )
                ),

            token_hash TEXT NOT NULL UNIQUE,

            creado_en TEXT NOT NULL,

            expira_en TEXT NOT NULL,

            utilizado_en TEXT DEFAULT NULL,

            revocado_en TEXT DEFAULT NULL,

            FOREIGN KEY (usuario_id)
                REFERENCES usuarios(id)
                ON DELETE CASCADE

        );

    `);

    // =====================================================
    // 2. CREAR ÍNDICES
    // =====================================================

    db.exec(`

        CREATE INDEX IF NOT EXISTS
            idx_tokens_cuenta_usuario
        ON tokens_cuenta(usuario_id);

        CREATE INDEX IF NOT EXISTS
            idx_tokens_cuenta_tipo
        ON tokens_cuenta(usuario_id, tipo);

        CREATE INDEX IF NOT EXISTS
            idx_tokens_cuenta_expiracion
        ON tokens_cuenta(expira_en);

        CREATE UNIQUE INDEX IF NOT EXISTS
            idx_tokens_cuenta_vigente
        ON tokens_cuenta(usuario_id, tipo)
        WHERE utilizado_en IS NULL
          AND revocado_en IS NULL;

    `);

    // =====================================================
    // 3. CONFIRMAR MIGRACIÓN
    // =====================================================

    db.exec("COMMIT;");

    transaccionActiva = false;

    console.log(
        "Tabla tokens_cuenta preparada correctamente."
    );

    // =====================================================
    // 4. COMPROBAR RESULTADOS
    // =====================================================

    const columnas = db.prepare(`
        PRAGMA table_info(tokens_cuenta);
    `).all();

    console.table(columnas);

    const usuarios = db.prepare(`
        SELECT COUNT(*) AS total
        FROM usuarios
    `).get();

    const sesiones = db.prepare(`
        SELECT COUNT(*) AS total
        FROM sesiones
    `).get();

    console.log(
        `Usuarios existentes: ${usuarios.total}`
    );

    console.log(
        `Sesiones existentes: ${sesiones.total}`
    );

    console.log(
        "Migración completada correctamente."
    );

} catch (error) {

    if (transaccionActiva) {

        try {

            db.exec("ROLLBACK;");

        } catch (errorRollback) {

            console.error(
                "Error al revertir la migración:",
                errorRollback
            );

        }

    }

    console.error(
        "Error durante la migración:",
        error
    );

    process.exitCode = 1;

} finally {

    db.close();

}