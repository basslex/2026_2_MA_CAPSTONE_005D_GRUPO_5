# ESSENZIA

### Plataforma de comercio electrónico de perfumería

**Proyecto CAPSTONE — Ingeniería en Informática**

![Versión](https://img.shields.io/badge/Versión-1.0.0-gold)
![Estado](https://img.shields.io/badge/Estado-Entrega%20académica-success)
![Node.js](https://img.shields.io/badge/Node.js-24.22.1-green)
![SQLite](https://img.shields.io/badge/Database-SQLite-blue)
![Mercado Pago](https://img.shields.io/badge/Mercado%20Pago-TEST-blue)

---

## 1. Descripción del proyecto

Essenzia es una plataforma web de comercio electrónico
especializada en la comercialización de perfumes de
diseñador, árabes y de nicho.

El sistema busca ofrecer una experiencia de compra
intuitiva, personalizada y segura, integrando un
catálogo de productos, recomendaciones basadas en
preferencias olfativas, autenticación de usuarios,
carrito de compras, pagos electrónicos y herramientas
de administración comercial.

Su principal elemento diferenciador es Essenzia Match,
un sistema de recomendación que permite identificar
perfumes compatibles con las preferencias del usuario.

El proyecto fue desarrollado como parte de la
asignatura CAPSTONE de Ingeniería en Informática.

---

## 2. Objetivos

### Objetivo general

Desarrollar una plataforma de comercio electrónico
especializada en perfumería que permita gestionar
el proceso de compra, ofrecer recomendaciones
personalizadas y facilitar la administración de
productos, inventario, clientes y ventas.

### Objetivos específicos

- Implementar un catálogo interactivo de perfumes.
- Facilitar la búsqueda y selección de productos.
- Desarrollar un sistema de recomendación personalizada.
- Implementar mecanismos de autenticación y autorización.
- Integrar una plataforma externa de pagos electrónicos.
- Automatizar el descuento de inventario asociado a ventas.
- Centralizar la administración comercial del sistema.
- Generar reportes que apoyen la toma de decisiones.
- Proteger las credenciales y la información persistente.

---

## 3. Integrantes y responsabilidades

| Integrante | Rol | Responsabilidades |
|---|---|---|
| Manuel Pinto | Desarrollador Full Stack y responsable técnico | Diseño e implementación del frontend y backend, arquitectura, integración de servicios, base de datos, autenticación, inventario, seguridad y pruebas técnicas. |
| Alexander Andrades | Encargado de documentación y seguimiento | Elaboración de documentación técnica y funcional, organización de evidencias, informes, seguimiento de avances y apoyo en presentaciones. |

**Grupo:** 5

**Asignatura:** CAPSTONE

**Carrera:** Ingeniería en Informática

**Periodo académico:** Segundo semestre de 2026.

---

## 4. Metodología de desarrollo

El proyecto se desarrolló utilizando una metodología
Cascada como estructura general de planificación,
complementada con técnicas de Visual Thinking para
representar procesos, interfaces y funcionalidades.

Durante la implementación se realizaron revisiones,
correcciones y ajustes derivados de las pruebas
funcionales y técnicas.

Las principales etapas fueron:

1. Levantamiento de necesidades y requerimientos.
2. Planificación del proyecto.
3. Diseño de arquitectura e interfaces.
4. Implementación del frontend.
5. Implementación del backend y base de datos.
6. Integración de servicios externos.
7. Pruebas y correcciones.
8. Documentación y entrega técnica.

---

## 5. Funcionalidades implementadas

### 5.1. Catálogo de productos

- Catálogo inicial de 30 perfumes.
- 10 perfumes de diseñador.
- 10 perfumes árabes.
- 10 perfumes de nicho.
- Búsqueda dinámica de productos.
- Filtros por categoría, género y familia olfativa.
- Filtros por ocasión, clima y disponibilidad.
- Ordenamiento de productos.
- Visualización de precios en pesos chilenos (CLP).
- Visualización de disponibilidad de stock.
- Fichas individuales de productos.
- Información y notas olfativas.
- Diseño adaptable a diferentes tamaños de pantalla.

### 5.2. Essenzia Match

Essenzia Match es el módulo de recomendación
personalizada de la plataforma.

Mediante un cuestionario de preferencias, el sistema
identifica productos compatibles con los intereses
del usuario.

Considera criterios como:

- Tipo de perfume.
- Estación o clima.
- Intensidad.
- Presupuesto.
- Familia olfativa.

Los resultados presentan recomendaciones y niveles
de compatibilidad con las preferencias seleccionadas.

El módulo utiliza reglas de recomendación y
ponderaciones. No requiere servicios externos
de inteligencia artificial.

### 5.3. Autenticación y gestión de cuentas

- Registro de usuarios.
- Inicio y cierre de sesión.
- Contraseñas protegidas mediante Argon2id.
- Sesiones persistentes en SQLite.
- Verificación de correo electrónico.
- Reenvío de correos de verificación.
- Recuperación de contraseña.
- Restablecimiento de contraseña.
- Cambio de contraseña.
- Revocación de sesiones.
- Protección de rutas administrativas.
- Gestión de favoritos.
- Consulta del historial de pedidos.

### 5.4. Carrito y proceso de compra

- Incorporación de productos al carrito.
- Modificación de cantidades.
- Eliminación de productos.
- Cálculo del total de compra.
- Persistencia del carrito mediante localStorage.
- Validación de disponibilidad de inventario.
- Checkout para usuarios registrados.
- Checkout para compradores invitados.
- Registro de información de contacto y despacho.
- Generación de órdenes de compra.
- Consulta del estado del pago.
- Confirmación de pedidos.

### 5.5. Integración con Mercado Pago

- Integración mediante Orders API.
- Procesamiento de órdenes en entorno TEST.
- Redirección al entorno de pago externo.
- Consulta y verificación del estado de las órdenes.
- Recepción de notificaciones mediante webhooks.
- Validación de autenticidad de notificaciones.
- Verificación de importes y referencias.
- Actualización del estado de los pedidos.
- Descuento automático de inventario.
- Protección contra descuentos duplicados.
- Registro del historial de estados.

Essenzia no almacena directamente los datos de
tarjetas bancarias de los compradores.

### 5.6. Panel administrativo

El panel administrativo centraliza la gestión
comercial de la plataforma.

#### Dashboard

- Indicadores generales del negocio.
- Resumen de ventas.
- Resumen de pedidos.
- Información de inventario.
- Acceso a los módulos administrativos.

#### Gestión de productos

- Consulta de productos.
- Registro de productos.
- Edición de información.
- Administración de precios.
- Control de disponibilidad y estado.

#### Gestión de inventario

- Consulta de stock.
- Registro de entradas y salidas.
- Historial de movimientos.
- Identificación de productos sin stock.
- Descuento automático asociado a ventas confirmadas.

#### Gestión de pedidos

- Consulta de pedidos.
- Identificación del estado de pago.
- Seguimiento del estado de preparación y despacho.
- Historial de cambios.
- Verificación administrativa de pagos.

#### Gestión de clientes

- Consulta de usuarios registrados.
- Identificación de compradores invitados.
- Búsqueda y filtrado de clientes.
- Consulta de información comercial.
- Visualización de compras asociadas.

#### Reportes

- Indicadores de ventas.
- Cantidad de pedidos aprobados.
- Ticket promedio.
- Unidades vendidas.
- Ventas por periodo.
- Ventas por categoría.
- Productos más vendidos.
- Distribución de estados de pago.
- Exportación de reportes en formato CSV.

---

## 6. Roles del sistema

| Rol | Permisos principales |
|---|---|
| Visitante | Consultar el catálogo, utilizar Essenzia Match y gestionar el carrito. |
| Comprador invitado | Realizar compras sin crear una cuenta y consultar sus pedidos mediante mecanismos de acceso autorizados. |
| Cliente registrado | Gestionar su cuenta, favoritos, carrito, compras e historial de pedidos. |
| Administrador | Gestionar productos, inventario, pedidos, clientes y reportes. |

El acceso administrativo está protegido mediante
validaciones de autenticación y autorización en
el backend.

---

## 7. Tecnologías utilizadas

### Frontend

| Tecnología | Utilización |
|---|---|
| HTML5 | Estructura de interfaces. |
| CSS3 | Diseño visual y adaptación responsive. |
| JavaScript ES Modules | Interactividad y lógica del cliente. |
| Fetch API | Comunicación con el backend. |
| localStorage | Persistencia del carrito de compras. |

### Backend

| Tecnología | Utilización |
|---|---|
| Node.js 24.22.1 | Entorno de ejecución. |
| Express 5.3.0 | Servidor HTTP y API REST. |
| CommonJS | Organización de módulos del backend. |
| dotenv 18.0.9 | Variables de entorno. |
| cors 2.8.6 | Control de orígenes. |
| argon2 0.45.2 | Protección de contraseñas. |
| express-rate-limit 8.7.5 | Limitación de solicitudes. |
| nodemailer 10.6.1 | Envío de correos electrónicos. |

### Base de datos

- SQLite.
- Módulo nativo node:sqlite.
- DatabaseSync.
- Consultas SQL parametrizadas.
- Integridad referencial.
- Transacciones.
- Persistencia local.
- Modo de registro WAL.

### Integraciones externas

- Mercado Pago Orders API.
- Mercado Pago Payments API.
- Webhooks de Mercado Pago.
- Servicio SMTP.
- Cloudflare Tunnel.

### Herramientas de desarrollo

- Visual Studio Code.
- Git.
- GitHub.
- Windows PowerShell.
- npm 11.19.1.
- Google Chrome.
- Chrome DevTools.
- Cloudflared 2026.11.1.

Las versiones indicadas corresponden al entorno
utilizado durante el desarrollo y validación.

---

## 8. Arquitectura del sistema

Essenzia utiliza una arquitectura cliente-servidor,
con separación de responsabilidades entre las
interfaces, la lógica de negocio y la persistencia.

La organización del código sigue principios del
patrón Modelo-Vista-Controlador (MVC), mediante
módulos especializados.

### Vista

Corresponde a las interfaces HTML, CSS y JavaScript
ubicadas en el frontend.

### Controladores y lógica de aplicación

Corresponden a las rutas, validaciones, servicios
y funciones del backend encargados de procesar
las solicitudes.

### Modelo y persistencia

Corresponden a los módulos de acceso a SQLite,
consultas, migraciones y operaciones de datos.

### Diagrama general

```mermaid
flowchart TD
    A[Usuario o administrador] --> B[Navegador web]
    B --> C[Frontend HTML CSS JavaScript]
    C -->|Solicitudes HTTP o HTTPS| D[Backend Node.js Express]
    D --> E[Rutas y validaciones]
    E --> F[Servicios y lógica de negocio]
    F --> G[(Base de datos SQLite)]
    F --> H[Mercado Pago TEST]
    F --> I[Servicio SMTP]
    H -->|Webhook| D
```

### Acceso público

```mermaid
flowchart LR
    A[Navegador] -->|HTTPS| B[Cloudflare Tunnel]
    B --> C[Express puerto 3000]
    C --> D[Frontend]
    C --> E[API REST]
    E --> F[(SQLite)]
```

El frontend es servido directamente por Express.

No es necesario utilizar Live Server ni ejecutar
un servidor frontend independiente.

---

## 9. Estructura del proyecto

```text
Essenzia/
├── backend/
│   ├── backups/
│   ├── config/
│   │   ├── limites.js
│   │   └── seguridad.js
│   ├── data/
│   │   └── essenzia.db
│   ├── db/
│   │   ├── conexion.js
│   │   ├── inicializar.js
│   │   ├── importar-productos.js
│   │   ├── inicializar-inventario.js
│   │   ├── inicializar-pedidos.js
│   │   ├── migrar-checkout.js
│   │   ├── migrar-favoritos.js
│   │   ├── migrar-seguridad-cuentas.js
│   │   └── otros módulos de persistencia
│   ├── routes/
│   ├── scripts/
│   │   ├── backup-db.js
│   │   └── setup-db.js
│   ├── services/
│   │   ├── correo.js
│   │   ├── tokens-cuenta.js
│   │   └── verificar-pago.js
│   ├── utils/
│   ├── .env.example
│   ├── .gitignore
│   ├── catalogo.js
│   ├── package.json
│   ├── package-lock.json
│   └── server.js
├── frontend/
│   ├── css/
│   ├── img/
│   │   ├── banners/
│   │   ├── categorias/
│   │   └── perfumes/
│   ├── js/
│   │   ├── admin/
│   │   ├── components/
│   │   └── data/
│   ├── pages/
│   │   ├── admin/
│   │   ├── auth/
│   │   ├── catalogo/
│   │   ├── checkout/
│   │   ├── cuenta/
│   │   ├── discovery/
│   │   ├── match/
│   │   └── pago/
│   └── index.html
├── .gitignore
├── package.json
├── package-lock.json
└── README.md
```

Las carpetas data, backups y node_modules, junto
con el archivo privado .env, se excluyen del
repositorio por razones de seguridad y portabilidad.

---

## 10. Requisitos de instalación

| Requisito | Versión o condición |
|---|---|
| Sistema operativo | Windows, entorno utilizado durante el desarrollo. |
| Node.js | 24.22.1 recomendado. |
| npm | 11.19.1 utilizado durante el desarrollo. |
| Navegador | Chrome u otro navegador moderno compatible. |
| Git | Necesario para clonar el repositorio. |
| Cloudflared | Necesario para el acceso público mediante túnel. |
| Internet | Instalación de dependencias y servicios externos. |
| Visual Studio Code | Opcional. |

No es necesario instalar un servidor de base de
datos independiente.

SQLite se encuentra integrado mediante node:sqlite.

### Descargas oficiales

- Node.js: https://nodejs.org/en/download
- Git: https://git-scm.com/downloads
- Visual Studio Code: https://code.visualstudio.com/download
- Cloudflare: https://developers.cloudflare.com/cloudflare-one/connections/connect-networks/downloads/

---

## 11. Descargar el proyecto desde GitHub

Clonar el repositorio grupal:

```powershell
git clone https://github.com/basslex/2026_2_MA_CAPSTONE_005D_GRUPO_5.git
```

Ingresar al repositorio:

```powershell
cd 2026_2_MA_CAPSTONE_005D_GRUPO_5
```

Seleccionar la rama principal:

```powershell
git switch main
```

Ingresar a la carpeta del sistema:

```powershell
cd "Fase 2/Evidencias Proyecto/Evidencias de sistema/Essenzia"
```

La rama main contiene la versión integrada del
sistema entregado.

La rama evidencias-essenzia conserva el historial
de avances y publicación técnica.

---

## 12. Instalar las dependencias

Desde la carpeta raíz de Essenzia:

```powershell
npm run setup
```

Alternativamente:

```powershell
cd backend
npm ci
```

Ambos procedimientos instalan las dependencias
del backend utilizando package-lock.json.

Verificar las dependencias:

```powershell
npm ls --depth=0
```

Este último comando debe ejecutarse dentro
de la carpeta backend.

Si PowerShell bloquea npm.ps1, utilizar:

```powershell
npm.cmd ci
```

No es necesario instalar dependencias de forma
individual ni modificar las políticas de seguridad
del sistema operativo.

---

## 13. Configuración de variables de entorno

El repositorio incluye el archivo:

```text
backend/.env.example
```

Desde la raíz de Essenzia, crear la configuración
privada únicamente si todavía no existe:

```powershell
if (-not (Test-Path .\backend\.env)) {
    Copy-Item .\backend\.env.example .\backend\.env
}
```

Abrir backend/.env y completar los valores.

### Plantilla de configuración

```dotenv
PORT=3000

MP_ENV=TEST
MP_ACCESS_TOKEN=
MP_WEBHOOK_SECRET=

FRONTEND_URL=
COOKIE_SECURE=false

SMTP_HOST=smtp.gmail.com
SMTP_PORT=465
SMTP_SECURE=true
SMTP_USER=
SMTP_PASS=
SMTP_FROM_NAME=Essenzia
```

### Descripción de variables

| Variable | Descripción |
|---|---|
| PORT | Puerto del servidor Express. |
| MP_ENV | Entorno de Mercado Pago. Debe ser TEST. |
| MP_ACCESS_TOKEN | Access Token de prueba de Mercado Pago. |
| MP_WEBHOOK_SECRET | Clave secreta para validar webhooks. |
| FRONTEND_URL | Dirección pública HTTPS del frontend. |
| COOKIE_SECURE | Control de cookies seguras mediante HTTPS. |
| SMTP_HOST | Servidor de correo electrónico. |
| SMTP_PORT | Puerto del servicio SMTP. |
| SMTP_SECURE | Configuración de conexión SMTP segura. |
| SMTP_USER | Cuenta de correo de notificaciones. |
| SMTP_PASS | Contraseña de aplicación del correo. |
| SMTP_FROM_NAME | Nombre visible del remitente. |

El servidor requiere un Access Token de prueba
configurado para iniciar correctamente.

Las funcionalidades de correo electrónico requieren
credenciales SMTP válidas y conectividad.

No publicar el archivo .env ni credenciales privadas.

---

## 14. Inicialización de una base de datos nueva

### IMPORTANTE

Esta sección corresponde exclusivamente a una
instalación nueva obtenida desde GitHub.

Si ya existe una base de datos funcional, no
ejecutar nuevamente los scripts de inicialización.

### Instalación automatizada

Desde la raíz de Essenzia:

```powershell
npm run db:setup
```

Alternativamente, desde backend:

```powershell
npm run db:setup
```

El comando ejecuta:

```text
backend/scripts/setup-db.js
```

El instalador ejecuta los siguientes scripts
en el orden establecido:

1. inicializar.js
2. importar-productos.js
3. inicializar-inventario.js
4. permitir-movimientos-automaticos.js
5. inicializar-pedidos.js
6. migrar-checkout.js
7. migrar-favoritos.js
8. migrar-seguridad-cuentas.js

### Verificaciones del instalador

- Existencia de los scripts requeridos.
- Disponibilidad del catálogo inicial.
- Existencia de las tablas funcionales.
- Integridad de SQLite.
- Integridad referencial.
- Compatibilidad con movimientos automáticos.
- Estructura de datos del checkout.
- Existencia de los 30 productos iniciales.
- Distribución de 10 productos por categoría.

El instalador cancela su ejecución si detecta
una base de datos existente o archivos asociados.

Si ocurre un error durante la instalación, no
elimina automáticamente los archivos generados.

### Tablas funcionales esperadas

| Tabla | Finalidad |
|---|---|
| usuarios | Información de cuentas. |
| sesiones | Sesiones de autenticación. |
| productos | Catálogo e inventario. |
| movimientos_inventario | Historial de movimientos de stock. |
| pedidos | Información general de compras. |
| pedido_detalles | Productos asociados a pedidos. |
| pedido_historial | Historial de estados. |
| favoritos | Productos favoritos de usuarios. |
| tokens_cuenta | Tokens de verificación y recuperación. |

### Configuración posterior

Una vez inicializada la base de datos, se requiere:

1. Configurar las variables de entorno.
2. Crear y habilitar una cuenta administrativa
   mediante un procedimiento autorizado.
3. Configurar el inventario inicial.
4. Comprobar el funcionamiento del sistema.

El instalador no constituye un procedimiento
completo de creación automática de administradores.

La instalación integral desde cero debe verificarse
en un entorno independiente antes de utilizarla
para una demostración.

---

## 15. Ejecución local

Para utilizar Essenzia mediante HTTP local,
configurar backend/.env:

```dotenv
FRONTEND_URL=
COOKIE_SECURE=false
```

Conservar las demás variables de entorno.

Desde la raíz del proyecto:

```powershell
npm start
```

Alternativamente:

```powershell
cd backend
npm start
```

Abrir en el navegador:

```text
http://localhost:3000/frontend/index.html
```

El servidor Express proporciona tanto el frontend
como la API REST.

### Verificación del catálogo

```text
http://localhost:3000/api/productos
```

### Modo desarrollo

Desde la raíz:

```powershell
npm run dev
```

Este modo utiliza node --watch para reiniciar
el servidor ante cambios en el código.

Para una presentación se recomienda npm start.

---

## 16. Acceso público mediante Cloudflare Tunnel

Cloudflare permite acceder temporalmente al
servidor local mediante una dirección HTTPS.

### Paso 1. Iniciar el backend

Terminal 1:

```powershell
cd backend
npm start
```

### Paso 2. Iniciar Cloudflare

Terminal 2:

```powershell
cloudflared tunnel --url http://127.0.0.1:3000
```

Cloudflare proporcionará una dirección pública
temporal con el dominio trycloudflare.com.

### Paso 3. Actualizar la configuración

Modificar backend/.env:

```dotenv
FRONTEND_URL=https://NUEVA-URL.trycloudflare.com/frontend
COOKIE_SECURE=true
```

Reemplazar NUEVA-URL por la dirección real.

### Paso 4. Reiniciar el backend

Detener únicamente el backend mediante Ctrl + C
y ejecutar nuevamente:

```powershell
npm start
```

Mantener Cloudflare en ejecución.

### Paso 5. Acceder a Essenzia

```text
https://NUEVA-URL.trycloudflare.com/frontend/index.html
```

La dirección del túnel puede cambiar al reiniciarlo.

Cuando esto ocurra, actualizar FRONTEND_URL y
la configuración de notificaciones de Mercado Pago.

Cloudflare Tunnel se utiliza como mecanismo de
demostración y acceso temporal, no como garantía
de disponibilidad permanente en producción.

---

## 17. Configuración de Mercado Pago

Essenzia utiliza exclusivamente el entorno TEST
para las demostraciones y pruebas académicas.

### Requisitos

- Cuenta de desarrollador de Mercado Pago.
- Aplicación configurada.
- Access Token de prueba.
- Clave secreta del webhook.
- Conectividad a internet.
- Dirección pública HTTPS para notificaciones.

### Portal de desarrolladores

https://www.mercadopago.cl/developers

### Configuración del webhook

Ingresar a la aplicación de Mercado Pago y
configurar la URL de notificaciones:

```text
https://NUEVA-URL.trycloudflare.com/api/pagos/webhook
```

Seleccionar el evento correspondiente a órdenes
(Order), según la configuración utilizada por
la integración.

La clave secreta debe corresponder al valor
MP_WEBHOOK_SECRET del archivo .env.

### Flujo general de compra

```mermaid
sequenceDiagram
    participant C as Cliente
    participant E as Essenzia
    participant M as Mercado Pago
    participant B as SQLite

    C->>E: Confirmar compra
    E->>B: Registrar pedido
    E->>M: Crear orden TEST
    M-->>E: URL de pago
    E-->>C: Redirección al pago
    C->>M: Realizar pago de prueba
    M->>E: Notificación webhook
    E->>M: Verificar orden y pago
    M-->>E: Estado verificado
    E->>B: Actualizar pedido e inventario
    E-->>C: Estado de la compra
```

El descuento de inventario se realiza cuando
el pago es confirmado y se cumplen las
validaciones correspondientes.

El sistema incorpora controles para evitar
descuentos duplicados de inventario.

No utilizar tarjetas bancarias reales.

---

## 18. API REST

El backend expone rutas públicas, autenticadas
y administrativas.

### Catálogo

| Método | Ruta | Finalidad |
|---|---|---|
| GET | /api/productos | Consultar productos disponibles. |
| GET | /api/productos/:id | Consultar un producto. |

### Autenticación

| Método | Ruta |
|---|---|
| POST | /api/auth/registro |
| POST | /api/auth/login |
| POST | /api/auth/logout |
| GET | /api/auth/me |
| GET | /api/auth/admin/verificar |
| POST | /api/auth/verificar-email |
| POST | /api/auth/reenviar-verificacion |
| POST | /api/auth/solicitar-recuperacion |
| POST | /api/auth/restablecer-password |
| POST | /api/auth/cambiar-password |

### Administración

Principales rutas base:

```text
/api/admin/productos
/api/admin/inventario
/api/admin/pedidos
/api/admin/clientes
/api/admin/reportes
```

Estas rutas requieren los permisos correspondientes.

### Pagos

| Método | Ruta | Finalidad |
|---|---|---|
| GET | /api/pagos/orden/:orderId | Consultar el estado autorizado de una orden. |
| POST | /api/pagos/webhook | Recibir notificaciones de Mercado Pago. |
| POST | /api/admin/pagos/orden/:orderId/verificar | Verificación administrativa de una orden. |

La consulta GET de una orden no debe utilizarse
como mecanismo de modificación del inventario.

La actualización del estado de pago se realiza
mediante los procesos de verificación autorizados.

Para conocer la totalidad de endpoints, parámetros
y validaciones, consultar backend/routes y server.js.

---

## 19. Seguridad del sistema

Essenzia incorpora las siguientes medidas:

### Autenticación

- Hash de contraseñas mediante Argon2id.
- Sesiones persistentes.
- Cookies HttpOnly.
- Cookies Secure cuando corresponde.
- Política SameSite.
- Revocación de sesiones.
- Validación de usuarios activos.

### Autorización

- Diferenciación entre clientes y administradores.
- Protección de endpoints administrativos.
- Validación de permisos en el backend.
- Control de acceso a información de pedidos.
- Tokens de consulta para compradores invitados.

### Protección de solicitudes

- Validación de orígenes.
- Configuración CORS.
- Limitación de solicitudes.
- Validación de datos recibidos.
- Consultas SQL parametrizadas.

### Seguridad de cuentas

- Tokens de verificación de correo.
- Tokens de recuperación de contraseña.
- Almacenamiento de hashes de tokens.
- Control de expiración.
- Control de utilización y revocación.

### Seguridad de pagos

- Utilización exclusiva del entorno TEST.
- Validación de notificaciones webhook.
- Verificación de órdenes y pagos.
- Validación de importes y referencias.
- Control de operaciones duplicadas.
- Procesamiento transaccional del inventario.

### Protección del repositorio

El archivo .gitignore excluye:

- Archivos .env privados.
- Bases de datos SQLite.
- Respaldos de bases de datos.
- Dependencias node_modules.
- Claves privadas.
- Archivos temporales y registros locales.

El archivo .env.example se mantiene disponible
como plantilla de configuración.

Estas medidas corresponden a los controles
implementados en la versión académica y no
constituyen una certificación de seguridad.

---

## 20. Respaldos de la base de datos

Desde la raíz del proyecto:

```powershell
npm run db:backup
```

Alternativamente, desde backend:

```powershell
node scripts/backup-db.js
```

Los respaldos se almacenan en:

```text
backend/backups/
```

El procedimiento de respaldo técnico realizado
durante el desarrollo incluyó:

- Generación de una copia SQLite.
- Verificación de integridad.
- Verificación de relaciones.
- Comparación de hashes SHA-256.
- Respaldo separado del código fuente.
- Protección de la configuración privada.

Los respaldos no se publican en GitHub.

Se recomienda conservar copias adicionales
en dispositivos externos protegidos.

---

## 21. Traslado a otro computador

Para reproducir el entorno de demostración
existente, se recomienda trasladar una copia
privada de la carpeta completa de Essenzia.

### Archivos necesarios

- Código fuente del frontend.
- Código fuente del backend.
- Recursos visuales.
- Archivos package.json.
- Archivos package-lock.json.
- Archivo backend/.env.
- Carpeta backend/data.
- Base de datos SQLite existente.
- Respaldo adicional de la base de datos.

### Procedimiento

1. Detener el backend.
2. Detener Cloudflare.
3. Generar un respaldo adicional.
4. Copiar la carpeta completa a un medio protegido.
5. Copiar Essenzia al disco local del nuevo equipo.
6. Instalar Node.js compatible.
7. Instalar las dependencias mediante npm ci.
8. Verificar la existencia de la base de datos.
9. Iniciar el backend.
10. Comprobar el acceso local.
11. Iniciar Cloudflare si se requiere acceso público.
12. Actualizar FRONTEND_URL y el webhook.
13. Reiniciar el backend.

### Advertencia

Si se utiliza una base de datos existente, no
ejecutar npm run db:init ni npm run db:setup.

No reemplazar la base de datos de demostración
por una instalación vacía.

Las credenciales privadas deben trasladarse
de forma segura y no incorporarse al repositorio.

---

## 22. Comandos disponibles

Desde la raíz de Essenzia:

| Comando | Finalidad |
|---|---|
| npm run setup | Instalar las dependencias del backend. |
| npm start | Iniciar el servidor. |
| npm run dev | Iniciar en modo desarrollo. |
| npm run db:init | Ejecutar la inicialización básica. |
| npm run db:setup | Preparar una base de datos nueva. |
| npm run db:backup | Generar un respaldo SQLite. |
| npm run check | Comprobar la sintaxis de server.js. |
| npm run audit | Consultar vulnerabilidades de dependencias. |

El comando npm run check no sustituye una suite
completa de pruebas funcionales o automatizadas.

---

## 23. Pruebas y verificaciones realizadas

Durante el desarrollo se realizaron verificaciones
funcionales, técnicas y de integración.

### Verificaciones técnicas

| Verificación | Resultado observado |
|---|---|
| Sintaxis JavaScript del backend | 32 archivos revisados, 0 errores. |
| Sintaxis JavaScript del frontend | 27 archivos revisados, 0 errores. |
| Integridad SQLite | Correcta. |
| Integridad referencial | Sin relaciones inválidas detectadas. |
| Respaldo de base de datos | Generado y verificado. |
| Comparación SHA-256 del respaldo | Coincidente. |
| Exclusión de archivos sensibles | 11 rutas excluidas correctamente. |
| Archivos permitidos en Git | 17 rutas permitidas correctamente. |
| Auditoría npm realizada | 0 vulnerabilidades reportadas. |
| Acceso al frontend | HTTP 200. |
| API pública de productos | HTTP 200. |
| Acceso administrativo sin sesión | HTTP 401. |
| Acceso administrativo con rol cliente | HTTP 403. |

Los resultados corresponden a las verificaciones
realizadas durante el desarrollo y cierre técnico.

### Verificaciones funcionales

Se comprobaron funcionalidades relacionadas con:

- Catálogo y filtros.
- Essenzia Match.
- Registro y autenticación.
- Verificación de correo.
- Recuperación de contraseña.
- Carrito y checkout.
- Compras registradas e invitadas.
- Pagos aprobados en entorno TEST.
- Descuento automático de inventario.
- Gestión de pedidos.
- Consulta de clientes.
- Reportes administrativos.
- Exportación CSV.
- Restricción de accesos administrativos.

La documentación detallada de pruebas y evidencias
se mantiene en las carpetas académicas del
repositorio grupal.

Los resultados no implican cobertura total de
todos los escenarios posibles.

---

## 24. Solución de problemas frecuentes

### Node.js no se reconoce

Verificar la instalación y abrir nuevamente
la terminal.

```powershell
node --version
npm --version
```

### PowerShell bloquea npm.ps1

Utilizar:

```powershell
npm.cmd start
```

Para instalar dependencias:

```powershell
npm.cmd ci
```

### No se encuentran dependencias

Ingresar a backend y ejecutar:

```powershell
npm ci
```

### El puerto 3000 está ocupado

Consultar los procesos asociados:

```powershell
netstat -ano | findstr :3000
```

Identificar el proceso antes de detenerlo.

### El catálogo aparece vacío

Comprobar la existencia de:

```text
backend/data/essenzia.db
```

No inicializar nuevamente una base de datos
existente sin realizar un respaldo.

### No funciona el inicio de sesión

Verificar que COOKIE_SECURE corresponda al
tipo de acceso utilizado.

HTTP local:

```dotenv
COOKIE_SECURE=false
```

HTTPS público:

```dotenv
COOKIE_SECURE=true
```

Reiniciar el servidor después de modificar
las variables de entorno.

### Mercado Pago no recibe notificaciones

Comprobar:

- Conectividad a internet.
- MP_ENV=TEST.
- Credenciales de prueba.
- Estado de Cloudflare.
- Dirección del webhook.
- Clave secreta del webhook.
- Configuración FRONTEND_URL.

### No se envían correos

Verificar las credenciales SMTP, el puerto,
la configuración de seguridad y las restricciones
de la red utilizada.

### Cloudflare no está disponible

Es posible demostrar las funcionalidades locales
configurando:

```dotenv
FRONTEND_URL=
COOKIE_SECURE=false
```

Reiniciar el backend y acceder a:

```text
http://localhost:3000/frontend/index.html
```

Los pagos, webhooks y correos requieren
conectividad con sus respectivos servicios externos.

---

## 25. Alcance y limitaciones

Essenzia v1.0.0 corresponde a una entrega
académica funcional desarrollada para CAPSTONE.

Las principales consideraciones son:

- Mercado Pago opera exclusivamente en entorno TEST.
- No se procesan pagos bancarios reales.
- Cloudflare utiliza direcciones públicas temporales.
- El correo depende de un servicio SMTP externo.
- SQLite se ejecuta como base de datos local.
- El sistema no cuenta con infraestructura de
  producción permanente.
- No se certifica disponibilidad continua ni
  capacidad de concurrencia a gran escala.
- La instalación completa en otro computador
  requiere una comprobación previa.
- No se declara una cobertura automatizada total
  de pruebas.
- Discovery Box y su sistema de créditos quedan
  fuera del alcance funcional de esta entrega.

Estas limitaciones no invalidan las funcionalidades
implementadas y verificadas, pero delimitan el
alcance de la versión académica.

---

## 26. Posibles mejoras futuras

- Despliegue en infraestructura permanente.
- Dominio personalizado.
- Configuración de pagos en producción.
- Automatización de pruebas.
- Pruebas de carga y concurrencia.
- Monitoreo de disponibilidad.
- Automatización de respaldos.
- Ampliación de indicadores comerciales.
- Implementación completa de Discovery Box.
- Mejoras de accesibilidad.
- Evaluación de escalabilidad de la persistencia.

Estas mejoras corresponden a una evolución futura
y no forman parte de las funcionalidades declaradas
como completadas en la versión actual.

---

## 27. Repositorio y versionamiento

**Repositorio grupal:**

https://github.com/basslex/2026_2_MA_CAPSTONE_005D_GRUPO_5

**Rama principal:**

main

**Rama de evidencias:**

evidencias-essenzia

**Versión de entrega:**

1.0.0

**Commit de entrega técnica:**

2704ca9

**Commit de integración en main:**

acb5f2f

El código fuente se encuentra en:

```text
Fase 2/
└── Evidencias Proyecto/
    └── Evidencias de sistema/
        └── Essenzia/
```

La rama main contiene la integración de la
versión entregada del sistema.

El historial del repositorio permite consultar
los avances, modificaciones y evidencias del
proyecto durante su desarrollo.

---

## 28. Estado final del proyecto

| Componente | Estado |
|---|---|
| Frontend | Implementado |
| Backend | Implementado |
| Catálogo | Implementado |
| Essenzia Match | Implementado |
| Autenticación | Implementada |
| Seguridad de cuentas | Implementada |
| Favoritos | Implementados |
| Carrito | Implementado |
| Checkout | Implementado |
| Mercado Pago TEST | Integrado |
| Webhooks | Implementados |
| Base de datos | Implementada |
| Inventario | Implementado |
| Gestión de pedidos | Implementada |
| Gestión de clientes | Implementada |
| Reportes | Implementados |
| Exportación CSV | Implementada |
| Respaldos | Implementados |
| Cloudflare Tunnel | Configurado para demostraciones |
| Código fuente en GitHub | Publicado e integrado |
| Discovery Box | Diferido |
| Despliegue permanente | Fuera del alcance actual |

---

## 29. Consideraciones finales

Essenzia representa la integración de conocimientos
de desarrollo web, arquitectura de software,
bases de datos, seguridad, servicios externos,
control de versiones y gestión de proyectos.

La versión entregada permite demostrar un flujo
de comercio electrónico que abarca desde la
selección personalizada de productos hasta la
administración de ventas e inventario.

El sistema fue desarrollado con fines académicos,
manteniendo una separación entre el código fuente
publicado y la información privada necesaria
para su ejecución.

---

<div align="center">

# ESSENZIA

### Encuentra la esencia que te representa.

Proyecto CAPSTONE — Ingeniería en Informática

Manuel Pinto · Alexander Andrades

2026

</div>
