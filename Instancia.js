/**
 * Instancia del sistema: una carpeta de Google Drive que contiene todos los archivos
 * necesarios para operar (plantillas, configuración, registro de actividades e investigadores).
 * El ID de la carpeta es el valor de la instancia y se recibe como parámetro (?instancia=ID).
 *
 * Funciones públicas (invocables desde el cliente): validarInstancia, crearInstancia,
 * generarEstructuraBase, obtenerUrlAplicacion.
 * Funciones privadas (terminan en "_"): no son invocables desde google.script.run.
 */

/**
 * IDs de la plantilla maestra (.xlsx) que se convierte a Google Sheets al generar la carpeta Plantillas.
 * Se prueban en orden y se usa el primero al que se pueda acceder:
 * 1) copia propia del equipo (estable), 2) original del docente (solo lectura; respaldo).
 * @type {Array<string>}
 */
var IDS_PLANTILLA_MAESTRA = [
  '1dzk4kT-xE_mnFqQxuPIH7Y6fMeTer-7V',
  '1QRyKy-qNEcTcXi1YVqq_By3gqAYNEhE6'
];

/** Nombre con el que se guarda la copia convertida de la plantilla maestra. */
var NOMBRE_PLANTILLA_COPIADA = 'Plantilla de seguimiento';

/** Valor de la firma que identifica una carpeta como instancia válida del sistema. */
var FIRMA_SISTEMA = 'gccinvgas';

/** Versión de la estructura de carpeta que genera esta versión del código. */
var VERSION_ESTRUCTURA = 1;

/** Tipos MIME usados al examinar la carpeta de la instancia. */
var MIME_HOJA_CALCULO = 'application/vnd.google-apps.spreadsheet';
var MIME_EXCEL_ANTIGUO = 'application/vnd.ms-excel';
var MIME_EXCEL_XLSX = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

/** Nombre de la subcarpeta con las plantillas de seguimiento. */
var NOMBRE_CARPETA_PLANTILLAS = 'Plantillas';

/**
 * Elementos obligatorios de una instancia. `clave` identifica el elemento en `faltantes`.
 * `hoja` es la pestaña de trabajo dentro de cada Google Sheet.
 * @type {Array<{clave: string, etiqueta: string, nombre: string, hoja: string}>}
 */
var ELEMENTOS_INSTANCIA = [
  { clave: 'configuracion', etiqueta: 'Hoja de cálculo «Configuracion»', nombre: 'Configuracion', hoja: 'Parametros' },
  { clave: 'registro', etiqueta: 'Hoja de cálculo «Registro de actividades»', nombre: 'Registro de actividades', hoja: 'Actividades' },
  { clave: 'investigadores', etiqueta: 'Hoja de cálculo «Investigadores»', nombre: 'Investigadores', hoja: 'Investigadores' }
];

/** Etiqueta del elemento «carpeta de plantillas» dentro de `faltantes`. */
var ETIQUETA_CARPETA_PLANTILLAS = 'Subcarpeta «Plantillas»';

/**
 * Columnas de la hoja «Registro de actividades». Reflejan el objeto que construye
 * crearActividadSeguimiento más el usuario que registró la actividad.
 * @type {Array<string>}
 */
var COLUMNAS_REGISTRO_ACTIVIDADES = [
  'idTarea', 'idClase', 'nombreClase', 'titulo', 'descripcion', 'estado', 'enlaceTarea',
  'fechaLimite', 'idTema', 'nombreTema', 'idPlantilla', 'nombrePlantilla', 'enlacePlantilla',
  'fechaCreacion', 'registradaPor'
];

/**
 * Encabezados de la hoja «Investigadores» (formato de la pestaña Reg. Investigador).
 * @type {Array<string>}
 */
var COLUMNAS_INVESTIGADORES = [
  'Código RENACYT', 'DNI', 'Apellidos', 'Nombres', 'Celular', 'Correo', 'Disponibilidad horaria',
  'Dedicación', 'Categoría', 'Carrera', 'Líneas de investigación', 'Nivel RENACYT'
];

/** Segundos que se conservan en caché los IDs ya validados de una instancia. */
var SEGUNDOS_CACHE_CONTEXTO = 600;

/**
 * Convierte la URL o el ID de una carpeta de Drive en un ID válido.
 * @param {string} entrada URL de la carpeta o ID.
 * @returns {string} ID de la carpeta o cadena vacía si el formato no es válido.
 */
function normalizarInstancia_(entrada) {
  var texto = typeof entrada === 'string' ? entrada.trim() : '';
  if (!texto) return '';
  var id = /[\/?&=]/.test(texto) ? extraerIdCarpetaDrive(texto) : texto;
  return /^[A-Za-z0-9_-]{10,128}$/.test(id) ? id : '';
}

/**
 * Traduce el motivo de invalidez de una instancia a un mensaje para el usuario.
 * @param {string} motivo Motivo devuelto por validarInstancia.
 * @returns {string} Mensaje en español.
 */
function textoMotivoInstancia_(motivo) {
  var textos = {
    'sin-instancia': 'No se indicó una instancia.',
    'formato-invalido': 'El valor indicado no corresponde a una carpeta de Google Drive.',
    'no-encontrada': 'La carpeta no existe o no tienes acceso a ella.',
    'en-papelera': 'La carpeta está en la papelera de Drive.',
    'incompleta': 'La carpeta no contiene todos los elementos que necesita el sistema.',
    'firma-invalida': 'La carpeta tiene una hoja «Configuracion» que no pertenece a este sistema.'
  };
  return textos[motivo] || 'La instancia no es válida.';
}

/**
 * Indica si un tipo MIME corresponde a una plantilla de seguimiento (Google Sheets o Excel).
 * @param {string} mimeType Tipo MIME del archivo.
 * @returns {boolean} Verdadero si es un formato admitido como plantilla.
 */
function esMimePlantilla_(mimeType) {
  return mimeType === MIME_HOJA_CALCULO || mimeType === MIME_EXCEL_ANTIGUO || mimeType === MIME_EXCEL_XLSX;
}

/**
 * Busca en una carpeta la subcarpeta de plantillas y las hojas obligatorias por nombre y tipo.
 * @param {GoogleAppsScript.Drive.Folder} carpeta Carpeta raíz de la instancia.
 * @returns {Object} Elementos encontrados (o null): plantillas, configuracion, registro, investigadores.
 */
function buscarElementosInstancia_(carpeta) {
  var encontrados = { plantillas: null, configuracion: null, registro: null, investigadores: null };
  var carpetas = carpeta.getFoldersByName(NOMBRE_CARPETA_PLANTILLAS);
  if (carpetas.hasNext()) encontrados.plantillas = carpetas.next();

  ELEMENTOS_INSTANCIA.forEach(function(elemento) {
    var archivos = carpeta.getFilesByName(elemento.nombre);
    while (archivos.hasNext()) {
      var archivo = archivos.next();
      if (archivo.getMimeType() === MIME_HOJA_CALCULO) {
        encontrados[elemento.clave] = archivo;
        break;
      }
    }
  });
  return encontrados;
}

/**
 * Lee la pestaña «Parametros» de la hoja Configuracion como un mapa clave → valor.
 * @param {GoogleAppsScript.Drive.File} archivoConfiguracion Archivo de la hoja Configuracion.
 * @returns {Object<string, string>} Parámetros leídos (vacío si la hoja no se puede leer).
 */
function leerParametrosInstancia_(archivoConfiguracion) {
  var parametros = {};
  try {
    var hoja = SpreadsheetApp.openById(archivoConfiguracion.getId()).getSheetByName('Parametros');
    if (!hoja || hoja.getLastRow() < 1) return parametros;
    hoja.getRange(1, 1, hoja.getLastRow(), 2).getValues().forEach(function(fila) {
      var clave = String(fila[0]).trim();
      if (clave) parametros[clave] = String(fila[1]).trim();
    });
  } catch (err) {
    console.error('No se pudo leer la hoja Configuracion de la instancia', err);
  }
  return parametros;
}

/**
 * Cuenta los archivos de una carpeta que pueden usarse como plantilla de seguimiento.
 * @param {GoogleAppsScript.Drive.Folder} carpetaPlantillas Subcarpeta Plantillas.
 * @returns {number} Cantidad de plantillas.
 */
function contarPlantillas_(carpetaPlantillas) {
  var total = 0;
  var archivos = carpetaPlantillas.getFiles();
  while (archivos.hasNext()) {
    if (esMimePlantilla_(archivos.next().getMimeType())) total += 1;
  }
  return total;
}

/**
 * Valida que una carpeta de Drive sea una instancia completa del sistema.
 * Solo devuelve el nombre de la instancia cuando la firma es válida, para no revelar
 * nombres de carpetas ajenas.
 * @param {string} entrada URL de la carpeta de Drive o su ID.
 * @returns {{valida: boolean, motivo: string, id: string, nombre: string,
 *   faltantes: Array<{clave: string, etiqueta: string}>, advertencias: Array<string>}} Resultado.
 *   `motivo` ∈ '', 'sin-instancia', 'formato-invalido', 'no-encontrada', 'en-papelera',
 *   'incompleta', 'firma-invalida'.
 */
function validarInstancia(entrada) {
  var resultado = { valida: false, motivo: '', id: '', nombre: '', faltantes: [], advertencias: [] };
  var texto = typeof entrada === 'string' ? entrada.trim() : '';
  if (!texto) {
    resultado.motivo = 'sin-instancia';
    return resultado;
  }

  var id = normalizarInstancia_(texto);
  if (!id) {
    resultado.motivo = 'formato-invalido';
    return resultado;
  }
  resultado.id = id;

  var carpeta;
  try {
    carpeta = DriveApp.getFolderById(id);
  } catch (err) {
    resultado.motivo = 'no-encontrada';
    return resultado;
  }
  if (carpeta.isTrashed()) {
    resultado.motivo = 'en-papelera';
    return resultado;
  }

  var elementos = buscarElementosInstancia_(carpeta);
  var firmaVerificada = false;

  if (elementos.configuracion) {
    var parametros = leerParametrosInstancia_(elementos.configuracion);
    if (parametros.SISTEMA !== FIRMA_SISTEMA) {
      resultado.motivo = 'firma-invalida';
      return resultado;
    }
    firmaVerificada = true;
    resultado.nombre = parametros.NOMBRE_INSTANCIA || carpeta.getName();
  }

  if (!elementos.plantillas) {
    resultado.faltantes.push({ clave: 'plantillas', etiqueta: ETIQUETA_CARPETA_PLANTILLAS });
  }
  ELEMENTOS_INSTANCIA.forEach(function(elemento) {
    if (!elementos[elemento.clave]) {
      resultado.faltantes.push({ clave: elemento.clave, etiqueta: elemento.etiqueta });
    }
  });

  if (elementos.plantillas && contarPlantillas_(elementos.plantillas) === 0) {
    resultado.advertencias.push('La carpeta Plantillas no tiene plantillas; agrega una plantilla manualmente a la carpeta Plantillas.');
  }

  if (resultado.faltantes.length) {
    resultado.motivo = 'incompleta';
    if (!firmaVerificada) resultado.nombre = '';
    return resultado;
  }

  resultado.valida = true;
  return resultado;
}

/**
 * Obtiene los elementos de una instancia ya validada para que Drive.js y Classroom.js trabajen con ella.
 * Nunca confía en el ID recibido del cliente: lo valida (firma incluida) y guarda en caché
 * los IDs resultantes durante 10 minutos para evitar listar Drive en cada llamada.
 * Las hojas se abren solo cuando se leen (acceso diferido).
 * @param {string} instancia ID de la carpeta de la instancia.
 * @returns {{carpeta: GoogleAppsScript.Drive.Folder, carpetaPlantillas: GoogleAppsScript.Drive.Folder,
 *   hojaRegistro: GoogleAppsScript.Spreadsheet.Sheet, hojaConfig: GoogleAppsScript.Spreadsheet.Sheet}} Contexto.
 * @throws {Error} Si la instancia no es válida.
 */
function obtenerContextoInstancia_(instancia) {
  var id = normalizarInstancia_(instancia);
  if (!id) throw new Error(textoMotivoInstancia_(instancia ? 'formato-invalido' : 'sin-instancia'));

  var cache = CacheService.getScriptCache();
  var claveCache = 'contexto_instancia_' + id;
  var ids = null;
  var guardado = cache.get(claveCache);
  if (guardado) {
    try {
      ids = JSON.parse(guardado);
    } catch (err) {
      cache.remove(claveCache);
    }
  }

  if (ids) {
    try {
      if (!DriveApp.getFolderById(id).isTrashed()) return construirContextoInstancia_(id, ids);
    } catch (err) {
      cache.remove(claveCache);
    }
  }

  var validacion = validarInstancia(id);
  if (!validacion.valida) throw new Error(textoMotivoInstancia_(validacion.motivo));

  var elementos = buscarElementosInstancia_(DriveApp.getFolderById(id));
  ids = {
    plantillas: elementos.plantillas.getId(),
    configuracion: elementos.configuracion.getId(),
    registro: elementos.registro.getId()
  };
  try {
    cache.put(claveCache, JSON.stringify(ids), SEGUNDOS_CACHE_CONTEXTO);
  } catch (err) {
    console.error('No se pudo almacenar temporalmente el contexto de la instancia', err);
  }
  return construirContextoInstancia_(id, ids);
}

/**
 * Arma el objeto de contexto de una instancia a partir de sus IDs (acceso diferido a las hojas).
 * @param {string} id ID de la carpeta raíz.
 * @param {{plantillas: string, configuracion: string, registro: string}} ids IDs de los elementos.
 * @returns {Object} Contexto con carpeta, carpetaPlantillas, hojaRegistro y hojaConfig.
 */
function construirContextoInstancia_(id, ids) {
  return {
    carpeta: DriveApp.getFolderById(id),
    carpetaPlantillas: DriveApp.getFolderById(ids.plantillas),
    get hojaRegistro() {
      return SpreadsheetApp.openById(ids.registro).getSheetByName('Actividades');
    },
    get hojaConfig() {
      return SpreadsheetApp.openById(ids.configuracion).getSheetByName('Parametros');
    }
  };
}

/**
 * Elimina de la caché el contexto de una instancia (tras generar o cambiar su estructura).
 * @param {string} id ID de la carpeta de la instancia.
 */
function limpiarCacheContextoInstancia_(id) {
  CacheService.getScriptCache().remove('contexto_instancia_' + id);
}

/**
 * Devuelve la URL base de la aplicación web desplegada.
 * @returns {string} URL de la aplicación (sin parámetros) o cadena vacía.
 */
function obtenerUrlAplicacion() {
  return ScriptApp.getService().getUrl() || '';
}

/**
 * Normaliza el nombre de una instancia: quita caracteres no permitidos y limita a 80 caracteres.
 * @param {string} nombre Nombre ingresado por el usuario.
 * @returns {string} Nombre limpio.
 * @throws {Error} Si el nombre está vacío o supera los 80 caracteres.
 */
function normalizarNombreInstancia_(nombre) {
  var texto = typeof nombre === 'string' ? nombre.trim() : '';
  if (texto.length > 80) throw new Error('El nombre no puede superar los 80 caracteres.');
  var limpio = texto.replace(/[^\p{L}\p{N} ._()\-]/gu, '').replace(/\s+/g, ' ').trim();
  if (!limpio) throw new Error('Debe ingresar un nombre para la instancia.');
  return limpio;
}

/**
 * Crea una carpeta de instancia nueva en la raíz de Drive y genera su estructura base.
 * @param {string} nombre Nombre de la instancia (1 a 80 caracteres).
 * @returns {{id: string, nombre: string, url: string, urlApp: string,
 *   creados: Array<string>, advertencias: Array<string>}} Datos de la instancia creada.
 */
function crearInstancia(nombre) {
  var nombreLimpio = normalizarNombreInstancia_(nombre);
  var bloqueo = LockService.getScriptLock();
  bloqueo.waitLock(30000);
  try {
    var carpeta = DriveApp.createFolder('Instancia - ' + nombreLimpio);
    var estructura = generarEstructuraBase_(carpeta.getId(), nombreLimpio);
    return {
      id: carpeta.getId(),
      nombre: nombreLimpio,
      url: carpeta.getUrl(),
      urlApp: obtenerUrlAplicacion() + '?instancia=' + carpeta.getId(),
      creados: ['Carpeta «' + carpeta.getName() + '»'].concat(estructura.creados),
      advertencias: estructura.advertencias
    };
  } finally {
    bloqueo.releaseLock();
  }
}

/**
 * Completa la estructura base de una carpeta de instancia. Es idempotente: crea solo lo que
 * falta y nunca duplica ni borra nada.
 * @param {string} entrada URL de la carpeta de Drive o su ID.
 * @param {string} [nombre] Nombre de la instancia (si se omite se deduce del de la carpeta).
 * @returns {{id: string, creados: Array<string>, faltantes: Array<{clave: string, etiqueta: string}>,
 *   advertencias: Array<string>}} Resultado de la generación y estado posterior.
 * @throws {Error} Si la carpeta no existe, está en la papelera o tiene una hoja Configuracion ajena.
 */
function generarEstructuraBase(entrada, nombre) {
  var bloqueo = LockService.getScriptLock();
  bloqueo.waitLock(30000);
  try {
    return generarEstructuraBase_(entrada, nombre);
  } finally {
    bloqueo.releaseLock();
  }
}

/**
 * Lógica de generarEstructuraBase sin bloqueo (la invocan funciones que ya lo tienen).
 * La hoja Configuracion se crea al final: una instancia a medio generar nunca figura como válida.
 * @param {string} entrada URL de la carpeta de Drive o su ID.
 * @param {string} [nombre] Nombre de la instancia.
 * @returns {{id: string, creados: Array<string>, faltantes: Array<Object>, advertencias: Array<string>}} Resultado.
 * @throws {Error} Si la carpeta no se puede usar como instancia.
 */
function generarEstructuraBase_(entrada, nombre) {
  var estado = validarInstancia(entrada);
  if (estado.motivo && estado.motivo !== 'incompleta') throw new Error(textoMotivoInstancia_(estado.motivo));

  var carpeta = DriveApp.getFolderById(estado.id);
  var elementos = buscarElementosInstancia_(carpeta);
  var creados = [];
  var advertencias = [];
  var nombreInstancia = normalizarNombreInstancia_(
    nombre || estado.nombre || carpeta.getName().replace(/^Instancia - /, '').slice(0, 80)
  );

  if (!elementos.plantillas) {
    elementos.plantillas = carpeta.createFolder(NOMBRE_CARPETA_PLANTILLAS);
    creados.push('Subcarpeta «' + NOMBRE_CARPETA_PLANTILLAS + '»');
  }

  var copiaFallida = false;
  if (!tieneHojaCalculo_(elementos.plantillas)) {
    var copia = copiarPlantillaMaestra_(elementos.plantillas.getId());
    if (copia.ok) {
      creados.push('Plantilla «' + NOMBRE_PLANTILLA_COPIADA + '»');
    } else {
      copiaFallida = true;
      advertencias.push('No se pudo copiar la plantilla base; agrega una plantilla manualmente a la carpeta Plantillas.');
      console.error('Copia de plantilla maestra fallida: ' + copia.errores.join(' | '));
    }
  }

  if (!elementos.registro) {
    crearHojaInstancia_(carpeta, 'Registro de actividades', 'Actividades', [COLUMNAS_REGISTRO_ACTIVIDADES]);
    creados.push('Hoja de cálculo «Registro de actividades»');
  }
  if (!existeHojaCalculoPorNombre_(carpeta, NOMBRE_ARCHIVO_CATALOGOS)) {
    crearCatalogosInstancia_(carpeta);
    creados.push('Hoja de cálculo «Catalogos»');
  }
  if (!elementos.investigadores) {
    crearHojaInstancia_(carpeta, 'Investigadores', 'Investigadores', [COLUMNAS_INVESTIGADORES]);
    creados.push('Hoja de cálculo «Investigadores»');
  }
  if (!elementos.configuracion) {
    var usuario = Session.getActiveUser().getEmail() || Session.getEffectiveUser().getEmail();
    crearHojaInstancia_(carpeta, 'Configuracion', 'Parametros', [
      ['clave', 'valor'],
      ['SISTEMA', FIRMA_SISTEMA],
      ['VERSION_ESTRUCTURA', VERSION_ESTRUCTURA],
      ['NOMBRE_INSTANCIA', nombreInstancia],
      ['FECHA_CREACION', new Date().toISOString()],
      ['CREADA_POR', usuario]
    ]);
    creados.push('Hoja de cálculo «Configuracion»');
  }

  limpiarCacheContextoInstancia_(estado.id);
  var posterior = validarInstancia(estado.id);
  posterior.advertencias.forEach(function(aviso) {
    if (!copiaFallida && advertencias.indexOf(aviso) === -1) advertencias.push(aviso);
  });
  return { id: estado.id, creados: creados, faltantes: posterior.faltantes, advertencias: advertencias };
}

/**
 * Indica si una carpeta contiene al menos un Google Sheet.
 * @param {GoogleAppsScript.Drive.Folder} carpeta Carpeta a examinar.
 * @returns {boolean} Verdadero si hay un archivo de tipo Google Sheets.
 */
function tieneHojaCalculo_(carpeta) {
  var archivos = carpeta.getFilesByType(MIME_HOJA_CALCULO);
  return archivos.hasNext();
}

/**
 * Crea un Google Sheet con una pestaña y filas iniciales, y lo mueve a la carpeta de la instancia.
 * @param {GoogleAppsScript.Drive.Folder} carpeta Carpeta destino.
 * @param {string} nombreArchivo Nombre del Google Sheet.
 * @param {string} nombreHoja Nombre de la pestaña de trabajo.
 * @param {Array<Array<*>>} filas Filas iniciales (la primera es el encabezado).
 */
function crearHojaInstancia_(carpeta, nombreArchivo, nombreHoja, filas) {
  var libro = SpreadsheetApp.create(nombreArchivo);
  var hoja = libro.getSheets()[0].setName(nombreHoja);
  var columnas = filas.reduce(function(maximo, fila) { return Math.max(maximo, fila.length); }, 1);
  var rango = hoja.getRange(1, 1, filas.length, columnas);
  rango.setNumberFormat('@');
  rango.setValues(filas.map(function(fila) {
    var copia = fila.slice();
    while (copia.length < columnas) copia.push('');
    return copia;
  }));
  hoja.getRange(1, 1, 1, columnas).setFontWeight('bold');
  hoja.setFrozenRows(1);
  SpreadsheetApp.flush();
  DriveApp.getFileById(libro.getId()).moveTo(carpeta);
}

/**
 * Copia la plantilla maestra (.xlsx) a la carpeta Plantillas convirtiéndola a Google Sheets
 * con Drive v3. Prueba los IDs de IDS_PLANTILLA_MAESTRA en orden hasta que uno funcione.
 * @param {string} idCarpetaPlantillas ID de la carpeta Plantillas de la instancia.
 * @returns {{ok: boolean, id: string, idMaestra: string, errores: Array<string>}} Resultado de la copia.
 */
function copiarPlantillaMaestra_(idCarpetaPlantillas) {
  var errores = [];
  for (var i = 0; i < IDS_PLANTILLA_MAESTRA.length; i += 1) {
    try {
      var copia = Drive.Files.copy({
        name: NOMBRE_PLANTILLA_COPIADA,
        parents: [idCarpetaPlantillas],
        mimeType: MIME_HOJA_CALCULO
      }, IDS_PLANTILLA_MAESTRA[i]);
      return { ok: true, id: copia.id, idMaestra: IDS_PLANTILLA_MAESTRA[i], errores: errores };
    } catch (err) {
      errores.push(IDS_PLANTILLA_MAESTRA[i] + ': ' + (err && err.message ? err.message : err));
    }
  }
  return { ok: false, id: '', idMaestra: '', errores: errores };
}

/**
 * Indica si la carpeta contiene un Google Sheet con ese nombre.
 * @param {GoogleAppsScript.Drive.Folder} carpeta Carpeta a examinar.
 * @param {string} nombre Nombre del archivo.
 * @returns {boolean} Verdadero si existe.
 */
function existeHojaCalculoPorNombre_(carpeta, nombre) {
  var archivos = carpeta.getFilesByName(nombre);
  while (archivos.hasNext()) {
    if (archivos.next().getMimeType() === MIME_HOJA_CALCULO) return true;
  }
  return false;
}

/**
 * Crea la hoja «Catalogos» de la instancia con dos pestañas editables: «Carreras» (carrera y su
 * facultad) y «Listas» (líneas de investigación, indexaciones, cuartiles y estados que usa Reportes).
 * No usa bloqueo: la invocan funciones que ya lo tienen. Los valores salen de CATALOGOS_PREDETERMINADOS.
 * @param {GoogleAppsScript.Drive.Folder} carpeta Carpeta raíz de la instancia.
 */
function crearCatalogosInstancia_(carpeta) {
  var libro = SpreadsheetApp.create(NOMBRE_ARCHIVO_CATALOGOS);

  var hojaCarreras = libro.getSheets()[0].setName('Carreras');
  var filasCarreras = [['carrera', 'facultad']].concat(CATALOGOS_PREDETERMINADOS.carreras);
  var rangoCarreras = hojaCarreras.getRange(1, 1, filasCarreras.length, 2);
  rangoCarreras.setNumberFormat('@');
  rangoCarreras.setValues(filasCarreras);
  hojaCarreras.getRange(1, 1, 1, 2).setFontWeight('bold');
  hojaCarreras.setFrozenRows(1);
  hojaCarreras.setColumnWidth(1, 330);
  hojaCarreras.setColumnWidth(2, 240);

  var hojaListas = libro.insertSheet('Listas');
  var claves = Object.keys(CATALOGOS_PREDETERMINADOS.listas);
  var maximo = claves.reduce(function(m, k) { return Math.max(m, CATALOGOS_PREDETERMINADOS.listas[k].length); }, 0);
  var matriz = [claves];
  for (var i = 0; i < maximo; i += 1) {
    matriz.push(claves.map(function(k) { return CATALOGOS_PREDETERMINADOS.listas[k][i] || ''; }));
  }
  var rangoListas = hojaListas.getRange(1, 1, matriz.length, claves.length);
  rangoListas.setNumberFormat('@');
  rangoListas.setValues(matriz);
  hojaListas.getRange(1, 1, 1, claves.length).setFontWeight('bold');
  hojaListas.setFrozenRows(1);

  SpreadsheetApp.flush();
  DriveApp.getFileById(libro.getId()).moveTo(carpeta);
}

/**
 * Crea la hoja «Catalogos» si la instancia aún no la tiene (instancias creadas antes de Reportes).
 * @param {GoogleAppsScript.Drive.Folder} carpeta Carpeta raíz de la instancia.
 * @returns {boolean} Verdadero si la creó en esta llamada.
 */
function asegurarCatalogosInstancia_(carpeta) {
  if (existeHojaCalculoPorNombre_(carpeta, NOMBRE_ARCHIVO_CATALOGOS)) return false;
  var bloqueo = LockService.getScriptLock();
  bloqueo.waitLock(30000);
  try {
    if (existeHojaCalculoPorNombre_(carpeta, NOMBRE_ARCHIVO_CATALOGOS)) return false;
    crearCatalogosInstancia_(carpeta);
    return true;
  } finally {
    bloqueo.releaseLock();
  }
}

/** Parámetros de la hoja «Configuracion» que el usuario puede editar desde la aplicación. */
var PARAMETROS_EDITABLES = ['NOMBRE_INSTANCIA'];

/**
 * Obtiene los parámetros de la instancia (hoja «Configuracion») y los enlaces a sus archivos,
 * para la pantalla Configuración.
 * @param {string} instancia ID de la carpeta de la instancia.
 * @returns {{parametros: Array<{clave: string, valor: string, editable: boolean}>,
 *   archivos: Array<{etiqueta: string, url: string}>}} Parámetros y archivos de la instancia.
 */
function obtenerConfiguracionInstancia(instancia) {
  var contexto = obtenerContextoInstancia_(instancia);
  var hoja = contexto.hojaConfig;
  var parametros = [];
  var ultimaFila = hoja.getLastRow();
  if (ultimaFila >= 2) {
    hoja.getRange(2, 1, ultimaFila - 1, 2).getValues().forEach(function(fila) {
      var clave = String(fila[0]).trim();
      if (!clave) return;
      parametros.push({ clave: clave, valor: String(fila[1]).trim(), editable: PARAMETROS_EDITABLES.indexOf(clave) !== -1 });
    });
  }

  var elementos = buscarElementosInstancia_(contexto.carpeta);
  var archivos = [{ etiqueta: 'Carpeta de la instancia', url: contexto.carpeta.getUrl() }];
  if (elementos.plantillas) archivos.push({ etiqueta: 'Carpeta Plantillas', url: elementos.plantillas.getUrl() });
  ELEMENTOS_INSTANCIA.forEach(function(elemento) {
    if (elementos[elemento.clave]) archivos.push({ etiqueta: elemento.nombre, url: elementos[elemento.clave].getUrl() });
  });
  var catalogos = contexto.carpeta.getFilesByName(NOMBRE_ARCHIVO_CATALOGOS);
  if (catalogos.hasNext()) archivos.push({ etiqueta: NOMBRE_ARCHIVO_CATALOGOS, url: catalogos.next().getUrl() });
  var demostracion = contexto.carpeta.getFoldersByName(NOMBRE_CARPETA_DEMOSTRACION);
  if (demostracion.hasNext()) archivos.push({ etiqueta: 'Carpeta ' + NOMBRE_CARPETA_DEMOSTRACION, url: demostracion.next().getUrl() });
  return { parametros: parametros, archivos: archivos };
}

/**
 * Cambia el nombre de la instancia (parámetro NOMBRE_INSTANCIA de la hoja «Configuracion»).
 * No renombra la carpeta de Drive ni modifica la firma de la instancia.
 * @param {string} instancia ID de la carpeta de la instancia.
 * @param {string} nombre Nombre nuevo (1 a 80 caracteres).
 * @returns {{nombre: string}} Nombre guardado, ya normalizado.
 * @throws {Error} Si el nombre no es válido o la instancia no existe.
 */
function guardarNombreInstancia(instancia, nombre) {
  var contexto = obtenerContextoInstancia_(instancia);
  var nombreLimpio = normalizarNombreInstancia_(nombre);
  var bloqueo = LockService.getScriptLock();
  bloqueo.waitLock(30000);
  try {
    var hoja = contexto.hojaConfig;
    var ultimaFila = hoja.getLastRow();
    var numeroFila = 0;
    if (ultimaFila >= 2) {
      var claves = hoja.getRange(2, 1, ultimaFila - 1, 1).getValues();
      for (var i = 0; i < claves.length; i += 1) {
        if (String(claves[i][0]).trim() === 'NOMBRE_INSTANCIA') { numeroFila = i + 2; break; }
      }
    }
    if (!numeroFila) {
      numeroFila = Math.max(ultimaFila, 1) + 1;
      var celdaClave = hoja.getRange(numeroFila, 1);
      celdaClave.setNumberFormat('@');
      celdaClave.setValue('NOMBRE_INSTANCIA');
    }
    var celdaValor = hoja.getRange(numeroFila, 2);
    celdaValor.setNumberFormat('@');
    celdaValor.setValue(nombreLimpio);
    SpreadsheetApp.flush();
  } finally {
    bloqueo.releaseLock();
  }
  return { nombre: nombreLimpio };
}
