# Matriz de pruebas: CU-001 y CU-002

Cada fila es un paso o flujo del caso de uso. **Local** = prueba en el navegador con el servidor simulado (`.prueba-local`, 11/12/2026). **Real** = prueba en Apps Script con la instancia de demostración y Classroom; se completa en el ensayo, con la captura en la carpeta `docs/evidencias/`.

Estados: ✅ pasa · ❌ falla · ⏳ pendiente.

## CU-001 Generar actividad de seguimiento

| # | Paso o flujo | Pantalla / archivo | Responsable | Local | Real | Evidencia |
|---|---|---|---|---|---|---|
| 1 | La lista de actividades carga con clase, tema, plantilla y vencimiento | `Actividades.html`, `EstadoActividades.html` | P2 | ✅ | ⏳ | |
| 2 | «Generar» abre el formulario con la carpeta de plantillas verificada | `FormularioActividad.html`, `EstadoGenerarActividad.html` | P2 | ✅ | ⏳ | |
| 3 | Se cargan clases, temas y plantillas válidas con su frecuencia de uso | `Classroom.js`, `Drive.js` | P3 | ✅ | ⏳ | |
| 4 | FA-001: error al cargar las clases muestra su modal | `ModalErrorClases.html` | P2 | ⏳ | ⏳ | |
| 5 | FA-002: error al cargar las plantillas muestra su modal | `ModalErrorPlantillas.html` | P2 | ⏳ | ⏳ | |
| 6 | FA-003: si falla la frecuencia de uso, se omite sin avisar | `Drive.js` | P3 | ⏳ | ⏳ | |
| 7 | FA-004: campos obligatorios, fecha pasada bloqueada, límites de 3000 y 2000 caracteres | `FormularioActividad.html` | P2 | ✅ | ⏳ | |
| 8 | FA-005: una plantilla con la estructura mal muestra la hoja y el detalle del error | `Drive.js` (reglas en `Catalogos › ReglasPlantilla`) | P3 | ✅ | ⏳ | |
| 9 | FA-005: la plantilla maestra pasa la validación | `Drive.js` | P3 | ✅ (prueba Node) | ⏳ | |
| 10 | La confirmación muestra clase, título, plantilla, fecha y hora | `ModalConfirmarActividad.html` | P2 | ✅ | ⏳ | |
| 11 | Confirmar crea la tarea en Classroom y la registra en la instancia | `Classroom.js` | P3 | ✅ (simulado) | ⏳ | |
| 12 | Aparece el modal de éxito y la lista se actualiza | `ModalActividadExito.html` | P2 | ✅ | ⏳ | |
| 13 | FA-006 / FA-007: cancelar desde el formulario y desde la confirmación | `FormularioActividad.html`, `ModalConfirmarActividad.html` | P2 | ⏳ | ⏳ | |
| 14 | FA-008: si falla la creación, se muestra el error y se conservan los datos | `ModalActividadError.html` | P2 | ⏳ | ⏳ | |

## CU-002 Generar reporte de seguimiento de investigación

| # | Paso o flujo | Pantalla / archivo | Responsable | Local | Real | Evidencia |
|---|---|---|---|---|---|---|
| 1 | Reportes carga clases y tareas, solo con Apps Script (`obtenerReporteCompleto`) | `EstadoReportesEntregas.html`, `ReportesDatos.js` | P4, P5 | ✅ | ⏳ | |
| 2 | Indicadores: asignados, entregas recibidas, sin entrega, entregó sin registros | `Reportes.html` | P5 | ✅ | ⏳ | |
| 3 | Pastel de entregas y tabla de investigadores con detalle expandible | `ReportesEntregas.html` | P5 | ✅ | ⏳ | |
| 4 | Producción por investigadores, facultades y líneas, con filtros | `ReportesProduccion.html`, `ReportesGrupos.html` | P5 | ✅ | ⏳ | |
| 5 | Tabla de registros con paginación | `EstadoReportesProduccion.html` | P5 | ✅ | ⏳ | |
| 6 | FA-001: tras 3 intentos fallidos se muestra el error del CU y «Reintentar» | `EstadoReportesEntregas.html` | P5 | ✅ | ⏳ | |
| 7 | FA-002 a FA-005: sin clases, sin investigadores, sin coincidencias, sin registros | `Reportes*.html` | P5 | ⏳ | ⏳ | |
| 8 | FA-007: gráfico no disponible, se muestra la tabla de valores | `EstadoReportesGraficos.html` | P5 | ⏳ | ⏳ | |
| 9 | FA-008 | `Reportes*.html` | P5 | ⏳ | ⏳ | |
| 10 | El PDF se genera con los filtros actuales | `ReportesPdf.html` | P6 | ✅ | ⏳ | |
| 11 | El PDF tiene tamaño A4, encabezado, resumen, gráficos, tablas completas, «Página X de Y» y nombre `Reporte-<clase>-<tarea>.pdf` | `ReportesPdf.html` | P6 | ⏳ | ⏳ | |
| 12 | Un cambio en la copia de un investigador aparece al recargar Reportes | `ReportesDatos.js` | P4 | ⏳ | ⏳ | |

## Pruebas automáticas

| Prueba | Comando | Resultado |
|---|---|---|
| Reglas de FA-005 en la hoja de la instancia (dan el mismo resultado que el mapa de la plantilla) | `node pruebas/reglasPlantilla.test.js` | ✅ |
