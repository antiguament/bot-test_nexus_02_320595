const assert = require('assert');
const fs = require('fs');
const path = require('path');

const { detectMode, findTeachingEntry } = require('../flows/modeDetector');
const { appendContextualCta, buildContextualCta } = require('../flows/ctaBuilder');
const { shortenReply } = require('../flows/shortener');

const root = path.join(__dirname, '..');
const serverSource = fs.readFileSync(path.join(root, 'server.js'), 'utf8');

assert.strictEqual(detectMode('Hola').mode, 'CONVERSAR');
assert.strictEqual(detectMode('Solo quiero conversar un rato').mode, 'CONVERSAR');
assert.strictEqual(detectMode('Estoy muy cansada y no sé qué hacer').mode, 'CONVERSAR');
assert.strictEqual(detectMode('¿Cómo funciona una tienda online?').mode, 'ENSEÑAR');
assert.strictEqual(detectMode('¿Qué es SEO?').mode, 'ENSEÑAR');
assert.strictEqual(detectMode('Quiero vender por internet').mode, 'VENDER');
assert.strictEqual(detectMode('¿Cuánto cuestan los planes?').mode, 'VENDER');
assert.strictEqual(detectMode('¿Cuál es la diferencia entre Asesoría y Demo?').mode, 'ENSEÑAR');

assert.strictEqual(findTeachingEntry('¿Cómo funciona una tienda online?').id, 'tienda_online');
assert.strictEqual(findTeachingEntry('¿Qué tecnología usan?').id, 'stack');

assert.strictEqual(buildContextualCta('CONVERSAR'), '');
assert.strictEqual(buildContextualCta('ENSEÑAR'), '¿Quieres verlo aplicado a tu caso?');
assert.strictEqual(appendContextualCta('Te explico algo.', 'CONVERSAR'), 'Te explico algo.');
assert.strictEqual(appendContextualCta('Te explico algo.', 'ENSEÑAR'), 'Te explico algo.\n\n¿Quieres verlo aplicado a tu caso?');
assert.strictEqual(appendContextualCta('Te explico algo. ¿Lo vemos?', 'ENSEÑAR'), 'Te explico algo. ¿Lo vemos?');
assert.strictEqual(appendContextualCta('Opciones:\n1. Uno\n2. Dos', 'VENDER'), 'Opciones:\n1. Uno\n2. Dos');

const longReply = `**Vamos a priorizar lo que más te conviene hoy:**
1. **Asesoría técnica rápida:** para ajustar lo urgente.
2. **Revisión de instrucciones:** el programador revisa el resumen.
---
**Tip técnico:** un buen sistema debe ser claro. ¿Qué prefieres hoy?`;
const shortened = shortenReply(longReply, { fallbackQuestion: '¿Te detallo alguno?' });
assert(shortened.split('\n').length <= 3, shortened);
assert(shortened.length <= 320, shortened);
assert(/\?$/.test(shortened), shortened);
assert(!shortened.includes('---'));

assert(serverSource.includes('detectMode(body)'));
assert(serverSource.includes('appendContextualCta'));
assert(serverSource.includes('shortenReplyV2'));

assert.strictEqual(detectMode('¿Me recomiendas unos audífonos?').mode, 'VENDER');
assert.strictEqual(detectMode('¿Cuánto cuesta el JBL Flip 7?').mode, 'VENDER');

const { buildProductDigest } = require('../store/store');
const digestLines = buildProductDigest().split('\n');
assert(digestLines.length > 0, 'digest vacío');
assert(digestLines.every(line => line.includes('https://n1nexus.com/producto/')), 'enlaces de producto');
assert(!digestLines.some(line => /\| Software \|/.test(line)), 'los planes no van en el digest');

console.log('Fase 1: pruebas OK');
