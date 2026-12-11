// Prueba de FA-005: las reglas en hoja dan el mismo resultado que el mapa de la plantilla.
// Uso: node pruebas/reglasPlantilla.test.js [ruta a una versión anterior de Drive.js para comparar]
const fs = require('fs'), vm = require('vm'), assert = require('assert'), path = require('path');
const cargar = (...archivos) => { const ctx = {}; vm.createContext(ctx); archivos.forEach(a => vm.runInContext(fs.readFileSync(a, 'utf8'), ctx)); return ctx; };
const raiz = path.join(__dirname, '..');
const g = cargar(path.join(raiz, 'ReportesDatos.js'), path.join(raiz, 'Drive.js'));

// Libro que cumple todas las reglas: cada regla escrita en la fila de su encabezado.
function libroValido() {
  const libro = {};
  g.reglasPlantillaPredeterminadas_().forEach(([hoja, texto, ancla]) => {
    const filas = libro[hoja] = libro[hoja] || [['ejemplo']];
    if (!texto) return;
    const clave = ancla || texto;
    let fila = filas.find(f => f.includes(clave));
    if (!fila) { fila = [clave]; filas.push(fila); }
    if (!fila.includes(texto)) fila.push(texto);
  });
  return libro;
}
const validar = (ctx, libro) => JSON.parse(JSON.stringify(ctx.validarLibroConReglas_(n => libro[n] || null, ctx.reglasPlantillaPredeterminadas_())));

const ok = validar(g, libroValido());
assert.strictEqual(ok.valida, true, JSON.stringify(ok.erroresEstructura));
assert.strictEqual(ok.hojasValidacion.length, 11);

const sinJournal = libroValido(); delete sinJournal['Journal'];
let r = validar(g, sinJournal);
assert.deepStrictEqual(r.erroresEstructura, ['Journal: No se encontró la hoja Journal.']);

const sinCuartil = libroValido(); sinCuartil['Journal'] = sinCuartil['Journal'].map(f => f.filter(c => c !== 'cuartil'));
r = validar(g, sinCuartil);
assert.deepStrictEqual(r.erroresEstructura, ['Journal: Falta el encabezado "cuartil" junto a "titulo del articulo".']);

const sinDni = libroValido(); sinDni['Reg. Investigador'] = sinDni['Reg. Investigador'].filter(f => f[0] !== 'dni');
r = validar(g, sinDni);
assert.deepStrictEqual(r.erroresEstructura, ['Reg. Investigador: No se encontró el encabezado "dni".']);

const conTildes = libroValido(); conTildes['Journal'] = conTildes['Journal'].map(f => f.map(c => c === 'titulo del articulo' ? '  Título del Artículo ' : c));
assert.strictEqual(validar(g, conTildes).valida, true);

// Regla editada en la hoja: una columna nueva obligatoria.
const reglas = g.reglasPlantillaPredeterminadas_().concat([['Journal', 'DOI', 'Título del artículo']]);
r = JSON.parse(JSON.stringify(g.validarLibroConReglas_(n => libroValido()[n] || null, reglas)));
assert.deepStrictEqual(r.erroresEstructura, ['Journal: Falta el encabezado "doi" junto a "titulo del articulo".']);

// Comparación con la versión anterior (reglas escritas en el código): mismas hojas con error.
if (process.argv[2]) {
  const viejo = cargar(path.join(raiz, 'ReportesDatos.js'), process.argv[2]);
  const hojasConError = (lista) => lista.filter(h => h.errores.length).map(h => h.nombre).sort();
  for (const libro of [libroValido(), sinJournal, sinCuartil, sinDni, conTildes]) {
    const antes = Object.keys(viejo.PLANTILLA_HOJAS).map(c => { const n = viejo.PLANTILLA_HOJAS[c]; const v = libro[n]; return { nombre: n, errores: v ? Array.from(viejo.validarEncabezadosHojaPlantilla_(c, v)) : ['x'] }; });
    assert.deepStrictEqual(hojasConError(antes), hojasConError(validar(g, libro).hojasValidacion));
  }
  console.log('coincide con la versión anterior');
}
console.log('ok: reglas de plantilla');
