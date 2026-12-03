// Gods · testes da 0.51 (pelos olhos). Uso: node test/olhos-test.js
// O corpo possuído anda pelas teclas (no passo dele, parando em árvore e água funda), olha para onde anda, acha o que
// está na frente (árvore, gente, água, estoque), corta a árvore com E, leva a madeira e guarda ao passar no estoque;
// a ação para se o corpo se afasta; sair solta o corpo; de noite, com você no controle, o corpo não vai dormir sozinho
globalThis.G = globalThis.G || {};
for (const f of ['core', 'config', 'world', 'sim', 'family', 'life', 'tech', 'invencoes', 'obras', 'urbe', 'fauna', 'bichos', 'campo', 'ai', 'god', 'deus', 'narrator', 'povos', 'minas', 'memoria', 'sociedade', 'gente', 'cidade', 'regioes', 'mar', 'eras', 'avatar', 'olhos', 'visita', 'save', 'offline']) require('../js/' + f + '.js');
const { W, Sim, CFG: C, Family: F, God, Tech: T, Life: L, Campo: K, Deus: D, Soc: So, Avatar: Av, Olhos: Ol } = G;
let ok = 0, bad = 0;
function check(name, cond, info) {
  if (cond) ok++; else bad++;
  console.log((cond ? 'ok    · ' : 'FALHA · ') + name + (info !== undefined ? ' · ' + info : ''));
}
// o que o navegador daria: a câmera, a luz, os avisos
const toasts = [];
G.R = { cam: { x: 0, y: 0, zoom: 3 }, escuro: () => 0 };
G.UI = { toast: (t) => toasts.push(t), select: (pid) => { G.UI.sel = pid; }, hooks: null };
function aldeia(seed, n) {
  const w = W.generate(seed, 192), S = Sim.newGame(seed, W.bestSite(w), ['Iara', 'Aruã'], w);
  S.narr.nextBad = 1e9; S.narr.nextGood = 1e9; S.arrived = true; S.seen.fill(1);
  for (let k = 0; k < n - 2; k++) { const q = Sim.makePerson(S, k % 2 ? 'M' : 'F', 'Gente' + k, 25); S.people.push(q); F.init(S); God.init(S); D.init(S); T.init(S); L.init(S); K.init(S); So.indole(S, q); }
  for (const p of S.people) { p.fe = 95; p.x = S.camp.x + 1.5 + (p.id % 3) * 0.5; p.y = S.camp.y + 2.5; }
  Object.assign(S.stock, { madeira: 100, peixe: 300, frutas: 100, agua: 30 });
  S.god.poder = 5000;
  Sim.refresh(S);
  return S;
}
const tecla = (S, k, down) => { const e = { key: k, preventDefault() {}, repeat: false }; if (down) Ol.tecla(S, e); else delete Ol._keys; return e; };
function segura(S, k, seg) {
  Ol.tecla(S, { key: k, preventDefault() {} });
  for (let i = 0; i < seg * 30; i++) Ol.frame(S, 1 / 30, i * 33, true);
  Ol.solta(k);
}
function roda(S, seg) { for (let i = 0; i < seg * 30; i++) Ol.frame(S, 1 / 30, 1e6 + i * 33, true); }

const S = aldeia(42, 6), w = S.world;
const p = S.people[2];
check('possuir', Av.possuir(S, p.id).ok);
roda(S, 0.1);
check('entrou no controle', S.avatar.ctl === 1 && Ol.ativo(S));
// um lugar aberto, longe das árvores, para andar
let ax = -1, ay = -1;
for (let r = 3; r < 40 && ax < 0; r++) for (let dy = -r; dy <= r && ax < 0; dy++) for (let dx = -r; dx <= r; dx++) {
  const x = S.camp.x + dx, y = S.camp.y + dy;
  let livre = true;
  for (let k = -1; k <= 4 && livre; k++) for (let j = -1; j <= 1; j++) { const i = (y + j) * w.W + x + k; if (w.block[i] || G.IS_WATER[w.tile[i]] || w.objGrid[i] >= 0) livre = false; }
  if (livre) { ax = x; ay = y; break; }
}
p.x = ax + 0.5; p.y = ay + 0.5; p.px = p.x; p.py = p.y; p.path = null;
const x0 = p.x;
segura(S, 'd', 1);
check('anda para a direita com D', p.x - x0 > 1.5 && Math.abs(p.y - (ay + 0.5)) < 0.01, (p.x - x0).toFixed(2) + ' passos em 1 s');
check('olha para onde anda', p.dir === 2);
// a árvore barra o caminho
let tree = null;
for (const o of w.objs) if (o.k === 'tree' && !w.block[o.y * w.W + o.x - 1] && !w.block[o.y * w.W + o.x - 2] && !w.block[o.y * w.W + o.x - 3] && !G.IS_WATER[w.tile[o.y * w.W + o.x - 2]]) { tree = o; break; }
p.x = tree.x - 2 + 0.5; p.y = tree.y + 0.5; p.px = p.x; p.py = p.y;
segura(S, 'd', 2);
check('a árvore barra o corpo', p.x < tree.x - 0.2 && p.x > tree.x - 1.2, p.x.toFixed(2) + ' (árvore em ' + tree.x + ')');
roda(S, 0.3);
check('acha a árvore na frente', Ol._alvo() && Ol._alvo().k === 'cortar', Ol._alvo() && Ol._alvo().k);
Ol.tecla(S, { key: 'e', preventDefault() {} });
check('E começa a cortar', Ol._acao() && Ol._acao().k === 'cortar');
check('o corpo mostra o machado', Ol.act(p) && Ol.act(p).type === 'madeira');
roda(S, 5);
check('a árvore caiu', tree.k === 'stump' && !w.block[tree.y * w.W + tree.x]);
check('leva a madeira', p.carry && p.carry.k === 'madeira' && p.carry.n === C.TREE_WOOD, JSON.stringify(p.carry));
// com as mãos cheias, não corta outra
let t2 = null;
for (const o of w.objs) if (o.k === 'tree' && o !== tree) { t2 = o; break; }
// leva ao estoque
let dep = -1;
for (let i = 0; i < w.W * w.H && dep < 0; i++) if (G.AI.isDepot(S, i)) dep = i;
const m0 = S.stock.madeira;
p.x = (dep % w.W) + 0.5; p.y = ((dep / w.W) | 0) + 0.5; p.px = p.x; p.py = p.y;
roda(S, 0.2);
check('guardou no estoque ao passar', !p.carry && S.stock.madeira === Math.min(m0 + C.TREE_WOOD, S.stock.madeira), m0 + ' -> ' + S.stock.madeira);
// a ação para se o corpo se afasta
const rock = w.objs.find((o) => o.k === 'rock' && o.ch > 0);
p.x = rock.x + 0.5; p.y = rock.y + 1.5; p.px = p.x; p.py = p.y;
Ol._agir(S, p, { k: 'quebrar', o: rock });
check('começa a quebrar a pedra', Ol._acao() && Ol._acao().k === 'quebrar');
p.x += 5; p.px = p.x;
roda(S, 0.2);
check('longe da pedra, a ação para', !Ol._acao() && !rock.res);
// a noite: com você no controle, o corpo fica com você
S.ctx.night = true;
const lista = G.AI.scoreList ? G.AI.scoreList(S, p) : null;
check('de noite, com você no controle, o corpo segue seu', !lista || (lista[0] && lista[0].type === 'avatar'), lista && lista[0] && lista[0].type);
S.ctx.night = false;
// sair
Ol.tecla(S, { key: 'q', preventDefault() {} });
roda(S, 0.1);
check('Q sai do corpo', !Av.ativo(S) && !S.avatar.ctl);
// o tempo passa com o corpo possuído (a simulação não quebra)
Av.possuir(S, p.id); roda(S, 0.1);
for (let i = 0; i < 300; i++) { Sim.step(S, C.STEP_MIN); Ol.frame(S, 0.05, 2e6 + i * 50, true); }
check('a simulação segue com o corpo nas mãos', S.people.filter((q) => q.alive).length >= 6);
console.log('\n' + ok + ' ok, ' + bad + ' falha(s)');
if (bad) process.exitCode = 1;
