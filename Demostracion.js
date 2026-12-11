/**
 * Datos de demostración para Reportes (CU-002).
 *
 * Crea, dentro de la instancia, una subcarpeta «Demostración» con copias de la plantilla de seguimiento
 * llenadas con datos ficticios de seis investigadores (entregas a tiempo, tardía, pendiente y sin registros).
 * Reportes las ofrece como «Clase de demostración» → «Seguimiento de demostración», sin necesitar Classroom.
 * Todos los nombres de personas son los del ejemplo de la plantilla; los DNI y correos son ficticios.
 */

/**
 * Investigadores de demostración. `estado` es la entrega: «Puntual», «Tardía» o «Pendiente».
 * @type {Array<Object>}
 */
var DEMO_INVESTIGADORES = [
  {
    nombres: 'Arturo', apellidos: 'Alatrista', dni: '70000001', renacyt: 'DEMO-0001', correo: 'demo.arturo@example.com', celular: '900000001',
    dedicacion: 'Tiempo completo', categoria: 'Principal', carrera: 'Ingeniería de Software', nivelRenacyt: 'Nivel VII',
    lineas: ['Tecnologías avanzadas y computación', 'Modelos avanzados para la toma de decisiones basados en datos'], estado: 'Puntual',
    eventos: [{ titulo: 'Congreso Internacional de Innovación Energética 2026', estado: 'Realizado', rol: 'Ponente' }],
    conferencias: [{ titulo: 'Gestión energética para empresas multilocación con IoT', linea: 'Tecnologías avanzadas y computación', indexacion: 'Scopus', hIndex: '8', ranking: 'A1', estado: 'Aceptado' }],
    articulos: [
      { titulo: 'KaizenAI: Methodology for the Integration of Machine Learning in Manufacturing Processes Based on Kaizen Principles', linea: 'Modelos avanzados para la toma de decisiones basados en datos', indexacion: 'Scopus', hIndex: '49', cuartil: 'Q2', estado: 'Aceptado' },
      { titulo: 'Hacia un modelo de eficiencia energética en el sector textil', linea: 'Tecnologías avanzadas y computación', indexacion: 'WoS', hIndex: '12', cuartil: 'Q1', estado: 'Publicado' }
    ],
    externos: [{ titulo: 'Desafíos de Innovación para el Desarrollo Regional', estado: 'En desarrollo', facultad: 'Facultad de Ingenierías', linea: 'Innovación tecnológica y transformación digital en el comercio internacional' }],
    internos: [{ titulo: 'Plataforma de analítica académica', estado: 'Aprobado', facultad: 'Facultad de Ingenierías', linea: 'Desarrollo y mejora del software' }],
    semillero: { nombre: 'Gestión y política de innovación', lineas: ['Innovación tecnológica y transformación digital en el comercio internacional'], responsable: 'Arturo Alatrista' }
  },
  {
    nombres: 'Alvaro', apellidos: 'Fernández', dni: '70000002', renacyt: 'DEMO-0002', correo: 'demo.alvaro@example.com', celular: '900000002',
    dedicacion: 'Tiempo completo', categoria: 'Asociado', carrera: 'Ingeniería Industrial', nivelRenacyt: 'Nivel III',
    lineas: ['Modelos avanzados para la toma de decisiones basados en datos'], estado: 'Puntual',
    conferencias: [{ titulo: 'Optimización de ratios en micro intervalos de tiempo', linea: 'Modelos avanzados para la toma de decisiones basados en datos', indexacion: 'WoS', hIndex: '15', ranking: 'B1', estado: 'Publicado' }],
    articulos: [{ titulo: 'Procesamiento de datos industriales en la nube', linea: 'Tecnologías avanzadas y computación', indexacion: 'Scopus', hIndex: '5', cuartil: 'Q3', estado: 'En revisión' }],
    externos: [
      { titulo: 'Desafíos de Innovación para el Desarrollo Regional', estado: 'En desarrollo', facultad: 'Facultad de Ingenierías', linea: 'Innovación tecnológica y transformación digital en el comercio internacional' },
      { titulo: 'Procesador universal cloud de datos para ratios de alta eficiencia', estado: 'Finalizado', facultad: 'Facultad de Ingenierías', linea: 'Tecnologías avanzadas y computación' }
    ],
    otras: [{ titulo: 'Capítulo de libro sobre análisis de ciclo de vida', estado: 'Publicado', rol: 'Autor' }]
  },
  {
    nombres: 'Maritza', apellidos: 'Chirinos', dni: '70000003', renacyt: '', correo: 'demo.maritza@example.com', celular: '900000003',
    dedicacion: 'Tiempo parcial', categoria: 'Auxiliar', carrera: 'Derecho', nivelRenacyt: 'Nivel I',
    lineas: ['Derecho digital'], estado: 'Tardía',
    eventos: [{ titulo: 'Seminario de derecho digital y protección de datos', estado: 'Realizado', rol: 'Asistente' }],
    articulos: [{ titulo: 'Derecho digital y protección de datos personales', linea: 'Derecho digital', indexacion: '', hIndex: '', cuartil: '', estado: 'En preparación' }]
  },
  {
    nombres: 'Cecilia', apellidos: 'Escobar', dni: '70000004', renacyt: '', correo: 'demo.cecilia@example.com', celular: '900000004',
    dedicacion: 'Tiempo parcial', categoria: 'Contratado', carrera: 'Administración y Negocios Internacionales', nivelRenacyt: '',
    lineas: ['Negocios internacionales y sustentabilidad'], estado: 'Puntual'
  },
  {
    nombres: 'Lucía', apellidos: 'Campos', dni: '70000005', renacyt: '', correo: 'demo.lucia@example.com', celular: '900000005',
    dedicacion: 'Tiempo parcial', categoria: 'Contratado', carrera: 'Ingeniería de Software', nivelRenacyt: '',
    lineas: ['Desarrollo y mejora del software'], estado: 'Pendiente'
  },
  {
    nombres: 'Ángel', apellidos: 'Coaquira', dni: '70000006', renacyt: '', correo: 'demo.angel@example.com', celular: '900000006',
    dedicacion: 'Tiempo completo', categoria: 'Contratado', carrera: 'Ingeniería Industrial', nivelRenacyt: '',
    lineas: ['Tecnologías avanzadas y computación'], estado: 'Tardía',
    editorial: [{ titulo: 'Revista de Ingeniería y Gestión', estado: 'Activo' }],
    internos: [{ titulo: 'Optimización de procesos con datos de planta', estado: 'En desarrollo', facultad: 'Facultad de Ingenierías', linea: 'Modelos avanzados para la toma de decisiones basados en datos' }],
    grupo: { nombre: 'Grupo de Eficiencia Energética', lineas: ['Tecnologías avanzadas y computación'], responsable: 'Ángel Coaquira' }
  }
];

/** Cantidad máxima de registros que se limpian y escriben bajo cada encabezado de una tabla. */
var DEMO_FILAS_POR_TABLA = 10;

/**
 * Ubica los encabezados de una tabla de la plantilla y la columna de cada campo.
 * @param {Array<Array<*>>} valores Valores de la hoja.
 * @param {{ancla: string, campos: Object<string, string>}} definicion Entrada de PLANTILLA_TABLAS.
 * @returns {Array<{fila: number, columnas: Object<string, number>}>} Un elemento por cada encabezado
 *   encontrado (índices desde 0).
 */
function ubicarEncabezadosPlantilla_(valores, definicion) {
  var encabezados = [];
  for (var f = 0; f < valores.length; f += 1) {
    var fila = valores[f] || [];
    var hayAncla = fila.some(function(celda) { return normalizarTextoPlantilla_(celda) === definicion.ancla; });
    if (!hayAncla) continue;
    var columnas = {};
    Object.keys(definicion.campos).forEach(function(campo) {
      for (var c = 0; c < fila.length; c += 1) {
        if (normalizarTextoPlantilla_(fila[c]) === definicion.campos[campo]) { columnas[campo] = c; return; }
      }
    });
    encabezados.push({ fila: f, columnas: columnas });
  }
  return encabezados;
}

/**
 * Escribe los datos de un investigador de demostración en una copia de la plantilla. Primero borra el
 * contenido de ejemplo de las columnas que Reportes lee y luego escribe los datos propios; usa el mismo
 * mapa de la plantilla que la lectura, así lo escrito se lee tal cual.
 * @param {function(string): Object} obtenerHoja Devuelve la hoja (con getRange) a partir de su nombre.
 * @param {Object} inv Elemento de DEMO_INVESTIGADORES.
 */
function escribirCopiaDemostracion_(obtenerHoja, inv) {
  var leerValores = function(hoja) { return hoja.getRange(1, 1, REPORTE_FILAS_LECTURA, REPORTE_COLUMNAS_LECTURA).getValues(); };

  // Ficha del investigador.
  var hojaFicha = obtenerHoja(PLANTILLA_HOJAS.investigador);
  var valoresFicha = leerValores(hojaFicha);
  var datosFicha = {
    renacyt: inv.renacyt, dni: inv.dni, apellidos: inv.apellidos, nombres: inv.nombres, celular: inv.celular, correo: inv.correo,
    dedicacion: inv.dedicacion, categoria: inv.categoria, carrera: inv.carrera, nivelRenacyt: inv.nivelRenacyt,
    linea1: inv.lineas[0] || '', linea2: inv.lineas[1] || '', linea3: inv.lineas[2] || ''
  };
  Object.keys(datosFicha).forEach(function(clave) {
    var regla = PLANTILLA_INVESTIGADOR[clave];
    var pos = buscarEtiquetaPlantilla_(valoresFicha, regla.etiqueta);
    if (!pos) return;
    var fila = regla.dir === 'abajo' ? pos.fila + 1 : pos.fila;
    var columna = regla.dir === 'abajo' ? pos.columna : pos.columna + 1;
    var celda = hojaFicha.getRange(fila + 1, columna + 1);
    celda.clearDataValidations();
    celda.setValue(datosFicha[clave]);
  });

  // Tablas de registros.
  ['eventos', 'conferencias', 'articulos', 'editorial', 'externos', 'internos', 'otras'].forEach(function(categoria) {
    var hoja = obtenerHoja(PLANTILLA_HOJAS[categoria]);
    var valores = leerValores(hoja);
    var registros = inv[categoria] || [];
    var porBloque = categoria === 'internos';
    ubicarEncabezadosPlantilla_(valores, PLANTILLA_TABLAS[categoria]).forEach(function(encabezado, bloque) {
      var cantidad = porBloque ? 1 : DEMO_FILAS_POR_TABLA;
      Object.keys(encabezado.columnas).forEach(function(campo) {
        hoja.getRange(encabezado.fila + 2, encabezado.columnas[campo] + 1, cantidad, 1).clearContent();
      });
      var propios = porBloque ? (registros[bloque] ? [registros[bloque]] : []) : registros;
      propios.slice(0, cantidad).forEach(function(registro, i) {
        Object.keys(encabezado.columnas).forEach(function(campo) {
          if (registro[campo] !== undefined && registro[campo] !== '') {
            var celdaRegistro = hoja.getRange(encabezado.fila + 2 + i, encabezado.columnas[campo] + 1);
            celdaRegistro.clearDataValidations();
            celdaRegistro.setValue(registro[campo]);
          }
        });
      });
    });
  });

  // Fichas verticales (semillero y grupo): siempre se escriben para pisar el ejemplo.
  [['semilleros', inv.semillero], ['grupos', inv.grupo]].forEach(function(par) {
    var hoja = obtenerHoja(PLANTILLA_HOJAS[par[0]]);
    var valores = leerValores(hoja);
    var reglas = PLANTILLA_FICHAS[par[0]];
    var ficha = par[1] || { nombre: '', lineas: [], responsable: '' };
    var datos = { nombre: ficha.nombre, linea1: ficha.lineas[0] || '', linea2: ficha.lineas[1] || '', responsable: ficha.responsable };
    Object.keys(datos).forEach(function(clave) {
      var pos = buscarEtiquetaPlantilla_(valores, reglas[clave]);
      if (!pos) return;
      var celdaFicha = hoja.getRange(pos.fila + 1, pos.columna + 2);
      celdaFicha.clearDataValidations();
      celdaFicha.setValue(datos[clave]);
    });
  });
}

/**
 * Evita que una función de preparación de datos la ejecute otro usuario desde la aplicación web.
 * Solo permite la ejecución cuando quien la lanza es la misma cuenta que ejecuta el script.
 * @throws {Error} Si la ejecución no proviene del propietario.
 */
function exigirPropietario_() {
  var activo = Session.getActiveUser().getEmail();
  var efectivo = Session.getEffectiveUser().getEmail();
  if (activo && efectivo && activo !== efectivo) {
    throw new Error('Esta función solo puede ejecutarla el propietario del proyecto desde el editor.');
  }
}

/**
 * Crea las copias de demostración de una instancia (ejecutar desde el editor, una sola vez por instancia).
 * Copia la plantilla de `Plantillas/` a la subcarpeta «Demostración» una vez por investigador y escribe sus
 * datos. No borra nada y se puede repetir: si una copia ya existe (mismo nombre) se reutiliza y se vuelve a escribir.
 * @param {string} instancia ID de la carpeta de la instancia.
 * @returns {{creados: number, carpeta: string, advertencias: Array<string>}} Resultado.
 */
function crearDatosDemostracion(instancia) {
  exigirPropietario_();
  var contexto = obtenerContextoInstancia_(instancia);

  var plantillas = contexto.carpetaPlantillas.getFilesByType(MIME_HOJA_CALCULO);
  if (!plantillas.hasNext()) throw new Error('La carpeta Plantillas no tiene ninguna plantilla de Google Sheets para copiar.');
  var plantilla = plantillas.next();

  var carpetas = contexto.carpeta.getFoldersByName(NOMBRE_CARPETA_DEMOSTRACION);
  var carpetaDemo = carpetas.hasNext() ? carpetas.next() : contexto.carpeta.createFolder(NOMBRE_CARPETA_DEMOSTRACION);
  var existentes = {};
  var archivosExistentes = carpetaDemo.getFiles();
  while (archivosExistentes.hasNext()) {
    var existente = archivosExistentes.next();
    existentes[existente.getName()] = existente;
  }

  var bloqueo = LockService.getScriptLock();
  bloqueo.waitLock(30000);
  try {
    DEMO_INVESTIGADORES.forEach(function(inv) {
      var etiqueta = inv.estado === 'Puntual' ? '' : ' [' + inv.estado + ']';
      var nombreArchivo = inv.nombres + ' ' + inv.apellidos + etiqueta;
      var copia = existentes[nombreArchivo] || plantilla.makeCopy(nombreArchivo, carpetaDemo);
      if (inv.estado === 'Pendiente') return;
      var libro = SpreadsheetApp.openById(copia.getId());
      escribirCopiaDemostracion_(function(nombre) { return libro.getSheetByName(nombre); }, inv);
      SpreadsheetApp.flush();
    });
  } finally {
    bloqueo.releaseLock();
  }
  return { creados: DEMO_INVESTIGADORES.length, carpeta: carpetaDemo.getUrl(), advertencias: [] };
}

/**
 * ID de la carpeta de la instancia donde se crean las copias de demostración. Se completa antes de
 * ejecutar crearDatosDemostracionEditor, porque el editor no permite pasar argumentos.
 * @type {string}
 */
var ID_INSTANCIA_DEMOSTRACION = '1AYsWJzCaVb4i9DIeGDbOSb0Fk6F1-yg4';

/**
 * Ejecutable desde el editor: crea las copias de demostración en la instancia indicada en
 * ID_INSTANCIA_DEMOSTRACION y escribe el resultado en el registro de ejecución.
 */
function crearDatosDemostracionEditor() {
  if (!ID_INSTANCIA_DEMOSTRACION) throw new Error('Completa ID_INSTANCIA_DEMOSTRACION con el ID de la carpeta de la instancia.');
  console.log(JSON.stringify(crearDatosDemostracion(ID_INSTANCIA_DEMOSTRACION)));
}
