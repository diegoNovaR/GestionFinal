/**
 * Obtiene las clases activas donde el usuario es docente (ordenadas alfabéticamente).
 * @returns {Array<Object>} Lista de clases con id y nombre.
 */
function obtenerClases() {
  var clases = [];
  var token = '';

  do {
    var parametros = {
      teacherId: 'me',
      courseStates: ['ACTIVE'],
      pageSize: 100
    };
    if (token) parametros.pageToken = token;

    var respuesta = Classroom.Courses.list(parametros);
    var cursos = respuesta.courses || [];
    cursos.forEach(function(curso) {
      clases.push({
        id: curso.id,
        nombre: curso.section ? curso.name + ' · ' + curso.section : curso.name,
        nombreBase: curso.name
      });
    });
    token = respuesta.nextPageToken || '';
  } while (token);

  clases.sort(function(a, b) {
    return a.nombre.localeCompare(b.nombre, 'es', { sensitivity: 'base' });
  });
  return clases;
}

/**
 * Obtiene los temas de una clase con caché de usuario (120s).
 * @param {string} idClase ID de la clase en Google Classroom.
 * @returns {Array<Object>} Lista de temas con id y nombre.
 */
function obtenerTemas(idClase) {
  var claseId = normalizarTextoActividad(idClase);
  if (!claseId) throw new Error('Debe seleccionar una clase de Google Classroom');

  var cache = CacheService.getUserCache();
  var claveCache = 'temas_clase_' + claseId;
  var temasGuardados = cache.get(claveCache);
  if (temasGuardados) {
    try {
      return JSON.parse(temasGuardados);
    } catch (error) {
      cache.remove(claveCache);
    }
  }

  var temas = [];
  var token = '';

  do {
    var parametros = { pageSize: 100 };
    if (token) parametros.pageToken = token;

    var respuesta = Classroom.Courses.Topics.list(claseId, parametros);
    var elementos = respuesta.topic || [];
    elementos.forEach(function(tema) {
      var idTema = normalizarTextoActividad(tema.topicId);
      var nombreTema = normalizarTextoActividad(tema.name);
      if (idTema && nombreTema) temas.push({ id: idTema, nombre: nombreTema });
    });
    token = respuesta.nextPageToken || '';
  } while (token);

  var temasUnicos = {};
  temas = temas.filter(function(tema) {
    if (temasUnicos[tema.id]) return false;
    temasUnicos[tema.id] = true;
    return true;
  }).sort(function(a, b) {
    return a.nombre.localeCompare(b.nombre, 'es', { sensitivity: 'base' });
  });
  cache.put(claveCache, JSON.stringify(temas), 120);
  return temas;
}

/**
 * Publica una tarea en Classroom con copia de plantilla por estudiante y la registra en la instancia.
 * @param {string} instancia ID de la carpeta de la instancia.
 * @param {Object} datos Datos validados del formulario.
 * @returns {Object} Resumen de la tarea creada y publicada.
 */
function crearActividadSeguimiento(instancia, datos) {
  var entrada = datos || {};
  var idClase = normalizarTextoActividad(entrada.idClase);
  var titulo = normalizarTextoActividad(entrada.titulo);
  var descripcion = normalizarTextoActividad(entrada.descripcion);
  var fecha = normalizarTextoActividad(entrada.fecha);
  var hora = normalizarTextoActividad(entrada.hora) || '23:59';
  var idTema = normalizarTextoActividad(entrada.idTema);
  var idPlantilla = normalizarTextoActividad(entrada.idPlantilla);
  var nombreClase = normalizarTextoActividad(entrada.nombreClase) || idClase;
  var nombreTema = idTema ? normalizarTextoActividad(entrada.nombreTema) : '';
  var nombrePlantilla = normalizarTextoActividad(entrada.nombrePlantilla);

  validarActividadServidor(idClase, titulo, descripcion, fecha, hora, idPlantilla);
  var archivoPlantilla = obtenerArchivoPlantilla(instancia, idPlantilla);
  var vencimiento = obtenerVencimientoUtc(fecha, hora);
  var actividad = {
    title: titulo,
    description: descripcion,
    workType: 'ASSIGNMENT',
    state: 'PUBLISHED',
    maxPoints: 0,
    assigneeMode: 'ALL_STUDENTS',
    dueDate: vencimiento.fecha,
    dueTime: vencimiento.hora,
    materials: [
      {
        driveFile: {
          driveFile: { id: archivoPlantilla.getId() },
          shareMode: 'STUDENT_COPY'
        }
      }
    ]
  };

  if (idTema) actividad.topicId = idTema;

  var creada = Classroom.Courses.CourseWork.create(actividad, idClase);
  var actividadRegistrada = {
    idTarea: creada.id,
    idClase: idClase,
    nombreClase: nombreClase,
    titulo: creada.title || titulo,
    descripcion: descripcion,
    estado: creada.state || 'PUBLISHED',
    enlaceTarea: creada.alternateLink || '',
    fechaLimite: vencimiento.instante.toISOString(),
    idTema: idTema,
    nombreTema: nombreTema,
    idPlantilla: idPlantilla,
    nombrePlantilla: nombrePlantilla || archivoPlantilla.getName(),
    enlacePlantilla: archivoPlantilla.getUrl(),
    fechaCreacion: creada.creationTime || new Date().toISOString()
  };
  try {
    registrarActividadYUsoPlantilla(instancia, actividadRegistrada, idPlantilla);
  } catch (error) {
    console.error('No se pudo guardar el resultado local de la actividad', error);
  }

  return {
    id: creada.id,
    titulo: creada.title || titulo,
    enlace: creada.alternateLink || '',
    idClase: idClase,
    idPlantilla: idPlantilla,
    actividad: actividadRegistrada
  };
}

/**
 * Carga unificada de actividades, Drive y clases para la vista principal de una instancia.
 * @param {string} instancia ID de la carpeta de la instancia.
 * @returns {Object} Actividades, configuración de Drive y clases disponibles.
 */
function obtenerDatosModuloActividades(instancia) {
  var configuracion = obtenerConfiguracionDrive(instancia);
  if (!configuracion || configuracion.estado !== 'verificada') {
    return { actividades: [], configuracionDrive: configuracion, clases: [], clasesCargadas: false };
  }
  var plantillas = configuracion && configuracion.plantillas
    ? configuracion.plantillas.filter(function(plantilla) {
        return plantilla.estructuraValida;
      })
    : [];
  var clases = plantillas.length ? obtenerClases() : [];
  return {
    actividades: obtenerActividadesConDatos(configuracion, clases, instancia),
    configuracionDrive: configuracion,
    clases: clases,
    clasesCargadas: plantillas.length > 0
  };
}

/**
 * Cruza las actividades de Classroom con los registros locales y asigna temas.
 * @param {Object} configuracion Configuración de Drive con plantillas válidas.
 * @param {Array<Object>} clases Clases activas del docente.
 * @param {string} instancia ID de la carpeta de la instancia.
 * @returns {Array<Object>} Lista de actividades con datos combinados.
 */
function obtenerActividadesConDatos(configuracion, clases, instancia) {
  var actividadesLocales = obtenerActividadesRegistradasLocalmente(instancia);
  var plantillas = configuracion && configuracion.plantillas
    ? configuracion.plantillas.filter(function(plantilla) {
        return plantilla.estructuraValida;
      })
    : [];
  if (!plantillas.length) return actividadesLocales;

  var plantillasPorId = {};
  plantillas.forEach(function(plantilla) {
    plantillasPorId[plantilla.id] = plantilla;
  });

  var actividadesClassroom = [];
  (clases || []).forEach(function(clase) {
    try {
      var tareas = obtenerTareasClase(clase.id);
      var tareasSeguimiento = tareas.filter(function(tarea) {
        var idPlantilla = extraerIdPlantillaTarea(tarea);
        return tarea.state !== 'DELETED' && idPlantilla && plantillasPorId[idPlantilla];
      });
      if (!tareasSeguimiento.length) return;

      var temasPorId = {};
      if (tareasSeguimiento.some(function(tarea) { return Boolean(tarea.topicId); })) {
        try {
          obtenerTemas(clase.id).forEach(function(tema) {
            temasPorId[tema.id] = tema.nombre;
          });
        } catch (error) {
          console.error('No se pudieron obtener los temas de la clase ' + clase.id, error);
        }
      }

      tareasSeguimiento.forEach(function(tarea) {
        var idPlantilla = extraerIdPlantillaTarea(tarea);
        var plantilla = plantillasPorId[idPlantilla];
        actividadesClassroom.push({
          idTarea: tarea.id,
          idClase: clase.id,
          nombreClase: clase.nombre,
          titulo: tarea.title || 'Actividad de seguimiento',
          descripcion: tarea.description || '',
          estado: tarea.state || 'PUBLISHED',
          enlaceTarea: tarea.alternateLink || '',
          fechaLimite: obtenerFechaLimiteTarea(tarea),
          idTema: tarea.topicId || '',
          nombreTema: temasPorId[tarea.topicId] || '',
          idPlantilla: idPlantilla,
          nombrePlantilla: plantilla.nombre,
          enlacePlantilla: plantilla.enlaceWeb,
          fechaCreacion: tarea.creationTime || ''
        });
      });
    } catch (error) {
      console.error('No se pudieron obtener las actividades de la clase ' + clase.id, error);
    }
  });

  var actividadesPorClave = {};
  actividadesLocales.concat(actividadesClassroom).forEach(function(actividad) {
    var clave = actividad.idClase + '_' + actividad.idTarea;
    var existente = actividadesPorClave[clave] || {};
    actividadesPorClave[clave] = Object.assign({}, existente, actividad);
    if (!actividad.nombreTema && existente.nombreTema) {
      actividadesPorClave[clave].nombreTema = existente.nombreTema;
    }
  });

  return Object.keys(actividadesPorClave)
    .map(function(clave) {
      return actividadesPorClave[clave];
    })
    .sort(function(a, b) {
      return new Date(b.fechaCreacion || 0).getTime() - new Date(a.fechaCreacion || 0).getTime();
    });
}

/**
 * Lee las actividades registradas en la hoja «Registro de actividades» de la instancia.
 * @param {string} instancia ID de la carpeta de la instancia.
 * @returns {Array<Object>} Actividades registradas ordenadas por fecha de creación (más recientes primero).
 */
function obtenerActividadesRegistradasLocalmente(instancia) {
  var hoja = obtenerContextoInstancia_(instancia).hojaRegistro;
  var ultimaFila = hoja.getLastRow();
  if (ultimaFila < 2) return [];
  var filas = hoja.getRange(2, 1, ultimaFila - 1, COLUMNAS_REGISTRO_ACTIVIDADES.length).getValues();
  return filas
    .map(function(fila) {
      var actividad = {};
      COLUMNAS_REGISTRO_ACTIVIDADES.forEach(function(columna, indice) {
        actividad[columna] = fila[indice] === null || fila[indice] === undefined ? '' : String(fila[indice]);
      });
      return actividad;
    })
    .filter(function(actividad) {
      return actividad.idTarea && actividad.titulo;
    })
    .sort(function(a, b) {
      return new Date(b.fechaCreacion || 0).getTime() - new Date(a.fechaCreacion || 0).getTime();
    });
}

/**
 * Obtiene de Classroom los investigadores asignados a una tarea, el estado de su entrega y el archivo
 * de su copia de la plantilla. La usa Reportes (P4) para localizar y leer la copia de cada investigador.
 * Requiere los permisos de lista de estudiantes y de correos de perfil en appsscript.json.
 * @param {string} idClase ID de la clase de Classroom.
 * @param {string} idTarea ID de la tarea (CourseWork).
 * @returns {Array<{idUsuario: string, nombre: string, correo: string, estado: string, idArchivo: string}>} Entradas.
 */
function obtenerCopiasInvestigadores(idClase, idTarea) {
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
 * Consulta las tareas (CourseWork) de una clase mediante la API de Classroom.
 * @param {string} idClase ID de la clase.
 * @returns {Array<Object>} Lista de tareas de la clase.
 */
function obtenerTareasClase(idClase) {
  var tareas = [];
  var token = '';
  do {
    var parametros = { pageSize: 100 };
    if (token) parametros.pageToken = token;
    var respuesta = Classroom.Courses.CourseWork.list(idClase, parametros);
    (respuesta.courseWork || []).forEach(function(tarea) {
      tareas.push(tarea);
    });
    token = respuesta.nextPageToken || '';
  } while (token);
  return tareas;
}

/**
 * Extrae el ID del archivo de Google Drive adjunto en los materiales de la tarea.
 * @param {Object} tarea Tarea de Classroom.
 * @returns {string} ID del archivo o cadena vacía.
 */
function extraerIdPlantillaTarea(tarea) {
  var materiales = tarea && tarea.materials ? tarea.materials : [];
  for (var i = 0; i < materiales.length; i += 1) {
    var archivo = materiales[i] && materiales[i].driveFile && materiales[i].driveFile.driveFile;
    if (archivo && archivo.id) return archivo.id;
  }
  return '';
}

/**
 * Convierte dueDate y dueTime de una tarea de Classroom a cadena ISO UTC.
 * @param {Object} tarea Tarea de Classroom.
 * @returns {string} Fecha límite en ISO UTC o cadena vacía.
 */
function obtenerFechaLimiteTarea(tarea) {
  var fecha = tarea && tarea.dueDate;
  if (!fecha || !fecha.year || !fecha.month || !fecha.day) return '';
  var hora = tarea.dueTime || {};
  return new Date(Date.UTC(
    fecha.year,
    fecha.month - 1,
    fecha.day,
    Number(hora.hours || 0),
    Number(hora.minutes || 0),
    Number(hora.seconds || 0)
  )).toISOString();
}

/**
 * Registra la actividad en la hoja «Registro de actividades» de la instancia (inserta o actualiza
 * por idClase + idTarea) con bloqueo LockService e invalida las cachés de la instancia.
 * @param {string} instancia ID de la carpeta de la instancia.
 * @param {Object} actividad Datos de la actividad publicada.
 * @param {string} idPlantilla ID de la plantilla utilizada.
 */
function registrarActividadYUsoPlantilla(instancia, actividad, idPlantilla) {
  var hoja = obtenerContextoInstancia_(instancia).hojaRegistro;
  var bloqueo = LockService.getScriptLock();
  bloqueo.waitLock(10000);
  try {
    var registro = Object.assign({}, actividad, {
      idPlantilla: idPlantilla || actividad.idPlantilla || '',
      registradaPor: Session.getActiveUser().getEmail() || Session.getEffectiveUser().getEmail()
    });
    var fila = COLUMNAS_REGISTRO_ACTIVIDADES.map(function(columna) {
      var valor = registro[columna];
      return valor === null || valor === undefined ? '' : String(valor);
    });

    var numeroFila = 0;
    var ultimaFila = hoja.getLastRow();
    if (ultimaFila >= 2) {
      var claves = hoja.getRange(2, 1, ultimaFila - 1, 2).getValues();
      for (var i = 0; i < claves.length; i += 1) {
        if (String(claves[i][0]) === String(registro.idTarea) && String(claves[i][1]) === String(registro.idClase)) {
          numeroFila = i + 2;
          break;
        }
      }
    }
    if (!numeroFila) numeroFila = Math.max(ultimaFila, 1) + 1;

    var rango = hoja.getRange(numeroFila, 1, 1, COLUMNAS_REGISTRO_ACTIVIDADES.length);
    rango.setNumberFormat('@');
    rango.setValues([fila]);
    SpreadsheetApp.flush();
    limpiarCacheConfiguracionDrive(instancia);
  } finally {
    bloqueo.releaseLock();
  }
}

/**
 * Valida reglas de negocio en servidor: campos obligatorios, fechas futuras y plantilla válida.
 * @param {string} idClase ID de la clase.
 * @param {string} titulo Título de la actividad.
 * @param {string} descripcion Descripción de la actividad.
 * @param {string} fecha Fecha en formato YYYY-MM-DD.
 * @param {string} hora Hora en formato HH:mm.
 * @param {string} idPlantilla ID de la plantilla.
 */
function validarActividadServidor(idClase, titulo, descripcion, fecha, hora, idPlantilla) {
  if (!idClase) throw new Error('Debe seleccionar una clase de Google Classroom');
  if (!titulo) throw new Error('Debe ingresar el título de la actividad');
  if (titulo.length > 3000) throw new Error('El título no puede exceder 3000 caracteres');
  if (descripcion.length > 2000) throw new Error('La descripción no puede superar los 2000 caracteres');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(fecha)) throw new Error('Debe seleccionar una fecha de vencimiento válida');
  if (!/^\d{2}:\d{2}$/.test(hora)) throw new Error('Debe seleccionar una hora de vencimiento válida');
  var partesFecha = fecha.split('-').map(Number);
  var partesHora = hora.split(':').map(Number);
  var fechaComprobacion = new Date(Date.UTC(partesFecha[0], partesFecha[1] - 1, partesFecha[2]));
  var fechaEsValida = fechaComprobacion.getUTCFullYear() === partesFecha[0] &&
    fechaComprobacion.getUTCMonth() + 1 === partesFecha[1] &&
    fechaComprobacion.getUTCDate() === partesFecha[2];
  if (!fechaEsValida) throw new Error('Debe seleccionar una fecha de vencimiento válida');
  if (partesHora[0] > 23 || partesHora[1] > 59) throw new Error('Debe seleccionar una hora de vencimiento válida');
  if (!idPlantilla) throw new Error('Debe seleccionar una plantilla de seguimiento');
  var vencimiento = obtenerVencimientoUtc(fecha, hora).instante;
  if (vencimiento.getTime() <= new Date().getTime()) throw new Error('La fecha y hora de vencimiento deben ser posteriores al momento actual');
}

/**
 * Obtiene y valida el archivo de plantilla en Drive comprobando formato y que pertenezca a la
 * carpeta Plantillas de la instancia.
 * @param {string} instancia ID de la carpeta de la instancia.
 * @param {string} idPlantilla ID del archivo en Drive.
 * @returns {GoogleAppsScript.Drive.File} Archivo validado.
 */
function obtenerArchivoPlantilla(instancia, idPlantilla) {
  var carpetaId = obtenerContextoInstancia_(instancia).carpetaPlantillas.getId();

  var archivo = DriveApp.getFileById(idPlantilla);
  var mimeType = archivo.getMimeType();
  var formatoPermitido = mimeType === 'application/vnd.google-apps.spreadsheet' ||
    mimeType === 'application/vnd.ms-excel' ||
    mimeType === 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
  if (!formatoPermitido) throw new Error('El archivo seleccionado no es una plantilla compatible');

  var carpetas = archivo.getParents();
  var perteneceCarpeta = false;
  while (carpetas.hasNext()) {
    if (carpetas.next().getId() === carpetaId) {
      perteneceCarpeta = true;
      break;
    }
  }
  if (!perteneceCarpeta) throw new Error('La plantilla seleccionada no pertenece a la carpeta configurada');
  return archivo;
}

/**
 * Convierte fecha (YYYY-MM-DD) y hora (HH:mm) de Lima (UTC-5) a UTC para Classroom.
 * @param {string} fecha Fecha en formato YYYY-MM-DD.
 * @param {string} hora Hora en formato HH:mm.
 * @returns {{ instante: Date, fecha: Object, hora: Object }} Objeto de vencimiento para Classroom.
 */
function obtenerVencimientoUtc(fecha, hora) {
  var partesFecha = fecha.split('-').map(Number);
  var partesHora = hora.split(':').map(Number);
  var instante = new Date(Date.UTC(
    partesFecha[0],
    partesFecha[1] - 1,
    partesFecha[2],
    partesHora[0] + 5,
    partesHora[1],
    0
  ));

  return {
    instante: instante,
    fecha: {
      year: instante.getUTCFullYear(),
      month: instante.getUTCMonth() + 1,
      day: instante.getUTCDate()
    },
    hora: {
      hours: instante.getUTCHours(),
      minutes: instante.getUTCMinutes(),
      seconds: 0
    }
  };
}

/**
 * Normaliza y recorta cadenas de texto recibidas del cliente.
 * @param {*} valor Texto a normalizar.
 * @returns {string} Texto limpio y sin espacios en los extremos.
 */
function normalizarTextoActividad(valor) {
  return typeof valor === 'string' ? valor.trim() : '';
}
