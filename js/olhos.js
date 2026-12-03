/* Gods · 0.51: pelos olhos. Quando você possui alguém (o Avatar da 0.21), passa a mover o corpo com as próprias mãos:
   WASD ou as setas (no celular, o direcional na tela) andam, E age no que está na frente (corta a árvore, quebra a
   pedra, colhe a fruta, bebe, pesca, fala com quem está perto, come no estoque, puxa a reza) e V troca a vista.
   Na vista de cima, só o que o corpo enxerga fica claro. Na vista dos olhos, o mundo aparece em primeira pessoa: o chão
   do mapa em perspectiva e cada árvore, casa, pessoa e bicho como um cartão de pé, com o desenho de sempre.
   Q (ou o botão) sai do corpo. O que se carrega vai para o estoque quando o corpo passa por ele. */
(function (G) {
  'use strict';
  const C = G.CFG;
  const Ol = G.Olhos = {};
  const Av = () => G.Avatar;

  const PASSO = 3.1;          // passos por segundo de quem você controla (no capim, descansado)
  const GIRO = 2.4;           // radianos por segundo, girando pelo teclado na vista dos olhos
  const DUR = { cortar: 4.5, quebrar: 3.5, colher: 1.1, beber: 1.5, pescar: 6, comer: 1.6 };
  const FAKE = { cortar: 'madeira', quebrar: 'pedra', colher: 'frutas', pescar: 'pesca', beber: 'agua', comer: 'comer' };
  const NOME = { cortar: 'cortar a árvore', quebrar: 'quebrar a pedra', colher: 'colher as frutas', beber: 'beber água', pescar: 'pescar',
    comer: 'comer do estoque', falar: 'falar com', rezar: 'puxar a reza', guardar: 'guardar no estoque' };

  const st = { pid: 0, fp: false, ang: Math.PI / 2, keys: {}, stick: { x: 0, y: 0, on: false }, acao: null, andando: false,
    zoom0: 0, alvo: null, alvoT: 0, hudT: 0, drag: null, fala: 0 };
  Object.defineProperty(Ol, 'fp', { get: () => st.fp && !!st.pid });

  Ol.ativo = (S) => !!(S && Av() && S.avatar && Av().ativo(S));
  Ol.controlando = (p) => !!(p && st.pid === p.id && !p.path);
  Ol.andando = (p) => !!(p && st.pid === p.id && st.andando);
  Ol.act = (p) => (st.acao && p && st.pid === p.id && st.acao.fake ? st.acao.fake : null);
  // o que o corpo enxerga: de dia, longe; de noite, pouco
  Ol.visao = function (S, p) {
    const dark = G.R && G.R.escuro ? G.R.escuro(S) : 0;
    return { r: 7 - 3.5 * Math.min(1, dark / 0.7), a: 0.6 + dark * 0.35, ang: st.ang };
  };

  const DIR_ANG = [Math.PI / 2, -Math.PI / 2, 0, Math.PI];
  const angDir = (a) => { const c = Math.cos(a), s = Math.sin(a); return Math.abs(c) > Math.abs(s) ? (c > 0 ? 2 : 3) : (s > 0 ? 0 : 1); };

  // ---------- entrar e sair ----------
  function entrar(S, p) {
    st.pid = p.id; st.ang = DIR_ANG[p.dir] !== undefined ? DIR_ANG[p.dir] : Math.PI / 2; st.acao = null; st.keys = {};
    S.avatar.ctl = 1;
    const R = G.R;
    st.zoom0 = R.cam.zoom;
    R.cam.zoom = Math.min(6, Math.max(R.cam.zoom, 4));
    const H = G.UI && G.UI.hooks;
    if (H) {
      if (H.getSpeed && H.getSpeed() > 2) H.speed(1);   // nos olhos de alguém, o tempo anda devagar
      if (H.following && H.following() !== p.id) H.follow(p.id);
    }
    hud(true);
    if (!S.avatar.first.olhos) {
      S.avatar.first.olhos = S.t;
      G.UI.toast('Você está no corpo de ' + p.name + '. ' + (toque() ? 'O direcional anda, Agir faz, Vista troca para os olhos.' : 'WASD ou setas andam, E age, V vê pelos olhos, Q sai.'), 'good');
    }
  }
  function sair(S) {
    st.pid = 0; st.acao = null; st.andando = false; st.keys = {};
    if (st.fp) vista(false);
    if (S && S.avatar) S.avatar.ctl = 0;
    if (st.zoom0) { G.R.cam.zoom = st.zoom0; st.zoom0 = 0; }
    hud(false);
  }
  function vista(fp) {
    st.fp = !!fp;
    tela3d();
    cv3.hidden = !st.fp;
    document.body.classList.toggle('olhos-fp', st.fp);
  }

  // ---------- andar ----------
  function solido(w, x, y) {
    const tx = Math.floor(x), ty = Math.floor(y);
    if (tx < 0 || ty < 0 || tx >= w.W || ty >= w.H) return true;
    return w.block[ty * w.W + tx] === 1;
  }
  const RX = 0.26;
  function livre(w, x, y) { return !solido(w, x - RX, y - 0.15) && !solido(w, x + RX, y - 0.15) && !solido(w, x - RX, y + 0.3) && !solido(w, x + RX, y + 0.3); }
  function custo(w, x, y) {
    const i = Math.floor(y) * w.W + Math.floor(x);
    let c = C.COST[w.tile[i]];
    if (!isFinite(c)) c = 3;
    if (w.slow[i]) c *= 1.6;
    if (w.road) c *= C.ROAD_MULT[w.road[i]] || 1;
    if (w.fence && w.fence[i] && !(w.road && w.road[i] >= 2)) c *= 2.2;   // pular a cerca
    return c;
  }
  function anda(S, p, vx, vy, dt) {
    const w = S.world;
    let m = PASSO * (G.Family.walkFactor ? G.Family.walkFactor(S, p) : 1);
    if (p.needs.energia < 15) m *= 0.8;
    if (S.ck.season === 3) m /= C.SNOW_SLOW;
    if (p.carry && p.carry.n >= 6) m *= 0.92;
    m /= custo(w, p.x, p.y);
    const preso = !livre(w, p.x, p.y);   // quem já está num canto fechado sai dele
    const nx = p.x + vx * m * dt, ny = p.y + vy * m * dt;
    let d = 0;
    if (preso || livre(w, nx, p.y)) { d += Math.abs(nx - p.x); p.x = nx; }
    if (preso || livre(w, p.x, ny)) { d += Math.abs(ny - p.y); p.y = ny; }
    p.px = p.x; p.py = p.y;
    p.walk = (p.walk || 0) + d;
    return d;
  }

  // ---------- o que está na frente ----------
  const here = (q) => q && q.alive && !q.fora && !q.carriedBy && !q.inTent;
  function alvo(S, p) {
    const w = S.world, fx = Math.cos(st.ang), fy = Math.sin(st.ang);
    // gente na frente
    let best = null, bd = 1e9;
    for (const q of S.people) {
      if (!here(q) || q === p) continue;
      const dx = q.x - p.x, dy = q.y - p.y, d = Math.hypot(dx, dy);
      if (d > 1.9 || d < 1e-3) continue;
      const dot = (dx * fx + dy * fy) / d;
      if (dot < 0.35) continue;
      const sc = d - dot;
      if (sc < bd) { bd = sc; best = { k: 'falar', q }; }
    }
    if (best) return best;
    // árvore, pedra ou moita perto, de preferência na frente
    const tx = Math.floor(p.x), ty = Math.floor(p.y);
    for (let yy = ty - 2; yy <= ty + 2; yy++) for (let xx = tx - 2; xx <= tx + 2; xx++) {
      if (xx < 0 || yy < 0 || xx >= w.W || yy >= w.H) continue;
      const oi = w.objGrid[yy * w.W + xx];
      if (oi < 0) continue;
      const o = w.objs[oi];
      let k = null;
      if (o.k === 'tree' && !o.res) k = 'cortar';
      else if (o.k === 'rock' && o.ch > 0 && !o.res) k = 'quebrar';
      else if (o.k === 'bush' && o.fruit > 0 && !o.res) k = 'colher';
      if (!k) continue;
      const dx = xx + 0.5 - p.x, dy = yy + 0.5 - p.y, d = Math.hypot(dx, dy);
      if (d > 1.5) continue;
      const dot = d > 1e-3 ? (dx * fx + dy * fy) / d : 1;
      if (dot < -0.1 && d > 0.8) continue;
      const sc = d - dot * 0.6;
      if (sc < bd) { bd = sc; best = { k, o }; }
    }
    if (best) return best;
    // a água na frente
    for (const r of [0.7, 1.2]) {
      const ax = Math.floor(p.x + fx * r), ay = Math.floor(p.y + fy * r);
      if (ax < 0 || ay < 0 || ax >= w.W || ay >= w.H) continue;
      const i = ay * w.W + ax;
      if (G.IS_WATER[w.tile[i]]) return { k: p.needs.sede < 85 ? 'beber' : 'pescar', i };
    }
    // no estoque: comer (com fome)
    if (perto(S, p, (i) => G.AI.isDepot(S, i), 1) >= 0 && (p.needs.fome < 80 || p.needs.sede < 80)) return { k: 'comer' };
    return { k: 'rezar' };
  }
  function perto(S, p, f, r) {
    const w = S.world, tx = Math.floor(p.x), ty = Math.floor(p.y);
    for (let yy = ty - r; yy <= ty + r; yy++) for (let xx = tx - r; xx <= tx + r; xx++) {
      if (xx < 0 || yy < 0 || xx >= w.W || yy >= w.H) continue;
      const i = yy * w.W + xx;
      if (f(i)) return i;
    }
    return -1;
  }
  function rotulo(S, a) {
    if (!a) return '';
    if (a.k === 'falar') return NOME.falar + ' ' + a.q.name;
    if (a.k === 'rezar') { const w = Av().acaoWhy(S, 'rezar'); return w ? '' : NOME.rezar; }
    return NOME[a.k];
  }

  // ---------- agir ----------
  function cheias(S, p, k) {
    if (!p.carry) return false;
    if (k === 'colher' && p.carry.k === 'frutas' && p.carry.n < G.Family.carryCap(S, p)) return false;
    if (k === 'pescar' && p.carry.k === 'peixe') return false;
    return true;
  }
  function agir(S, p) {
    if (st.acao) return;
    const a = st.alvo || alvo(S, p);
    if (!a) return;
    const toast = (t, tom) => G.UI.toast(t, tom || '');
    if (a.k === 'falar') { G.UI.select(a.q.id, 0); a.q.dir = angDir(Math.atan2(p.y - a.q.y, p.x - a.q.x)); return; }
    if (a.k === 'rezar') { const r = Av().agir(S, 'rezar'); if (!r.ok) toast('Agora não: ' + r.why + '.', 'warn'); return; }
    if ((a.k === 'cortar' || a.k === 'quebrar' || a.k === 'colher' || a.k === 'pescar') && cheias(S, p, a.k)) { toast('As mãos de ' + p.name + ' estão cheias: leve o que carrega ao estoque.', 'warn'); return; }
    if (a.k === 'comer' && !comida(S)) { toast('O estoque está sem comida.', 'warn'); return; }
    if (a.o) { a.o.res = p.id; st.ang = Math.atan2(a.o.y + 0.5 - p.y, a.o.x + 0.5 - p.x); p.dir = angDir(st.ang); }
    st.acao = { k: a.k, o: a.o, i: a.i, t: 0, dur: DUR[a.k], som: 0, roll: 0, peixes: 0, fake: { type: FAKE[a.k], stage: 'work' } };
  }
  function comida(S) { return ['frutas', 'peixe', 'carne', 'pao', 'feijao', 'milho', 'mandioca', 'ovos', 'leite'].find((k) => (S.stock[k] || 0) >= 1); }
  function solta(a) { if (a && a.o && a.o.res) a.o.res = 0; }
  function passoAcao(S, p, dt) {
    const a = st.acao, w = S.world, Au = G.Audio;
    if (a.o && Math.hypot(a.o.x + 0.5 - p.x, a.o.y + 0.5 - p.y) > 2.2) { solta(a); st.acao = null; return; }
    a.t += dt;
    if (a.k === 'cortar' || a.k === 'quebrar') { a.som -= dt; if (a.som <= 0) { a.som = 0.55; if (Au) Au.sfx(a.k === 'cortar' ? 'machado' : 'acerto', p.x, p.y, 0.8); } }
    if (a.k === 'pescar') {
      a.roll += dt;
      if (a.roll >= 1.2) {
        a.roll -= 1.2;
        let ch = (C.FISH_CHANCE + C.FISH_CHANCE_LVL * G.AI.lvl(p, 'pesca')) * 2.2;
        if (S.ck.season === 3) ch *= C.FISH_WINTER;
        if (G.Tech.fishMult) ch *= G.Tech.fishMult(S, p);
        if (Math.random() < ch) {
          a.peixes++;
          S.stats.cardume = Math.max(0, (S.stats.cardume === undefined ? 1 : S.stats.cardume) - C.CARDUME_PEIXE);
          p.carry = { k: 'peixe', n: (p.carry && p.carry.k === 'peixe' ? p.carry.n : 0) + 1 };
          if (a.i >= 0) S.events.push({ k: 'splash', x: a.i % w.W, y: (a.i / w.W) | 0 });
          if (Au) Au.sfx('peixe', p.x, p.y, 0.8);
        }
      }
    }
    if (a.t < a.dur) return;
    st.acao = null;
    solta(a);
    const o = a.o;
    if (a.k === 'cortar' && o && o.k === 'tree') {
      o.k = 'stump'; o.regrow = 0; o.res = 0;
      G.W.refreshBlock(w, o.y * w.W + o.x);
      p.carry = { k: 'madeira', n: C.TREE_WOOD, fibra: G.Obras ? G.Obras.embira(S) : 0 };
      if (o.sp === 'nobre') p.carry.nobre = C.NOBRE_WOOD;
      S.events.push({ k: 'fell', x: o.x, y: o.y });
      p.skills.madeira = (p.skills.madeira || 0) + 1;
    } else if (a.k === 'quebrar' && o && o.k === 'rock' && o.ch > 0) {
      o.ch--;
      p.carry = o.sal ? { k: 'sal', n: C.SAL_N } : { k: 'pedra', n: C.ROCK_STONE };
      if (o.ouro && Math.random() < C.VEIO_OURO) p.carry.ouro = 1;
      if (o.ch <= 0) G.W.removeObj(w, o);
      p.skills.pedra = (p.skills.pedra || 0) + 1;
    } else if (a.k === 'colher' && o && o.k === 'bush' && o.fruit > 0) {
      const cap = G.Family.carryCap(S, p), tem = p.carry && p.carry.k === 'frutas' ? p.carry.n : 0, n = Math.min(o.fruit, Math.max(0, cap - tem));
      o.fruit -= n;
      p.carry = { k: 'frutas', n: tem + n };
    } else if (a.k === 'beber') {
      p.needs.sede = 100;
      if (G.Audio) G.Audio.sfx('agua', p.x, p.y, 0.8);
    } else if (a.k === 'pescar') {
      if (!a.peixes) G.UI.toast('Nenhum peixe mordeu desta vez.', '');
    } else if (a.k === 'comer') {
      const k = comida(S);
      if (k) { S.stock[k]--; p.needs.fome = Math.min(100, p.needs.fome + 35); }
      if (p.needs.sede < 80 && S.stock.agua >= 1) { S.stock.agua--; p.needs.sede = Math.min(100, p.needs.sede + 40); }
    }
    st.alvoT = 0;
  }
  // passou pelo estoque com as mãos cheias: guarda
  function guarda(S, p) {
    if (!p.carry || !G.AI.deposit) return;
    if (perto(S, p, (i) => G.AI.isDepot(S, i), 1) < 0) return;
    G.AI.deposit(S, p);
    p.carry = null;
    if (G.Audio) G.Audio.sfx('obra', p.x, p.y, 0.7);
  }

  // ---------- o quadro ----------
  // live: o mundo está andando (sem pausa, sem janela de tempo fora)
  Ol.frame = function (S, dt, now, live) {
    if (!Ol.ativo(S)) { if (st.pid) sair(S); return; }
    const p = Av().quem(S);
    if (!p) { sair(S); return; }
    if (st.pid !== p.id) { if (st.pid) sair(S); entrar(S, p); }
    S.avatar.ctl = 1;
    if (p.needs.energia < 6) { Av().soltar(S, 'O corpo de ' + p.name + ' não aguenta mais: vai dormir, e você sai dele.'); sair(S); return; }
    // o que as teclas e o direcional pedem
    const K = st.keys, sk = st.stick;
    let mx = 0, my = 0, giro = 0;
    if (st.fp) {
      giro = (K.d || K.arrowright ? 1 : 0) - (K.a || K.arrowleft ? 1 : 0) + (sk.on ? sk.x : 0);
      const fr = (K.w || K.arrowup ? 1 : 0) - (K.s || K.arrowdown ? 1 : 0) - (sk.on ? sk.y : 0);
      if (Math.abs(fr) > 0.05) { mx = Math.cos(st.ang) * fr; my = Math.sin(st.ang) * fr; }
    } else {
      mx = (K.d || K.arrowright ? 1 : 0) - (K.a || K.arrowleft ? 1 : 0) + (sk.on ? sk.x : 0);
      my = (K.s || K.arrowdown ? 1 : 0) - (K.w || K.arrowup ? 1 : 0) + (sk.on ? sk.y : 0);
    }
    const n = Math.hypot(mx, my);
    if (n > 1) { mx /= n; my /= n; }
    st.andando = false;
    if (live && !p.sleeping && !p.inTent && !p.carriedBy) {
      if (giro) st.ang += giro * GIRO * dt;
      if (n > 0.08) {
        if (st.acao) { solta(st.acao); st.acao = null; }
        if (p.path) { p.path = null; delete p.avDest; }
        if (!st.fp) st.ang = Math.atan2(my, mx);
        if (anda(S, p, mx, my, dt) > 1e-4) st.andando = true;
        st.alvoT = 0;
      }
      p.dir = angDir(st.ang);
      if (st.acao) passoAcao(S, p, dt);
      guarda(S, p);
    }
    if (now - st.alvoT > 150) { st.alvoT = now; st.alvo = alvo(S, p); }
    if (st.fp) {
      G.R.cam.x = p.x * C.TILE; G.R.cam.y = p.y * C.TILE;   // o som se ouve de onde o corpo está
      desenha3d(S, p, now);
    }
    if (now - st.hudT > 200) { st.hudT = now; hudUpdate(S, p); }
  };

  // ---------- teclado ----------
  const MOVE = { w: 1, a: 1, s: 1, d: 1, arrowup: 1, arrowdown: 1, arrowleft: 1, arrowright: 1 };
  Ol.tecla = function (S, e) {
    if (!Ol.ativo(S) || !st.pid) return false;
    const k = e.key.toLowerCase();
    if (MOVE[k]) { e.preventDefault(); st.keys[k] = 1; return true; }
    if (typeof document !== 'undefined' && document.querySelector('.modal:not([hidden])')) return false;
    if (k === 'e' || k === 'enter') { e.preventDefault(); if (!e.repeat) { const p = Av().quem(S); if (p) agir(S, p); } return true; }
    if (k === 'v') { if (!e.repeat) vista(!st.fp); return true; }
    if (k === 'q') { if (!e.repeat) { Av().soltar(S); sair(S); } return true; }
    if (k === 'escape' && st.fp) { vista(false); return true; }
    return false;
  };
  // para os testes (e para quem quiser soltar uma tecla por código)
  Ol.solta = (k) => { delete st.keys[k]; };
  Ol._alvo = () => st.alvo;
  Ol._acao = () => st.acao;
  Ol._agir = (S, p, a) => { st.alvo = a; agir(S, p); };
  if (typeof window !== 'undefined') {
    window.addEventListener('keyup', (e) => { const k = (e.key || '').toLowerCase(); if (MOVE[k]) delete st.keys[k]; });
    window.addEventListener('blur', () => { st.keys = {}; });
  }

  // ---------- a tela: a placa do corpo, o direcional e os botões ----------
  const toque = () => typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;
  let hudEl = null, stickEl = null;
  function hud(on) {
    if (typeof document === 'undefined') return;
    if (!hudEl) {
      hudEl = document.createElement('div');
      hudEl.id = 'olhos-hud'; hudEl.className = 'olhos-hud'; hudEl.hidden = true;
      hudEl.innerHTML = '<div class="ol-nome"></div><div class="ol-barras"></div><div class="ol-dica"></div>' +
        '<div class="ol-botoes"><button type="button" class="btn btn-small" data-ol="agir">Agir <kbd>E</kbd></button>' +
        '<button type="button" class="btn btn-small" data-ol="vista">Vista <kbd>V</kbd></button>' +
        '<button type="button" class="btn btn-small" data-ol="sair">Sair <kbd>Q</kbd></button></div>';
      document.body.appendChild(hudEl);
      hudEl.addEventListener('click', (e) => {
        const b = e.target.closest('[data-ol]'), S = G.debug && G.debug.S;
        if (!b || !S) return;
        const p = Av().quem(S);
        if (b.dataset.ol === 'agir' && p) agir(S, p);
        else if (b.dataset.ol === 'vista') vista(!st.fp);
        else if (b.dataset.ol === 'sair') { Av().soltar(S); sair(S); }
      });
      stickEl = document.createElement('div');
      stickEl.id = 'olhos-stick'; stickEl.className = 'olhos-stick'; stickEl.hidden = true;
      stickEl.innerHTML = '<div class="ol-pino"></div>';
      document.body.appendChild(stickEl);
      const pino = stickEl.firstChild;
      const mexe = (e) => {
        const r = stickEl.getBoundingClientRect(), R0 = r.width / 2;
        let x = (e.clientX - r.left - R0) / R0, y = (e.clientY - r.top - R0) / R0;
        const m = Math.hypot(x, y);
        if (m > 1) { x /= m; y /= m; }
        st.stick.x = Math.abs(x) < 0.15 ? 0 : x; st.stick.y = Math.abs(y) < 0.15 ? 0 : y;
        pino.style.transform = 'translate(' + (x * R0 * 0.6) + 'px,' + (y * R0 * 0.6) + 'px)';
      };
      stickEl.addEventListener('pointerdown', (e) => { st.stick.on = true; try { stickEl.setPointerCapture(e.pointerId); } catch (err) { /* sem captura */ } mexe(e); e.preventDefault(); });
      stickEl.addEventListener('pointermove', (e) => { if (st.stick.on) mexe(e); });
      const fim = () => { st.stick.on = false; st.stick.x = 0; st.stick.y = 0; pino.style.transform = ''; };
      stickEl.addEventListener('pointerup', fim);
      stickEl.addEventListener('pointercancel', fim);
    }
    hudEl.hidden = !on;
    stickEl.hidden = !on || !toque();
    document.body.classList.toggle('olhos-on', !!on);
  }
  function barra(nome, v, cls) { v = Math.max(0, Math.min(100, Math.round(v))); return '<span class="ol-barra ' + cls + '" title="' + nome + ': ' + v + '"><i style="width:' + v + '%"></i><b>' + nome + '</b></span>'; }
  function hudUpdate(S, p) {
    if (!hudEl) return;
    hudEl.querySelector('.ol-nome').textContent = (st.fp ? 'Pelos olhos de ' : 'No corpo de ') + p.name + ' · Poder ' + Math.floor(S.god.poder || 0);
    hudEl.querySelector('.ol-barras').innerHTML = barra('Ânimo', p.needs.energia, 'b-en') + barra('Fome', p.needs.fome, 'b-fo') + barra('Sede', p.needs.sede, 'b-se');
    const a = st.acao, carga = p.carry ? 'Leva ' + p.carry.n + ' de ' + (G.AI.LABEL[p.carry.k] || p.carry.k).toLowerCase() + ' (passe no estoque). ' : '';
    let dica = '';
    if (a) dica = NOME[a.k].replace(/^./, (c) => c.toUpperCase()) + '… ' + Math.min(100, Math.round(a.t / a.dur * 100)) + '%';
    else { const r = rotulo(S, st.alvo); dica = r ? (toque() ? 'Agir: ' : 'E: ') + r : ''; }
    hudEl.querySelector('.ol-dica').textContent = carga + dica;
  }

  // ---------- a vista dos olhos (primeira pessoa) ----------
  let cv3 = null, x3 = null, img3 = null, buf3 = null, W3 = 0, H3 = 0;
  function tela3d() {
    if (typeof document === 'undefined') return;
    const host = document.getElementById('view');
    if (!cv3) {
      cv3 = document.createElement('canvas');
      cv3.id = 'olhos3d'; cv3.className = 'olhos3d'; cv3.hidden = true;
      host.parentNode.insertBefore(cv3, host.nextSibling);
      x3 = cv3.getContext('2d');
      // arrastar gira o olhar
      cv3.addEventListener('pointerdown', (e) => { st.drag = { x: e.clientX }; try { cv3.setPointerCapture(e.pointerId); } catch (err) { /* sem captura */ } });
      cv3.addEventListener('pointermove', (e) => { if (!st.drag) return; st.ang += (e.clientX - st.drag.x) * 0.007; st.drag.x = e.clientX; });
      const fim = () => { st.drag = null; };
      cv3.addEventListener('pointerup', fim); cv3.addEventListener('pointercancel', fim);
      cv3.addEventListener('contextmenu', (e) => e.preventDefault());
    }
    const cw = host.clientWidth || 800, ch = host.clientHeight || 600;
    const k = Math.sqrt(120000 / (cw * ch)), w = Math.max(160, Math.round(cw * k)), h = Math.max(160, Math.round(ch * k));   // uns 120 mil pixels, na proporção da tela
    if (w !== W3 || h !== H3) { W3 = w; H3 = h; cv3.width = w; cv3.height = h; x3.imageSmoothingEnabled = false; img3 = x3.createImageData(w, h); buf3 = new Uint32Array(img3.data.buffer); }
  }
  const rgb = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
  const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
  const pack = (c) => (255 << 24) | (Math.round(c[2]) << 16) | (Math.round(c[1]) << 8) | Math.round(c[0]);
  const CEU = { dia: [rgb('#4f93d8'), rgb('#cfe4ee')], noite: [rgb('#070a1c'), rgb('#1b2244')], chuva: [rgb('#7d8794'), rgb('#b5bdc6')], ouro: rgb('#f2a65a') };
  function ceu(S, dark) {
    const t = Math.min(1, dark / 0.7), h = S.ck.hour;
    let top = mix(CEU.dia[0], CEU.noite[0], t), hor = mix(CEU.dia[1], CEU.noite[1], t);
    if (S.precip) { top = mix(top, CEU.chuva[0], 0.6 * (1 - t)); hor = mix(hor, CEU.chuva[1], 0.6 * (1 - t)); }
    const sol = (h >= 4.5 && h < 8) || (h >= 16.5 && h < 20);
    if (sol && !S.precip) hor = mix(hor, CEU.ouro, 0.55 * Math.sin(Math.PI * Math.min(1, t * 1.6)));
    return { top, hor };
  }
  const ESTRELAS = []; for (let i = 0; i < 90; i++) ESTRELAS.push([Math.random() * Math.PI * 2, Math.random() * 0.9, Math.random()]);
  function desenha3d(S, p, now) {
    tela3d();
    if (!cv3 || cv3.hidden) return;
    const R = G.R, TS = R.TS, CPX = R.CPX, w = S.world;
    R.chaoInicio(S);
    const dark = R.escuro(S);
    const kid = G.Family.stage(S, p) === 'crianca', eye = kid ? 0.85 : 1.3;
    const dX = Math.cos(st.ang), dY = Math.sin(st.ang), pl = Math.tan(0.58), pX = -dY * pl, pY = dX * pl;
    const focal = (W3 / 2) / pl;
    const bob = st.andando ? Math.sin((p.walk || 0) * Math.PI * 2.2) * 1.5 : 0;
    const hor = Math.round(H3 * 0.4 + bob);
    const MAXD = 9 + 15 * (1 - Math.min(1, dark / 0.7));   // de noite a vista fica curta
    const c = ceu(S, dark), fog = c.hor;
    // o céu
    for (let y = 0; y < Math.min(H3, hor + 1); y++) {
      const col = pack(mix(c.top, c.hor, Math.pow(y / Math.max(1, hor), 1.4)));
      buf3.fill(col, y * W3, y * W3 + W3);
    }
    // o chão do mapa, em perspectiva, sumindo na névoa ao longe
    const DEEP = pack(rgb('#0c3a68')), TCOR = ['#0c3a68', '#2a7fb8', '#2f86b8', '#d9c48c', '#5d9a3c', '#3f7a35', '#7f9a4c', '#8a8378', '#b9a66a'].map((h) => pack(rgb(h))), fr = fog[0], fg = fog[1], fb = fog[2], FOGC = pack(fog);
    const cache = new Map();
    const pega = (cx, cy) => { const k = cx * 4096 + cy; if (cache.has(k)) return cache.get(k); const b = R.chaoChunk(S, cx, cy); cache.set(k, b); return b; };
    for (let y = hor + 1; y < H3; y++) {
      const d = eye * focal / (y - hor);
      const f = Math.max(0, Math.min(1, (d - MAXD * 0.35) / (MAXD * 0.65)));
      const row = y * W3;
      if (f >= 1) { buf3.fill(FOGC, row, row + W3); continue; }
      let wx = (p.x + d * (dX - pX)) * TS, wy = (p.y + d * (dY - pY)) * TS;
      const sx = d * 2 * pX / W3 * TS, sy = d * 2 * pY / W3 * TS;
      let lcx = -9999, lcy = -9999, lb = null;
      const g = 1 - f;
      for (let x = 0; x < W3; x++) {
        const px = Math.floor(wx), py = Math.floor(wy);
        const cx = Math.floor(px / CPX), cy = Math.floor(py / CPX);
        if (cx !== lcx || cy !== lcy) { lcx = cx; lcy = cy; lb = pega(cx, cy); }
        let col;
        if (lb) col = lb[(py - cy * CPX) * CPX + (px - cx * CPX)];
        if (!lb || (col >>> 24) < 8) { const tx = Math.floor(px / TS), ty = Math.floor(py / TS); col = tx < 0 || ty < 0 || tx >= w.W || ty >= w.H ? DEEP : TCOR[w.tile[ty * w.W + tx]] || DEEP; }
        if (f > 0) {
          const r = col & 255, gg = (col >> 8) & 255, b = (col >> 16) & 255;
          col = (255 << 24) | (Math.round(b * g + fb * f) << 16) | (Math.round(gg * g + fg * f) << 8) | Math.round(r * g + fr * f);
        }
        buf3[row + x] = col;
        wx += sx; wy += sy;
      }
    }
    // as estrelas
    if (dark > 0.4 && !S.precip) {
      const a = Math.min(1, (dark - 0.4) / 0.25);
      for (const s of ESTRELAS) {
        let rel = s[0] - st.ang; rel = Math.atan2(Math.sin(rel), Math.cos(rel));
        if (Math.abs(rel) > 0.62) continue;
        const x = Math.round(W3 / 2 + Math.tan(rel) * focal), y = Math.round(s[1] * (hor - 4));
        if (x < 0 || x >= W3 || y < 0 || y >= hor) continue;
        const v = Math.round(150 + 105 * s[2] * a);
        buf3[y * W3 + x] = (255 << 24) | (v << 16) | (v << 8) | v;
      }
    }
    x3.putImageData(img3, 0, 0);
    // os cartões: árvores, pedras, obras, gente e bichos, do mais longe ao mais perto
    const its = R.olhosItens(S, p.x, p.y, MAXD, 1), vis = [];
    for (const it of its) {
      if (it.p === p) continue;
      const dx = it.x - p.x, dy = it.y - p.y, prof = dx * dX + dy * dY;
      if (prof < 0.55) continue;
      const lat = dx * -dY + dy * dX, sxc = W3 / 2 + lat / prof * focal;
      const larg = Math.max(it.w, 2) * focal / prof;
      if (sxc + larg < -20 || sxc - larg > W3 + 20) continue;
      vis.push({ it, prof, sxc });
    }
    vis.sort((a, b) => b.prof - a.prof);
    for (const v of vis) {
      const it = v.it, cv = R.cartao(S, it, now, lado(it, p, dX, dY));
      if (!cv) continue;
      const s = focal / (v.prof * TS), base = R.CARTAO_BASE;
      const dw = cv.width * s, dh = cv.height * s, chao = hor + eye * focal / v.prof;
      let a = Math.max(0, Math.min(1, 1 - (v.prof - MAXD * 0.7) / (MAXD * 0.3)));
      if (v.prof < 1.6) a *= Math.max(it.b ? 0.35 : 0.15, (v.prof - 0.55) / 1.05);   // colado no rosto: quase transparente
      if (a <= 0) continue;
      x3.globalAlpha = a;
      x3.drawImage(cv, Math.round(v.sxc - dw / 2), Math.round(chao - (cv.height - base) * s), Math.round(dw), Math.round(dh));
    }
    x3.globalAlpha = 1;
    // as mãos (e o que levam)
    maos(S, p, now);
    // a noite, a luz das fogueiras e a chuva
    if (dark > 0.02) {
      x3.fillStyle = 'rgba(8,10,30,' + (dark * 0.95).toFixed(3) + ')';
      x3.fillRect(0, 0, W3, H3);
      x3.globalCompositeOperation = 'lighter';
      for (const b of S.buildings) {
        if (b.type !== 'fogueira' || !b.built) continue;
        const dx = b.x + 0.5 - p.x, dy = b.y + 0.5 - p.y, prof = dx * dX + dy * dY;
        if (prof < 0.4 || prof > MAXD * 1.4) continue;
        const sxc = W3 / 2 + (dx * -dY + dy * dX) / prof * focal, y = hor + eye * focal / prof - 0.5 * focal / prof, r = 4 * focal / prof;
        const gr = x3.createRadialGradient(sxc, y, 0, sxc, y, r);
        gr.addColorStop(0, 'rgba(255,170,80,' + (0.5 * dark).toFixed(3) + ')'); gr.addColorStop(1, 'rgba(255,120,40,0)');
        x3.fillStyle = gr; x3.fillRect(sxc - r, y - r, r * 2, r * 2);
      }
      x3.globalCompositeOperation = 'source-over';
    }
    if (S.precip) {
      x3.fillStyle = S.precip === 'neve' ? 'rgba(240,244,255,0.8)' : 'rgba(190,210,235,0.45)';
      const n = S.precip === 'neve' ? 70 : 110, t = now / 1000;
      for (let i = 0; i < n; i++) {
        const hx = (i * 97.13 + t * (S.precip === 'neve' ? 12 : 30) + st.ang * 60) % W3, hy = (i * 53.7 + t * (S.precip === 'neve' ? 35 : 240)) % H3;
        if (S.precip === 'neve') x3.fillRect(Math.round((hx + W3) % W3), Math.round(hy), 1, 1); else x3.fillRect(Math.round((hx + W3) % W3), Math.round(hy), 1, 4);
      }
    }
    // a borda escura do olhar
    const vg = x3.createRadialGradient(W3 / 2, H3 * 0.45, H3 * 0.35, W3 / 2, H3 * 0.45, W3 * 0.62);
    vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,0.42)');
    x3.fillStyle = vg; x3.fillRect(0, 0, W3, H3);
  }
  // o lado que a pessoa ou o bicho mostra para quem olha
  function lado(it, p, dX, dY) {
    const ser = it.p || it.c || it.cr || it.e;
    if (!ser || ser.dir === undefined) return undefined;
    const f = [[0, 1], [0, -1], [1, 0], [-1, 0]][ser.dir] || [0, 1];
    let vx = p.x - it.x, vy = p.y - it.y;
    const m = Math.hypot(vx, vy) || 1; vx /= m; vy /= m;
    const d = f[0] * vx + f[1] * vy;
    if (d > 0.55) return 0;
    if (d < -0.55) return 1;
    return f[0] * -dY + f[1] * dX > 0 ? 2 : 3;
  }
  function maos(S, p, now) {
    const cor = G.Sim.colorsOf(p.look), u = Math.max(2, Math.round(H3 / 72));
    const a = st.acao, sw = a && (a.k === 'cortar' || a.k === 'quebrar') ? Math.abs(Math.sin(a.t * Math.PI / 0.55)) : 0;
    const bob = st.andando ? Math.sin((p.walk || 0) * Math.PI * 2.2) * 2 * u : 0;
    const by = H3 - 6 * u + bob;
    const mao = (x, y) => { x3.fillStyle = cor.clothD || '#3a2a20'; x3.fillRect(x - u, y + 3 * u, 6 * u, 6 * u); x3.fillStyle = cor.skin || '#c28569'; x3.fillRect(x, y, 4 * u, 4 * u); x3.fillStyle = cor.skinD || '#8a5a40'; x3.fillRect(x, y + 3 * u, 4 * u, u); };
    mao(Math.round(W3 * 0.28), Math.round(by));
    const rx = Math.round(W3 * 0.66), ry = Math.round(by - sw * 10 * u);
    if (a && (a.k === 'cortar' || a.k === 'quebrar')) {   // o cabo e a lâmina
      x3.fillStyle = '#733e39'; x3.fillRect(rx + u, ry - 8 * u, 2 * u, 9 * u);
      x3.fillStyle = a.k === 'cortar' ? '#c0cbdc' : '#8b9bb4'; x3.fillRect(rx - u, ry - 10 * u, 5 * u, 3 * u);
    }
    mao(rx, ry);
    const it = p.carry && G.Art.spr.item && G.Art.spr.item[p.carry.k];
    if (it) x3.drawImage(it, Math.round(W3 / 2 - it.width * u / 2), Math.round(H3 - it.height * u - u + bob), it.width * u, it.height * u);
  }
})(globalThis.G = globalThis.G || {});
