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
    var reglas = null;

    while (archivos.hasNext()) {
      var archivo = archivos.next();
      var mimeType = archivo.getMimeType();
      var esPlantilla = mimeType === 'application/vnd.google-apps.spreadsheet' ||
        mimeType === 'application/vnd.ms-excel' ||
        mimeType === 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

      if (esPlantilla) {
        reglas = reglas || leerReglasPlantilla_(contexto.carpeta);
        var validacion = validarEstructuraPlantilla_(archivo, reglas);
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

/** Pestaña de la hoja «Catalogos» con las reglas de estructura de la plantilla (FA-005). */
var HOJA_REGLAS_PLANTILLA = 'ReglasPlantilla';
var ENCABEZADOS_REGLAS_PLANTILLA = ['Hoja', 'Texto requerido', 'En la fila de'];

/**
 * Reglas iniciales, generadas desde el mapa de la plantilla (ReportesDatos.js) para que la validación
 * y la lectura de Reportes coincidan. Cada regla: [hoja, texto requerido, encabezado de su fila].
 * Sin «En la fila de», el texto puede estar en cualquier celda; con texto vacío solo se exige la hoja.
 * @returns {Array<Array<string>>} Reglas en el orden de las hojas de la plantilla.
 */
function reglasPlantillaPredeterminadas_() {
  var reglas = [];
  Object.keys(PLANTILLA_HOJAS).forEach(function(categoria) {
    var hoja = PLANTILLA_HOJAS[categoria];
    if (categoria === 'investigador') {
      Object.keys(PLANTILLA_INVESTIGADOR).forEach(function(clave) { reglas.push([hoja, PLANTILLA_INVESTIGADOR[clave].etiqueta, '']); });
    } else if (PLANTILLA_FICHAS[categoria]) {
      reglas.push([hoja, PLANTILLA_FICHAS[categoria].nombre, '']);
      reglas.push([hoja, PLANTILLA_FICHAS[categoria].responsable, '']);
    } else {
      var tabla = PLANTILLA_TABLAS[categoria];
      reglas.push([hoja, tabla.ancla, '']);
      Object.keys(tabla.campos).forEach(function(campo) { reglas.push([hoja, tabla.campos[campo], tabla.ancla]); });
    }
  });
  reglas.push([HOJA_VALIDACION_BASE, '', '']);
  return reglas;
}

/**
 * Lee las reglas de estructura de la pestaña «ReglasPlantilla» de la hoja «Catalogos» de la instancia.
 * Si la pestaña no existe la crea con las reglas predeterminadas, que el equipo puede editar.
 * @param {GoogleAppsScript.Drive.Folder} carpeta Carpeta raíz de la instancia.
 * @returns {Array<Array<string>>} Reglas [hoja, texto requerido, encabezado de su fila].
 */
function leerReglasPlantilla_(carpeta) {
  try {
    asegurarCatalogosInstancia_(carpeta);
    var archivos = carpeta.getFilesByName(NOMBRE_ARCHIVO_CATALOGOS);
    if (!archivos.hasNext()) return reglasPlantillaPredeterminadas_();
    var libro = SpreadsheetApp.openById(archivos.next().getId());
    var hoja = libro.getSheetByName(HOJA_REGLAS_PLANTILLA);
    if (!hoja) {
      var predeterminadas = reglasPlantillaPredeterminadas_();
      hoja = libro.insertSheet(HOJA_REGLAS_PLANTILLA);
      hoja.getRange(1, 1, 1, 3).setValues([ENCABEZADOS_REGLAS_PLANTILLA]).setFontWeight('bold');
      hoja.getRange(2, 1, predeterminadas.length, 3).setValues(predeterminadas);
      hoja.setFrozenRows(1);
      return predeterminadas;
    }
    if (hoja.getLastRow() < 2) return reglasPlantillaPredeterminadas_();
    var reglas = hoja.getRange(2, 1, hoja.getLastRow() - 1, 3).getValues()
      .map(function(fila) { return [textoCeldaPlantilla_(fila[0]), textoCeldaPlantilla_(fila[1]), textoCeldaPlantilla_(fila[2])]; })
      .filter(function(regla) { return regla[0]; });
    return reglas.length ? reglas : reglasPlantillaPredeterminadas_();
  } catch (error) {
    console.error('No se pudieron leer las reglas de plantilla; se usan las predeterminadas', error);
    return reglasPlantillaPredeterminadas_();
  }
}

/**
 * Valida la estructura real de una plantilla de seguimiento (FA-005) con las reglas de la instancia:
 * que existan sus hojas y, en cada una, los textos requeridos.
 * @param {GoogleAppsScript.Drive.File} archivo Archivo de la plantilla en Drive.
 * @param {Array<Array<string>>} reglas Reglas [hoja, texto requerido, encabezado de su fila].
 * @returns {{valida: boolean, erroresEstructura: Array<string>, hojasValidacion: Array<{nombre: string, errores: Array<string>}>}}
 */
function validarEstructuraPlantilla_(archivo, reglas) {
  var libro;
  try {
    libro = SpreadsheetApp.openById(archivo.getId());
  } catch (error) {
    return { valida: false, erroresEstructura: ['No se pudo abrir el archivo como hoja de cálculo.'], hojasValidacion: [] };
  }
  return validarLibroConReglas_(function(nombre) {
    var hoja = libro.getSheetByName(nombre);
    return hoja ? leerValoresHojaPlantilla_(hoja) : null;
  }, reglas);
}

/**
 * Aplica las reglas a un libro (función pura, para poder probarla sin Apps Script).
 * @param {function(string): ?Array<Array<*>>} valoresDeHoja Devuelve los valores de una hoja o null si no existe.
 * @param {Array<Array<string>>} reglas Reglas [hoja, texto requerido, encabezado de su fila].
 * @returns {{valida: boolean, erroresEstructura: Array<string>, hojasValidacion: Array<{nombre: string, errores: Array<string>}>}}
 */
function validarLibroConReglas_(valoresDeHoja, reglas) {
  var porHoja = {};
  var orden = [];
  reglas.forEach(function(regla) {
    if (!porHoja[regla[0]]) { porHoja[regla[0]] = []; orden.push(regla[0]); }
    porHoja[regla[0]].push(regla);
  });

  var erroresEstructura = [];
  var hojasValidacion = orden.map(function(nombreHoja) {
    var valores = valoresDeHoja(nombreHoja);
    var errores = valores ? validarHojaConReglas_(valores, porHoja[nombreHoja]) : ['No se encontró la hoja ' + nombreHoja + '.'];
    errores.forEach(function(error) { erroresEstructura.push(nombreHoja + ': ' + error); });
    return { nombre: nombreHoja, errores: errores };
  });
  return { valida: erroresEstructura.length === 0, erroresEstructura: erroresEstructura, hojasValidacion: hojasValidacion };
}

/**
 * Valida una hoja: un texto sin «En la fila de» debe aparecer en alguna celda (por prefijo); con él,
 * debe estar en la misma fila que ese encabezado (texto exacto, sin tildes ni mayúsculas).
 * @param {Array<Array<*>>} valores Valores de la hoja.
 * @param {Array<Array<string>>} reglas Reglas de esta hoja.
 * @returns {Array<string>} Errores encontrados (vacío si cumple).
 */
function validarHojaConReglas_(valores, reglas) {
  var errores = [];
  var anclasFaltantes = {};
  reglas.forEach(function(regla) {
    var texto = normalizarTextoPlantilla_(regla[1]);
    var ancla = normalizarTextoPlantilla_(regla[2]);
    if (!texto) return;
    if (!ancla) {
      if (!buscarEtiquetaPlantilla_(valores, texto)) errores.push('No se encontró el encabezado "' + texto + '".');
      return;
    }
    var fila = valores.filter(function(f) { return (f || []).some(function(c) { return normalizarTextoPlantilla_(c) === ancla; }); })[0];
    if (!fila) {
      if (!anclasFaltantes[ancla]) errores.push('No se encontró el encabezado "' + ancla + '".');
      anclasFaltantes[ancla] = true;
      return;
    }
    if (!fila.some(function(c) { return normalizarTextoPlantilla_(c) === texto; })) {
      errores.push('Falta el encabezado "' + texto + '" junto a "' + ancla + '".');
    }
  });
  return errores;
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
