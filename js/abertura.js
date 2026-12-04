// Gods · 0.54: a abertura. Uma cena pintada por código, em camadas chapadas como um pôster de livro de histórias:
// é noite numa clareira; um de cada povo (humano, elfo, anão e povo-fera) está sentado em volta da fogueira no rito
// da erva-do-sonho, a fumaça da erva sobe colorida, e uma luz divina desce do céu sobre eles, que olham para cima.
// Ao fundo, a cabana com a porta acesa e as coletas do dia (lenha, cesto de frutas, pedras, o pote, o jirau com
// peixe). Estrelas, a lua, serras azuis, uma aldeia longe, vaga-lumes e capim ao vento. Tudo se mexe devagar;
// o mouse (ou o celular inclinado) dá um leve paralaxe. Sem imagem de fora: só formas e cor.
(function (G) {
  'use strict';
  const Ab = G.Abertura = {};
  let cv = null, ctx = null, W = 0, H = 0, dpr = 1, t0 = 0, last = 0, on = false;
  const mouse = { x: 0, y: 0, tx: 0, ty: 0 };
  let L = null;   // camadas pintadas uma vez por tamanho de tela
  const calmo = (() => { try { return matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { return false; } })();
  const TAU = Math.PI * 2;

  // ---------- sorteio fixo (a cena é sempre a mesma) ----------
  function rnd(seed) { let s = seed >>> 0; return () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  function ruido(r) { const p = []; for (let i = 0; i < 64; i++) p.push(r()); return (x) => { const i = Math.floor(x), f = x - i, a = p[((i % 64) + 64) % 64], b = p[(((i + 1) % 64) + 64) % 64], u = f * f * (3 - 2 * f); return a + (b - a) * u; }; }
  const P = {
    ceuA: '#0f1734', ceuB: '#1f2f5c', ceuC: '#36557a', ceuD: '#4f6f86',
    serra1: '#2a3d62', serra2: '#22334f', nevoa: '140,170,205',
    morro1: '#1f3a44', morro2: '#1b3338', chao: '#24423a', chao2: '#1a3129', frente: '#0e1d19', pinho: '#11251f', pinho2: '#163029',
    luz: '255,226,160', fogo: '255,150,60'
  };
  // os quatro povos: cor da roupa (e a sombra dela), calça, pele (ou pelo), cabelo
  const POVO = {
    humano: { roupa: '#a24a34', roupa2: '#7c3727', calca: '#4c3730', pele: '#c98f6a', cab: '#2e2119', alt: 1, larg: 1 },
    elfo: { roupa: '#3f7a52', roupa2: '#2f5d3e', calca: '#33443b', pele: '#e2c2a2', cab: '#b9b2d6', alt: 1.1, larg: 0.86 },
    anao: { roupa: '#3f5c80', roupa2: '#304764', calca: '#43342b', pele: '#d29a77', cab: '#d08a4a', alt: 0.82, larg: 1.25 },
    fera: { roupa: '#6c4f33', roupa2: '#523a25', calca: '#5c432d', pele: '#b07c48', cab: '#7c522f', foc: '#e3c79a', alt: 1, larg: 1 },
  };

  // ---------- montar ----------
  Ab.liga = function () {
    if (!cv) {
      cv = document.getElementById('abertura');
      if (!cv) return;
      ctx = cv.getContext('2d');
      addEventListener('resize', tamanho);
      addEventListener('pointermove', (e) => { mouse.tx = (e.clientX / innerWidth - 0.5) * 2; mouse.ty = (e.clientY / innerHeight - 0.5) * 2; });
      addEventListener('deviceorientation', (e) => { if (e.gamma == null) return; mouse.tx = Math.max(-1, Math.min(1, e.gamma / 25)); mouse.ty = Math.max(-1, Math.min(1, (e.beta - 40) / 25)); });
    }
    on = true; cv.hidden = false;
    if (!W) tamanho();
    if (!t0) t0 = performance.now();
  };
  Ab.desliga = function () { on = false; if (cv) cv.hidden = true; };
  Ab.ligada = () => on;

  function tamanho() {
    if (!cv) return;
    dpr = Math.min(2, devicePixelRatio || 1);
    W = innerWidth; H = innerHeight;
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    cv.style.width = W + 'px'; cv.style.height = H + 'px';
    pinta();
  }

  const telaRetrato = () => H > W * 1.1;
  // a escala da cena: no celular em pé, puxa pela largura (a roda cabe e não fica miúda)
  const S = () => (telaRetrato() ? Math.min(H * 0.6, W * 1.1) : Math.min(H, W * 0.9));

  function camada(w, h) { const c = document.createElement('canvas'); c.width = Math.round(w * dpr); c.height = Math.round(h * dpr); const x = c.getContext('2d'); x.scale(dpr, dpr); return { c, x }; }

  // ---------- pintar as camadas paradas ----------
  function pinta() {
    const r = rnd(1907), s = S(), retr = telaRetrato();
    const M = 0.06;   // folga das bordas para o paralaxe
    const w = W * (1 + 2 * M), h = H * (1 + 2 * M), ox = W * M, oy = H * M;
    L = { M, ox, oy, w, h, s };
    const hz = H * (retr ? 0.42 : 0.58);
    L.hz = hz;
    // a fogueira: no celular, no meio; no computador, à direita (o menu fica à esquerda)
    const F = L.F = { x: W * (retr ? 0.5 : 0.63), y: H * (retr ? 0.56 : 0.79) };
    L.R = s * 0.15; L.ry = s * 0.05;

    // céu: o degradê da noite, a faixa da via láctea e a lua
    {
      const { c, x } = camada(w, h);
      const g = x.createLinearGradient(0, 0, 0, oy + hz + s * 0.1);
      g.addColorStop(0, P.ceuA); g.addColorStop(0.45, P.ceuB); g.addColorStop(0.85, P.ceuC); g.addColorStop(1, P.ceuD);
      x.fillStyle = g; x.fillRect(0, 0, w, h);
      // via láctea: uma faixa inclinada de névoa e pó de estrela
      x.save(); x.translate(ox + W * 0.5, oy + hz * 0.45); x.rotate(-0.42);
      const gv = x.createLinearGradient(0, -s * 0.16, 0, s * 0.16);
      gv.addColorStop(0, 'rgba(150,170,230,0)'); gv.addColorStop(0.5, 'rgba(170,185,235,0.16)'); gv.addColorStop(1, 'rgba(150,170,230,0)');
      x.fillStyle = gv; x.fillRect(-w, -s * 0.16, w * 2, s * 0.32);
      const vr = rnd(303);
      for (let k = 0; k < 700; k++) { const u = vr() * 2 - 1, v = (vr() + vr() + vr() - 1.5) / 1.5; x.fillStyle = 'rgba(230,235,255,' + (0.15 + vr() * 0.45).toFixed(2) + ')'; x.fillRect(u * w, v * s * 0.15, vr() < 0.9 ? 1 : 1.6, 1); }
      x.restore();
      // a lua (crescente), com halo
      const mx = ox + W * (retr ? 0.84 : 0.9), my = oy + H * (retr ? 0.07 : 0.13), mr = s * 0.032;
      const gm = x.createRadialGradient(mx, my, 0, mx, my, mr * 6);
      gm.addColorStop(0, 'rgba(220,230,255,0.28)'); gm.addColorStop(1, 'rgba(220,230,255,0)');
      x.fillStyle = gm; x.fillRect(mx - mr * 6, my - mr * 6, mr * 12, mr * 12);
      const lu = camada(mr * 2.2, mr * 2.2);
      lu.x.fillStyle = '#f4f1de'; lu.x.beginPath(); lu.x.arc(mr * 1.1, mr * 1.1, mr, 0, TAU); lu.x.fill();
      lu.x.globalCompositeOperation = 'destination-out'; lu.x.beginPath(); lu.x.arc(mr * 1.55, mr * 0.9, mr * 0.9, 0, TAU); lu.x.fill();
      x.drawImage(lu.c, mx - mr * 1.1, my - mr * 1.1, mr * 2.2, mr * 2.2);
      L.ceu = c;
      // estrelas (piscam a cada quadro)
      const er = rnd(77);
      L.estrelas = [];
      for (let k = 0; k < 170; k++) { const y = er() * hz * 0.95; L.estrelas.push({ x: er() * W, y, r: er() < 0.1 ? 1.8 : er() < 0.4 ? 1.2 : 0.8, f: er() * 6, v: 0.5 + er() * 2, a: 0.35 + er() * 0.6 * (1 - y / hz * 0.6) }); }
    }
    // serras ao longe, com névoa azul
    {
      const { c, x } = camada(w, h);
      const n1 = ruido(r), n2 = ruido(r);
      serra(x, oy + hz - s * 0.02, w, s * 0.2, n1, 7 / w, P.serra1);
      const g0 = x.createLinearGradient(0, oy + hz - s * 0.1, 0, oy + hz + s * 0.05);
      g0.addColorStop(0, 'rgba(' + P.nevoa + ',0)'); g0.addColorStop(1, 'rgba(' + P.nevoa + ',0.28)');
      x.fillStyle = g0; x.fillRect(0, oy + hz - s * 0.1, w, s * 0.15);
      serra(x, oy + hz + s * 0.02, w, s * 0.12, n2, 11 / w, P.serra2);
      // luzinhas de outra aldeia, bem longe
      const ar = rnd(41);
      for (let k = 0; k < 5; k++) { x.fillStyle = 'rgba(255,200,120,' + (0.5 + ar() * 0.4).toFixed(2) + ')'; x.fillRect(ox + W * (0.08 + ar() * 0.3), oy + hz + s * (0.035 + ar() * 0.02), 1.6, 1.6); }
      L.serras = c;
    }
    // os morros e a clareira: o chão, as árvores de trás, a cabana e as coletas
    {
      const m = camada(w, h);
      const n = ruido(r), x = m.x;
      x.fillStyle = P.morro1; x.beginPath(); x.moveTo(0, h);
      for (let X = 0; X <= w; X += 6) x.lineTo(X, oy + hz + s * 0.04 + (n(X / w * 4) - 0.5) * s * 0.06);
      x.lineTo(w, h); x.closePath(); x.fill();
      L.morros = m.c;
      const cl = camada(w, h), y = cl.x;
      const borda = (X) => oy + F.y - s * 0.2 + (n(X / w * 3 + 7) - 0.5) * s * 0.04;
      // pinheiros atrás da clareira
      const pr = rnd(91);
      for (let k = 0; k < 16; k++) {
        const X = pr() * w, alt = s * (0.14 + pr() * 0.16);
        if (Math.abs(X - ox - F.x) < s * 0.12) continue;   // abre o céu em cima da roda (a luz desce ali)
        pinheiro(y, X, borda(X) + s * 0.01, alt, k % 2 ? P.pinho : P.pinho2);
      }
      // o chão da clareira
      const gc = y.createLinearGradient(0, oy + F.y - s * 0.2, 0, h);
      gc.addColorStop(0, P.chao); gc.addColorStop(1, P.chao2);
      y.fillStyle = gc; y.beginPath(); y.moveTo(0, h);
      for (let X = 0; X <= w; X += 5) y.lineTo(X, borda(X));
      y.lineTo(w, h); y.closePath(); y.fill();
      // a borda ganha a luz da lua
      y.strokeStyle = 'rgba(150,180,210,0.18)'; y.lineWidth = Math.max(1.5, s * 0.003); y.beginPath();
      for (let X = 0; X <= w; X += 5) X === 0 ? y.moveTo(X, borda(X)) : y.lineTo(X, borda(X));
      y.stroke();
      // a terra batida em volta do fogo
      y.fillStyle = 'rgba(90,70,50,0.35)'; y.beginPath(); y.ellipse(ox + F.x, oy + F.y, L.R * 1.35, L.ry * 2.1, 0, 0, TAU); y.fill();
      // a cabana e as coletas
      const u = s * 0.065, hx = ox + F.x + s * (retr ? 0.27 : 0.33), hy = oy + F.y - s * 0.11;
      L.cabana = { x: hx - ox, y: hy - oy, u };
      cabana(y, hx, hy, u);
      lenha(y, hx + u * 1.75, hy + u * 0.05, u);
      jirau(y, hx + u * 3.1, hy - u * 0.05, u);
      cesto(y, hx - u * 1.65, hy + u * 0.1, u);
      pote(y, hx - u * 2.35, hy + u * 0.12, u);
      pedras(y, hx - u * 1.05, hy + u * 0.35, u);
      // pedras em roda da fogueira e a lenha dela
      for (let k = 0; k < 9; k++) { const a = k / 9 * TAU; y.fillStyle = k % 2 ? '#4f5660' : '#5d646c'; y.beginPath(); y.ellipse(ox + F.x + Math.cos(a) * s * 0.035, oy + F.y + Math.sin(a) * s * 0.012, s * 0.009, s * 0.006, 0, 0, TAU); y.fill(); }
      y.strokeStyle = '#3b2a1e'; y.lineCap = 'round'; y.lineWidth = s * 0.008;
      for (const a of [-0.5, 0.5, 0]) { y.beginPath(); y.moveTo(ox + F.x - Math.cos(a) * s * 0.03, oy + F.y + s * 0.004 - Math.sin(a) * s * 0.004); y.lineTo(ox + F.x + Math.cos(a) * s * 0.03, oy + F.y - s * 0.002 + Math.sin(a) * s * 0.004); y.stroke(); }
      L.clareira = cl.c;
    }
    // a frente: pinheiros grandes nas bordas e o capim de baixo, num canvas próprio para balançar de leve
    {
      const { c, x } = camada(w, h);
      const pr = rnd(13);
      const lados = retr ? [[-0.04, 0.34], [1.02, 0.3]] : [[-0.03, 0.5], [0.06, 0.36], [1.0, 0.44], [0.93, 0.3]];
      for (const [fx, a] of lados) pinheiro(x, ox + W * fx, oy + H * (1.02 + pr() * 0.03), s * a * (retr ? 1.5 : 1.3), P.frente);
      const n = ruido(pr);
      L.chaoFrente = (X) => H * 0.965 + (n(X / W * 3) - 0.5) * s * 0.04;
      x.fillStyle = P.frente; x.beginPath(); x.moveTo(0, h);
      for (let X = 0; X <= w; X += 5) x.lineTo(X, oy + L.chaoFrente(X - ox));
      x.lineTo(w, h); x.closePath(); x.fill();
      L.frente = c;
      const gr = rnd(55);
      L.capim = [];
      for (let k = 0; k < 160; k++) { const X = W * gr(); L.capim.push({ x: X, h: s * (0.02 + gr() * 0.04), f: gr() * 6, c: gr() < 0.5 ? '#12281f' : '#183428', fl: gr() < 0.1 ? (gr() < 0.6 ? '#cdd6ff' : '#f2d98a') : null }); }
    }
    // gente, fumaça, faíscas, vaga-lumes e o pó de luz
    {
      const R = L.R, ry = L.ry;
      L.gente = [
        { p: 'humano', dx: -0.98 * R, dy: -0.15 * ry, dir: 1, f: 0.3 },
        { p: 'elfo', dx: -0.42 * R, dy: -1.0 * ry, dir: 1, f: 1.7 },
        { p: 'anao', dx: 0.5 * R, dy: -0.95 * ry, dir: -1, f: 2.9 },
        { p: 'fera', dx: 1.0 * R, dy: 0.1 * ry, dir: -1, f: 4.1 },
      ];
      L.tigela = { dx: -0.3 * R, dy: 1.15 * ry };
      const lr = rnd(9);
      L.faisca = []; for (let k = 0; k < 26; k++) L.faisca.push({ f: lr(), v: 0.25 + lr() * 0.35, d: (lr() - 0.5) * 2, w: lr() * 6 });
      L.vaga = []; for (let k = 0; k < (retr ? 16 : 26); k++) L.vaga.push({ x: lr() * W, y: F.y - s * 0.25 + lr() * (H - F.y + s * 0.25), f: lr() * 6, vx: (lr() - 0.5) * 8, vy: (lr() - 0.5) * 5 });
      L.po = []; for (let k = 0; k < 42; k++) L.po.push({ u: lr(), d: lr() * 2 - 1, v: 0.012 + lr() * 0.02, f: lr() * 6, r: 0.7 + lr() * 1.4 });
    }
  }

  // ---------- peças ----------
  function serra(x, base, w, alt, n, freq, cor) {
    x.fillStyle = cor; x.beginPath(); x.moveTo(0, base + alt);
    for (let X = 0; X <= w; X += 4) { const u = X * freq; const v = n(u) * 0.7 + n(u * 2.3 + 5) * 0.3; x.lineTo(X, base - Math.pow(v, 1.6) * alt); }
    x.lineTo(w, base + alt); x.closePath(); x.fill();
  }
  function pinheiro(x, X, base, alt, cor) {
    x.fillStyle = cor; x.fillRect(X - alt * 0.025, base - alt * 0.2, alt * 0.05, alt * 0.2);
    for (let k = 0; k < 5; k++) {
      const y = base - alt * (0.15 + k * 0.17), lw = alt * (0.3 - k * 0.05);
      x.beginPath(); x.moveTo(X - lw, y); x.lineTo(X, y - alt * 0.3); x.lineTo(X + lw, y); x.closePath(); x.fill();
    }
  }
  function cabana(x, X, Y, u) {
    x.fillStyle = 'rgba(0,0,0,0.25)'; x.beginPath(); x.ellipse(X, Y + u * 0.05, u * 1.5, u * 0.25, 0, 0, TAU); x.fill();
    // parede de pau a pique
    x.fillStyle = '#5a3f2e'; x.fillRect(X - u, Y - u * 0.9, u * 2, u * 0.92);
    x.fillStyle = 'rgba(0,0,0,0.18)'; for (let k = 0; k < 9; k++) x.fillRect(X - u + k * u * 0.23, Y - u * 0.9, u * 0.05, u * 0.92);
    x.fillStyle = 'rgba(0,0,0,0.22)'; x.fillRect(X + u * 0.3, Y - u * 0.9, u * 0.7, u * 0.92);
    // a porta acesa
    x.fillStyle = '#e8913f'; x.beginPath(); x.moveTo(X - u * 0.24, Y); x.lineTo(X - u * 0.24, Y - u * 0.45); x.quadraticCurveTo(X, Y - u * 0.75, X + u * 0.24, Y - u * 0.45); x.lineTo(X + u * 0.24, Y); x.closePath(); x.fill();
    x.fillStyle = '#ffc77a'; x.fillRect(X - u * 0.12, Y - u * 0.4, u * 0.24, u * 0.4);
    // teto de sapê, cônico
    x.fillStyle = '#7d6036'; x.beginPath(); x.moveTo(X - u * 1.38, Y - u * 0.78); x.lineTo(X, Y - u * 2.15); x.lineTo(X + u * 1.38, Y - u * 0.78); x.quadraticCurveTo(X, Y - u * 0.62, X - u * 1.38, Y - u * 0.78); x.fill();
    x.fillStyle = '#5f4828'; x.beginPath(); x.moveTo(X, Y - u * 2.15); x.lineTo(X + u * 1.38, Y - u * 0.78); x.quadraticCurveTo(X + u * 0.6, Y - u * 0.66, X + u * 0.25, Y - u * 0.68); x.closePath(); x.fill();
    x.strokeStyle = 'rgba(30,20,10,0.35)'; x.lineWidth = Math.max(1, u * 0.03);
    for (let k = 1; k < 6; k++) { const a = k / 6; x.beginPath(); x.moveTo(X, Y - u * 2.15); x.lineTo(X - u * 1.38 + a * u * 2.76, Y - u * 0.72); x.stroke(); }
    // a lua no lado de cá do sapê
    x.strokeStyle = 'rgba(190,205,230,0.35)'; x.lineWidth = Math.max(1, u * 0.05); x.beginPath(); x.moveTo(X - u * 1.3, Y - u * 0.82); x.lineTo(X - u * 0.02, Y - u * 2.1); x.stroke();
    x.fillStyle = '#4e3b20'; x.beginPath(); x.moveTo(X - u * 0.12, Y - u * 2.05); x.lineTo(X, Y - u * 2.4); x.lineTo(X + u * 0.12, Y - u * 2.05); x.closePath(); x.fill();
  }
  function lenha(x, X, Y, u) {
    const r = u * 0.13;
    for (let row = 0; row < 3; row++) for (let k = 0; k < 4 - row; k++) {
      const cx = X + (k - (3 - row) / 2) * r * 2.05, cy = Y - r - row * r * 1.8;
      x.fillStyle = '#5b3f28'; x.beginPath(); x.arc(cx, cy, r, 0, TAU); x.fill();
      x.fillStyle = '#a57a4c'; x.beginPath(); x.arc(cx, cy, r * 0.72, 0, TAU); x.fill();
      x.strokeStyle = 'rgba(80,50,25,0.6)'; x.lineWidth = Math.max(0.8, r * 0.12); x.beginPath(); x.arc(cx, cy, r * 0.38, 0, TAU); x.stroke();
    }
    x.fillStyle = 'rgba(0,0,0,0.2)'; x.beginPath(); x.ellipse(X, Y + u * 0.02, u * 0.6, u * 0.1, 0, 0, TAU); x.fill();
  }
  function jirau(x, X, Y, u) {
    x.strokeStyle = '#4a3422'; x.lineWidth = Math.max(1.5, u * 0.07); x.lineCap = 'round';
    x.beginPath(); x.moveTo(X - u * 0.55, Y); x.lineTo(X - u * 0.5, Y - u * 1.05); x.moveTo(X + u * 0.55, Y); x.lineTo(X + u * 0.5, Y - u * 1.05); x.moveTo(X - u * 0.65, Y - u * 1.0); x.lineTo(X + u * 0.65, Y - u * 1.0); x.stroke();
    for (let k = 0; k < 4; k++) { const fx = X - u * 0.36 + k * u * 0.24; x.strokeStyle = '#3a2a1c'; x.lineWidth = 1; x.beginPath(); x.moveTo(fx, Y - u); x.lineTo(fx, Y - u * 0.9); x.stroke(); x.fillStyle = k % 2 ? '#8c9aa0' : '#77878e'; x.beginPath(); x.ellipse(fx, Y - u * 0.72, u * 0.06, u * 0.18, 0, 0, TAU); x.fill(); x.beginPath(); x.moveTo(fx, Y - u * 0.56); x.lineTo(fx - u * 0.06, Y - u * 0.48); x.lineTo(fx + u * 0.06, Y - u * 0.48); x.closePath(); x.fill(); }
  }
  function cesto(x, X, Y, u) {
    const fr = rnd(66), cores = ['#c2402f', '#e07b2c', '#e8b93a', '#9b3a5a'];
    for (let k = 0; k < 8; k++) { x.fillStyle = cores[k % 4]; x.beginPath(); x.arc(X + (fr() - 0.5) * u * 0.6, Y - u * 0.48 - fr() * u * 0.12, u * 0.1, 0, TAU); x.fill(); }
    x.fillStyle = '#8a6438'; x.beginPath(); x.moveTo(X - u * 0.42, Y - u * 0.5); x.lineTo(X + u * 0.42, Y - u * 0.5); x.lineTo(X + u * 0.32, Y); x.lineTo(X - u * 0.32, Y); x.closePath(); x.fill();
    x.strokeStyle = 'rgba(50,30,15,0.5)'; x.lineWidth = Math.max(0.8, u * 0.025);
    for (let k = 1; k < 4; k++) { const yy = Y - u * 0.5 + k * u * 0.125; x.beginPath(); x.moveTo(X - u * (0.42 - k * 0.025), yy); x.lineTo(X + u * (0.42 - k * 0.025), yy); x.stroke(); }
  }
  function pote(x, X, Y, u) {
    x.fillStyle = '#8f4a30'; x.beginPath(); x.ellipse(X, Y - u * 0.28, u * 0.3, u * 0.28, 0, 0, TAU); x.fill();
    x.fillStyle = '#7a3d27'; x.fillRect(X - u * 0.14, Y - u * 0.62, u * 0.28, u * 0.1);
    x.fillStyle = 'rgba(255,255,255,0.1)'; x.beginPath(); x.ellipse(X - u * 0.1, Y - u * 0.36, u * 0.08, u * 0.14, 0, 0, TAU); x.fill();
  }
  function pedras(x, X, Y, u) {
    const pr = rnd(8);
    for (let k = 0; k < 6; k++) { x.fillStyle = ['#5b6168', '#6b7178', '#4c5157'][k % 3]; x.beginPath(); x.ellipse(X + (pr() - 0.5) * u * 0.6, Y - pr() * u * 0.15 - (k > 3 ? u * 0.1 : 0), u * (0.1 + pr() * 0.07), u * (0.07 + pr() * 0.04), 0, 0, TAU); x.fill(); }
  }


  // ======================================================================================================
  // 0.54: o modo com a arte pintada (Gemini, ver CREDITOS.md): a imagem ao fundo, larga ou em pé conforme a tela,
  // e por cima o que se mexe: o fogo tremendo com faíscas, a fumaça da erva subindo, o feixe de luz que respira com
  // o pó dourado caindo, as estrelas piscando, os vaga-lumes, a porta da cabana acesa, a lua e, de vez em quando,
  // uma estrela cadente. A cena por código acima fica de reserva (se a imagem não carregar).
  // As medidas são frações da imagem: fogo [x, base, altura da chama, meia largura], tigela [x, y], fumaça até y,
  // feixe [x no alto, largura no alto, y da roda, largura embaixo], porta, lua, foco (o ponto que nunca sai da tela)
  const ARTE = {
    larga: { src: 'arte/cena-larga.webp', w: 1584, h: 672, fogo: [0.6856, 0.915, 0.089, 0.0165], tigela: [0.691, 0.751], fumaca: 0.22,
      feixe: [0.71, 0.05, 0.8, 0.21], porta: [0.836, 0.461], lua: [0.786, 0.092], foco: [0.66, 0.75], estrelas: [[0.0991,0.0179],[0.3422,0.0179],[0.4571,0.0283],[0.5745,0.0283],[0.8516,0.0119],[0.8636,0.0342],[0.8952,0.0312],[0.0537,0.0506],[0.0903,0.061],[0.0909,0.061],[0.142,0.0372],[0.3049,0.0491],[0.3327,0.061],[0.3333,0.061],[0.3845,0.0387],[0.4331,0.0402],[0.6263,0.0432],[0.7437,0.0357],[0.863,0.0372],[0.8636,0.0372],[0.9324,0.0551],[0.9697,0.0625],[0.0947,0.1057],[0.1073,0.0908],[0.4836,0.0818],[0.5461,0.0878],[0.8794,0.0774],[0.0366,0.1146],[0.1452,0.1176],[0.3371,0.1086],[0.387,0.1176],[0.4337,0.125],[0.5177,0.1205],[0.6181,0.1071],[0.7721,0.1131],[0.875,0.1265],[0.1174,0.1592],[0.3043,0.1503],[0.6105,0.1771],[0.8049,0.1533],[0.8801,0.1458],[0.0549,0.1801],[0.1843,0.2083],[0.3371,0.192],[0.4255,0.2083],[0.5461,0.183],[0.7595,0.1905],[0.125,0.2292],[0.2361,0.2247],[0.3668,0.2292],[0.6162,0.2411],[0.1357,0.2649],[0.1515,0.2827],[0.3068,0.2798],[0.3782,0.2649],[0.392,0.2842],[0.4912,0.2738],[0.5795,0.2619],[0.0972,0.3065],[0.1402,0.3125],[0.1856,0.2976],[0.3819,0.314],[0.1932,0.3854],[0.1484,0.3943]] },
    pe: { src: 'arte/cena-pe.webp', w: 768, h: 1376, fogo: [0.527, 0.605, 0.044, 0.04], tigela: [0.54, 0.528], fumaca: 0.3,
      feixe: [0.52, 0.16, 0.56, 0.45], porta: [0.82, 0.4], lua: [0.788, 0.066], foco: [0.53, 0.55], estrelas: [[0.0221,0.0094],[0.9844,0.0131],[0.082,0.0203],[0.1693,0.0305],[0.2122,0.0247],[0.3568,0.0334],[0.5964,0.0189],[0.6745,0.0291],[0.9336,0.0334],[0.3568,0.0356],[0.4062,0.0465],[0.4727,0.0487],[0.7174,0.0378],[0.901,0.0414],[0.9427,0.0385],[0.1536,0.0567],[0.2422,0.0581],[0.3385,0.0574],[0.1159,0.0836],[0.263,0.085],[0.3359,0.0792],[0.3893,0.0785],[0.4505,0.0756],[0.7539,0.0814],[0.0547,0.0879],[0.9193,0.0938],[0.2383,0.1119],[0.6445,0.1148],[0.8503,0.1105],[0.9831,0.1119],[0.1341,0.1301],[0.3125,0.1265],[0.7201,0.1337],[0.9245,0.1374],[0.9023,0.1555],[0.9583,0.149],[0.6667,0.1708],[0.7135,0.165],[0.1927,0.1846],[0.6328,0.1817],[0.1016,0.2078],[0.3203,0.2064],[0.8359,0.1991],[0.0573,0.2115],[0.4167,0.2129],[0.8021,0.2129],[0.8568,0.2108],[0.987,0.2188],[0.151,0.2311],[0.2669,0.2333],[0.4023,0.2427],[0.6888,0.2435],[0.7253,0.2355],[0.8867,0.2289],[0.9805,0.2347],[0.0586,0.2507],[0.2148,0.2478],[0.888,0.2594],[0.2669,0.2762],[0.388,0.2733],[0.0586,0.2929],[0.6628,0.2798],[0.3971,0.3023],[0.3216,0.3169],[0.3477,0.3176],[0.306,0.4353],[0.5807,0.4288]] },
  };
  const arte = {};
  function carregaArte(k) {
    if (arte[k]) return;
    const img = new Image(), a = arte[k] = { img, ok: false };
    img.onload = () => { a.ok = true; a.em = 0; };   // em: a hora do primeiro quadro, para a cena surgir aos poucos
    img.onerror = () => { a.falhou = true; };
    img.src = ARTE[k].src;
  }
  const qualArte = () => (H > W * 1.05 ? 'pe' : 'larga');
  // 0.54.3: a cena em vídeo (feita no Veo, pelo Gemini, a partir da pintura): um loop calmo, mudo (o som é o do jogo).
  // Enquanto o vídeo não roda (ou se falhar), fica a pintura animada por código.
  // foco: o meio da roda no quadro do vídeo, que nunca sai da tela
  // veu: o véu de noite sobre o feixe do vídeo [meio, meia largura no alto, até onde desce, meia largura embaixo]: a luz de Deus
  // fica sutil e delicada (o vídeo ainda trazia o feixe forte da pintura)
  const VIDEO = {
    larga: { src: 'arte/cena-larga.mp4', w: 1280, h: 720, foco: [0.6, 0.72], veu: [0.598, 0.062, 0.62, 0.11] },
    pe: { src: 'arte/cena-pe.mp4', w: 720, h: 1280, foco: [0.54, 0.55], veu: [0.54, 0.07, 0.5, 0.13] },
  };
  const video = {};
  Ab._video = video;   // para inspecionar no console
  function carregaVideo(k) {
    if (video[k] || !VIDEO[k] || typeof document === 'undefined') return;
    const el = document.createElement('video'), v = video[k] = { el, ok: false, em: 0 };
    el.muted = true; el.loop = true; el.playsInline = true; el.preload = 'auto';
    el.setAttribute('muted', ''); el.setAttribute('playsinline', '');
    el.addEventListener('playing', () => { v.ok = true; });
    el.addEventListener('error', () => { v.falhou = true; });
    el.src = VIDEO[k].src;
    const p = el.play(); if (p && p.catch) p.catch(() => { v.parado = true; });
  }
  function quadroVideo(now, k) {
    const D = VIDEO[k], v = video[k], el = v.el;
    if (el.paused && !v.parado) { const p = el.play(); if (p && p.catch) p.catch(() => { v.parado = true; }); }
    const vw = el.videoWidth || D.w, vh = el.videoHeight || D.h;
    let sc = Math.max(W / vw, H / vh) * 1.02;
    const livre = k === 'larga' ? cartaoDireita(now) : 0;
    // só um empurrão para a direita (60% do caminho): a roda sai de trás do cartão sem o vídeo crescer demais, e o plano continua aberto
    const tx = livre > 0 && livre < W * 0.75 ? W / 2 + ((livre + W) / 2 - W / 2) * 0.6 : W / 2;
    if (tx !== W / 2) sc = Math.max(sc, tx / D.foco[0] / vw, (W - tx) / (1 - D.foco[0]) / vw);
    const iw = vw * sc, ih = vh * sc;
    let ox = tx - D.foco[0] * iw, oy = H / 2 - D.foco[1] * ih;
    ox = Math.min(0, Math.max(W - iw, ox)) - mouse.x * W * 0.008; oy = Math.min(0, Math.max(H - ih, oy)) - mouse.y * H * 0.006;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.drawImage(el, ox, oy, iw, ih);
    if (D.veu) {   // camadas largas e fracas por fora, estreitas por dentro: borda macia, sem risco
      const [cx, w0, y1, w1] = D.veu, X = ox + cx * iw, Y1 = oy + y1 * ih;
      for (let q = 0; q < 6; q++) {
        const e = 1.7 - q * 0.17, a = 0.075 + q * 0.012;
        const g = ctx.createLinearGradient(0, oy, 0, Y1);
        g.addColorStop(0, 'rgba(14,22,52,' + a.toFixed(3) + ')'); g.addColorStop(0.55, 'rgba(14,22,52,' + (a * 0.6).toFixed(3) + ')'); g.addColorStop(1, 'rgba(14,22,52,0)');
        ctx.fillStyle = g; ctx.beginPath();
        ctx.moveTo(X - w0 * e * iw, oy); ctx.lineTo(X + w0 * e * iw, oy); ctx.lineTo(X + w1 * e * iw, Y1); ctx.lineTo(X - w1 * e * iw, Y1); ctx.closePath(); ctx.fill();
      }
    }
    const g = ctx.createRadialGradient(W * 0.55, H * 0.5, Math.min(W, H) * 0.35, W * 0.55, H * 0.5, Math.max(W, H) * 0.85);
    g.addColorStop(0, 'rgba(8,12,30,0)'); g.addColorStop(1, 'rgba(8,12,30,0.35)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    // a troca da pintura para o vídeo é um esmaecer, sem pulo
    if (!v.em) v.em = now;
    const fade = 1 - Math.min(1, (now - v.em) / 900);
    if (fade > 0 && arte[k] && arte[k].ok) { ctx.globalAlpha = fade * fade; quadroArte(now); ctx.globalAlpha = 1; }
  }
  let V = null;   // o que anda no modo arte (vaga-lumes, faíscas, pó, estrela cadente)
  function vivos(D) {
    const r = rnd(4321);
    V = { k: D, faisca: [], vaga: [], po: [], ceu: [], cadente: { t: 6, x: 0, y: 0, vx: 0, vy: 0, vida: 0 } };
    for (let i = 0; i < 30; i++) V.faisca.push({ f: r(), v: 0.28 + r() * 0.35, d: (r() - 0.5) * 2, w: r() * 6 });
    for (let i = 0; i < 34; i++) V.vaga.push({ u: r(), v: 0.45 + r() * 0.55, f: r() * 6, vx: (r() - 0.5) * 0.012, vy: (r() - 0.5) * 0.008 });
    for (let i = 0; i < 60; i++) V.ceu.push([r(), r(), 0.5 + r() * 0.5]);
    for (let i = 0; i < 46; i++) V.po.push({ u: r(), d: r() * 2 - 1, v: 0.018 + r() * 0.025, f: r() * 6, r: 0.6 + r() * 1.3 });
  }
  // a borda direita do cartão do menu na tela de título (lida a cada meio segundo; 0 se ele estiver embaixo, no celular)
  let cartao = { at: -1e9, x: 0 };
  function cartaoDireita(now) {
    if (now - cartao.at > 500) {
      cartao.at = now;
      const el = typeof document !== 'undefined' && document.querySelector('#scr-title .title-card');
      const r = el && el.getBoundingClientRect();
      cartao.x = r && r.width > 0 && r.left < W * 0.3 && r.right < W * 0.7 ? r.right + 16 : 0;
    }
    return cartao.x;
  }
  function quadroArte(now) {
    const k = qualArte(), D = ARTE[k], A = arte[k];
    const dt = last ? Math.min(0.1, (now - last) / 1000) : 0;
    last = now;
    const t = calmo ? 0 : (now - t0) / 1000;
    if (!V || V.k !== k) vivos(k);
    mouse.x += (mouse.tx - mouse.x) * Math.min(1, dt * 2); mouse.y += (mouse.ty - mouse.y) * Math.min(1, dt * 2);
    // a imagem cobre a tela, respirando devagar (zoom de 1,03 a 1,06), com o foco sempre à vista e um leve paralaxe
    const zoom = 1.045 + 0.015 * Math.sin(t * 0.06);
    // a larga (21:9) não cobre a altura toda: assim o lado calmo da esquerda não some numa tela 16:9; o céu de cima
    // se prolonga esticando a faixa do topo da pintura (só céu e o feixe), com estrelas salpicadas
    const fat = k === 'larga' ? 0.85 : 1;
    let sc = Math.max(W / D.w, H * fat / D.h) * zoom;
    // 0.54: em tela mais quadrada (4:3, 16:10) o cartão do menu, à esquerda, cobria a roda: o foco vai para o meio do
    // espaço livre à direita do cartão, e a imagem cresce o bastante para chegar lá sem mostrar a borda
    const livre = k === 'larga' ? cartaoDireita(now) : 0;
    const tx = livre > 0 && livre < W * 0.75 ? (livre + W) / 2 : W / 2;
    const fx = tx !== W / 2 ? 0.685 : D.foco[0];   // o meio da roda (da pessoa da esquerda à cauda da raposa), um pouco à direita do fogo
    if (tx !== W / 2) sc = Math.max(sc, tx / fx / D.w * zoom, (W - tx) / (1 - fx) / D.w * zoom);
    const iw = D.w * sc, ih = D.h * sc;
    let ox = tx - fx * iw, oy = H / 2 - D.foco[1] * ih;
    ox = Math.min(0, Math.max(W - iw, ox)) - mouse.x * W * 0.012; oy = (ih < H ? H - ih : Math.min(0, Math.max(H - ih, oy))) - mouse.y * H * 0.01;
    const P2 = (u, v) => [ox + u * iw, oy + v * ih];
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (oy > 0) ctx.drawImage(A.img, 0, 0, D.w, 3, ox, -2, iw, oy + 4);
    ctx.drawImage(A.img, ox, oy, iw, ih);
    const u = sc * 1.1;   // escala de detalhe (1 = a imagem larga em tamanho real)
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    // as estrelas piscando
    for (let i = 0; i < D.estrelas.length; i++) {
      const e = D.estrelas[i], a = Math.pow(Math.max(0, Math.sin(t * (0.6 + (i % 7) * 0.17) + i * 2.3)), 6) * 0.85;
      if (a < 0.03) continue;
      const [x, y] = P2(e[0], e[1]), rr = (2.2 + (i % 3)) * sc;
      ctx.fillStyle = 'rgba(255,250,225,' + a.toFixed(3) + ')';
      ctx.fillRect(x - rr * 1.6, y - 0.5, rr * 3.2, 1); ctx.fillRect(x - 0.5, y - rr * 1.6, 1, rr * 3.2);
      const g = ctx.createRadialGradient(x, y, 0, x, y, rr); g.addColorStop(0, 'rgba(255,250,225,' + (a * 0.8).toFixed(3) + ')'); g.addColorStop(1, 'rgba(255,250,225,0)');
      ctx.fillStyle = g; ctx.fillRect(x - rr, y - rr, rr * 2, rr * 2);
    }
    for (let i = 0; oy > 4 && i < V.ceu.length; i++) {   // as estrelas do céu prolongado
      const e = V.ceu[i], y = e[1] * oy, x = e[0] * W, a = (0.35 + 0.4 * Math.pow(Math.max(0, Math.sin(t * (0.5 + (i % 5) * 0.2) + i)), 3)) * e[2];
      ctx.fillStyle = 'rgba(240,244,255,' + a.toFixed(3) + ')'; ctx.fillRect(x, y, e[2] > 0.8 ? 2 : 1.3, e[2] > 0.8 ? 2 : 1.3);
    }
    // a lua: o halo respira
    { const [x, y] = P2(D.lua[0], D.lua[1]), rr = 70 * sc * (1 + 0.06 * Math.sin(t * 0.5)); const g = ctx.createRadialGradient(x, y, 0, x, y, rr); g.addColorStop(0, 'rgba(255,248,215,0.14)'); g.addColorStop(1, 'rgba(255,248,215,0)'); ctx.fillStyle = g; ctx.fillRect(x - rr, y - rr, rr * 2, rr * 2); }
    // a estrela cadente, de vez em quando
    const c = V.cadente;
    c.t -= dt;
    if (c.t <= 0 && c.vida <= 0 && !calmo) { c.vida = 1; c.x = W * (0.2 + Math.random() * 0.6); c.y = H * (0.04 + Math.random() * 0.15); c.vx = (Math.random() < 0.5 ? -1 : 1) * W * 0.5; c.vy = H * 0.16; c.t = 9 + Math.random() * 14; }
    if (c.vida > 0) {
      c.vida -= dt * 1.4; c.x += c.vx * dt; c.y += c.vy * dt;
      const a = Math.sin(Math.max(0, c.vida) * Math.PI), l = 0.12;
      const g = ctx.createLinearGradient(c.x, c.y, c.x - c.vx * l, c.y - c.vy * l);
      g.addColorStop(0, 'rgba(255,250,230,' + (0.9 * a).toFixed(3) + ')'); g.addColorStop(1, 'rgba(255,250,230,0)');
      ctx.strokeStyle = g; ctx.lineWidth = 2; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(c.x, c.y); ctx.lineTo(c.x - c.vx * l, c.y - c.vy * l); ctx.stroke();
    }
    // o feixe de luz: respira, e o pó dourado desce dentro dele
    const pulso = 0.5 + 0.5 * Math.sin(t * 0.55);
    const bx0 = P2(D.feixe[0], 0)[0], by0 = Math.min(0, oy) - 10, [bx1, by1] = P2(D.fogo[0], D.feixe[2]);
    const wt = D.feixe[1] * iw, wb = D.feixe[3] * iw;
    for (let q = 0; q < 6; q++) {
      const v = q / 5, lt = wt * (1 - v * 0.7) / 2, lb = wb * (1 - v * 0.75) / 2;
      const g = ctx.createLinearGradient(0, by0, 0, by1);
      const a = (0.005 + v * 0.004) * (0.7 + 0.6 * pulso);   // 0.54.3: luz mais delicada (o usuário achou forte)
      g.addColorStop(0, 'rgba(255,226,160,' + (a * 1.4).toFixed(3) + ')'); g.addColorStop(0.7, 'rgba(255,226,160,' + a.toFixed(3) + ')'); g.addColorStop(1, 'rgba(255,226,160,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(bx0 - lt, by0); ctx.lineTo(bx0 + lt, by0); ctx.lineTo(bx1 + lb, by1); ctx.lineTo(bx1 - lb, by1); ctx.closePath(); ctx.fill();
    }
    for (const p of V.po) {
      p.u = (p.u + p.v * dt * (calmo ? 0 : 1)) % 1;
      const y = by0 + (by1 - by0) * p.u, larg = (wt + (wb - wt) * p.u) * 0.45, x = bx0 + (bx1 - bx0) * p.u + p.d * larg + Math.sin(t * 0.7 + p.f) * 6 * sc;
      const a = 0.3 * Math.sin(p.u * Math.PI) * (0.6 + 0.4 * Math.sin(t * 2 + p.f));
      ctx.fillStyle = 'rgba(255,238,190,' + a.toFixed(3) + ')'; ctx.beginPath(); ctx.arc(x, y, p.r * Math.max(0.8, u * 1.6), 0, TAU); ctx.fill();
    }
    // a fumaça da erva: novelos macios subindo da tigela, do lilás ao verde-água, por cima dos que a pintura já tem
    { const [tx, ty] = P2(D.tigela[0], D.tigela[1]), topo = oy + D.fumaca * ih, N = 40;
      for (let i = 0; i < N; i++) {
        const q = (t * 0.05 + i / N) % 1, x = tx + Math.sin(q * 8 + t * 0.6 + i * 0.9) * 26 * sc * q + Math.sin(i * 2.7) * 4 * sc, y = ty - (ty - topo) * q;
        const hue = i % 2 ? 280 - q * 40 : 170 - q * 20, a = 0.13 * (1 - q) * Math.min(1, q * 8), rr = (8 + q * 34) * sc;
        const g = ctx.createRadialGradient(x, y, 0, x, y, rr); g.addColorStop(0, 'hsla(' + hue.toFixed(0) + ',80%,75%,' + a.toFixed(3) + ')'); g.addColorStop(1, 'hsla(' + hue.toFixed(0) + ',80%,75%,0)');
        ctx.fillStyle = g; ctx.fillRect(x - rr, y - rr, rr * 2, rr * 2);
      }
      const gb = ctx.createRadialGradient(tx, ty, 0, tx, ty, 60 * sc), ab = 0.12 + 0.06 * Math.sin(t * 1.7);
      gb.addColorStop(0, 'rgba(190,160,255,' + ab.toFixed(3) + ')'); gb.addColorStop(1, 'rgba(150,230,220,0)'); ctx.fillStyle = gb; ctx.fillRect(tx - 60 * sc, ty - 60 * sc, 120 * sc, 120 * sc);
    }
    // o fogo: chama que treme por cima da pintada, o clarão no chão e as faíscas
    { const [fx, fb] = P2(D.fogo[0], D.fogo[1]), fh = D.fogo[2] * ih, fw = D.fogo[3] * iw;
      const fl = 0.75 + 0.25 * Math.sin(t * 7.3) * Math.sin(t * 3.1 + 1) + 0.1 * Math.sin(t * 13);
      const gc = ctx.createRadialGradient(fx, fb - fh * 0.4, 0, fx, fb - fh * 0.4, fh * 4.2);
      gc.addColorStop(0, 'rgba(255,160,70,' + (0.22 * fl).toFixed(3) + ')'); gc.addColorStop(0.45, 'rgba(255,140,60,' + (0.07 * fl).toFixed(3) + ')'); gc.addColorStop(1, 'rgba(255,140,60,0)');
      ctx.fillStyle = gc; ctx.fillRect(fx - fh * 4.2, fb - fh * 4.6, fh * 8.4, fh * 8.4);
      const lingua = (fase, lw, alt, cor) => {
        const bal = Math.sin(t * 7 + fase) * lw * 0.35 + Math.sin(t * 11.3 + fase * 2) * lw * 0.15, h = alt * (0.8 + 0.2 * Math.sin(t * 9 + fase * 3));
        ctx.fillStyle = cor; ctx.beginPath(); ctx.moveTo(fx - lw, fb - fh * 0.08);
        ctx.quadraticCurveTo(fx - lw, fb - h * 0.5, fx + bal, fb - h); ctx.quadraticCurveTo(fx + lw, fb - h * 0.5, fx + lw, fb - fh * 0.08); ctx.closePath(); ctx.fill();
      };
      lingua(0, fw * 0.9, fh * 1.05, 'rgba(255,120,40,0.16)');
      lingua(1.7, fw * 0.6, fh * 0.85, 'rgba(255,190,80,0.2)');
      lingua(3.3, fw * 0.32, fh * 0.6, 'rgba(255,240,190,0.22)');
      for (const p of V.faisca) {
        const q = (t * p.v + p.f) % 1, x = fx + p.d * fw * 0.6 + Math.sin(q * 8 + p.w) * fw * 0.8 * q, y = fb - fh * 0.6 - q * fh * 4.5;
        ctx.fillStyle = 'rgba(255,' + Math.round(210 - 100 * q) + ',100,' + (0.9 * (1 - q)).toFixed(3) + ')';
        const rr = Math.max(1, 2.2 * sc * (1 - q * 0.5)); ctx.fillRect(x, y, rr, rr);
      }
    }
    // a porta da cabana: a luz de dentro tremendo
    { const [x, y] = P2(D.porta[0], D.porta[1]), rr = 90 * sc, a = 0.13 + 0.06 * Math.sin(t * 6.1) * Math.sin(t * 2.3);
      const g = ctx.createRadialGradient(x, y, 0, x, y, rr); g.addColorStop(0, 'rgba(255,180,90,' + a.toFixed(3) + ')'); g.addColorStop(1, 'rgba(255,180,90,0)'); ctx.fillStyle = g; ctx.fillRect(x - rr, y - rr, rr * 2, rr * 2); }
    // vaga-lumes no capim
    for (const v of V.vaga) {
      if (!calmo) { v.u += (v.vx + Math.sin(t * 0.7 + v.f) * 0.006) * dt; v.v += (v.vy + Math.cos(t * 0.5 + v.f) * 0.004) * dt; }
      if (v.u < -0.02) v.u = 1.02; if (v.u > 1.02) v.u = -0.02;
      if (v.v < 0.45) v.vy = Math.abs(v.vy); if (v.v > 1) v.vy = -Math.abs(v.vy);
      const a = Math.pow(Math.max(0, Math.sin(t * 1.1 + v.f * 3)), 4);
      if (a < 0.02) continue;
      const [x, y] = P2(v.u, v.v), rr = 9 * sc;
      const g = ctx.createRadialGradient(x, y, 0, x, y, rr); g.addColorStop(0, 'rgba(225,255,150,' + (0.85 * a).toFixed(3) + ')'); g.addColorStop(1, 'rgba(225,255,150,0)');
      ctx.fillStyle = g; ctx.fillRect(x - rr, y - rr, rr * 2, rr * 2);
    }
    ctx.restore();
    // vinheta de leve, para o menu e o logo lerem bem
    const g = ctx.createRadialGradient(W * 0.55, H * 0.5, Math.min(W, H) * 0.35, W * 0.55, H * 0.5, Math.max(W, H) * 0.85);
    g.addColorStop(0, 'rgba(8,12,30,0)'); g.addColorStop(1, 'rgba(8,12,30,0.4)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    // 0.54: a cena surge do azul da noite em pouco mais de um segundo, em vez de aparecer de uma vez
    if (!A.em) A.em = now;
    const fade = 1 - Math.min(1, (now - A.em) / 1300);
    if (fade > 0) { ctx.fillStyle = 'rgba(13,21,48,' + (fade * fade).toFixed(3) + ')'; ctx.fillRect(0, 0, W, H); }
  }

  // ---------- desenhar um quadro (a cena por código, de reserva) ----------
  // o deslocamento do paralaxe de uma camada (f: 0 fica parada, 1 anda junto com o mouse)
  const sx = (f) => -mouse.x * L.ox * f, sy = (f) => -mouse.y * L.oy * f * 0.6;
  Ab.frame = function (now) {
    if (!on || !ctx || !L) return;
    const ka = qualArte();
    carregaArte(ka); carregaVideo(ka);
    if (video[ka] && video[ka].ok && !video[ka].falhou && video[ka].el.readyState >= 2) { quadroVideo(now, ka); return; }
    if (arte[ka].ok) { quadroArte(now); return; }
    if (!arte[ka].falhou) { ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.fillStyle = '#0d1530'; ctx.fillRect(0, 0, W, H); return; }   // carregando
    const dt = last ? Math.min(0.1, (now - last) / 1000) : 0;
    last = now;
    const t = calmo ? 0 : (now - t0) / 1000, s = L.s;
    mouse.x += (mouse.tx - mouse.x) * Math.min(1, dt * 2); mouse.y += (mouse.ty - mouse.y) * Math.min(1, dt * 2);
    const lay = (c, f) => ctx.drawImage(c, -L.ox + sx(f), -L.oy + sy(f), L.w, L.h);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    lay(L.ceu, 0.05);
    estrelas(t);
    lay(L.serras, 0.2);
    nevoa(t, s);
    lay(L.morros, 0.4);
    lay(L.clareira, 0.7);
    const gx = sx(0.7), gy = sy(0.7);
    cabanaViva(t, s, gx, gy);
    feixe(t, s, gx, gy);
    // a roda: quem está atrás do fogo, o fogo e a erva, quem está na frente
    const F = { x: L.F.x + gx, y: L.F.y + gy };
    const atras = L.gente.filter((g) => g.dy < 0), frente = L.gente.filter((g) => g.dy >= 0);
    for (const g of atras) sentado(g, F, t, s);
    fogueira(t, s, F);
    tigela(t, s, F);
    for (const g of frente) sentado(g, F, t, s);
    brilhoFogo(t, s, F);
    fumacaSonho(t, s, F);
    faiscas(t, s, F);
    po(t, dt, s, F);
    // a frente
    ctx.save(); const bal = Math.sin(t * 0.6) * 0.004; ctx.translate(W * 0.5, H); ctx.transform(1, 0, bal, 1, 0, 0); ctx.translate(-W * 0.5, -H);
    lay(L.frente, 1); ctx.restore();
    capim(t, s);
    vagalumes(t, dt, s);
    // vinheta da noite
    const g = ctx.createRadialGradient(W * 0.55, H * 0.55, Math.min(W, H) * 0.3, W * 0.55, H * 0.55, Math.max(W, H) * 0.85);
    g.addColorStop(0, 'rgba(8,12,30,0)'); g.addColorStop(1, 'rgba(8,12,30,0.5)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  };

  function estrelas(t) {
    const ox = sx(0.05), oy = sy(0.05);
    for (const e of L.estrelas) {
      const a = e.a * (0.55 + 0.45 * Math.sin(t * e.v + e.f));
      ctx.fillStyle = 'rgba(235,240,255,' + a.toFixed(3) + ')';
      ctx.fillRect(e.x + ox, e.y + oy, e.r, e.r);
    }
  }
  function nevoa(t, s) {
    for (let k = 0; k < 3; k++) {
      const y = L.hz + s * (0.03 + k * 0.05), x = ((t * s * 0.008 * (k + 1) + k * W * 0.4) % (W * 1.6)) - W * 0.3;
      const g = ctx.createRadialGradient(x, y, 0, x, y, s * 0.45);
      g.addColorStop(0, 'rgba(' + P.nevoa + ',0.13)'); g.addColorStop(1, 'rgba(' + P.nevoa + ',0)');
      ctx.fillStyle = g; ctx.fillRect(x - s * 0.45, y - s * 0.15, s * 0.9, s * 0.3);
    }
  }
  function cabanaViva(t, s, gx, gy) {
    const c = L.cabana, X = c.x + gx, Y = c.y + gy, u = c.u;
    // a porta respira com o fogo de dentro
    const a = 0.32 + 0.12 * Math.sin(t * 7) * Math.sin(t * 3.1);
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    const g = ctx.createRadialGradient(X, Y - u * 0.3, 0, X, Y - u * 0.3, u * 1.4);
    g.addColorStop(0, 'rgba(255,170,80,' + a.toFixed(3) + ')'); g.addColorStop(1, 'rgba(255,170,80,0)');
    ctx.fillStyle = g; ctx.fillRect(X - u * 1.4, Y - u * 1.7, u * 2.8, u * 2.8);
    ctx.restore();
    // um fio de fumaça saindo pelo alto do sapê
    for (let q = 0; q < 6; q++) {
      const v = (t * 0.1 + q / 6) % 1;
      ctx.fillStyle = 'rgba(170,180,200,' + (0.16 * (1 - v)).toFixed(3) + ')';
      ctx.beginPath(); ctx.arc(X + Math.sin(v * 5 + t * 0.4) * u * 0.25 + v * u * 0.5, Y - u * 2.4 - v * s * 0.12, u * (0.12 + v * 0.35), 0, TAU); ctx.fill();
    }
  }
  // a luz divina: desce do alto num cone largo, mais forte no meio, e acende o chão da roda
  function feixe(t, s, gx, gy) {
    const F = { x: L.F.x + gx, y: L.F.y + gy }, topX = L.F.x + sx(0.3), pulso = 0.85 + 0.15 * Math.sin(t * 0.6);
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    // a fonte no alto
    const gs = ctx.createRadialGradient(topX, -s * 0.05, 0, topX, -s * 0.05, s * 0.55);
    gs.addColorStop(0, 'rgba(' + P.luz + ',' + (0.4 * pulso).toFixed(3) + ')'); gs.addColorStop(1, 'rgba(' + P.luz + ',0)');
    ctx.fillStyle = gs; ctx.fillRect(topX - s * 0.55, -s * 0.6, s * 1.1, s * 1.1);
    for (let q = 0; q < 9; q++) {
      const v = q / 8, lt = 0.075 - v * 0.06, lb = 0.56 - v * 0.44, a = 0.022 + v * 0.012;
      const g = ctx.createLinearGradient(0, 0, 0, F.y + L.ry);
      g.addColorStop(0, 'rgba(' + P.luz + ',' + (a * 1.6 * pulso).toFixed(3) + ')');
      g.addColorStop(0.6, 'rgba(' + P.luz + ',' + (a * 0.8 * pulso).toFixed(3) + ')');
      g.addColorStop(1, 'rgba(' + P.luz + ',' + (a * 1.3 * pulso).toFixed(3) + ')');
      ctx.fillStyle = g; ctx.beginPath();
      ctx.moveTo(topX - s * lt, 0); ctx.lineTo(topX + s * lt, 0);
      ctx.lineTo(F.x + s * lb * 0.5, F.y + L.ry); ctx.lineTo(F.x - s * lb * 0.5, F.y + L.ry); ctx.closePath(); ctx.fill();
    }
    // o chão aceso
    ctx.translate(F.x, F.y); ctx.scale(1, 0.32);
    const gc = ctx.createRadialGradient(0, 0, 0, 0, 0, s * 0.32);
    gc.addColorStop(0, 'rgba(' + P.luz + ',' + (0.3 * pulso).toFixed(3) + ')'); gc.addColorStop(1, 'rgba(' + P.luz + ',0)');
    ctx.fillStyle = gc; ctx.beginPath(); ctx.arc(0, 0, s * 0.32, 0, TAU); ctx.fill();
    ctx.restore();
  }
  // uma pessoa sentada de lado, recostada nas mãos, com o rosto virado para a luz lá em cima
  function sentado(g, F, t, s) {
    const d = POVO[g.p], dir = g.dir, k = s * 0.085 * d.alt, kw = k * d.larg;
    const X = F.x + g.dx, Y = F.y + g.dy, resp = Math.sin(t * 0.9 + g.f) * k * 0.008;
    // sombra
    ctx.fillStyle = 'rgba(10,15,20,0.35)'; ctx.beginPath(); ctx.ellipse(X + dir * kw * 0.05, Y + k * 0.02, kw * 0.55, k * 0.08, 0, 0, TAU); ctx.fill();
    // o rabo do povo-fera, enrolado no chão atrás
    if (g.p === 'fera') {
      const b = Math.sin(t * 1.3 + g.f) * k * 0.08;
      ctx.strokeStyle = d.pele; ctx.lineWidth = k * 0.1; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(X - dir * kw * 0.2, Y - k * 0.06); ctx.quadraticCurveTo(X - dir * kw * 0.6, Y + k * 0.02, X - dir * kw * 0.72 + b, Y - k * 0.22); ctx.stroke();
      ctx.strokeStyle = d.foc; ctx.lineWidth = k * 0.11; ctx.beginPath(); ctx.moveTo(X - dir * kw * 0.71 + b, Y - k * 0.2); ctx.lineTo(X - dir * kw * 0.73 + b, Y - k * 0.27); ctx.stroke();
    }
    // o braço de trás, apoiado no chão
    ctx.strokeStyle = d.roupa2; ctx.lineCap = 'round'; ctx.lineWidth = kw * 0.12;
    ctx.beginPath(); ctx.moveTo(X - dir * kw * 0.06, Y - k * 0.66 + resp); ctx.lineTo(X - dir * kw * 0.38, Y - k * 0.03); ctx.stroke();
    // pernas dobradas
    ctx.fillStyle = d.calca; ctx.beginPath(); ctx.ellipse(X + dir * kw * 0.28, Y - k * 0.11, kw * 0.36, k * 0.12, dir * -0.12, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.ellipse(X + dir * kw * 0.5, Y - k * 0.2, kw * 0.1, k * 0.14, 0, 0, TAU); ctx.fill();
    // o tronco, um pouco para trás (está olhando para cima)
    ctx.fillStyle = d.roupa; ctx.beginPath();
    ctx.moveTo(X - dir * kw * 0.24, Y - k * 0.04);
    ctx.lineTo(X - dir * kw * 0.2, Y - k * 0.7 + resp);
    ctx.quadraticCurveTo(X - dir * kw * 0.02, Y - k * 0.8 + resp, X + dir * kw * 0.16, Y - k * 0.68 + resp);
    ctx.lineTo(X + dir * kw * 0.24, Y - k * 0.08);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = d.roupa2; ctx.fillRect(X - kw * 0.22, Y - k * 0.3, kw * 0.44, k * 0.06);   // o cinto
    // o braço da frente, a mão no joelho
    ctx.strokeStyle = d.roupa; ctx.lineWidth = kw * 0.12;
    ctx.beginPath(); ctx.moveTo(X + dir * kw * 0.05, Y - k * 0.64 + resp); ctx.quadraticCurveTo(X + dir * kw * 0.22, Y - k * 0.42, X + dir * kw * 0.44, Y - k * 0.3); ctx.stroke();
    ctx.fillStyle = d.pele; ctx.beginPath(); ctx.arc(X + dir * kw * 0.46, Y - k * 0.29, kw * 0.055, 0, TAU); ctx.fill();
    // a cabeça, inclinada para trás: tudo nela gira pelo ângulo do rosto (fi), que aponta para o alto e para o fogo
    const r = k * 0.19 * (g.p === 'anao' ? 1.1 : 1), hx = X - dir * kw * 0.03, hy = Y - k * 0.92 + resp + Math.sin(t * 0.4 + g.f) * k * 0.012;
    const D = Math.PI / 180, fi = dir > 0 ? -58 * D : -122 * D, topo = fi - dir * 90 * D;
    const em = (a, rr) => [hx + Math.cos(a) * r * rr, hy + Math.sin(a) * r * rr];
    if (g.p === 'elfo') {   // o cabelo comprido descendo nas costas
      const [ax, ay] = em(topo, 0.9);
      ctx.fillStyle = d.cab; ctx.beginPath(); ctx.moveTo(ax, ay); ctx.quadraticCurveTo(hx - dir * r * 1.3, hy + r * 0.6, hx - dir * r * 0.8, hy + r * 2.4); ctx.lineTo(hx - dir * r * 0.35, hy + r * 1.6); ctx.lineTo(hx, hy); ctx.closePath(); ctx.fill();
    }
    ctx.fillStyle = d.pele; ctx.beginPath(); ctx.arc(hx, hy, r, 0, TAU); ctx.fill();
    // o rosto: nariz (ou focinho) apontando para a luz, o olho aberto para o alto
    if (g.p === 'fera') {
      const [mx, my] = em(fi, 0.95), [nx, ny] = em(fi, 1.32);
      ctx.fillStyle = d.foc; ctx.beginPath(); ctx.ellipse(mx, my, r * 0.45, r * 0.3, fi, 0, TAU); ctx.fill();
      ctx.fillStyle = '#2a1c14'; ctx.beginPath(); ctx.arc(nx, ny, r * 0.12, 0, TAU); ctx.fill();
    } else {
      const [ax, ay] = em(fi - dir * 22 * D, 0.92), [bx, by] = em(fi, 1.28), [cx, cy] = em(fi + dir * 18 * D, 0.92);
      ctx.fillStyle = d.pele; ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(bx, by); ctx.lineTo(cx, cy); ctx.closePath(); ctx.fill();
    }
    { const [ex, ey] = em(fi - dir * 30 * D, 0.58); ctx.fillStyle = '#1d1512'; ctx.beginPath(); ctx.arc(ex, ey, Math.max(0.9, r * 0.09), 0, TAU); ctx.fill(); }
    // o cabelo (ou o pelo): a nuca e o alto, o lado de trás da cabeça
    ctx.fillStyle = d.cab; ctx.beginPath(); ctx.moveTo(hx, hy);
    ctx.arc(hx, hy, r * 1.04, fi + dir * 95 * D, fi + dir * 285 * D, dir < 0); ctx.closePath(); ctx.fill();
    if (g.p === 'elfo') {   // a orelha pontuda, saindo para trás
      const [ax, ay] = em(fi + dir * 150 * D, 0.2), [bx, by] = em(fi + dir * 200 * D, 2.0), [cx, cy] = em(fi + dir * 185 * D, 0.55);
      ctx.fillStyle = d.pele; ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(bx, by); ctx.lineTo(cx, cy); ctx.closePath(); ctx.fill();
    } else if (g.p === 'fera') {   // as orelhas de bicho, no alto da cabeça
      for (const o of [-24, 22]) {
        const a = topo + dir * o * D, [ax, ay] = em(a - 16 * D, 0.82), [bx, by] = em(a, 1.75), [cx, cy] = em(a + 16 * D, 0.82);
        ctx.fillStyle = d.cab; ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(bx, by); ctx.lineTo(cx, cy); ctx.closePath(); ctx.fill();
        const [ix, iy] = em(a, 1.45); ctx.fillStyle = 'rgba(230,170,150,0.75)'; ctx.beginPath(); ctx.moveTo((ax + ix) / 2, (ay + iy) / 2); ctx.lineTo(ix, iy); ctx.lineTo((cx + ix) / 2, (cy + iy) / 2); ctx.closePath(); ctx.fill();
      }
    } else if (g.p === 'anao') {   // a barba farta caindo do queixo para o peito, e o gorro
      const [ax, ay] = em(fi + dir * 25 * D, 0.95), [bx, by] = em(fi + dir * 120 * D, 0.7);
      ctx.fillStyle = d.cab; ctx.beginPath(); ctx.moveTo(ax, ay); ctx.quadraticCurveTo(hx + dir * r * 1.35, hy + r * 1.0, hx + dir * r * 0.55, hy + r * 1.9); ctx.quadraticCurveTo(hx + dir * r * 0.05, hy + r * 1.3, bx, by); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#5b3a6e'; ctx.beginPath(); ctx.arc(hx, hy, r * 1.08, topo - dir * 15 * D - 55 * D, topo - dir * 15 * D + 55 * D); ctx.closePath(); ctx.fill();
      const [px, py] = em(topo - dir * 10 * D, 1.45); ctx.beginPath(); ctx.moveTo(...em(topo - 40 * D, 1.0)); ctx.lineTo(px, py); ctx.lineTo(...em(topo + 40 * D, 1.0)); ctx.closePath(); ctx.fill();
    }
    // as bordas acesas: a luz de cima no alto da cabeça e nos ombros, o fogo do lado do rosto
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round';
    ctx.strokeStyle = 'rgba(' + P.luz + ',0.42)'; ctx.lineWidth = Math.max(1, k * 0.03);
    ctx.beginPath(); ctx.arc(hx, hy, r * 1.04, Math.min(topo, fi) - 25 * D, Math.max(topo, fi) + 25 * D); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(X - dir * kw * 0.2, Y - k * 0.7 + resp); ctx.quadraticCurveTo(X - dir * kw * 0.02, Y - k * 0.8 + resp, X + dir * kw * 0.16, Y - k * 0.68 + resp); ctx.stroke();
    const fl = 0.32 + 0.14 * Math.sin(t * 8 + g.f) * Math.sin(t * 3.7);
    ctx.strokeStyle = 'rgba(' + P.fogo + ',' + fl.toFixed(3) + ')'; ctx.lineWidth = Math.max(1, k * 0.04);
    ctx.beginPath(); ctx.moveTo(X + dir * kw * 0.18, Y - k * 0.64 + resp); ctx.lineTo(X + dir * kw * 0.26, Y - k * 0.1); ctx.stroke();
    ctx.restore();
  }
  function fogueira(t, s, F) {
    const a = s * 0.05;
    const ch = (fase, larg, alt, cor) => {
      const bal = Math.sin(t * 7 + fase) * larg * 0.25 + Math.sin(t * 11.3 + fase * 2) * larg * 0.12;
      const h = alt * (0.85 + 0.15 * Math.sin(t * 9 + fase * 3));
      ctx.fillStyle = cor; ctx.beginPath();
      ctx.moveTo(F.x - larg, F.y);
      ctx.quadraticCurveTo(F.x - larg * 1.05, F.y - h * 0.45, F.x + bal, F.y - h);
      ctx.quadraticCurveTo(F.x + larg * 1.05, F.y - h * 0.45, F.x + larg, F.y);
      ctx.closePath(); ctx.fill();
    };
    ch(0, a * 0.55, a * 1.5, '#d9452b');
    ch(1.3, a * 0.42, a * 1.2, '#f58a2c');
    ch(2.7, a * 0.3, a * 0.95, '#ffc247');
    ch(4.1, a * 0.16, a * 0.6, '#fff1b8');
    // as brasas
    ctx.fillStyle = 'rgba(255,120,40,' + (0.6 + 0.3 * Math.sin(t * 5)).toFixed(2) + ')';
    for (let k = 0; k < 5; k++) ctx.fillRect(F.x - a * 0.5 + k * a * 0.22, F.y - a * 0.02 + (k % 2) * a * 0.04, a * 0.08, a * 0.05);
  }
  function brilhoFogo(t, s, F) {
    const a = 0.3 + 0.07 * Math.sin(t * 6.1) * Math.sin(t * 2.3);
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    const g = ctx.createRadialGradient(F.x, F.y - s * 0.03, 0, F.x, F.y - s * 0.03, s * 0.36);
    g.addColorStop(0, 'rgba(' + P.fogo + ',' + a.toFixed(3) + ')'); g.addColorStop(0.4, 'rgba(' + P.fogo + ',' + (a * 0.35).toFixed(3) + ')'); g.addColorStop(1, 'rgba(' + P.fogo + ',0)');
    ctx.fillStyle = g; ctx.fillRect(F.x - s * 0.36, F.y - s * 0.39, s * 0.72, s * 0.72);
    ctx.restore();
  }
  // a tigela de barro com a erva-do-sonho, que brilha
  function tigela(t, s, F) {
    const X = F.x + L.tigela.dx, Y = F.y + L.tigela.dy, b = s * 0.022;
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    const gl = ctx.createRadialGradient(X, Y - b * 0.6, 0, X, Y - b * 0.6, b * 3.5);
    gl.addColorStop(0, 'rgba(150,120,255,' + (0.35 + 0.1 * Math.sin(t * 1.7)).toFixed(3) + ')'); gl.addColorStop(1, 'rgba(120,220,220,0)');
    ctx.fillStyle = gl; ctx.fillRect(X - b * 3.5, Y - b * 4, b * 7, b * 7);
    ctx.restore();
    ctx.fillStyle = '#7a4128'; ctx.beginPath(); ctx.ellipse(X, Y - b * 0.35, b, b * 0.55, 0, 0, Math.PI); ctx.fill();
    for (let k = 0; k < 5; k++) { ctx.fillStyle = k % 2 ? '#a6f0dc' : '#c7b0ff'; ctx.beginPath(); ctx.ellipse(X + (k - 2) * b * 0.32, Y - b * 0.55 - (k % 2) * b * 0.15, b * 0.14, b * 0.32, (k - 2) * 0.35, 0, TAU); ctx.fill(); }
    ctx.fillStyle = '#9a5634'; ctx.beginPath(); ctx.ellipse(X, Y - b * 0.35, b, b * 0.22, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = '#5c2f1d'; ctx.beginPath(); ctx.ellipse(X, Y - b * 0.37, b * 0.8, b * 0.14, 0, 0, TAU); ctx.fill();
  }
  // a fumaça da erva: sobe em fita, do violeta ao verde-água e ao dourado, e vai se juntar à luz
  function fumacaSonho(t, s, F) {
    const X0 = F.x + L.tigela.dx, Y0 = F.y + L.tigela.dy - s * 0.02, alvo = F.x + s * 0.01, N = 70;
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < N; i++) {
      const u = (t * 0.045 + i / N) % 1, e = u * u * (3 - 2 * u);
      const x = X0 + (alvo - X0) * e + Math.sin(u * 7 + t * 0.6 + i * 0.9) * s * 0.05 * u + Math.sin(i * 2.7) * s * 0.008, y = Y0 - u * s * 0.66;
      const hue = u < 0.5 ? 275 - u * 2 * 100 : 175 - (u - 0.5) * 2 * 130;
      const a = 0.3 * (1 - u) * Math.min(1, u * 8);
      const rr = s * (0.014 + u * 0.05), gq = ctx.createRadialGradient(x, y, 0, x, y, rr);
      gq.addColorStop(0, 'hsla(' + hue.toFixed(0) + ',85%,72%,' + a.toFixed(3) + ')'); gq.addColorStop(1, 'hsla(' + hue.toFixed(0) + ',85%,72%,0)');
      ctx.fillStyle = gq; ctx.fillRect(x - rr, y - rr, rr * 2, rr * 2);
    }
    ctx.restore();
  }
  function faiscas(t, s, F) {
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    for (const p of L.faisca) {
      const u = (t * p.v + p.f) % 1;
      const x = F.x + p.d * s * 0.02 + Math.sin(u * 8 + p.w) * s * 0.02 * u, y = F.y - s * 0.04 - u * s * 0.32;
      ctx.fillStyle = 'rgba(255,' + Math.round(200 - 90 * u) + ',90,' + (0.9 * (1 - u)).toFixed(3) + ')';
      const r = Math.max(1, s * 0.0028 * (1 - u * 0.5)); ctx.fillRect(x, y, r, r);
    }
    ctx.restore();
  }
  // o pó de luz descendo devagar dentro do feixe
  function po(t, dt, s, F) {
    const topX = L.F.x + sx(0.3);
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    for (const p of L.po) {
      p.u = (p.u + p.v * dt * (calmo ? 0 : 1)) % 1;
      const y = p.u * (F.y + L.ry), larg = s * (0.03 + 0.2 * p.u), x = topX + (F.x - topX) * p.u + p.d * larg + Math.sin(t * 0.7 + p.f) * s * 0.01;
      const a = 0.5 * Math.sin(p.u * Math.PI) * (0.6 + 0.4 * Math.sin(t * 2 + p.f));
      ctx.fillStyle = 'rgba(255,236,190,' + a.toFixed(3) + ')';
      ctx.beginPath(); ctx.arc(x, y, p.r * (s / 700), 0, TAU); ctx.fill();
    }
    ctx.restore();
  }
  function capim(t, s) {
    const off = sx(1), offy = sy(1);
    ctx.lineCap = 'round';
    for (const c of L.capim) {
      const X = c.x + off, Y = L.chaoFrente(c.x) + offy + s * 0.006;
      const b = Math.sin(t * 1.4 + c.x * 0.02 + c.f) * c.h * 0.3 + Math.sin(t * 0.5) * c.h * 0.15;
      ctx.strokeStyle = c.c; ctx.lineWidth = Math.max(1, s * 0.004);
      ctx.beginPath(); ctx.moveTo(X, Y); ctx.quadraticCurveTo(X + b * 0.3, Y - c.h * 0.6, X + b, Y - c.h); ctx.stroke();
      if (c.fl) { ctx.fillStyle = c.fl; ctx.globalAlpha = 0.75; ctx.beginPath(); ctx.arc(X + b, Y - c.h, Math.max(1.5, s * 0.004), 0, TAU); ctx.fill(); ctx.globalAlpha = 1; }
    }
  }
  function vagalumes(t, dt, s) {
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    const m = calmo ? 0 : 1;
    for (const v of L.vaga) {
      v.x += (v.vx + Math.sin(t * 0.8 + v.f) * 6) * dt * m; v.y += (v.vy + Math.cos(t * 0.6 + v.f) * 4) * dt * m;
      if (v.x < -10) v.x = W + 10; if (v.x > W + 10) v.x = -10;
      if (v.y < L.F.y - s * 0.3) v.vy = Math.abs(v.vy); if (v.y > H) v.vy = -Math.abs(v.vy);
      const a = Math.pow(Math.max(0, Math.sin(t * 1.1 + v.f * 3)), 4);
      if (a < 0.02) continue;
      const x = v.x + sx(0.8), y = v.y + sy(0.8), r = s * 0.012;
      const g = ctx.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, 'rgba(220,255,150,' + (0.8 * a).toFixed(3) + ')'); g.addColorStop(1, 'rgba(220,255,150,0)');
      ctx.fillStyle = g; ctx.fillRect(x - r, y - r, r * 2, r * 2);
    }
    ctx.restore();
  }
})(globalThis.G = globalThis.G || {});
