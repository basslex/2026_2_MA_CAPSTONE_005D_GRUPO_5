
/* =====================================================
   ESSENZIA - MIGRACIÓN DE CHECKOUT
   Archivo: backend/db/migrar-checkout.js

   Funcionalidades:
   - Compras como invitado.
   - Compras con cuenta registrada.
   - Información de contacto y despacho.
   - Consulta segura mediante token privado.
   - Conservación de pedidos existentes.
   - Migración reutilizable.
===================================================== */

const { db } = require("./conexion.js");

function migrarCheckout() {
    let transaccionAbierta = false;

    try {
        console.log("");
        console.log("=================================");
        console.log(" ESSENZIA - MIGRACIÓN CHECKOUT");
        console.log("=================================");

        db.exec("BEGIN IMMEDIATE");
        transaccionAbierta = true;

        const columnas = db.prepare(`
            PRAGMA table_info(pedidos)
        `).all();

        if (columnas.length === 0) {
            throw new Error(
                "La tabla pedidos no existe."
            );
        }

        const columnasExistentes = new Set(
            columnas.map(columna => columna.name)
        );

        const nuevasColumnas = [
            {
                nombre: "cliente_telefono",
                definicion: "TEXT NOT NULL DEFAULT ''"
            },
            {
                nombre: "region",
                definicion: "TEXT NOT NULL DEFAULT ''"
            },
            {
                nombre: "comuna",
                definicion: "TEXT NOT NULL DEFAULT ''"
            },
            {
                nombre: "direccion",
                definicion: "TEXT NOT NULL DEFAULT ''"
            },
            {
                nombre: "direccion_adicional",
                definicion: "TEXT NOT NULL DEFAULT ''"
            },
            {
                nombre: "token_consulta_hash",
                definicion: "TEXT DEFAULT NULL"
            },
            {
                nombre: "token_consulta_expira_en",
                definicion: "TEXT DEFAULT NULL"
            }
        ];

        let agregadas = 0;

        for (const columna of nuevasColumnas) {
            if (
                columnasExistentes.has(columna.nombre)
            ) {
                console.log(
                    `[EXISTE] ${columna.nombre}`
                );

                continue;
            }

            db.exec(`
                ALTER TABLE pedidos
                ADD COLUMN ${columna.nombre}
                ${columna.definicion}
            `);

            agregadas++;

            console.log(
                `[AGREGADA] ${columna.nombre}`
            );
        }

        // Índice para consultar pedidos por cliente.

        db.exec(`
            CREATE INDEX IF NOT EXISTS
            idx_pedidos_usuario_id
            ON pedidos(usuario_id)
        `);

        // Evitar que dos pedidos compartan un token.

        db.exec(`
            CREATE UNIQUE INDEX IF NOT EXISTS
            idx_pedidos_token_consulta
            ON pedidos(token_consulta_hash)
            WHERE token_consulta_hash IS NOT NULL
        `);

        db.exec("COMMIT");
        transaccionAbierta = false;

        console.log("");
        console.log("Migración completada correctamente.");
        console.log("Columnas agregadas:", agregadas);
        console.log("Pedidos existentes conservados.");
        console.log("=================================");

    } catch (error) {
        if (transaccionAbierta) {
            try {
                db.exec("ROLLBACK");
            } catch (rollbackError) {
                console.error(
                    "Error durante rollback:",
                    rollbackError
                );
            }
        }

        console.error(
            "Error en la migración:",
            error.message
        );

        process.exitCode = 1;
    }
}

migrarCheckout();
