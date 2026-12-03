const teaching = require('../knowledge/teaching.json');

function normalizeText(value) {
  return String(value || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[¿?¡!.,;:()[\]{}"']/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function findTeachingEntry(text) {
  const normalized = normalizeText(text);
  if (!normalized) return null;
  const entries = Array.isArray(teaching.entries) ? teaching.entries : [];
  let best = null;
  let score = 0;
  for (const entry of entries) {
    const aliases = [entry.tema, ...(entry.aliases || [])]
      .map(normalizeText)
      .filter(Boolean)
      .sort((a, b) => b.length - a.length);
    for (const alias of aliases) {
      if (normalized.includes(alias)) {
        const value = alias.split(' ').length * 10 + alias.length;
        if (value > score) {
          score = value;
          best = entry;
        }
        break;
      }
    }
  }
  return best;
}

function detectMode(text) {
  const normalized = normalizeText(text);
  const emotional = /(estoy|me siento|ando|hoy).*(triste|cansad|solo|sola|preocupad|estresad|ansios|deprimid|confundid|mal)|(tengo|con).*(problema|ansiedad|miedo|dolor|familia)|solo quiero (conversar|charlar|hablar)|quiero (conversar|charlar|hablar)|necesito (conversar|hablar)|hablemos|un rato|me siento|no se que hacer/.test(normalized);
  if (emotional) {
    return { mode: 'CONVERSAR', topic: null, entry: null, reason: 'emotional' };
  }

  const entry = findTeachingEntry(text);
  const explanationQuestion = /(diferencia|que es|como funciona|que incluye|sirve para|explicame)/.test(normalized);
  if (explanationQuestion && (entry || /(asesoria|demo|tienda|web|whatsapp|seo|dominio|panel|pago|producto)/.test(normalized))) {
    return { mode: 'ENSEÑAR', topic: entry ? entry.id : null, entry, reason: 'explanation-question' };
  }

  const selling = /(^| )(precio|precios|cuesta|cuestas|cuanto vale|cuanto cuesta|plan|planes|paquete|paquetes|asesoria|demo|agendar|agenda|cita|reservar|comprar|contratar|pasarela|pago|pagos)( |$)/.test(normalized) ||
    /(quiero|necesito|busco).*(vender|tienda|pagina|web|landing|sistema|panel)/.test(normalized) ||
    /(recomienda|recomiendas|recomendar|recomiendame|audifono|audifonos|auricular|auriculares|parlante|parlantes|bocina|bocinas|camara|camaras|reloj|relojes|smartwatch|power ?bank|bateria|baterias|cargador|cargadores|cable|cables|adaptador|adaptadores|buds|producto|productos|catalogo|inventario|stock|jbl|redmi|xiaomi|samsung|huawei|sony|soundcore|insta360|gopro|akaso|ugreen|anker|1hora|qcy|realme)/.test(normalized);
  if (selling) {
    return {
      mode: 'VENDER',
      topic: entry ? entry.id : null,
      entry,
      reason: 'commercial-intent'
    };
  }

  if (entry) {
    return { mode: 'ENSEÑAR', topic: entry.id, entry, reason: 'teaching-topic' };
  }

  if (/^(como|que|que es|cual|cuales|cuanto tarda|sirve|funciona|diferencia|explicame|cuentame)/.test(normalized) &&
      /(web|pagina|tienda|whatsapp|seo|dominio|hosting|panel|pago|stock|catalogo|producto|tecnologia|audifono|reloj|gaming|energia)/.test(normalized)) {
    return { mode: 'ENSEÑAR', topic: null, entry: null, reason: 'technical-question' };
  }

  return { mode: 'CONVERSAR', topic: null, entry: null, reason: 'default' };
}

function isExplicitMenuRequest(text) {
  return /^(menu|opciones|ayuda|volver al menu|inicio)$/.test(normalizeText(text));
}

module.exports = {
  normalizeText,
  findTeachingEntry,
  detectMode,
  isExplicitMenuRequest
};
