const fs = require('fs');
const vm = require('vm');
const assert = require('assert');
const source = fs.readFileSync('C:/xampp/htdocs/serverMaster1/bot-test_nexus_02_3205956494/server.js', 'utf8');
function extract(name) {
  let start = source.indexOf(`function ${name}(`);
  if (start < 0) throw new Error(`No se encontró ${name}`);
  const open = source.indexOf('(', start);
  let depth = 0; let close = -1;
  for (let i = open; i < source.length; i++) {
    if (source[i] === '(') depth++;
    if (source[i] === ')') { depth--; if (depth === 0) { close = i; break; } }
  }
  const brace = source.indexOf('{', close + 1); let b = 0;
  for (let i = brace; i < source.length; i++) {
    if (source[i] === '{') b++;
    if (source[i] === '}') { b--; if (b === 0) return source.slice(start, i + 1); }
  }
}
const ctx = {
  console,
  normalizeText: value => String(value || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, ''),
  getService: id => ({ id, name: id === 'demo' ? 'Demo' : 'Asesoría', durationMin: 30 }),
  formatDateLabel: dateKey => `fecha-${dateKey}`
};
vm.createContext(ctx);
vm.runInContext(['normalizeText', 'availabilityIntent', 'detectServiceFromText', 'buildDateMenu'].map(extract).join('\n'), ctx);
assert.strictEqual(ctx.availabilityIntent('¿Qué horarios tienen?'), true);
assert.strictEqual(ctx.availabilityIntent('Quiero una asesoría'), false);
assert.strictEqual(ctx.detectServiceFromText('horarios de demo').id, 'demo');
const menu = ctx.buildDateMenu({
  serviceName: 'Asesoría', durationMin: 30, todayUnavailable: true,
  days: [
    { label: 'Jueves 19 de noviembre', slotCount: 3 },
    { label: 'Viernes 20 de noviembre', slotCount: 5 }
  ]
});
assert(menu.includes('Hoy ya no quedan horarios disponibles'));
assert(menu.includes('3 horarios'));
assert(menu.includes('5 horarios'));
assert(menu.includes('hora Bogotá'));
assert(menu.includes('0 para volver'));
assert(source.includes('function findAvailableDays(serviceId, limit = 5)'));
assert(!source.includes('findAvailableDays(draft.serviceId, 7)'));
console.log('Turnos: pruebas OK');
