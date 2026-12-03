// Gods · testes da 0.52 (o plano da cidade). Uso: node test/urbe-test.js [dias]
// A malha de quadras nasce no centro; cada tipo de obra tem seu lote; o povo põe as casas nas quadras de moradia, a
// roça no campo, a oficina no trabalho; nada fica em cima da rua do plano; as ruas da quadra entram na fila e o povo
// abre; a zona pintada pelo jogador manda; a mata pintada fica vazia; o save guarda o plano
globalThis.G = globalThis.G || {};
for (const f of ['core', 'config', 'world', 'sim', 'family', 'life', 'tech', 'invencoes', 'obras', 'urbe', 'fauna', 'bichos', 'campo', 'ai', 'god', 'deus', 'narrator', 'povos', 'minas', 'memoria', 'sociedade', 'gente', 'cidade', 'regioes', 'mar', 'eras', 'avatar', 'olhos', 'visita', 'save', 'offline']) require('../js/' + f + '.js');
const { W, Sim, CFG: C, Family: F, God, Tech: T, Life: L, Campo: K, Deus: D, Soc: So, Urbe: U } = G;
let ok = 0, bad = 0;
function check(name, cond, info) {
  if (cond) ok++; else bad++;
  console.log((cond ? 'ok    · ' : 'FALHA · ') + name + (info !== undefined ? ' · ' + info : ''));
}
G.R = { cam: { x: 0, y: 0, zoom: 3 }, escuro: () => 0 };
G.UI = { toast: () => {}, select: () => {}, hooks: null };
const DIAS = +process.argv[2] || 40;
function aldeia(seed, n) {
  const w = W.generate(seed, 192), S = Sim.newGame(seed, W.bestSite(w), ['Iara', 'Aruã'], w);
  S.narr.nextBad = 1e9; S.narr.nextGood = 1e9; S.arrived = true; S.seen.fill(1);
  for (let k = 0; k < n - 2; k++) { const q = Sim.makePerson(S, k % 2 ? 'M' : 'F', 'Gente' + k, 20 + (k % 20)); S.people.push(q); F.init(S); God.init(S); D.init(S); T.init(S); L.init(S); K.init(S); So.indole(S, q); }
  for (const p of S.people) { p.fe = 95; p.x = S.camp.x + 1.5 + (p.id % 3) * 0.5; p.y = S.camp.y + 2.5; }
  Object.assign(S.stock, { madeira: 400, peixe: 600, frutas: 300, agua: 60, pedra: 200, argila: 100 });
  S.god.poder = 5000;
  Sim.refresh(S);
  return S;
}
const fora = (S, b) => { const u = S.urbe; return U.cat(b.type) === 'esp' ? false : (() => { for (let dy = 0; dy < b.h; dy++) for (let dx = 0; dx < b.w; dx++) if (U.naLinha(S, b.x + dx, b.y + dy)) return true; return false; })(); };

// ---- os lotes de cada tamanho cabem nas 8 × 6 e não se encostam ----
for (const t of ['barraca', 'escola', 'templo', 'taberna', 'roca', 'fogueira', 'universidade', 'estacao']) {
  const L0 = U.lotes(t), d = C.BUILD[t];
  const dentro = L0.every(([x, y]) => x >= 0 && y >= 0 && x + d.w <= 8 && y + d.h <= 6);
  check('lotes de ' + t + ' dentro da quadra', L0.length > 0 && dentro, L0.length + ' lotes');
}
check('quatro casas por quadra, com folga', U.lotes('barraca').length === 4);

// ---- uma vila que cresce ----
const t0 = Date.now();
const S = aldeia(42, 24);
U.init(S);
const u = S.urbe;
check('a praça é a quadra do centro', u.z['0,0'] === 'praca' && S.camp.x - u.ox === 4 && S.camp.y - u.oy === 3);
// o jogador deixa uma quadra de mata e pinta uma de trabalho
check('pinta mata', U.pinta(S, u.ox + 1 * 9 + 3, u.oy - 1 * 7 + 3, 'livre').ok);
check('não pinta a praça', !U.pinta(S, S.camp.x, S.camp.y, 'res').ok);
const nInicio = S.buildings.length;
const passos = Math.round(C.DAY_MIN / C.STEP_MIN);
for (let d = 0; d < DIAS; d++) for (let k = 0; k < passos; k++) Sim.step(S, C.STEP_MIN);
const novas = S.buildings.filter((b) => b.id > 0 && S.buildings.indexOf(b) >= nInicio);
console.log('  ' + DIAS + ' dias em ' + ((Date.now() - t0) / 1000).toFixed(1) + ' s · obras novas: ' + novas.map((b) => b.type).join(', '));
check('o povo marcou obras', novas.length >= 3, novas.length);
check('nenhuma obra nova em cima da rua do plano', !novas.some((b) => fora(S, b)), novas.filter((b) => fora(S, b)).map((b) => b.type + '@' + b.x + ',' + b.y).join(' '));
const zonaDe = (b) => U.quadra(S, b.x + b.w / 2, b.y + b.h / 2).z;
const casas = novas.filter((b) => b.type === 'barraca');
check('as casas ficam nas quadras de moradia', casas.length && casas.every((b) => zonaDe(b) === 'res'), casas.map(zonaDe).join(','));
const rocas = novas.filter((b) => b.type === 'roca');
if (rocas.length) check('a roça fica no campo', rocas.every((b) => zonaDe(b) === 'cam'), rocas.map(zonaDe).join(','));
check('a mata pintada ficou vazia', !S.buildings.some((b) => U.cat(b.type) !== 'esp' && zonaDe(b) === 'livre'));
// folga: duas obras (fora do quintal) nunca se encostam
let cola = 0;
const grandes = S.buildings.filter((b) => U.cat(b.type) !== 'quintal' && U.cat(b.type) !== 'cam' && U.cat(b.type) !== 'esp');
for (const a of grandes) for (const b of grandes) if (a.id < b.id && a.x <= b.x + b.w && b.x <= a.x + a.w && a.y <= b.y + b.h && b.y <= a.y + a.h) cola++;
check('as obras não se encostam (há chão entre elas)', cola === 0, cola + ' pares');
// as ruas: a fila andou e há rua aberta nas linhas do plano
const w = S.world;
let ruaPlano = 0, ruaJob = 0;
for (let i = 0; i < w.W * w.H; i++) { const x = i % w.W, y = (i / w.W) | 0; if (!U.naLinha(S, x, y)) continue; if (w.road[i] >= 2) ruaPlano++; if (w.roadJob[i]) ruaJob++; }
check('o povo abre as ruas do plano', ruaPlano >= 10, ruaPlano + ' passos abertos, ' + ruaJob + ' marcados, ' + u.fila.length + ' na fila');
check('ninguém passou fome por causa das ruas', S.people.filter((p) => p.alive).length >= 22, S.people.filter((p) => p.alive).length + ' vivos');
// procura de cada zona
const r = U.resumo(S);
check('resumo da cidade', r.n.res >= 1 && typeof r.dem.res === 'number', JSON.stringify(r.n) + ' procura ' + JSON.stringify(r.dem));
// rua do plano barra a obra do jogador; a mina (especial) não
let lx = -1, ly = -1;
for (let y = u.oy - 7; y < u.oy + 14 && lx < 0; y++) for (let x = u.ox - 9; x < u.ox + 18; x++) if (U.ehRua(S, x, y) && !U.naLinha(S, x + 1, y) && w.bgrid[y * w.W + x] < 0 && !w.road[y * w.W + x] && !G.IS_WATER[w.tile[y * w.W + x]] && !G.IS_WATER[w.tile[y * w.W + x + 1]] && !G.IS_WATER[w.tile[(y + 1) * w.W + x]] && !G.IS_WATER[w.tile[(y + 1) * w.W + x + 1]]) { lx = x; ly = y; break; }
if (lx >= 0) check('a casa não vai em cima da rua do plano', Sim.canPlace(S, 'barraca', lx, ly) !== '', Sim.canPlace(S, 'barraca', lx, ly));
// onde iriam as obras de outras zonas
for (const [t, zs] of [['roca', ['cam', null]], ['marcenaria', ['tra', null]], ['escola', ['civ', 'praca', null]], ['templo', ['civ', 'praca', null]], ['fogueira', ['res', 'praca', 'civ', 'tra']]]) {
  const at = U.lugar(S, t, null);
  if (!at) { check(t + ': tem lote no plano', false); continue; }
  const z = u.z[at.bx + ',' + at.by] || null, anel = Math.max(Math.abs(at.bx), Math.abs(at.by));
  check(t + ' vai para a quadra certa, sem ir longe demais', zs.indexOf(z) >= 0 && anel <= 3 && !U.naLinha(S, at.x, at.y), 'quadra ' + at.bx + ',' + at.by + ' (' + (z || 'sem zona') + ')');
}
// save e volta
{
  const d = JSON.parse(JSON.stringify(G.Save.serialize(S)));
  const S2 = G.Save.deserialize(d);
  check('o save guarda o plano', S2.urbe && S2.urbe.ox === u.ox && S2.urbe.z['0,0'] === 'praca' && Object.keys(S2.urbe.z).length === Object.keys(u.z).length);
}
// 0.53: o valor do chão, os serviços e os marcos
{
  const v0 = U.valor(S, 0, 1), vs = [];
  for (let by = -3; by <= 3; by++) for (let bx = -3; bx <= 3; bx++) vs.push(U.valor(S, bx, by));
  check('o valor do chão fica entre 0 e 100, com nível 1 a 3', vs.every((v) => v.v >= 0 && v.v <= 100 && v.nivel >= 1 && v.nivel <= 3), vs.map((v) => v.v).join(' '));
  check('o valor explica o porquê', v0.it.length > 0 && v0.it.every((x) => typeof x[0] === 'string' && typeof x[1] === 'number'), JSON.stringify(v0.it));
  const fogos = U.servicos(S).filter((s) => s.t === 'fogueira');
  check('a lista de serviços traz o fogo do bairro com o alcance', fogos.length > 0 && fogos[0].r === U.fogoLonge(S), fogos.length);
  // a quadra perto do fogo vale mais que a mesma quadra sem ele
  const perto = U.valor(S, 0, 1).v, longe = U.valor(S, 6, 6).v;
  check('perto do centro e dos serviços vale mais que longe', perto > longe, perto + ' > ' + longe);
  const m = U.marco(S);
  check('o marco da vila anda com a gente e as quadras', m.i >= 1 && m.quadras >= 2, m.nome + ' · ' + m.gente + ' pessoas, ' + m.quadras + ' quadras');
  const d = JSON.parse(JSON.stringify(G.Save.serialize(S))), S2 = G.Save.deserialize(d);
  check('o save guarda o marco', (S2.urbe.marco || 0) === (u.marco || 0), u.marco);
  check('a crônica conta o marco', S.chron.some((c) => /virou (uma|um) /.test(c.text)));
}
// o plano desligado: volta o jeito antigo
u.on = 0;
check('com o plano desligado, o lugar é o antigo', U.lugar(S, 'barraca', null) === null);
u.on = 1;
console.log('\n' + ok + ' ok, ' + bad + ' falha(s)');
if (bad) process.exitCode = 1;
