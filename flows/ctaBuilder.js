function clean(text) {
  return String(text || '').trim();
}

function endsWithQuestion(text) {
  const value = clean(text);
  return /\?\s*$/.test(value);
}

function hasQuestion(text) {
  return /\?/.test(String(text || ''));
}

function hasOptions(text) {
  const value = String(text || '');
  return /(^|\n)\s*\d{1,2}[.)\-]\s+\S/.test(value) ||
    /responde(?:\s+con)?\s+(?:el\s+)?n[uú]mero/i.test(value) ||
    /opci[oó]n\s+\d+/i.test(value);
}

function buildContextualCta(mode, options = {}) {
  if (mode === 'ENSEÑAR') return '¿Quieres verlo aplicado a tu caso?';
  if (mode === 'VENDER') {
    if (options.channel === 'demo') return '¿Vemos la Demo?';
    return '¿Te agendo una Asesoría?';
  }
  return '';
}

function appendContextualCta(text, mode, options = {}) {
  const value = clean(text);
  if (!value) return value;
  if (mode === 'CONVERSAR') return value;
  if (hasQuestion(value) || hasOptions(value)) return value;
  const cta = buildContextualCta(mode, options);
  return cta ? `${value}\n\n${cta}` : value;
}

module.exports = {
  endsWithQuestion,
  hasQuestion,
  hasOptions,
  buildContextualCta,
  appendContextualCta
};
