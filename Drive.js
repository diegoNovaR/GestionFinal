/** Nombre de la hoja de catálogos de la plantilla maestra, requerida pero sin lectura de datos propia. */
var HOJA_VALIDACION_BASE = 'Base';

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
        var validacion = validarEstructuraPlantilla_(archivo);
        plantillas.push({
          id: archivo.getId(),
          nombre: archivo.getName(),
          formato: mimeType === 'application/vnd.google-apps.spreadsheet' ? 'Google Sheets' : 'XLSX',
          tamanoBytes: archivo.getSize(),
          ultimaModificacion: archivo.getLastUpdated().toISOString(),
          frecuenciaUso: 0,
          estructuraValida: validacion.valida,
          mensajeErrorEstructura: validacion.valida ? '' : 'No se puede usar esta plantilla porque no cumple con la estructura mínima de seguimiento.',
          erroresEstructura: validacion.erroresEstructura,
          hojasValidacion: validacion.hojasValidacion,
          enlaceWeb: 'https://drive.google.com/open?id=' + archivo.getId()
        });
      }
    }

    aplicarFrecuenciasUsoDesdeTareas(plantillas, idInstancia);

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
 * Valida la estructura real de una plantilla de seguimiento (FA-005): que existan sus hojas y los
 * encabezados mínimos de cada una. Usa el mismo mapa de la plantilla (PLANTILLA_HOJAS,
 * PLANTILLA_TABLAS, PLANTILLA_INVESTIGADOR, PLANTILLA_FICHAS, en ReportesDatos.js) que la lectura
 * de datos de Reportes, así ambas siempre coinciden.
 * @param {GoogleAppsScript.Drive.File} archivo Archivo de la plantilla en Drive.
 * @returns {{valida: boolean, erroresEstructura: Array<string>, hojasValidacion: Array<{nombre: string, errores: Array<string>}>}}
 */
function validarEstructuraPlantilla_(archivo) {
  var hojasValidacion = [];
  var erroresEstructura = [];
  var libro;
  try {
    libro = SpreadsheetApp.openById(archivo.getId());
  } catch (error) {
    erroresEstructura.push('No se pudo abrir el archivo como hoja de cálculo.');
    return { valida: false, erroresEstructura: erroresEstructura, hojasValidacion: hojasValidacion };
  }

  Object.keys(PLANTILLA_HOJAS).forEach(function(categoria) {
    var nombreHoja = PLANTILLA_HOJAS[categoria];
    var hoja = libro.getSheetByName(nombreHoja);
    var errores = !hoja
      ? ['No se encontró la hoja ' + nombreHoja + '.']
      : validarEncabezadosHojaPlantilla_(categoria, leerValoresHojaPlantilla_(hoja));
    hojasValidacion.push({ nombre: nombreHoja, errores: errores });
    errores.forEach(function(error) { erroresEstructura.push(nombreHoja + ': ' + error); });
  });

  var erroresBase = libro.getSheetByName(HOJA_VALIDACION_BASE) ? [] : ['No se encontró la hoja ' + HOJA_VALIDACION_BASE + '.'];
  hojasValidacion.push({ nombre: HOJA_VALIDACION_BASE, errores: erroresBase });
  erroresBase.forEach(function(error) { erroresEstructura.push(HOJA_VALIDACION_BASE + ': ' + error); });

  return { valida: erroresEstructura.length === 0, erroresEstructura: erroresEstructura, hojasValidacion: hojasValidacion };
}

/**
 * Lee la zona de trabajo de una hoja de la plantilla (mismo tamaño que usa la lectura de datos).
 * @param {GoogleAppsScript.Spreadsheet.Sheet} hoja Hoja a leer.
 * @returns {Array<Array<*>>} Valores de la hoja.
 */
function leerValoresHojaPlantilla_(hoja) {
  var filas = Math.min(hoja.getLastRow() || 1, REPORTE_FILAS_LECTURA);
  var columnas = Math.min(hoja.getLastColumn() || 1, REPORTE_COLUMNAS_LECTURA);
  return hoja.getRange(1, 1, filas, columnas).getValues();
}

/**
 * Valida los encabezados mínimos de una hoja de la plantilla según su categoría.
 * @param {string} categoria Clave de PLANTILLA_HOJAS.
 * @param {Array<Array<*>>} valores Valores leídos de la hoja.
 * @returns {Array<string>} Errores encontrados (vacío si todo está presente).
 */
function validarEncabezadosHojaPlantilla_(categoria, valores) {
  if (categoria === 'investigador') {
    return Object.keys(PLANTILLA_INVESTIGADOR).reduce(function(errores, clave) {
      var etiqueta = PLANTILLA_INVESTIGADOR[clave].etiqueta;
      if (!buscarEtiquetaPlantilla_(valores, etiqueta)) errores.push('No se encontró la etiqueta "' + etiqueta + '".');
      return errores;
    }, []);
  }

  if (categoria === 'semilleros' || categoria === 'grupos') {
    var reglasFicha = PLANTILLA_FICHAS[categoria];
    var errores = [];
    if (!buscarEtiquetaPlantilla_(valores, reglasFicha.nombre)) errores.push('No se encontró la etiqueta "' + reglasFicha.nombre + '".');
    if (!buscarEtiquetaPlantilla_(valores, reglasFicha.responsable)) errores.push('No se encontró la etiqueta "' + reglasFicha.responsable + '".');
    return errores;
  }

  var definicion = PLANTILLA_TABLAS[categoria];
  var posicionAncla = null;
  for (var f = 0; f < valores.length && !posicionAncla; f += 1) {
    for (var c = 0; c < (valores[f] || []).length; c += 1) {
      if (normalizarTextoPlantilla_(valores[f][c]) === definicion.ancla) { posicionAncla = { fila: f, columna: c }; break; }
    }
  }
  if (!posicionAncla) return ['No se encontró el encabezado "' + definicion.ancla + '".'];

  var filaEncabezado = valores[posicionAncla.fila];
  return Object.keys(definicion.campos).reduce(function(errores, campo) {
    var textoCampo = definicion.campos[campo];
    var encontrado = filaEncabezado.some(function(celda) { return normalizarTextoPlantilla_(celda) === textoCampo; });
    if (!encontrado) errores.push('Falta el encabezado "' + textoCampo + '" junto a "' + definicion.ancla + '".');
    return errores;
  }, []);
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
