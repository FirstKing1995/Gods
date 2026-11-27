// Gods · monta js/arte-ia.js com as peças desenhadas no Gemini (Plus do usuário) e recortadas por
// GODS/arte-ia/tools/recorta.py. Cada pasta de GODS/arte-ia/pecas vira um grupo; cada PNG, uma imagem embutida.
// Uso: node tools/arte-ia.js
const fs = require('fs');
const path = require('path');
const root = path.join(__dirname, '..');
const pecas = path.join(root, '..', '..', 'arte-ia', 'pecas');
const out = {};
let bytes = 0;
for (const grupo of fs.readdirSync(pecas)) {
  const d = path.join(pecas, grupo);
  if (!fs.statSync(d).isDirectory()) continue;
  for (const f of fs.readdirSync(d)) {
    if (!f.endsWith('.png')) continue;
    const b = fs.readFileSync(path.join(d, f));
    bytes += b.length;
    out[f.replace('.png', '')] = 'data:image/png;base64,' + b.toString('base64');
  }
}
const txt = '/* Gods · arte desenhada no Gemini e reduzida para pixel (0.48), gerado por tools/arte-ia.js. Não edite à mão. */\n' +
  '(function (G) {\n  G.ARTE_IA = ' + JSON.stringify(out) + ';\n})(globalThis.G = globalThis.G || {});\n';
fs.writeFileSync(path.join(root, 'js', 'arte-ia.js'), txt);
console.log('js/arte-ia.js', Object.keys(out).length, 'peças,', Math.round(bytes / 1024), 'KB');
