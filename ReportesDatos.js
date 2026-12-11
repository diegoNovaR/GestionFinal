/**
 * Datos del módulo Reportes (CU-002) leídos directamente de las plantillas de seguimiento.
 *
 * Camino de los datos: cada investigador llena su copia de la plantilla (Google Sheets) → este archivo
 * localiza la copia de cada investigador (desde Classroom o desde la carpeta «Demostración»), lee sus
 * hojas, normaliza los registros y devuelve el mismo formato que ya consume la interfaz de Reportes.
 * No hay backend externo ni hojas intermedias.
 *
 * Las funciones terminadas en «_» son privadas. Las funciones de lectura de hojas (sección 2) no usan
 * servicios de Apps Script: reciben matrices de valores (lo que devuelve getValues) y pueden probarse fuera.
 *
 * Funciones públicas: obtenerReporteCatalogos, obtenerReporteTarea, obtenerReporteCompleto,
 * crearDatosDemostracion.
 */

/* ============================================================================================
 * 1. Configuración: mapa de la plantilla y catálogos predeterminados
 * ========================================================================================== */

/**
 * Nombre de cada hoja de la plantilla de seguimiento y la categoría de producción que alimenta.
 * @type {Object<string, string>}
 */
var PLANTILLA_HOJAS = {
  investigador: 'Reg. Investigador',
  eventos: 'Eventos académicos',
  conferencias: 'Conferencia',
  articulos: 'Journal',
  editorial: 'Revistas (editor)',
  externos: 'Proyectos externos',
  internos: 'Proyectos internos',
  semilleros: 'Semilleros',
  grupos: 'Grupo Investigación',
  otras: 'Otras publicaciones'
};

/**
 * Mapa de la plantilla para las tablas de registros: texto del encabezado que ancla la tabla y
 * texto del encabezado de cada campo (comparados sin tildes, mayúsculas ni espacios sobrantes).
 * Los encabezados están en la fila 4; los registros empiezan en la fila siguiente. Si la plantilla
 * cambia de columnas, solo se edita este mapa.
 * @type {Object<string, {ancla: string, campos: Object<string, string>}>}
 */
var PLANTILLA_TABLAS = {
  eventos: {
    ancla: 'nombre del evento',
    campos: { titulo: 'nombre del evento', estado: 'estado', rol: 'rol' }
  },
  conferencias: {
    ancla: 'titulo del articulo',
    campos: { titulo: 'titulo del articulo', linea: 'linea de investigacion', indexacion: 'indexacion', hIndex: 'h-index', ranking: 'ranking', estado: 'estado' }
  },
  articulos: {
    ancla: 'titulo del articulo',
    campos: { titulo: 'titulo del articulo', linea: 'linea de investigacion', indexacion: 'indexacion', hIndex: 'h-index', cuartil: 'cuartil', estado: 'estado' }
  },
  editorial: {
    ancla: 'nombre de la revista',
    campos: { titulo: 'nombre de la revista', estado: 'estado' }
  },
  externos: {
    ancla: 'n° proyecto',
    campos: { titulo: 'titulo del proyecto', estado: 'estado del proyecto', facultad: 'facultad', linea: 'linea de investigacion' }
  },
  internos: {
    ancla: 'n° proyecto',
    campos: { titulo: 'titulo del proyecto', estado: 'estado del proyecto', facultad: 'facultad', linea: 'linea de investigacion' }
  },
  otras: {
    ancla: 'titulo publicacion',
    campos: { titulo: 'titulo publicacion', estado: 'estado', rol: 'rol' }
  }
};

/**
 * Mapa de la ficha del investigador (hoja «Reg. Investigador»): etiqueta de cada dato y dónde está su
 * valor respecto de la etiqueta («abajo» o «derecha»).
 * @type {Object<string, {etiqueta: string, dir: string}>}
 */
var PLANTILLA_INVESTIGADOR = {
  renacyt: { etiqueta: 'codigo renacyt', dir: 'abajo' },
  dni: { etiqueta: 'dni', dir: 'abajo' },
  apellidos: { etiqueta: 'apellidos', dir: 'derecha' },
  nombres: { etiqueta: 'nombres', dir: 'derecha' },
  celular: { etiqueta: 'celular', dir: 'derecha' },
  correo: { etiqueta: 'correo', dir: 'derecha' },
  dedicacion: { etiqueta: 'tipo de dedicacion', dir: 'derecha' },
  categoria: { etiqueta: 'categoria', dir: 'derecha' },
  carrera: { etiqueta: 'carrera profesional', dir: 'derecha' },
  linea1: { etiqueta: 'linea de investigacion 1', dir: 'derecha' },
  linea2: { etiqueta: 'linea de investigacion 2', dir: 'derecha' },
  linea3: { etiqueta: 'linea de investigacion 3', dir: 'derecha' },
  grupoRenacyt: { etiqueta: 'grupo y nivel renacyt', dir: 'derecha' },
  nivelRenacyt: { etiqueta: 'nivel clasificacion renacyt', dir: 'derecha' }
};

/**
 * Mapa de las fichas verticales de «Semilleros» y «Grupo Investigación» (etiqueta en la columna B,
 * valor en la columna de la derecha).
 * @type {Object<string, Object<string, string>>}
 */
var PLANTILLA_FICHAS = {
  semilleros: { nombre: 'nombre del semillero', linea1: 'lineas de investigacion 1', linea2: 'lineas de investigacion 2', responsable: 'investigador responsable' },
  grupos: { nombre: 'nombre grupo de investigacion', linea1: 'lineas de investigacion 1', linea2: 'lineas de investigacion 2', responsable: 'investigador responsable' }
};

/** Categorías de producción tal como las espera la interfaz de Reportes. */
var REPORTE_CATEGORIAS = ['eventos', 'conferencias', 'articulos', 'editorial', 'externos', 'internos', 'semilleros', 'grupos', 'otras'];

/** Filas y columnas que se leen de cada hoja de la plantilla (basta con la zona de trabajo). */
var REPORTE_FILAS_LECTURA = 80;
var REPORTE_COLUMNAS_LECTURA = 26;

/** Segundos que se guarda en caché el reporte de una tarea. */
var REPORTE_SEGUNDOS_CACHE = 300;

/** Nombre de la hoja de catálogos de la instancia y de la carpeta con copias de demostración. */
var NOMBRE_ARCHIVO_CATALOGOS = 'Catalogos';
var NOMBRE_CARPETA_DEMOSTRACION = 'Demostración';

/**
 * Catálogos predeterminados. Se escriben en la hoja «Catalogos» de la instancia, que el equipo puede
 * editar. Líneas, niveles, ranking y estados de artículo salen de la hoja «Base» de la plantilla.
 * Falta confirmar la facultad de Administración y Negocios Internacionales y de Derecho.
 * @type {{carreras: Array<Array<string>>, listas: Object<string, Array<string>>}}
 */
var CATALOGOS_PREDETERMINADOS = {
  carreras: [
    ['Administración y Negocios Internacionales', ''],
    ['Derecho', ''],
    ['Ingeniería de Software', 'Facultad de Ingenierías'],
    ['Ingeniería Industrial', 'Facultad de Ingenierías']
  ],
  listas: {
    lineas: [
      'Gestión y desarrollo organizacional', 'Tecnologías y marketing digital', 'Negocios internacionales y sustentabilidad',
      'Complejidad y ciencias económicas', 'Derecho privado', 'Derecho público', 'Derecho digital',
      'Diseño de software centrado en el usuario y arquitecturas empresariales', 'Desarrollo y mejora del software',
      'Metodologías ágiles y calidad en el desarrollo de software', 'Tecnologías avanzadas y computación', 'Finanzas y desarrollo',
      'Política económica', 'Marketing y publicidad', 'Psicología aplicada a la salud y a la educación',
      'Psicología aplicada al entorno organizacional', 'Estrategias empresariales y sostenibilidad en mercados internacionales',
      'Innovación tecnológica y transformación digital en el comercio internacional',
      'Regulación corporativa y estrategias de cumplimiento empresarial', 'Derecho internacional y resolución de conflictos empresariales',
      'Estrategias de gestión de riesgos en ciberseguridad',
      'Innovación en criptografía, desarrollo e Implementación de políticas en gestión de ciberseguridad.',
      'Modelos avanzados para la toma de decisiones basados en datos', 'Seguridad, ética y gobernanza en la analítica de datos',
      'Estrategias museológicas para la investigación, conservación y difusión del patrimonio cultural.',
      'Utilización de espacios y bienes museográficos como herramientas pedagógicas.',
      'Innovación tecnológica en el diseño de experiencias de aprendizaje virtual', 'Evaluación y seguimiento de aprendizajes con tecnología'
    ],
    indexaciones: ['Scopus', 'WoS'],
    cuartiles: ['Q1', 'Q2', 'Q3', 'Q4'],
    estadosProyecto: ['Aprobado', 'En desarrollo', 'Finalizado'],
    estadosProyectoInterno: ['Aprobado', 'En desarrollo', 'Finalizado'],
    estadosArticulo: ['Planificado', 'En preparación', 'En revisión', 'En corrección', 'En espera de decisión', 'Aceptado', 'Publicado', 'Rechazado'],
    estadosEvento: ['Programado', 'Realizado', 'Cancelado'],
    rolesEvento: ['Asistente', 'Ponente', 'Organizador', 'Revisor']
  }
};

/* ============================================================================================
 * 2. Lectura de las hojas de una copia (funciones puras sobre matrices de valores)
 * ========================================================================================== */

/**
 * Normaliza un texto para comparar encabezados y etiquetas: sin tildes, caracteres invisibles,
 * espacios repetidos ni mayúsculas.
 * @param {*} texto Valor de una celda.
 * @returns {string} Texto normalizado.
 */
function normalizarTextoPlantilla_(texto) {
  return String(texto === null || texto === undefined ? '' : texto)
    .replace(/[​-‍﻿]/g, '')
    .normalize('NFD').replace(/[̀-ͯ]/g, '')
    .replace(/\s+/g, ' ').trim().toLowerCase();
}

/**
 * Convierte el valor de una celda en texto limpio (las fechas se devuelven como AAAA-MM-DD).
 * @param {*} valor Valor devuelto por getValues.
 * @returns {string} Texto sin espacios en los extremos.
 */
function textoCeldaPlantilla_(valor) {
  if (valor === null || valor === undefined) return '';
  if (Object.prototype.toString.call(valor) === '[object Date]') {
    return isNaN(valor.getTime()) ? '' : valor.toISOString().slice(0, 10);
  }
  return String(valor).replace(/[​-‍﻿]/g, '').trim();
}

/**
 * Lee la celda (fila, columna) de una matriz, con índices desde 0; fuera de rango devuelve ''.
 * @param {Array<Array<*>>} valores Matriz de valores de la hoja.
 * @param {number} fila Índice de fila desde 0.
 * @param {number} columna Índice de columna desde 0.
 * @returns {string} Texto de la celda.
 */
function celdaPlantilla_(valores, fila, columna) {
  var f = valores && valores[fila];
  return f ? textoCeldaPlantilla_(f[columna]) : '';
}

/**
 * Convierte un texto en entero no negativo; devuelve null si no es un número válido.
 * @param {string} texto Texto de la celda.
 * @returns {?number} Número o null.
 */
function numeroPlantilla_(texto) {
  var limpio = String(texto || '').replace(',', '.').trim();
  if (limpio === '' || !isFinite(Number(limpio)) || Number(limpio) < 0) return null;
  return Number(limpio);
}

/**
 * Busca una etiqueta (por prefijo normalizado) en las primeras filas de una hoja.
 * @param {Array<Array<*>>} valores Matriz de valores de la hoja.
 * @param {string} etiqueta Etiqueta normalizada que se busca.
 * @param {number} [desdeFila] Índice de fila desde donde buscar.
 * @returns {?{fila: number, columna: number}} Posición de la etiqueta o null.
 */
function buscarEtiquetaPlantilla_(valores, etiqueta, desdeFila) {
  for (var f = desdeFila || 0; f < valores.length; f += 1) {
    for (var c = 0; c < (valores[f] || []).length; c += 1) {
      var texto = normalizarTextoPlantilla_(valores[f][c]);
      if (texto && texto.indexOf(etiqueta) === 0) return { fila: f, columna: c };
    }
  }
  return null;
}

/**
 * Lee la ficha del investigador (hoja «Reg. Investigador») localizando cada dato por su etiqueta.
 * @param {Array<Array<*>>} valores Valores de la hoja «Reg. Investigador».
 * @returns {Object<string, string>} Datos de la ficha (vacíos si no se encuentran).
 */
function leerFichaInvestigador_(valores) {
  var ficha = {};
  Object.keys(PLANTILLA_INVESTIGADOR).forEach(function(clave) {
    var regla = PLANTILLA_INVESTIGADOR[clave];
    var pos = buscarEtiquetaPlantilla_(valores, regla.etiqueta);
    ficha[clave] = !pos ? '' : regla.dir === 'abajo'
      ? celdaPlantilla_(valores, pos.fila + 1, pos.columna)
      : celdaPlantilla_(valores, pos.fila, pos.columna + 1);
  });
  return ficha;
}

/**
 * Indica si una fila es solo el contador que la plantilla deja bajo la tabla (un número en la
 * columna ancla y el resto vacío).
 * @param {Array<*>} fila Fila de la hoja.
 * @param {number} columnaAncla Índice de la columna ancla.
 * @returns {boolean} Verdadero si es una fila contador.
 */
function esFilaContador_(fila, columnaAncla) {
  var ocupadas = 0;
  for (var c = 0; c < fila.length; c += 1) if (textoCeldaPlantilla_(fila[c]) !== '') ocupadas += 1;
  return ocupadas === 1 && /^\d+$/.test(textoCeldaPlantilla_(fila[columnaAncla]));
}

/**
 * Lee los registros de una tabla de la plantilla. Localiza el encabezado ancla, ubica cada campo por
 * el texto de su encabezado y devuelve las filas con datos (ignora filas vacías y contadores).
 * @param {Array<Array<*>>} valores Valores de la hoja.
 * @param {{ancla: string, campos: Object<string, string>}} definicion Entrada de PLANTILLA_TABLAS.
 * @param {boolean} [soloPrimeraFilaPorEncabezado] Si es true lee una sola fila bajo cada encabezado
 *   (bloques de proyectos internos).
 * @returns {Array<Object<string, string>>} Filas como objetos campo → texto.
 */
function leerTablaPlantilla_(valores, definicion, soloPrimeraFilaPorEncabezado) {
  var resultado = [];
  var f = 0;
  while (f < valores.length) {
    var columnaAncla = -1;
    for (var c = 0; c < (valores[f] || []).length; c += 1) {
      if (normalizarTextoPlantilla_(valores[f][c]) === definicion.ancla) { columnaAncla = c; break; }
    }
    if (columnaAncla < 0) { f += 1; continue; }

    var columnas = {};
    Object.keys(definicion.campos).forEach(function(campo) {
      for (var k = 0; k < valores[f].length; k += 1) {
        if (normalizarTextoPlantilla_(valores[f][k]) === definicion.campos[campo]) { columnas[campo] = k; return; }
      }
    });

    var g = f + 1;
    while (g < valores.length) {
      var fila = valores[g] || [];
      var esOtroEncabezado = normalizarTextoPlantilla_(fila[columnaAncla]) === definicion.ancla;
      if (esOtroEncabezado) break;
      var registro = {};
      var conDatos = false;
      Object.keys(columnas).forEach(function(campo) {
        registro[campo] = textoCeldaPlantilla_(fila[columnas[campo]]);
        if (registro[campo] !== '') conDatos = true;
      });
      if (conDatos && !esFilaContador_(fila, columnaAncla)) resultado.push(registro);
      g += 1;
      if (soloPrimeraFilaPorEncabezado) break;
    }
    f = g;
  }
  return resultado;
}

/**
 * Lee una ficha vertical (hoja «Semilleros» o «Grupo Investigación»): nombre, líneas y responsable.
 * @param {Array<Array<*>>} valores Valores de la hoja.
 * @param {Object<string, string>} reglas Entrada de PLANTILLA_FICHAS.
 * @returns {?{nombre: string, lineas: Array<string>, responsable: string}} Ficha o null si no tiene nombre.
 */
function leerFichaVertical_(valores, reglas) {
  var leer = function(etiqueta) {
    var pos = buscarEtiquetaPlantilla_(valores, etiqueta);
    return pos ? celdaPlantilla_(valores, pos.fila, pos.columna + 1) : '';
  };
  var nombre = leer(reglas.nombre);
  if (!nombre) return null;
  return {
    nombre: nombre,
    lineas: [leer(reglas.linea1), leer(reglas.linea2)].filter(Boolean),
    responsable: leer(reglas.responsable)
  };
}

/**
 * Devuelve el valor de una lista que coincide (sin tildes ni mayúsculas) con el texto, o el texto tal cual.
 * Sirve para que «en desarrollo» y «En desarrollo» cuenten como el mismo estado.
 * @param {string} texto Valor escrito por el investigador.
 * @param {Array<string>} lista Valores canónicos.
 * @returns {string} Valor canónico o el texto original.
 */
function canonicoPlantilla_(texto, lista) {
  var buscado = normalizarTextoPlantilla_(texto);
  for (var i = 0; i < (lista || []).length; i += 1) {
    if (normalizarTextoPlantilla_(lista[i]) === buscado) return lista[i];
  }
  return texto;
}

/**
 * Crea una clave estable para identificar un registro entre investigadores (mismo proyecto o
 * publicación declarado por varios).
 * @param {string} categoria Categoría del registro.
 * @param {string} titulo Título del registro.
 * @returns {string} Identificador del registro.
 */
function idRegistroPlantilla_(categoria, titulo) {
  return categoria + ':' + normalizarTextoPlantilla_(titulo).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 80);
}

/**
 * Extrae todos los registros de producción de una copia de la plantilla.
 * @param {Object<string, Array<Array<*>>>} hojas Valores de cada hoja de la copia, por nombre de hoja.
 * @param {{facultad: string, lineas: Array<string>}} investigador Datos del investigador dueño de la copia.
 * @param {Object<string, Array<string>>} listas Catálogos (estados, indexaciones, etc.) para unificar los textos.
 * @returns {Array<Object>} Registros en el formato de Reportes (sin investigadores ni idTarea).
 */
function extraerRegistrosCopia_(hojas, investigador, listas) {
  var registros = [];
  var hoja = function(categoria) { return hojas[PLANTILLA_HOJAS[categoria]] || []; };
  var nuevo = function(categoria, titulo, extra) {
    return Object.assign({
      id: idRegistroPlantilla_(categoria, titulo), categoria: categoria, titulo: titulo, estado: '',
      indexacion: '', cuartil: '', ranking: '', hIndex: null, rol: '', facultad: '', lineas: []
    }, extra);
  };

  leerTablaPlantilla_(hoja('eventos'), PLANTILLA_TABLAS.eventos).forEach(function(f) {
    if (!f.titulo) return;
    registros.push(nuevo('eventos', f.titulo, {
      estado: canonicoPlantilla_(f.estado, listas.estadosEvento),
      rol: canonicoPlantilla_(f.rol, listas.rolesEvento) || 'Sin informar'
    }));
  });

  leerTablaPlantilla_(hoja('conferencias'), PLANTILLA_TABLAS.conferencias).forEach(function(f) {
    if (!f.titulo) return;
    registros.push(nuevo('conferencias', f.titulo, {
      estado: canonicoPlantilla_(f.estado, listas.estadosArticulo),
      indexacion: canonicoPlantilla_(f.indexacion, listas.indexaciones),
      ranking: f.ranking, hIndex: numeroPlantilla_(f.hIndex), lineas: f.linea ? [f.linea] : []
    }));
  });

  leerTablaPlantilla_(hoja('articulos'), PLANTILLA_TABLAS.articulos).forEach(function(f) {
    if (!f.titulo) return;
    registros.push(nuevo('articulos', f.titulo, {
      estado: canonicoPlantilla_(f.estado, listas.estadosArticulo),
      indexacion: canonicoPlantilla_(f.indexacion, listas.indexaciones),
      cuartil: canonicoPlantilla_(f.cuartil.toUpperCase(), listas.cuartiles), hIndex: numeroPlantilla_(f.hIndex),
      lineas: f.linea ? [f.linea] : []
    }));
  });

  leerTablaPlantilla_(hoja('editorial'), PLANTILLA_TABLAS.editorial).forEach(function(f) {
    if (f.titulo) registros.push(nuevo('editorial', f.titulo, { estado: f.estado }));
  });

  ['externos', 'internos'].forEach(function(categoria) {
    leerTablaPlantilla_(hoja(categoria), PLANTILLA_TABLAS[categoria], categoria === 'internos').forEach(function(f) {
      if (!f.titulo) return;
      registros.push(nuevo(categoria, f.titulo, {
        estado: canonicoPlantilla_(f.estado, listas.estadosProyecto),
        facultad: f.facultad || investigador.facultad || '',
        lineas: f.linea ? [f.linea] : []
      }));
    });
  });

  ['semilleros', 'grupos'].forEach(function(categoria) {
    var ficha = leerFichaVertical_(hoja(categoria), PLANTILLA_FICHAS[categoria]);
    if (ficha) registros.push(nuevo(categoria, ficha.nombre, { lineas: ficha.lineas }));
  });

  leerTablaPlantilla_(hoja('otras'), PLANTILLA_TABLAS.otras).forEach(function(f) {
    if (f.titulo) registros.push(nuevo('otras', f.titulo, { estado: f.estado }));
  });

  return registros;
}

/* ============================================================================================
 * 3. Armado del reporte de una tarea (función pura)
 * ========================================================================================== */

/**
 * Arma los datos de una tarea a partir de las entradas de sus investigadores.
 * @param {string} idTarea ID de la tarea (actividad de seguimiento).
 * @param {Array<{idUsuario: string, nombre: string, correo: string, estado: string, hojas: ?Object}>} entradas
 *   Una por investigador asignado: estado «Puntual», «Tardía» o «Pendiente»; `hojas` es null si no entregó
 *   o no se pudo leer la copia.
 * @param {{carreras: Object<string, string>, listas: Object<string, Array<string>>}} catalogos Catálogos de la instancia.
 * @returns {{investigadores: Array<Object>, entregas: Array<Object>, registros: Array<Object>}} Datos de la tarea.
 */
function armarReporteTarea_(idTarea, entradas, catalogos) {
  var investigadores = [];
  var entregas = [];
  var registrosPorId = {};
  var orden = [];

  entradas.forEach(function(entrada) {
    var ficha = entrada.hojas ? leerFichaInvestigador_(entrada.hojas[PLANTILLA_HOJAS.investigador] || []) : {};
    var nombreCompleto = [ficha.nombres, ficha.apellidos].filter(Boolean).join(' ') || entrada.nombre || entrada.correo || 'Investigador sin nombre';
    var dni = ficha.dni || '';
    var id = String(entrada.idUsuario || dni || entrada.correo);
    var carrera = canonicoPlantilla_(ficha.carrera || '', Object.keys(catalogos.carreras));
    var facultad = catalogos.carreras[carrera] || '';
    var lineas = [ficha.linea1, ficha.linea2, ficha.linea3].filter(Boolean);

    investigadores.push({
      id: id, nombre: nombreCompleto, dni: dni, renacyt: ficha.renacyt || '', nivelRenacyt: ficha.nivelRenacyt || '',
      carrera: carrera, facultad: facultad
    });
    entregas.push({ idTarea: String(idTarea), idInvestigador: id, estado: entrada.estado });

    if (!entrada.hojas || entrada.estado === 'Pendiente') return;
    extraerRegistrosCopia_(entrada.hojas, { facultad: facultad, lineas: lineas }, catalogos.listas).forEach(function(registro) {
      var existente = registrosPorId[registro.id];
      if (existente) {
        if (existente.investigadores.indexOf(id) === -1) existente.investigadores.push(id);
        return;
      }
      registro.idTarea = String(idTarea);
      registro.investigadores = [id];
      registrosPorId[registro.id] = registro;
      orden.push(registro.id);
    });
  });

  return { investigadores: investigadores, entregas: entregas, registros: orden.map(function(id) { return registrosPorId[id]; }) };
}

/**
 * Combina los catálogos de la instancia con los valores declarados en los registros, para que los
 * selectores de Reportes ofrezcan también lo que escribieron los investigadores.
 * @param {{carreras: Object<string, string>, listas: Object<string, Array<string>>}} catalogos Catálogos de la instancia.
 * @returns {Object<string, Array<string>>} Catálogos en el formato que usa la interfaz.
 */
function catalogosParaReporte_(catalogos) {
  var listas = catalogos.listas;
  var facultades = [];
  Object.keys(catalogos.carreras).forEach(function(carrera) {
    var facultad = catalogos.carreras[carrera];
    if (facultad && facultades.indexOf(facultad) === -1) facultades.push(facultad);
  });
  return {
    facultades: facultades,
    lineas: (listas.lineas || []).slice(),
    indexaciones: (listas.indexaciones || []).slice(),
    cuartiles: (listas.cuartiles || []).slice(),
    estadosProyecto: (listas.estadosProyecto || []).slice(),
    estadosProyectoInterno: (listas.estadosProyectoInterno || listas.estadosProyecto || []).slice(),
    estadosArticulo: (listas.estadosArticulo || []).slice(),
    estadosEvento: (listas.estadosEvento || []).slice(),
    rolesEvento: (listas.rolesEvento || []).slice()
  };
}

/* ============================================================================================
 * 4. Acceso a Drive, Sheets y Classroom (Apps Script)
 * ========================================================================================== */

/**
 * Lee las hojas de trabajo de una copia de la plantilla.
 * @param {string} idArchivo ID del Google Sheet del investigador.
 * @returns {?Object<string, Array<Array<*>>>} Valores por nombre de hoja, o null si no se puede abrir.
 */
function leerHojasCopia_(idArchivo) {
  try {
    var libro = SpreadsheetApp.openById(idArchivo);
    var hojas = {};
    Object.keys(PLANTILLA_HOJAS).forEach(function(clave) {
      var hoja = libro.getSheetByName(PLANTILLA_HOJAS[clave]);
      if (!hoja) return;
      var filas = Math.min(REPORTE_FILAS_LECTURA, hoja.getMaxRows());
      var columnas = Math.min(REPORTE_COLUMNAS_LECTURA, hoja.getMaxColumns());
      hojas[PLANTILLA_HOJAS[clave]] = hoja.getRange(1, 1, filas, columnas).getValues();
    });
    return hojas;
  } catch (err) {
    console.error('No se pudo leer la copia ' + idArchivo, err);
    return null;
  }
}

/**
 * Lee los catálogos de la instancia (hoja «Catalogos»); usa los predeterminados si falta o falla.
 * @param {GoogleAppsScript.Drive.Folder} carpeta Carpeta raíz de la instancia.
 * @returns {{carreras: Object<string, string>, listas: Object<string, Array<string>>}} Catálogos.
 */
function leerCatalogosInstancia_(carpeta) {
  var catalogos = { carreras: {}, listas: JSON.parse(JSON.stringify(CATALOGOS_PREDETERMINADOS.listas)) };
  CATALOGOS_PREDETERMINADOS.carreras.forEach(function(par) { catalogos.carreras[par[0]] = par[1]; });
  try {
    var archivos = carpeta.getFilesByName(NOMBRE_ARCHIVO_CATALOGOS);
    if (!archivos.hasNext()) return catalogos;
    var libro = SpreadsheetApp.openById(archivos.next().getId());

    var hojaCarreras = libro.getSheetByName('Carreras');
    if (hojaCarreras && hojaCarreras.getLastRow() >= 2) {
      catalogos.carreras = {};
      hojaCarreras.getRange(2, 1, hojaCarreras.getLastRow() - 1, 2).getValues().forEach(function(fila) {
        var carrera = textoCeldaPlantilla_(fila[0]);
        if (carrera) catalogos.carreras[carrera] = textoCeldaPlantilla_(fila[1]);
      });
    }

    var hojaListas = libro.getSheetByName('Listas');
    if (hojaListas && hojaListas.getLastRow() >= 2 && hojaListas.getLastColumn() >= 1) {
      var matriz = hojaListas.getRange(1, 1, hojaListas.getLastRow(), hojaListas.getLastColumn()).getValues();
      matriz[0].forEach(function(nombre, columna) {
        var clave = textoCeldaPlantilla_(nombre);
        if (!clave || !catalogos.listas[clave]) return;
        var valores = [];
        for (var f = 1; f < matriz.length; f += 1) {
          var texto = textoCeldaPlantilla_(matriz[f][columna]);
          if (texto) valores.push(texto);
        }
        if (valores.length) catalogos.listas[clave] = valores;
      });
    }
  } catch (err) {
    console.error('No se pudieron leer los catálogos de la instancia; se usan los predeterminados', err);
  }
  return catalogos;
}

/**
 * Convierte la fecha límite de una actividad (ISO UTC) en AAAA-MM-DD de la hora de Lima.
 * @param {string} iso Fecha ISO.
 * @returns {string} Fecha AAAA-MM-DD o cadena vacía.
 */
function fechaLimaReporte_(iso) {
  var fecha = new Date(iso);
  return isNaN(fecha.getTime()) ? '' : Utilities.formatDate(fecha, 'America/Lima', 'yyyy-MM-dd');
}

/**
 * Busca la subcarpeta de demostración de la instancia y las copias que contiene.
 * @param {GoogleAppsScript.Drive.Folder} carpeta Carpeta raíz de la instancia.
 * @returns {Array<{idArchivo: string, nombre: string, estado: string}>} Copias de demostración
 *   (el estado sale de una etiqueta «[Tardía]» o «[Pendiente]» en el nombre del archivo).
 */
function listarCopiasDemostracion_(carpeta) {
  var carpetas = carpeta.getFoldersByName(NOMBRE_CARPETA_DEMOSTRACION);
  if (!carpetas.hasNext()) return [];
  var archivos = carpetas.next().getFilesByType(MIME_HOJA_CALCULO);
  var copias = [];
  while (archivos.hasNext()) {
    var archivo = archivos.next();
    var nombre = archivo.getName();
    var estado = /\[tard[ií]a\]/i.test(nombre) ? 'Tardía' : /\[pendiente\]/i.test(nombre) ? 'Pendiente' : 'Puntual';
    copias.push({ idArchivo: archivo.getId(), nombre: nombre.replace(/\s*\[[^\]]*\]\s*/g, ' ').trim(), estado: estado });
  }
  copias.sort(function(a, b) { return a.nombre.localeCompare(b.nombre, 'es'); });
  return copias;
}

/**
 * Obtiene de Classroom los investigadores asignados a una tarea, el estado de su entrega y el archivo
 * de su copia de la plantilla. IMPLEMENTACIÓN PROVISIONAL: P3 puede reemplazarla manteniendo la forma
 * del resultado. Requiere los permisos de lista de estudiantes y de correos de perfil.
 * @param {string} idClase ID de la clase de Classroom.
 * @param {string} idTarea ID de la tarea (CourseWork).
 * @returns {Array<{idUsuario: string, nombre: string, correo: string, estado: string, idArchivo: string}>} Entradas.
 */
function obtenerEntradasClassroom_(idClase, idTarea) {
  var estudiantes = [];
  var token = '';
  do {
    var parametros = { pageSize: 100 };
    if (token) parametros.pageToken = token;
    var respuesta = Classroom.Courses.Students.list(idClase, parametros);
    (respuesta.students || []).forEach(function(e) { estudiantes.push(e); });
    token = respuesta.nextPageToken || '';
  } while (token);

  var entregasPorUsuario = {};
  token = '';
  do {
    var parametrosEntrega = { pageSize: 100 };
    if (token) parametrosEntrega.pageToken = token;
    var respuestaEntregas = Classroom.Courses.CourseWork.StudentSubmissions.list(idClase, idTarea, parametrosEntrega);
    (respuestaEntregas.studentSubmissions || []).forEach(function(e) { entregasPorUsuario[e.userId] = e; });
    token = respuestaEntregas.nextPageToken || '';
  } while (token);

  return estudiantes.map(function(estudiante) {
    var entrega = entregasPorUsuario[estudiante.userId] || {};
    var entregada = entrega.state === 'TURNED_IN' || entrega.state === 'RETURNED';
    var idArchivo = '';
    var adjuntos = (entrega.assignmentSubmission && entrega.assignmentSubmission.attachments) || [];
    for (var i = 0; i < adjuntos.length; i += 1) {
      if (adjuntos[i].driveFile && adjuntos[i].driveFile.id) { idArchivo = adjuntos[i].driveFile.id; break; }
    }
    var perfil = estudiante.profile || {};
    return {
      idUsuario: estudiante.userId,
      nombre: perfil.name && perfil.name.fullName ? perfil.name.fullName : '',
      correo: perfil.emailAddress || '',
      estado: entregada ? (entrega.late ? 'Tardía' : 'Puntual') : 'Pendiente',
      idArchivo: entregada ? idArchivo : ''
    };
  });
}

/**
 * Devuelve las clases y tareas que se ofrecen en Reportes: las actividades de seguimiento registradas
 * en la instancia más, si existe la carpeta «Demostración», una clase y tarea de demostración.
 * @param {string} instancia ID de la carpeta de la instancia.
 * @param {GoogleAppsScript.Drive.Folder} carpeta Carpeta raíz de la instancia.
 * @returns {{clases: Array<Object>, tareas: Array<Object>}} Clases y tareas.
 */
function listarClasesYTareasReporte_(instancia, carpeta) {
  var clases = {};
  var tareas = [];
  obtenerActividadesRegistradasLocalmente(instancia).forEach(function(actividad) {
    var fecha = fechaLimaReporte_(actividad.fechaLimite) || fechaLimaReporte_(actividad.fechaCreacion);
    if (!fecha) return;
    clases[actividad.idClase] = { id: actividad.idClase, nombre: actividad.nombreClase || actividad.idClase };
    tareas.push({ id: actividad.idTarea, idClase: actividad.idClase, titulo: actividad.titulo, fecha: fecha });
  });
  var demostracion = listarCopiasDemostracion_(carpeta);
  if (demostracion.length) {
    clases.demo = { id: 'demo', nombre: 'Clase de demostración' };
    tareas.push({ id: 'demo-1', idClase: 'demo', titulo: 'Seguimiento de demostración', fecha: fechaLimaReporte_(new Date().toISOString()) });
  }
  return { clases: Object.keys(clases).map(function(id) { return clases[id]; }), tareas: tareas };
}

/**
 * Arma el reporte de una tarea leyendo las copias de los investigadores.
 * @param {string} instancia ID de la carpeta de la instancia.
 * @param {Object} contexto Contexto de la instancia (obtenerContextoInstancia_).
 * @param {Object} catalogos Catálogos de la instancia.
 * @param {string} idTarea ID de la tarea.
 * @returns {{investigadores: Array<Object>, entregas: Array<Object>, registros: Array<Object>}} Datos de la tarea.
 * @throws {Error} Si la tarea no existe en la instancia.
 */
function construirReporteTarea_(instancia, contexto, catalogos, idTarea) {
  var entradas;
  if (String(idTarea) === 'demo-1') {
    entradas = listarCopiasDemostracion_(contexto.carpeta).map(function(copia) {
      return {
        idUsuario: copia.idArchivo, nombre: copia.nombre, correo: '', estado: copia.estado,
        hojas: copia.estado === 'Pendiente' ? null : leerHojasCopia_(copia.idArchivo)
      };
    });
  } else {
    var actividad = obtenerActividadesRegistradasLocalmente(instancia).filter(function(a) { return String(a.idTarea) === String(idTarea); })[0];
    if (!actividad) throw new Error('La tarea no existe en esta instancia.');
    entradas = obtenerEntradasClassroom_(actividad.idClase, actividad.idTarea).map(function(entrada) {
      return Object.assign({}, entrada, { hojas: entrada.idArchivo ? leerHojasCopia_(entrada.idArchivo) : null });
    });
  }
  return armarReporteTarea_(idTarea, entradas, catalogos);
}

/* ============================================================================================
 * 5. Funciones públicas (las usa la interfaz con App.servidor)
 * ========================================================================================== */

/**
 * Obtiene los catálogos, las clases y las tareas que Reportes ofrece en sus selectores.
 * @param {string} instancia ID de la carpeta de la instancia.
 * @returns {{catalogos: Object, clases: Array<Object>, tareas: Array<Object>}} Datos iniciales de Reportes.
 */
function obtenerReporteCatalogos(instancia) {
  var contexto = obtenerContextoInstancia_(instancia);
  asegurarCatalogosInstancia_(contexto.carpeta);
  var catalogos = leerCatalogosInstancia_(contexto.carpeta);
  var ct = listarClasesYTareasReporte_(instancia, contexto.carpeta);
  return { catalogos: catalogosParaReporte_(catalogos), clases: ct.clases, tareas: ct.tareas };
}

/**
 * Obtiene los investigadores, las entregas y los registros de producción de una tarea.
 * El resultado se guarda unos minutos en caché; `forzar` lo vuelve a leer de las copias.
 * @param {string} instancia ID de la carpeta de la instancia.
 * @param {string} idTarea ID de la tarea.
 * @param {boolean} [forzar] Si es true ignora la caché.
 * @returns {{investigadores: Array<Object>, entregas: Array<Object>, registros: Array<Object>}} Datos de la tarea.
 */
function obtenerReporteTarea(instancia, idTarea, forzar) {
  var contexto = obtenerContextoInstancia_(instancia);
  var id = String(idTarea || '').trim();
  if (!/^[A-Za-z0-9_-]{1,64}$/.test(id)) throw new Error('Tarea no válida.');

  var cache = CacheService.getScriptCache();
  var clave = 'reporte_' + normalizarInstancia_(instancia) + '_' + id;
  if (!forzar) {
    var guardado = cache.get(clave);
    if (guardado) {
      try { return JSON.parse(guardado); } catch (err) { cache.remove(clave); }
    }
  }

  var catalogos = leerCatalogosInstancia_(contexto.carpeta);
  var reporte = construirReporteTarea_(instancia, contexto, catalogos, id);
  try {
    cache.put(clave, JSON.stringify(reporte), REPORTE_SEGUNDOS_CACHE);
  } catch (err) {
    console.error('El reporte es demasiado grande para la caché', err);
  }
  return reporte;
}

/**
 * Obtiene en una sola respuesta todo lo que hoy consume la interfaz de Reportes (catálogos, clases,
 * tareas, investigadores, entregas y registros de todas las tareas). Mantiene el formato de datos
 * que usaba la API anterior para que la interfaz cambie lo mínimo.
 * @param {string} instancia ID de la carpeta de la instancia.
 * @param {boolean} [forzar] Si es true ignora la caché.
 * @returns {{catalogos: Object, clases: Array<Object>, tareas: Array<Object>, investigadores: Array<Object>,
 *   entregas: Array<Object>, registros: Array<Object>}} Datos completos.
 */
function obtenerReporteCompleto(instancia, forzar) {
  var base = obtenerReporteCatalogos(instancia);
  var investigadores = {};
  var entregas = [];
  var registros = [];
  base.tareas.forEach(function(tarea) {
    var datos = obtenerReporteTarea(instancia, tarea.id, forzar);
    datos.investigadores.forEach(function(i) { investigadores[i.id] = i; });
    entregas = entregas.concat(datos.entregas);
    registros = registros.concat(datos.registros);
  });
  return {
    catalogos: base.catalogos, clases: base.clases, tareas: base.tareas,
    investigadores: Object.keys(investigadores).map(function(id) { return investigadores[id]; }),
    entregas: entregas, registros: registros
  };
}
