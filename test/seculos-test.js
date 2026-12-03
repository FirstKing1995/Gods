// Gods · 0.50: os séculos com o jogo fechado. Uso: node test/seculos-test.js [anos]
// Uma vila jogada uns dias, com contos de Deus, e depois N anos fora (padrão 240). Confere: o tempo fecha certo, o
// povo segue vivo (nunca some), as gerações trocam, a lista não cresce sem fim, nada de número quebrado, a fé esfria,
// o mito muda; e, na volta, o milagre depois do silêncio espanta e os atos desfazem o mito.
const path = require('path');
globalThis.G = globalThis.G || {};
for (const f of ['core', 'config', 'world', 'sim', 'family', 'life', 'tech', 'invencoes', 'obras', 'urbe', 'fauna', 'bichos', 'campo', 'ai', 'god', 'deus', 'narrator', 'povos', 'minas', 'memoria', 'sociedade', 'gente', 'cidade', 'regioes', 'mar', 'eras', 'avatar', 'visita', 'tribos', 'rpg', 'guilda', 'monstros', 'magia', 'isekai', 'save', 'offline', 'seculos']) require(path.join(__dirname, '..', 'js', f + '.js'));
G.CFG.WORLD_GEN = 1;
const { W, Sim, CFG: C, Family: F, God, Save, Offline: Off, Seculos: Sec } = G;
const DAYM = 1440, YEAR = C.YEAR_DAYS * DAYM;
let falhas = 0;
const ok = (c, msg) => { console.log((c ? '  ok  ' : '  FALHOU  ') + msg); if (!c) falhas++; };

function spot(S, t, from) {
  for (let r = from || 2; r < 24; r++) for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
    if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
    const x = S.camp.x + dx, y = S.camp.y + dy;
    if (!Sim.canPlace(S, t, x, y)) return { x, y };
  }
  return null;
}
function build(S, t, from) { const at = spot(S, t, from); const b = Sim.placeBlueprint(S, t, at.x, at.y); Sim.complete(S, b); if (t === 'fogueira') b.fuel = 8; Sim.refresh(S); return b; }
function add(S, sex, name, age) { const p = Sim.makePerson(S, sex, name, age); p.x = S.camp.x + 1; p.y = S.camp.y + 2; p.px = p.x; p.py = p.y; p.lastAge = F.age(S, p); S.people.push(p); return p; }
function village(seed, n) {
  const w = W.generate(seed), site = W.bestSite(w);
  const S = Sim.newGame(seed, site, ['Iara', 'Aruã'], w);
  S.narr.nextBad = 1e9; S.narr.nextGood = 1e9;
  S.stats.firstFire = true; S.arrived = true; S.seen.fill(1);
  for (let k = 0; k < n - 2; k++) add(S, k % 2 ? 'M' : 'F', 'Gente' + k, 19 + (k * 3) % 20);
  build(S, 'fogueira');
  for (let k = 0; k < Math.ceil(n / 2) + 2; k++) build(S, 'barraca', 3);
  S.people.forEach((p, k) => { p.fe = 70; p.x = S.camp.x + 0.5 + (k % 4); p.y = S.camp.y + 2.5 + Math.floor(k / 4); p.px = p.x; p.py = p.y; });
  Object.assign(S.stock, { madeira: 80, pedra: 20, agua: 20, frutas: 60, peixe: 220 });
  S.god.name = 'Tauri';
  S.events.length = 0; S.chron.length = 0;
  Sim.refresh(S);
  return S;
}
function days(S, n) { for (let i = 0; i < n * 144 && !S.over; i++) { Sim.step(S, 10); S.events.length = 0; } }

const anos = +(process.argv[2] || 240);
const S = village(7, 10);
days(S, 20);
// um conto de Deus que todos viram
S.safe = false;
if (G.Memoria) G.Memoria.deed(S, 'cura', { a: S.people[0].name, sx: 'F' });
S.god.lastGrace = S.t;
const vivos0 = S.people.filter((p) => p.alive).length;
console.log('vila: ' + vivos0 + ' pessoas, ' + (S.memoria ? S.memoria.contos.length : 0) + ' contos; ' + anos + ' anos fora');

const t0 = S.t, min = anos * YEAR;
const wall = Date.now();
const r = Off.run(S, min);
const ms = Date.now() - wall;
const vivos = S.people.filter((p) => p.alive && !p.fora);
console.log('levou ' + (ms / 1000).toFixed(1) + ' s; salto ' + ((Off.last.msSalto || 0) / 1000).toFixed(1) + ' s');
console.log('resumo:', JSON.stringify(r.seculos, null, 1));
ok(Math.abs(S.t - (t0 + min)) < 2, 'o tempo fecha: ' + ((S.t - t0) / YEAR).toFixed(2) + ' anos');
ok(!S.over && vivos.length >= 4, 'o povo segue: ' + vivos.length + ' vivos');
ok(!vivos.some((p) => F.age(S, p) > 130), 'ninguém passa dos 130 anos');
ok(S.people.length < 1200, 'a lista não cresce sem fim: ' + S.people.length);
ok(vivos.every((p) => Number.isFinite(p.fe) && Number.isFinite(p.needs.saude)), 'sem número quebrado');
ok(r.seculos && r.seculos.anos >= anos - 1, 'o resumo dos séculos existe');
const m = S.god.mito;
ok(m && m.ger >= Math.floor(anos / 25) - 1, 'gerações contadas: ' + (m && m.ger));
if (anos >= 100) ok(m.tracos.length >= 1, 'o mito mudou: ' + m.tracos.length + ' traços');
console.log('crônica do salto:\n  ' + r.newChron.map((c) => c.text).join('\n  '));
const json = JSON.stringify(Save.serialize(S));
console.log('save: ' + Math.round(json.length / 1024) + ' KB');
const S2 = Save.deserialize(JSON.parse(json));
ok(S2 && S2.god.mito && S2.god.mito.tracos.length === m.tracos.length, 'o mito vai no save');
// depois da volta, o jogo segue normal
days(S, 3);
ok(!S.over, 'três dias depois, tudo bem');
// a volta: o milagre depois do silêncio, e os atos desfazem o mito
const est0 = Sec.estado(S).k;
const alvo = vivos[0];
S.god.poder = 9999;
const c1 = God.cast(S, 'chuva', Math.floor(alvo.x), Math.floor(alvo.y));
ok(c1 && c1.ok !== false, 'milagre depois do silêncio: ' + (c1 && c1.msg));
ok(S.chron.some((c) => /anos de silêncio/.test(c.text)), 'o céu respondeu (crônica)');
const tr0 = m.tracos.filter((q) => q.k !== 'nome').length;
for (let i = 0; i < 6; i++) { S.god.lastGrace = S.t; God.cast(S, 'chuva', Math.floor(alvo.x), Math.floor(alvo.y)); }
ok(m.tracos.filter((q) => q.k !== 'nome').length <= Math.max(0, tr0 - 1), 'os atos desfizeram traço do mito: ' + tr0 + ' -> ' + m.tracos.filter((q) => q.k !== 'nome').length);
console.log('estado: ' + est0 + ' -> ' + Sec.estado(S).k + '; chamam: ' + Sec.nome(S) + ' (verdadeiro: ' + S.god.name + ')');
console.log(falhas ? falhas + ' falha(s)' : 'tudo certo');
process.exitCode = falhas ? 1 : 0;
if (process.env.PESO) { const d = Save.serialize(S); const o = Object.keys(d).map((k) => [k, JSON.stringify(d[k] || 0).length]).sort((a, b) => b[1] - a[1]).slice(0, 6); console.log(o); const p = d.people.find((q) => q.alive); console.log(Object.keys(p).map((k) => [k, JSON.stringify(p[k] || 0).length]).sort((a, b) => b[1] - a[1]).slice(0, 6), d.people.length); }
