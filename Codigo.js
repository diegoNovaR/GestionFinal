/**
 * Punto de entrada web. Lee el parámetro `instancia` (ID de la carpeta de Drive) y sirve la
 * aplicación si la instancia es válida; en caso contrario sirve la vista de configuración.
 * @param {{parameter: Object<string, string>}} [e] Evento de la petición GET.
 * @returns {HtmlOutput} Interfaz HTML de la aplicación o de configuración.
 */
function doGet(e) {
  var entrada = e && e.parameter && e.parameter.instancia ? String(e.parameter.instancia) : '';
  var urlApp = obtenerUrlAplicacion();
  var validacion;
  try {
    validacion = validarInstancia(entrada);
  } catch (err) {
    console.error('No se pudo validar la instancia', err);
    validacion = { valida: false, motivo: 'no-encontrada', id: '', nombre: '', faltantes: [], advertencias: [] };
  }

  var plantilla;
  var titulo;
  if (validacion.valida) {
    plantilla = HtmlService.createTemplateFromFile("Index");
    plantilla.instancia = validacion.id;
    plantilla.nombreInstancia = validacion.nombre;
    titulo = "Sistema de Investigación";
  } else {
    plantilla = HtmlService.createTemplateFromFile("Config");
    plantilla.motivo = validacion.motivo;
    plantilla.instancia = validacion.id;
    plantilla.faltantes = validacion.faltantes;
    titulo = "Configuración de inicio";
  }
  plantilla.urlApp = urlApp;

  return plantilla
    .evaluate()
    .addMetaTag("viewport", "width=device-width, initial-scale=1.0, viewport-fit=cover")
    .setTitle(titulo)
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
}

/**
 * Incluye y evalúa un fragmento HTML para composición modular.
 * @param {string} filename Nombre del archivo HTML a incluir.
 * @returns {string} Contenido HTML evaluado.
 */
function include(filename) {
  return HtmlService.createTemplateFromFile(filename).evaluate().getContent();
}

/**
 * Obtiene el correo e iniciales del usuario activo para la barra superior.
 * @returns {{ correo: string, iniciales: string }} Datos de identidad del usuario.
 */
function obtenerUsuarioActual() {
  try {
    var correo = Session.getActiveUser().getEmail() || '';
    return {
      correo: correo,
      iniciales: correo ? correo.slice(0, 2).toUpperCase() : 'AD'
    };
  } catch (error) {
    return { correo: '', iniciales: 'AD' };
  }
}
