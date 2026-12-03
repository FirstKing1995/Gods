/* Gods · Urbe (0.52): o plano da cidade. A vila cresce numa malha de quadras (8 × 6 de chão por dentro, com uma
   rua de terra em volta), cada quadra com uma vocação: moradia, trabalho, serviços, campo, praça ou mata. O povo põe
   cada obra num lote da quadra certa (as casas viradas para a rua, o quintal no meio, a oficina para fora das casas,
   a roça na borda), abre as ruas da quadra que ganhou obra e, com pedra sobrando, calça as ruas do centro.
   O jogador pinta as zonas e liga ou desliga o plano. Sem DOM, sem sorteio (não gasta S.rng). */
(function (G) {
  'use strict';
  const C = G.CFG;
  const U = G.Urbe = {};
  const Sim = () => G.Sim;
  const PX = 9, PY = 7;          // passo da malha: 8 × 6 de chão + 1 de rua
  const IW = PX - 1, IH = PY - 1;
  const RMAX = 12;               // até onde o povo procura lote (em quadras)
  U.PX = PX; U.PY = PY;

  // ---------- as zonas ----------
  U.ZONAS = {
    res: { nome: 'Moradia', cor: '120,220,90', desc: 'Casas viradas para a rua, quintal no meio' },
    civ: { nome: 'Serviços', cor: '70,150,235', desc: 'Armazém, escola, templo, mercado: perto do centro' },
    tra: { nome: 'Trabalho', cor: '245,160,40', desc: 'Oficinas e fábricas, longe das casas' },
    cam: { nome: 'Campo', cor: '235,215,70', desc: 'Roças e currais, na borda' },
    praca: { nome: 'Praça', cor: '232,220,180', desc: 'O centro, o fogo e a estátua' },
    livre: { nome: 'Mata', cor: '20,80,40', desc: 'Ninguém constrói: fica a mata' }
  };
  const ESPECIAL = ['mina', 'porto', 'galeao', 'barco', 'navio', 'canoa', 'ponte', 'aqueduto', 'muralha', 'cemiterio', 'torre', 'torremagia'];
  const QUINTAL = ['fogueira', 'moquem', 'jirau'];
  const CAMPO = ['roca', 'curral'];
  const TRAB = ['marcenaria', 'tecelagem', 'forno', 'ferraria', 'moinho', 'fabrica', 'usina', 'garagem', 'robotica', 'foguete', 'arsenal', 'estacao', 'bonde', 'centrodados'];
  U.cat = function (t) {
    if (!C.BUILD[t] || ESPECIAL.indexOf(t) >= 0) return 'esp';
    if (C.BUILD[t].env || C.BUILD[t].ponte) return 'esp';
    if (QUINTAL.indexOf(t) >= 0) return 'quintal';
    if (CAMPO.indexOf(t) >= 0) return 'cam';
    if (TRAB.indexOf(t) >= 0) return 'tra';
    if (t === 'estatua') return 'praca';
    if (C.BUILD[t].cap) return 'res';
    return 'civ';
  };
  // a quadra aceita a obra? (sem zona: aceita o que vier, menos o quintal, que só vai onde já há vida)
  function aceita(z, cat) {
    if (cat === 'quintal') return z === 'res' || z === 'praca' || z === 'civ' || z === 'tra';
    if (!z) return true;
    if (z === 'livre') return false;
    if (z === 'praca') return cat === 'praca' || cat === 'civ';
    if (z === 'res' && cat === 'civ') return true;   // o serviço de esquina: armazém, escola e mercado também entram no bairro
    return z === cat;
  }

  // ---------- estado ----------
  function init(S) {
    if (S.urbe && S.urbe.v) return S.urbe;
    const u = S.urbe = Object.assign({ v: 1, on: 1, ruas: 1, z: {}, fila: [], calca: 1 }, S.urbe || {});
    if (u.ox === undefined) { u.ox = S.camp.x - 4; u.oy = S.camp.y - 3; }
    if (!u.z['0,0']) u.z['0,0'] = 'praca';
    // mundo antigo: cada quadra fica com a vocação do que já tem
    const conta = {};
    for (const b of S.buildings) {
      const c = U.cat(b.type);
      if (c === 'esp' || c === 'quintal') continue;
      const k = chave(u, b.x + b.w / 2, b.y + b.h / 2);
      (conta[k] || (conta[k] = {}))[c] = (conta[k][c] || 0) + 1;
    }
    for (const k in conta) if (!u.z[k]) { const c = conta[k]; u.z[k] = Object.keys(c).sort((a, b) => c[b] - c[a])[0]; }
    // e as ruas delas entram na fila (onde já há obra, a rua dá a volta)
    if (S.world && S.world.road) for (const k in conta) { const [bx, by] = k.split(',').map(Number); filaQuadra(S, bx, by); }
    return u;
  }
  U.init = init;
  U.ativo = (S) => !!(S.urbe ? S.urbe.on : 1);
  // com o plano, as casas ficam mais espaçadas e as ruas encurtam o passo: o fogo do bairro serve uma quadra e meia
  U.FOGO_LONGE = 15;
  U.fogoLonge = (S) => (S.urbe && S.urbe.on ? U.FOGO_LONGE : C.SOC_FOGO_LONGE);
  // a quadra de um ponto do mapa
  const bxOf = (u, x) => Math.floor((x - u.ox) / PX), byOf = (u, y) => Math.floor((y - u.oy) / PY);
  function chave(u, x, y) { return bxOf(u, x) + ',' + byOf(u, y); }
  U.quadra = function (S, x, y) { const u = init(S); return { bx: bxOf(u, x), by: byOf(u, y), z: u.z[bxOf(u, x) + ',' + byOf(u, y)] || null }; };
  // o canto de dentro da quadra (o primeiro chão depois da rua)
  U.dentro = (S, bx, by) => { const u = init(S); return { x: u.ox + bx * PX + 1, y: u.oy + by * PY + 1 }; };
  // o passo é rua do plano? (na linha da malha)
  U.naLinha = function (S, x, y) { const u = S.urbe; if (!u) return false; return (((x - u.ox) % PX) + PX) % PX === 0 || (((y - u.oy) % PY) + PY) % PY === 0; };
  // rua do plano numa parte que já é cidade (encosta numa quadra com zona que não é mata)
  U.ehRua = function (S, x, y) {
    const u = S.urbe;
    if (!u || !u.on || !U.naLinha(S, x, y)) return false;
    const vx = (((x - u.ox) % PX) + PX) % PX === 0, vy = (((y - u.oy) % PY) + PY) % PY === 0;
    const bx = bxOf(u, x), by = byOf(u, y);
    const viz = [[bx, by]];
    if (vx) viz.push([bx - 1, by]);
    if (vy) viz.push([bx, by - 1]);
    if (vx && vy) viz.push([bx - 1, by - 1]);
    for (const [a, b] of viz) { const z = u.z[a + ',' + b]; if (z && z !== 'livre') return true; }
    return false;
  };

  // ---------- os lotes de cada tamanho dentro das 8 × 6 ----------
  const LOTES = {};
  function espalha(n, livre) {
    if (n <= 1) return [Math.floor(livre / 2)];
    const out = [];
    for (let k = 0; k < n; k++) out.push(Math.round((k * livre) / (n - 1)));
    return out;
  }
  U.lotes = function (t) {
    if (LOTES[t]) return LOTES[t];
    const d = C.BUILD[t], cat = U.cat(t), out = [];
    if (!d) return (LOTES[t] = out);
    if (cat === 'quintal') {
      // no quintal (a faixa do meio): primeiro nos vãos entre as casas, depois no resto
      const pref = [3, 4, 0, 7, 2, 5];
      for (const x of pref) if (x + d.w <= IW) out.push([x, 2]);
      for (const x of pref) if (x + d.w <= IW) out.push([x, 3]);
    } else if (cat === 'res' && d.w === 2 && d.h === 2) {
      // quatro casas por quadra, com folga de dois passos entre elas e o quintal no meio
      out.push([1, 0], [5, 0], [1, 4], [5, 4]);
    } else if (cat === 'cam' && d.w === 3 && d.h === 3) {
      // duas roças coladas no meio da quadra: a cerca de uma serve à outra e não cai na rua
      out.push([1, 1], [4, 1]);
    } else {
      const nx = Math.max(1, Math.floor((IW + 1) / (d.w + 1))), ny = Math.max(1, Math.floor((IH + 1) / (d.h + 1)));
      if (d.w > IW || d.h > IH) return (LOTES[t] = out);
      for (const v of espalha(ny, IH - d.h)) for (const x of espalha(nx, IW - d.w)) out.push([x, v]);
    }
    return (LOTES[t] = out);
  };

  // ---------- o lote serve? (as árvores do lote o povo derruba ao marcar) ----------
  const MAX_ARV = 4;
  function arvoresDoLote(S, t, x, y) {
    const Sm = Sim(), why = Sm.canPlace(S, t, x, y);
    if (!why) return [];
    if (why !== 'Tem uma árvore no caminho') return null;
    const d = C.BUILD[t], w = S.world, T = G.T, arv = [];
    for (let dy = 0; dy < d.h; dy++) for (let dx = 0; dx < d.w; dx++) {
      const tx = x + dx, ty = y + dy;
      if (tx < 1 || ty < 1 || tx >= w.W - 1 || ty >= w.H - 1) return null;
      const i = ty * w.W + tx;
      if (S.seen && !S.seen[i]) return null;
      if (G.IS_WATER[w.tile[i]]) return null;
      if (d.soil && (w.tile[i] === T.SAND || w.tile[i] === T.MOUNTAIN)) return null;
      if (w.bgrid[i] >= 0 || Sm.isCamp(S, i)) return null;
      const o = G.W.objAt(w, i);
      if (o && o.k === 'tree') arv.push(o);
      else if (o && o.k !== 'stump' && o.k !== 'bush') return null;
    }
    return arv.length <= MAX_ARV ? arv : null;
  }
  U.serve = (S, t, x, y) => !!arvoresDoLote(S, t, x, y);
  // derruba as árvores do lote (a madeira vai para o estoque) para a obra poder ser marcada
  function derruba(S, o) {
    o.k = 'stump'; o.regrow = 0;
    G.W.refreshBlock(S.world, o.y * S.world.W + o.x);
    S.stock.madeira = (S.stock.madeira || 0) + C.TREE_WOOD;
    S.urbe.cortes = (S.urbe.cortes || 0) + 1;
  }
  U.prepara = function (S, t, x, y) {
    if (!S.urbe) return false;
    const arv = arvoresDoLote(S, t, x, y);
    if (!arv) return false;
    for (const o of arv) derruba(S, o);
    return true;
  };

  // ---------- onde o povo põe a obra nova ----------
  const viz4 = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  function nota(S, u, bx, by, cat, perto) {
    const z = u.z[bx + ',' + by], ring = Math.max(Math.abs(bx), Math.abs(by));
    let s = ring * 3 + (Math.abs(bx) + Math.abs(by)) * 0.15;
    if (cat === 'res' && ring === 0) s += 8;
    if (cat === 'tra' || cat === 'cam') s += Math.max(0, 2 - ring) * 4;   // na borda, sem ir longe demais (a comida e o trabalho andam a pé)
    if (z === cat) s -= 6;   // enche a quadra que já tem essa vocação antes de abrir outra
    if (z === 'res' && cat === 'civ') s += 4;
    if (cat === 'res' && U.valor) s -= U.valor(S, bx, by).v / 12;   // 0.53: o povo prefere morar no chão de mais valor
    for (const [dx, dy] of viz4) {
      const n = u.z[(bx + dx) + ',' + (by + dy)];
      if (!n) continue;
      if (n === cat) s -= 1.5;
      if ((cat === 'tra' || cat === 'cam') && n === 'res') s += 2.5;   // oficina e curral longe das casas
      if (cat === 'res' && (n === 'tra' || n === 'cam')) s += 2.5;
    }
    if (perto) {
      const cx = u.ox + bx * PX + PX / 2, cy = u.oy + by * PY + PY / 2;
      s += Math.hypot(cx - perto.x - perto.w / 2, cy - perto.y - perto.h / 2) / (cat === 'quintal' ? 1 : 2);
    }
    return s;
  }
  U.lugar = function (S, t, perto) {
    const cat = U.cat(t);
    if (cat === 'esp' || (S.urbe && !S.urbe.on)) return null;
    const u = init(S), lotes = U.lotes(t);
    if (!lotes.length) return null;
    const fogo = t === 'fogueira' && perto ? U.fogoLonge(S) - 1 : 0;
    if (!perto && (cat === 'civ' || cat === 'praca')) perto = { x: S.camp.x, y: S.camp.y, w: 2, h: 2 };   // o serviço fica perto do centro de hoje
    const cands = [];
    for (let r = 0; r <= RMAX; r++) for (let by = -r; by <= r; by++) for (let bx = -r; bx <= r; bx++) {
      if (Math.max(Math.abs(bx), Math.abs(by)) !== r) continue;
      if (!aceita(u.z[bx + ',' + by], cat)) continue;
      cands.push({ bx, by, s: nota(S, u, bx, by, cat, perto) });
    }
    cands.sort((a, b) => a.s - b.s || a.by - b.by || a.bx - b.bx);
    // o lote limpo ganha do lote com árvore se a quadra dele não for muito pior (derrubar é o último recurso)
    let reserva = null;
    for (const c of cands) {
      if (reserva && c.s > reserva.s + 6) break;
      const o = U.dentro(S, c.bx, c.by);
      // na quadra, o lote do lado de quem pediu (o serviço do lado do centro, não no fundo da quadra)
      const ord = perto && cat !== 'quintal' ? lotes.slice().sort((a, b) => Math.hypot(o.x + a[0] - perto.x, o.y + a[1] - perto.y) - Math.hypot(o.x + b[0] - perto.x, o.y + b[1] - perto.y)) : lotes;
      for (const [lx, ly] of ord) {
        const x = o.x + lx, y = o.y + ly;
        if (fogo && Math.hypot(x - perto.x, y - perto.y) > fogo) continue;
        const arv = arvoresDoLote(S, t, x, y);
        if (!arv) continue;
        if (!arv.length) return { x, y, bx: c.bx, by: c.by, urbe: 1 };
        if (!reserva) reserva = { x, y, bx: c.bx, by: c.by, urbe: 1, s: c.s };
      }
    }
    if (reserva) delete reserva.s;
    return reserva;
  };

  // o jogador posicionando: o lote livre mais perto do cursor (até 3 passos), na quadra que aceita a obra
  U.encaixe = function (S, t, x, y) {
    if (!S.urbe || !S.urbe.on || U.cat(t) === 'esp') return null;
    const u = S.urbe, d = C.BUILD[t], L0 = U.lotes(t), cat = U.cat(t);
    if (!d || !L0.length) return null;
    const bx = bxOf(u, x + d.w / 2), by = byOf(u, y + d.h / 2);
    let best = null, bd = 3.01;
    for (let j = by - 1; j <= by + 1; j++) for (let i = bx - 1; i <= bx + 1; i++) {
      if (!aceita(u.z[i + ',' + j], cat) && !(cat === 'quintal' && !u.z[i + ',' + j])) continue;
      const o = U.dentro(S, i, j);
      for (const [lx, ly] of L0) {
        const px = o.x + lx, py = o.y + ly, dd = Math.hypot(px - x, py - y);
        if (dd < bd && !Sim().canPlace(S, t, px, py)) { bd = dd; best = { x: px, y: py }; }
      }
    }
    return best;
  };

  // ---------- a obra marcada: a quadra ganha vocação e as ruas dela entram na fila ----------
  U.marcou = function (S, b) {
    if (!S.urbe || !S.urbe.on) return;
    const u = S.urbe, cat = U.cat(b.type);
    if (cat === 'esp') return;
    const bx = bxOf(u, b.x + b.w / 2), by = byOf(u, b.y + b.h / 2), k = bx + ',' + by;
    if (!u.z[k] && cat !== 'quintal') u.z[k] = cat;
    if (u.z[k] === 'livre') return;
    filaQuadra(S, bx, by);
  };
  function filaQuadra(S, bx, by) {
    const u = S.urbe, w = S.world;
    u.feitas = u.feitas || {};
    const k = bx + ',' + by;
    if (u.feitas[k]) return;
    u.feitas[k] = 1;
    const X0 = u.ox + bx * PX, Y0 = u.oy + by * PY, add = (x, y) => { if (x > 0 && y > 0 && x < w.W - 1 && y < w.H - 1) u.fila.push(y * w.W + x); };
    for (let d = 0; d <= PX; d++) { add(X0 + d, Y0); add(X0 + d, Y0 + PY); }
    for (let d = 1; d < PY; d++) { add(X0, Y0 + d); add(X0 + PX, Y0 + d); }
    // a quadra longe do centro: a rua que liga (pela linha da quadra até a coluna do centro, e por ela até o centro)
    if (Math.abs(bx) > 1 || Math.abs(by) > 1) {
      const cx = u.ox + (bx > 0 ? PX : 0), cy = u.oy + (by > 0 ? PY : 0);
      const yy = Y0 + (by > 0 ? 0 : PY), xx = X0 + (bx > 0 ? 0 : PX);
      for (let x = Math.min(xx, cx); x <= Math.max(xx, cx); x++) add(x, yy);
      for (let y = Math.min(yy, cy); y <= Math.max(yy, cy); y++) add(cx, y);
    }
  }
  U.filaQuadra = (S, bx, by) => { init(S); filaQuadra(S, bx, by); };
  // a rua daquele passo pode ser aberta? (a árvore o povo derruba; pedra, obra, água e túmulo ficam)
  function ruaPode(S, i) {
    const w = S.world;
    if (w.road[i] >= 2 || w.roadJob[i]) return 0;
    if (S.seen && !S.seen[i]) return -1;   // ainda na névoa: espera
    if (G.IS_WATER[w.tile[i]] || w.bgrid[i] >= 0 || Sim().isCamp(S, i)) return 0;
    if (w.fence && (w.fence[i] || (w.fenceJob && w.fenceJob[i]))) return 0;
    const o = G.W.objAt(w, i);
    if (o && (o.k === 'rock' || o.k === 'grave')) return 0;
    return 1;
  }
  const NA_FILA = 10;   // no máximo tantos passos de rua do plano esperando o povo
  U.daily = function (S) {
    if (!S.world || !S.world.road || !G.Obras || !S.obras) return;
    const u = init(S);
    if (u.on) checaMarco(S);   // 0.53: os marcos da cidade
    if (!u.on || !u.ruas) return;
    if (S.soc && S.soc.modo === 'eu') return;   // em 'Só eu marco', o povo não abre rua por conta própria
    const w = S.world, O = G.Obras;
    // dia resumido (jogo fechado, salto de séculos): as ruas da fila ficam prontas
    if (S.resumido) {
      let n = 0;
      while (u.fila.length && n < 80) {
        const i = u.fila.shift(), ok = ruaPode(S, i);
        if (ok < 0) { u.fila.push(i); n++; continue; }
        if (!ok) continue;
        const o = G.W.objAt(w, i);
        if (o && o.k === 'tree') derruba(S, o);
        if (o) G.W.removeObj(w, o);
        O.setRoad(S, i, 2); n++;
      }
      return;
    }
    if (S.ctx && S.ctx.foodDays !== undefined && S.ctx.foodDays < 3) return;   // com fome, rua espera
    let pend = S.obras.jobs.length, olhou = 0;
    while (u.fila.length && pend < NA_FILA && olhou < 200) {
      olhou++;
      const i = u.fila.shift(), ok = ruaPode(S, i);
      if (ok < 0) { u.fila.push(i); continue; }
      if (!ok) continue;
      const o = G.W.objAt(w, i);
      if (o && o.k === 'tree') derruba(S, o);
      if (O.markRoad(S, i, 2)) { pend++; u.abertas = (u.abertas || 0) + 1; }
    }
    // com pedra sobrando, da Idade Média em diante, o povo calça as ruas do centro
    if (u.calca && !u.fila.length && pend < 4 && (S.stock.pedra || 0) > 120 && S.eras && (S.eras.idade || 0) >= 1) calca(S, u, 6);
  };
  // a avenida: a cada três quadras, a linha da malha que separa os bairros (é a primeira a ganhar pedra)
  U.avenida = function (S, x, y) {
    const u = S.urbe;
    if (!u) return false;
    const vx = (((x - u.ox) % PX) + PX) % PX === 0 && ((((x - u.ox) / PX) % 3) + 3) % 3 === 0;
    const vy = (((y - u.oy) % PY) + PY) % PY === 0 && ((((y - u.oy) / PY) % 3) + 3) % 3 === 0;
    return vx || vy;
  };
  function calca(S, u, n) {
    const w = S.world, O = G.Obras;
    // primeiro as avenidas das quadras já abertas, depois as ruas do centro
    for (const passo of [0, 1]) for (const k in u.feitas || {}) {
      if (n <= 0) return;
      const [bx, by] = k.split(',').map(Number);
      if (passo === 1 && Math.max(Math.abs(bx), Math.abs(by)) > 1) continue;
      const X0 = u.ox + bx * PX, Y0 = u.oy + by * PY;
      for (let d = 0; d <= PX && n > 0; d++) for (let e = 0; e <= PY && n > 0; e++) {
        if (d !== 0 && d !== PX && e !== 0 && e !== PY) continue;
        const x = X0 + d, y = Y0 + e;
        if (x < 1 || y < 1 || x >= w.W - 1 || y >= w.H - 1) continue;
        if (passo === 0 && !U.avenida(S, x, y)) continue;
        const i = y * w.W + x;
        if (w.road[i] === 2 && !w.roadJob[i] && O.markRoad(S, i, 3)) n--;
      }
    }
  }

  // ---------- o jogador pinta as zonas ----------
  // z: uma das U.ZONAS, ou null para devolver a quadra ao povo (automático)
  U.pinta = function (S, x, y, z) {
    const u = init(S), bx = bxOf(u, x), by = byOf(u, y), k = bx + ',' + by;
    if (bx === 0 && by === 0) return { ok: false, why: 'Essa é a praça do centro' };
    const tem = S.buildings.filter((b) => U.cat(b.type) !== 'esp' && U.cat(b.type) !== 'quintal' && bxOf(u, b.x + b.w / 2) === bx && byOf(u, b.y + b.h / 2) === by);
    if (z && z !== 'livre' && tem.some((b) => U.cat(b.type) !== z && !(z === 'civ' && U.cat(b.type) === 'praca'))) {
      // pode pintar, mas avisa: o que já está de pé fica
      u.z[k] = z;
      return { ok: true, bx, by, aviso: 'O que já está de pé na quadra fica; as obras novas seguem a zona' };
    }
    if (z === 'livre' && tem.length) return { ok: false, why: 'Já tem obra nessa quadra: não dá para deixar só mata' };
    if (!z) { if (tem.length) return { ok: false, why: 'A quadra já tem obra: fica com a vocação dela' }; delete u.z[k]; return { ok: true, bx, by }; }
    u.z[k] = z;
    // zona de gente pintada pelo jogador: as ruas dela entram na fila (o povo vai abrindo)
    if (z !== 'livre') filaQuadra(S, bx, by);
    return { ok: true, bx, by };
  };

  // ---------- o retrato da cidade (para o painel) ----------
  U.resumo = function (S) {
    const u = init(S), n = { res: 0, civ: 0, tra: 0, cam: 0, praca: 0, livre: 0 };
    for (const k in u.z) n[u.z[k]] = (n[u.z[k]] || 0) + 1;
    const Sm = Sim(), casas = S.buildings.filter((b) => Sm.def(b).cap), vivos = S.people.filter((p) => p.alive && !p.fora).length;
    const camas = casas.reduce((a, b) => a + (b.built ? Sm.def(b).cap : 0), 0);
    const So = G.Soc;
    // procura, de 0 a 1, como nos jogos de cidade: o que o povo está pedindo agora
    const dem = {
      res: Math.max(0, Math.min(1, (vivos - camas + 3) / 8)),
      cam: So && So.precisaRoca && So.precisaRoca(S) ? 0.9 : S.ctx && S.ctx.foodDays < 6 ? 0.5 : 0.1,
      civ: G.Cidade && S.cidade && G.Cidade.faltas ? Math.min(1, G.Cidade.faltas(S).length * 0.4) : 0.1,
      tra: 0.1
    };
    if (G.Tech) for (const t of TRAB) if (G.Tech.buildOpen(S, t) && !S.buildings.some((b) => b.type === t)) { dem.tra = Math.min(1, dem.tra + 0.3); }
    let ruas = 0, plano = 0;
    const w = S.world;
    if (w.road) for (const k in u.feitas || {}) {
      const [bx, by] = k.split(',').map(Number), X0 = u.ox + bx * PX, Y0 = u.oy + by * PY;
      for (let d = 0; d < PX; d++) for (const y of [Y0, Y0 + PY]) { const x = X0 + d; if (x > 0 && y > 0 && x < w.W && y < w.H) { plano++; if (w.road[y * w.W + x] >= 2) ruas++; } }
    }
    return { n, dem, casas: casas.length, vivos, camas, ruas, plano, fila: u.fila.length };
  };

  // ---------- 0.53: o valor do chão de cada quadra ----------
  // Como nos jogos de construir cidades, cada quadra tem um valor (0 a 100) que diz o quanto é bom morar ali: água
  // perto, o fogo do bairro, os serviços ao alcance, a rua aberta e calçada, a mata ao lado somam; a oficina, o curral e
  // o cemitério do lado tiram. O valor vira o nível da quadra (1 a 3 estrelas). O povo escolhe a quadra de morar pelo
  // valor e melhora primeiro as casas das quadras melhores. Tudo à vista: a camada "Valor do chão" e o porquê de cada
  // quadra no painel da Cidade
  const SERV = {
    fogueira: { r: 0, v: 10, nome: 'fogo do bairro' }, armazem: { r: 18, v: 6, nome: 'armazém' }, mercado: { r: 24, v: 12, nome: 'mercado' },
    templo: { r: 24, v: 12, nome: 'templo' }, escola: { r: 22, v: 10, nome: 'escola' }, biblioteca: { r: 22, v: 6, nome: 'biblioteca' },
    hospital: { r: 26, v: 12, nome: 'hospital' }, hospitalgeral: { r: 34, v: 14, nome: 'hospital' }, guarda: { r: 24, v: 8, nome: 'guarda' },
    brigada: { r: 24, v: 8, nome: 'brigada' }, taberna: { r: 16, v: 5, nome: 'taberna' }, estatua: { r: 12, v: 6, nome: 'estátua' },
    aqueduto: { r: 26, v: 8, nome: 'aqueduto' }, universidade: { r: 30, v: 8, nome: 'universidade' }
  };
  U.SERV = SERV;
  const alcance = (S, t) => (t === 'fogueira' ? U.fogoLonge(S) : SERV[t] ? SERV[t].r : 0);
  // os serviços de pé (para a camada "Serviços")
  U.servicos = function (S) {
    const l = [];
    for (const b of S.buildings) if (b.built && SERV[b.type] && !b.demol) l.push({ x: b.x + b.w / 2, y: b.y + b.h / 2, r: alcance(S, b.type), t: b.type });
    return l;
  };
  function calcValor(S, u, bx, by) {
    const w = S.world, X0 = u.ox + bx * PX, Y0 = u.oy + by * PY, cx = X0 + PX / 2, cy = Y0 + PY / 2, it = [];
    const ring = Math.max(Math.abs(bx), Math.abs(by));
    let v = 30;
    const soma = (n, txt) => { if (n) { v += n; it.push([txt, n]); } };
    // água: rio, lago ou mar a até 3 passos da quadra (mas a quadra não pode ser quase toda água)
    let agua = 0, chao = 0;
    for (let y = Y0 - 3; y <= Y0 + PY + 3; y++) for (let x = X0 - 3; x <= X0 + PX + 3; x++) {
      if (x < 0 || y < 0 || x >= w.W || y >= w.H) continue;
      const dentro = x > X0 && x < X0 + PX && y > Y0 && y < Y0 + PY, molha = !!G.IS_WATER[w.tile[y * w.W + x]];
      if (molha) agua++;
      if (dentro && !molha) chao++;
    }
    if (chao < (PX - 1) * (PY - 1) * 0.4) soma(-25, 'quase tudo água');
    else if (agua) soma(8, 'água perto');
    // os serviços ao alcance (cada tipo conta uma vez)
    const vistos = {};
    for (const b of S.buildings) {
      if (!b.built || b.demol || !SERV[b.type] || vistos[SERV[b.type].nome]) continue;
      if (Math.hypot(b.x + b.w / 2 - cx, b.y + b.h / 2 - cy) > alcance(S, b.type) + 2) continue;
      vistos[SERV[b.type].nome] = 1;
      soma(SERV[b.type].v, SERV[b.type].nome);
    }
    // o centro: perto da praça é mais procurado
    soma(ring <= 1 ? 6 : ring === 2 ? 3 : 0, 'perto do centro');
    // a rua: aberta em volta da quadra; calçada vale mais
    let aberta = 0, pedra = 0, tot = 0;
    for (let d = 0; d <= PX; d++) for (const y of [Y0, Y0 + PY]) { const x = X0 + d; if (x < 0 || y < 0 || x >= w.W || y >= w.H) continue; tot++; if (w.road[y * w.W + x] >= 2) aberta++; if (w.road[y * w.W + x] >= 3) pedra++; }
    for (let d = 1; d < PY; d++) for (const x of [X0, X0 + PX]) { const y = Y0 + d; if (x < 0 || y < 0 || x >= w.W || y >= w.H) continue; tot++; if (w.road[y * w.W + x] >= 2) aberta++; if (w.road[y * w.W + x] >= 3) pedra++; }
    if (tot) { soma(Math.round(10 * aberta / tot), 'rua aberta'); soma(Math.round(8 * pedra / tot), 'rua calçada'); }
    // os vizinhos
    let mata = 0, barulho = 0, triste = 0;
    for (const [dx, dy] of viz4) { const n = u.z[(bx + dx) + ',' + (by + dy)]; if (n === 'livre') mata = 1; if (n === 'tra') barulho += 1; if (n === 'cam') barulho += 0.5; }
    for (const b of S.buildings) if (b.type === 'cemiterio' && Math.hypot(b.x + 1 - cx, b.y + 1 - cy) < 9) triste = 1;
    soma(mata ? 6 : 0, 'mata ao lado');
    soma(-Math.round(Math.min(2, barulho) * 7), 'oficina ou curral ao lado');
    soma(triste ? -6 : 0, 'cemitério perto');
    v = Math.max(0, Math.min(100, Math.round(v)));
    return { v, nivel: v >= 70 ? 3 : v >= 48 ? 2 : 1, it };
  }
  // guardado por dia (e refeito quando muda o número de obras): não vai no save
  U.valor = function (S, bx, by) {
    const u = init(S), dia = Math.floor(S.t / C.DAY_MIN), nb = S.buildings.length;
    if (!u._vc || u._vc.dia !== dia || u._vc.nb !== nb) u._vc = { dia, nb, m: {} };
    const k = bx + ',' + by;
    return u._vc.m[k] || (u._vc.m[k] = calcValor(S, u, bx, by));
  };

  // ---------- 0.53: os marcos da cidade ----------
  // A vila sobe de título com gente e quadras vivas (com obra); cada marco vai para a Crônica e dá Poder
  U.MARCOS = [
    { nome: 'Acampamento', gente: 0, quadras: 0, poder: 0 },
    { nome: 'Aldeia', gente: 10, quadras: 2, poder: 15 },
    { nome: 'Povoado', gente: 25, quadras: 4, poder: 30 },
    { nome: 'Vila', gente: 50, quadras: 8, poder: 60 },
    { nome: 'Vila grande', gente: 100, quadras: 14, poder: 100 },
    { nome: 'Cidade', gente: 200, quadras: 24, poder: 160 },
    { nome: 'Cidade grande', gente: 400, quadras: 40, poder: 250 },
    { nome: 'Metrópole', gente: 800, quadras: 64, poder: 400 }
  ];
  U.vivas = function (S) {
    const u = init(S), q = {};
    for (const b of S.buildings) {
      if (!b.built || U.cat(b.type) === 'esp') continue;
      const k = bxOf(u, b.x + b.w / 2) + ',' + byOf(u, b.y + b.h / 2);
      if (u.z[k] && u.z[k] !== 'livre') q[k] = 1;
    }
    return Object.keys(q).length;
  };
  U.marco = function (S) {
    const u = init(S), i = u.marco || 0, M = U.MARCOS, prox = M[i + 1] || null;
    return { i, nome: M[i].nome, prox, gente: S.people.filter((p) => p.alive && !p.fora).length, quadras: U.vivas(S) };
  };
  function checaMarco(S) {
    const u = S.urbe, m = U.marco(S);
    if (!m.prox || m.gente < m.prox.gente || m.quadras < m.prox.quadras) return;
    u.marco = m.i + 1;
    const Sm = Sim(), nome = m.prox.nome;
    Sm.chron(S, 'Com ' + m.gente + ' pessoas e ' + m.quadras + ' quadras vivas, ' + (m.i === 0 ? 'o acampamento' : 'o lugar') + ' virou ' + (/^[AEIOU]/.test(nome) ? 'uma ' : nome === 'Povoado' ? 'um ' : 'uma ') + nome.toLowerCase() + '.');
    if (G.God && S.god && m.prox.poder) G.God.gain(S, m.prox.poder);
    S.events.push({ k: 'marco', nome, poder: m.prox.poder });
    Sm.toast(S, 'Marco da cidade: ' + nome + '! +' + m.prox.poder + ' de Poder.', 'good');
  }

  // ---------- save ----------
  U.pack = (S) => (S.urbe ? { v: 1, on: S.urbe.on, ruas: S.urbe.ruas, calca: S.urbe.calca, ox: S.urbe.ox, oy: S.urbe.oy, z: S.urbe.z, fila: S.urbe.fila.slice(0, 4000), feitas: S.urbe.feitas || {}, cortes: S.urbe.cortes || 0, abertas: S.urbe.abertas || 0, marco: S.urbe.marco || 0 } : null);
})(globalThis.G = globalThis.G || {});
