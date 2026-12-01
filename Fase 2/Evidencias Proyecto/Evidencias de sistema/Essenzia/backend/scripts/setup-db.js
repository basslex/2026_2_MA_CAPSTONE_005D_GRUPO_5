
/* =====================================================
   ESSENZIA - INSTALACIÓN AUTOMATIZADA DE BASE DE DATOS
   Archivo: backend/scripts/setup-db.js

   Funcionalidades:
   - Inicializar una base de datos nueva.
   - Ejecutar las migraciones en orden.
   - Detener la instalación ante errores.
   - Verificar tablas e integridad referencial.
   - Proteger bases de datos existentes.
===================================================== */

const path = require("node:path");
const fs = require("node:fs");
const { spawnSync } = require("node:child_process");
const { DatabaseSync } = require("node:sqlite");

const backend = path.resolve(__dirname, "..");

const rutaBD = path.join(
    backend,
    "data",
    "essenzia.db"
);

const scripts = [
    "inicializar.js",
    "importar-productos.js",
    "inicializar-inventario.js",
    "permitir-movimientos-automaticos.js",
    "inicializar-pedidos.js",
    "migrar-checkout.js",
    "migrar-favoritos.js",
    "migrar-seguridad-cuentas.js"
];

const tablasEsperadas = [
    "usuarios",
    "sesiones",
    "productos",
    "movimientos_inventario",
    "pedidos",
    "pedido_detalles",
    "pedido_historial",
    "favoritos",
    "tokens_cuenta"
];

function ejecutarScript(nombre) {
    const ruta = path.join(
        backend,
        "db",
        nombre
    );

    console.log("");
    console.log("----------------------------------------");
    console.log("Ejecutando:", nombre);
    console.log("----------------------------------------");

    const resultado = spawnSync(
        process.execPath,
        [ruta],
        {
            cwd: backend,
            stdio: "inherit"
        }
    );

    if (resultado.error) {
        throw resultado.error;
    }

    if (resultado.status !== 0) {
        throw new Error(
            `Falló el script ${nombre}. ` +
            `Código: ${resultado.status}`
        );
    }

    console.log(`[OK] ${nombre}`);
}

function verificarBaseDeDatos() {
    const db = new DatabaseSync(rutaBD, {
        readOnly: true
    });

    try {
        db.exec("PRAGMA foreign_keys = ON");

        const tablas = db.prepare(`
            SELECT name
            FROM sqlite_master
            WHERE type = 'table'
              AND name NOT LIKE 'sqlite_%'
            ORDER BY name
        `).all();

        const nombres = new Set(
            tablas.map(tabla => tabla.name)
        );

        for (const tabla of tablasEsperadas) {
            if (!nombres.has(tabla)) {
                throw new Error(
                    `Falta la tabla ${tabla}`
                );
            }

            console.log(`[OK] Tabla: ${tabla}`);
        }

        const integridad = db.prepare(`
            PRAGMA integrity_check
        `).all();

        if (
            integridad.length !== 1 ||
            integridad[0].integrity_check !== "ok"
        ) {
            throw new Error(
                "La comprobación de integridad falló."
            );
        }

        console.log("[OK] Integridad SQLite");

        const relaciones = db.prepare(`
            PRAGMA foreign_key_check
        `).all();

        if (relaciones.length > 0) {
            throw new Error(
                "Se detectaron relaciones inválidas."
            );
        }

        console.log("[OK] Integridad referencial");

        const inventario = db.prepare(`
            PRAGMA table_info(movimientos_inventario)
        `).all();

        const usuarioInventario = inventario.find(
            columna => columna.name === "usuario_id"
        );

        if (
            !usuarioInventario ||
            usuarioInventario.notnull !== 0
        ) {
            throw new Error(
                "El inventario no permite ventas automáticas."
            );
        }

        console.log("[OK] Movimientos automáticos");

        const columnasPedidos = new Set(
            db.prepare(`
                PRAGMA table_info(pedidos)
            `).all().map(columna => columna.name)
        );

        const columnasCheckout = [
            "cliente_telefono",
            "region",
            "comuna",
            "direccion",
            "direccion_adicional",
            "token_consulta_hash",
            "token_consulta_expira_en"
        ];

        for (const columna of columnasCheckout) {
            if (!columnasPedidos.has(columna)) {
                throw new Error(
                    `Falta la columna pedidos.${columna}`
                );
            }
        }

        console.log("[OK] Estructura de checkout");

        const catalogo = db.prepare(`
            SELECT
                COUNT(*) AS total,
                SUM(
                    CASE WHEN categoria = 'disenador'
                    THEN 1 ELSE 0 END
                ) AS disenador,
                SUM(
                    CASE WHEN categoria = 'arabe'
                    THEN 1 ELSE 0 END
                ) AS arabe,
                SUM(
                    CASE WHEN categoria = 'nicho'
                    THEN 1 ELSE 0 END
                ) AS nicho
            FROM productos
        `).get();

        if (
            catalogo.total !== 30 ||
            catalogo.disenador !== 10 ||
            catalogo.arabe !== 10 ||
            catalogo.nicho !== 10
        ) {
            throw new Error(
                "El catálogo inicial no coincide " +
                "con los 30 productos esperados."
            );
        }

        console.log("[OK] Catálogo inicial completo");
        console.table(catalogo);

        return {
            tablas: tablas.length,
            productos: catalogo.total
        };

    } finally {
        db.close();
    }
}

function instalar() {
    console.log("========================================");
    console.log(" ESSENZIA - INSTALACIÓN DE BASE DE DATOS");
    console.log("========================================");

    // Protección de bases de datos existentes.
    const archivosProtegidos = [
        rutaBD,
        `${rutaBD}-wal`,
        `${rutaBD}-shm`,
        `${rutaBD}-journal`
    ];

    if (archivosProtegidos.some(
        archivo => fs.existsSync(archivo)
    )) {
        throw new Error(
            "Ya existe una base de datos o archivos " +
            "asociados. Instalación cancelada para " +
            "proteger los datos existentes."
        );
    }

    // Comprobar que todos los scripts estén disponibles.
    for (const nombre of scripts) {
        const ruta = path.join(
            backend,
            "db",
            nombre
        );

        if (!fs.existsSync(ruta)) {
            throw new Error(
                `No se encontró el script ${nombre}`
            );
        }
    }

    const rutaCatalogo = path.resolve(
        backend,
        "../frontend/js/data/perfumes.js"
    );

    if (!fs.existsSync(rutaCatalogo)) {
        throw new Error(
            "No se encontró el catálogo inicial."
        );
    }

    for (const nombre of scripts) {
        ejecutarScript(nombre);
    }

    console.log("");
    console.log("========================================");
    console.log(" VERIFICACIÓN DE BASE DE DATOS");
    console.log("========================================");

    const resumen = verificarBaseDeDatos();

    console.log("");
    console.log("========================================");
    console.log(" INSTALACIÓN COMPLETADA");
    console.log("========================================");
    console.log("Scripts ejecutados:", scripts.length);
    console.log("Tablas funcionales:", resumen.tablas);
    console.log("Productos:", resumen.productos);
    console.log("Base de datos:", rutaBD);
    console.log("");
    console.log("Siguientes pasos:");
    console.log("1. Crear una cuenta administrativa.");
    console.log("2. Configurar el inventario inicial.");
    console.log("3. Configurar las variables de entorno.");
    console.log("========================================");
}

try {
    instalar();

} catch (error) {
    console.error("");
    console.error("[ERROR]", error.message);
    console.error("La instalación no pudo completarse.");
    console.error(
        "No se eliminarán archivos automáticamente."
    );

    process.exitCode = 1;
}
