# Sistema de Investigación (Apps Script)

Aplicación web de Google Apps Script para gestionar el seguimiento de la investigación (Universidad La Salle).
Todo el código es del lado de Apps Script con Alpine.js en la interfaz; los datos se guardan y se leen en Google Sheets y Drive. No hay backend externo.

## Qué incluye

- **Instancia del sistema:** carpeta de Drive que contiene plantillas, configuración y registros. La aplicación recibe su ID en `?instancia=ID`; si falta o no es válido, muestra la vista de configuración para crear o abrir una.
- **CU-001 Generar actividad de seguimiento:** crea tareas en Google Classroom con una plantilla de la instancia adjunta y las registra en la hoja `Registro de actividades`.
- **CU-002 Reportes de investigación:** lee los datos de las copias de la plantilla de cada investigador, muestra entregas y producción con filtros y gráficos, y descarga un PDF.
- **Configuración:** parámetros de la instancia (nombre editable), archivos de la instancia y cambio de instancia.

## Estructura

| Archivo | Contenido |
| --- | --- |
| `Codigo.js` | `doGet(e)`: decide entre la aplicación y la vista de configuración |
| `Instancia.js` | Validar, crear y completar instancias; catálogos; parámetros |
| `Drive.js`, `Classroom.js` | Plantillas por instancia y actividades de seguimiento |
| `ReportesDatos.js` | Lectura de las plantillas de los investigadores para Reportes |
| `Demostracion.js` | Copias de demostración con datos ficticios |
| `Config.html`, `ConfiguracionInstancia.html` | Pantallas de configuración |
| `Actividades.html`, `ModalGenerarActividad.html`, `FormularioActividad.html` | CU-001 |
| `Reportes*.html`, `ScriptReportes.html` | CU-002 |

## Cómo probarlo

1. Instala [Node.js](https://nodejs.org) y clasp: `npm install -g @google/clasp`, y activa la API de Apps Script en [la configuración de tu cuenta](https://script.google.com/home/usersettings).
2. `clasp login` con una cuenta del dominio y `clasp clone <scriptId>` (el `scriptId` está en `.clasp.json`).
3. Sube cambios con `clasp push`. Abre el editor y ejecuta una función para autorizar los permisos.
4. En el editor: **Implementar → Probar implementaciones** da la URL `/dev`. Abre `…/dev?instancia=<ID de la carpeta>`.
5. Para datos de demostración en Reportes, completa `ID_INSTANCIA_DEMOSTRACION` en `Demostracion.js` y ejecuta `crearDatosDemostracionEditor`.

Los permisos que pide la aplicación están en `appsscript.json` (Classroom, Drive, Hojas de cálculo y correo).
