/** Identificador simulado para pruebas de validación de plantilla inválida. */
var ID_PLANTILLA_INVALIDA = 'mock-plantilla-seguimiento-invalida';

/**
 * Obtiene la configuración de Drive de una instancia: valida la instancia y lista las plantillas
 * de su subcarpeta Plantillas. `carpetaDrive` describe la carpeta de plantillas; `instancia`, la carpeta raíz.
 * @param {string} instancia ID de la carpeta de la instancia.
 * @returns {Object} Estado de conexión, datos de carpeta y lista de plantillas.
 */
function obtenerConfiguracionDrive(instancia) {
  var idInstancia = normalizarInstancia_(instancia);
  if (!idInstancia) {
    return {
      estado: 'invalida',
      mensaje: 'No se indicó una instancia válida.',
      carpetaDrive: null,
      plantillas: []
    };
  }

  var cache = CacheService.getUserCache();
  var claveCache = 'configuracion_drive_v1_' + idInstancia;
  var configuracionGuardada = cache.get(claveCache);
  if (configuracionGuardada) {
    try {
      return JSON.parse(configuracionGuardada);
    } catch (error) {
      cache.remove(claveCache);
    }
  }

  try {
    var contexto = obtenerContextoInstancia_(idInstancia);
    var carpeta = contexto.carpetaPlantillas;
    var archivos = carpeta.getFiles();
    var plantillas = [];

    while (archivos.hasNext()) {
      var archivo = archivos.next();
      var mimeType = archivo.getMimeType();
      var esPlantilla = mimeType === 'application/vnd.google-apps.spreadsheet' ||
        mimeType === 'application/vnd.ms-excel' ||
        mimeType === 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

      if (esPlantilla) {
        plantillas.push({
          id: archivo.getId(),
          nombre: archivo.getName(),
          formato: mimeType === 'application/vnd.google-apps.spreadsheet' ? 'Google Sheets' : 'XLSX',
          tamanoBytes: archivo.getSize(),
          ultimaModificacion: archivo.getLastUpdated().toISOString(),
          frecuenciaUso: 0,
          estructuraValida: true,
          mensajeErrorEstructura: '',
          erroresEstructura: [],
          enlaceWeb: 'https://drive.google.com/open?id=' + archivo.getId()
        });
      }
    }

    aplicarFrecuenciasUsoDesdeTareas(plantillas, idInstancia);

    plantillas.push({
      id: ID_PLANTILLA_INVALIDA,
      nombre: 'Plantilla de prueba - estructura inválida',
      formato: 'Google Sheets',
      tamanoBytes: 0,
      ultimaModificacion: new Date().toISOString(),
      frecuenciaUso: 0,
      estructuraValida: false,
      mensajeErrorEstructura: 'No se puede usar esta plantilla porque no cumple con la estructura mínima de seguimiento.',
      erroresEstructura: [
        'No se encontraron los marcadores obligatorios {{ESTUDIANTE}} y {{CRITERIO}}.',
        'Falta la hoja principal Matriz de Seguimiento.',
        'No existen las columnas mínimas de evaluación: Ponderación, Evidencia y Retroalimentación.'
      ],
      hojasValidacion: [
        { nombre: 'Reg. Investigador', errores: ['No se encontró el rótulo DNI en D4.', 'Falta el rótulo CORREO en D10.'] },
        { nombre: 'Eventos académicos', errores: ['Falta el encabezado NOMBRE DEL EVENTO en B4.'] },
        { nombre: 'Conferencia', errores: ['Falta el encabezado TÍTULO DEL ARTÍCULO en B4.'] },
        { nombre: 'Journal', errores: ['No se encontró la hoja Journal.'] },
        { nombre: 'Revistas (editor)', errores: ['Falta el encabezado NOMBRE DE LA REVISTA en B4.'] },
        { nombre: 'Proyectos externos', errores: ['Falta el encabezado Título del proyecto en D4.'] },
        { nombre: 'Control Proyectos externos', errores: ['Falta el encabezado Enlace en G6.'] },
        { nombre: 'Proyectos internos', errores: ['No se encontró la sección Actividades del primer bloque en D8:D17.'] },
        { nombre: 'Semilleros', errores: ['Falta el rótulo Nombre del Semillero en C4.'] },
        { nombre: 'Grupo Investigación', errores: ['Falta el rótulo Investigador responsable en C10.'] },
        { nombre: 'Otras publicaciones', errores: ['Falta el encabezado Título publicación en B4.'] },
        { nombre: 'Base', errores: ['No se encontró la hoja Base de catálogos.'] }
      ],
      enlaceWeb: 'https://docs.google.com/spreadsheets/d/mock-plantilla-invalida'
    });

    var configuracion = {
      estado: 'verificada',
      mensaje: 'Google Drive vinculado correctamente.',
      carpetaDrive: {
        id: carpeta.getId(),
        nombre: carpeta.getName(),
        url: carpeta.getUrl()
      },
      instancia: {
        id: contexto.carpeta.getId(),
        nombre: contexto.carpeta.getName(),
        url: contexto.carpeta.getUrl()
      },
      plantillas: plantillas
    };
    try {
      cache.put(claveCache, JSON.stringify(configuracion), 120);
    } catch (error) {
      console.error('No se pudo almacenar temporalmente la configuración de Drive', error);
    }
    return configuracion;
  } catch (error) {
    console.error('No se pudo acceder a la instancia ' + idInstancia, error);
    return {
      estado: 'invalida',
      mensaje: 'No se pudo acceder a la instancia. Verifica que exista y que tengas permisos.',
      carpetaDrive: null,
      plantillas: []
    };
  }
}

/**
 * Invalida la caché de configuración de Drive y frecuencias de plantillas de una instancia.
 * @param {string} instancia ID de la carpeta de la instancia.
 */
function limpiarCacheConfiguracionDrive(instancia) {
  var idInstancia = normalizarInstancia_(instancia);
  if (!idInstancia) return;
  var cache = CacheService.getUserCache();
  cache.remove('configuracion_drive_v1_' + idInstancia);
  cache.remove('frecuencias_plantillas_tareas_v1_' + idInstancia);
}

/**
 * Asigna la frecuencia de uso calculada a cada plantilla.
 * @param {Array<Object>} plantillas Lista de plantillas a actualizar.
 * @param {string} instancia ID de la carpeta de la instancia (para la clave de caché).
 */
function aplicarFrecuenciasUsoDesdeTareas(plantillas, instancia) {
  var frecuencias = obtenerFrecuenciasUsoDesdeTareas(plantillas, instancia);
  plantillas.forEach(function(plantilla) {
    plantilla.frecuenciaUso = frecuencias[plantilla.id] || 0;
  });
}

/**
 * Cuenta las tareas activas en Classroom que usan cada plantilla (con caché de 120s por instancia).
 * @param {Array<Object>} plantillas Lista de plantillas para extraer sus IDs.
 * @param {string} instancia ID de la carpeta de la instancia (para la clave de caché).
 * @returns {Object<string, number>} Mapa asociativo de ID de plantilla y conteo de usos.
 */
function obtenerFrecuenciasUsoDesdeTareas(plantillas, instancia) {
  var cache = CacheService.getUserCache();
  var claveCache = 'frecuencias_plantillas_tareas_v1_' + normalizarInstancia_(instancia);
  var frecuenciasGuardadas = cache.get(claveCache);
  if (frecuenciasGuardadas) {
    try {
      return JSON.parse(frecuenciasGuardadas);
    } catch (error) {
      cache.remove(claveCache);
    }
  }

  var idsPlantilla = {};
  plantillas.forEach(function(plantilla) {
    idsPlantilla[plantilla.id] = true;
  });
  var frecuencias = {};
  obtenerClases().forEach(function(clase) {
    try {
      obtenerTareasClase(clase.id).forEach(function(tarea) {
        if (tarea.state === 'DELETED') return;
        var idPlantilla = extraerIdPlantillaTarea(tarea);
        if (idPlantilla && idsPlantilla[idPlantilla]) {
          frecuencias[idPlantilla] = (frecuencias[idPlantilla] || 0) + 1;
        }
      });
    } catch (error) {
      console.error('No se pudieron contar las tareas de la clase ' + clase.id, error);
    }
  });
  try {
    cache.put(claveCache, JSON.stringify(frecuencias), 120);
  } catch (error) {
    console.error('No se pudo almacenar temporalmente la frecuencia de plantillas', error);
  }
  return frecuencias;
}

/**
 * Extrae el ID de una carpeta de Google Drive desde su URL.
 * @param {string} url URL de la carpeta.
 * @returns {string} ID de la carpeta o cadena vacía.
 */
function extraerIdCarpetaDrive(url) {
  var coincidencia = url.match(/\/folders\/([a-zA-Z0-9_-]+)/);
  if (coincidencia && coincidencia[1]) {
    return coincidencia[1];
  }

  var coincidenciaPorParametro = url.match(/[?&]id=([a-zA-Z0-9_-]+)/);
  return coincidenciaPorParametro ? coincidenciaPorParametro[1] : '';
}
