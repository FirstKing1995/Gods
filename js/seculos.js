/* Gods · 0.50: o tempo que tinha de passar. O mundo não espera o jogador: 20 dias longe podem ser séculos, e o povo
   vive, morre, cresce e muda de era sem Deus olhar. E sem Deus agir, a fé esfria, os contos mudam de boca em boca e,
   geração após geração, o que se lembra d'Ele vai se deturpando: o nome muda, o feito vira lenda, um sacerdote fala
   no lugar d'Ele, outra crença ocupa o vazio. Na volta, Deus pode ter sido esquecido e precisa reconquistar a fé.

   O salto: acima de SALTO_MIN_D dias fora, o tempo anda em passos de PASSO_D dias. Em cada passo, um só dia é
   resumido de verdade (a simulação de sempre, hora a hora, e os ganchos do dia: descobertas, obras, eras) e o resto
   do passo é contado aqui: quem nasce, quem forma par, quem morre, a prática das descobertas, a fé e os contos.
   Os últimos FIM_D dias seguem pelo jeito de sempre (offline.js), para o povo estar vivo e no lugar quando Deus volta.
   Quem morre durante o salto sai da lista (fica só a conta e as covas mais novas), para o save não crescer sem fim.
   O mito mora em S.god.mito (vai no save junto com Deus). Sem DOM. */
(function (G) {
  'use strict';
  const C = G.CFG;
  const Sec = G.Seculos = {};
  const DAY = () => C.DAY_MIN, YEAR = () => C.YEAR_DAYS * C.DAY_MIN;
  const Sim = () => G.Sim, F = () => G.Family, Dz = () => G.Deus, Gd = () => G.God, E = () => G.Eras;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  Sec.MAX_ANOS = 3000;     // o teto (só para nada quebrar): 3 mil anos de jogo
  Sec.SALTO_MIN_D = 240;   // acima disso, o salto (até aqui, o jeito de sempre dá conta)
  Sec.FIM_D = 120;         // os últimos dias, pelo jeito de sempre
  Sec.PASSO_D = 45;        // cada passo do salto (três estações: os passos giram pelas quatro)
  Sec.POP_MAX = 300;       // o povo cresce até aqui no salto (mais que isso pesa no jogo aberto)
  Sec.GERACAO = 25;        // anos de uma geração: é nela que o mito muda
  Sec.COVAS = 24;          // covas novas que ficam do salto (as mais recentes)

  // ---------- o plano ----------
  // minutos do salto (múltiplo do passo) para uma ausência; 0 = sem salto
  Sec.plano = function (S, minutes) {
    if (S.over || minutes <= Sec.SALTO_MIN_D * DAY()) return 0;
    const passo = Sec.PASSO_D * DAY();
    return Math.max(0, Math.floor((minutes - Sec.FIM_D * DAY()) / passo)) * passo;
  };
  Sec.maxMinutes = () => Sec.MAX_ANOS * YEAR();

  // ---------- o mito ----------
  Sec.mito = function (S) {
    if (!S.god) return null;
    const m = S.god.mito || (S.god.mito = { nome: '', tracos: [], rival: null, ger: 0, gerT: 0, atos: 0, volta: 0, saltos: 0, corrigidos: 0 });
    if (!m.tracos) m.tracos = [];
    return m;
  };
  const verdadeiro = (S) => (S.god && S.god.name) || 'Deus';
  // como o povo chama Deus hoje (o nome deturpado, se houver)
  Sec.nome = (S) => { const m = S.god && S.god.mito; return (m && m.nome) || verdadeiro(S); };

  // o nome passa de boca em boca e muda um pouco
  const VOG = { a: 'o', e: 'i', i: 'e', o: 'u', u: 'o', á: 'a', ã: 'a', é: 'e', ê: 'e', í: 'i', ó: 'o', ô: 'o', ú: 'u' };
  function deturpaNome(S, n) {
    const rng = S.rng;
    let s = String(n || 'Deus');
    for (let tent = 0; tent < 6; tent++) {
      const r = rng.next();
      let t = s;
      if (r < 0.4) {   // troca uma vogal
        const idx = [];
        for (let i = 1; i < t.length; i++) if (VOG[t[i].toLowerCase()]) idx.push(i);
        if (idx.length) { const i = idx[rng.int(0, idx.length - 1)]; t = t.slice(0, i) + VOG[t[i].toLowerCase()] + t.slice(i + 1); }
      } else if (r < 0.65 && t.length > 4) t = t.slice(0, -1);   // a última letra some
      else if (r < 0.85) { const fim = ['ã', 'é', 'u', 'ra', 'i'][rng.int(0, 4)]; const PL = { ã: 'a', á: 'a', é: 'e', ê: 'e', í: 'i', ó: 'o', ô: 'o', ú: 'u' }, u = t.slice(-1).toLowerCase(); t = (VOG[u] && fim.length === 1 ? t.slice(0, -1) : PL[u] ? t.slice(0, -1) + PL[u] : t) + fim; }   // ganha um fim
      else {   // uma consoante amolece (t vira d, r vira l...)
        const CONS = { t: 'd', d: 't', r: 'l', l: 'r', k: 'g', c: 'g', p: 'b', b: 'p', s: 'z', m: 'n', n: 'm', j: 'x' };
        const idx = [];
        for (let i = 0; i < t.length; i++) if (CONS[t[i].toLowerCase()]) idx.push(i);
        if (idx.length) { const i = idx[rng.int(0, idx.length - 1)]; t = t.slice(0, i) + CONS[t[i].toLowerCase()] + t.slice(i + 1); }
      }
      t = t.charAt(0).toUpperCase() + t.slice(1).toLowerCase();
      // vogal dobrada, consoantes demais juntas, ou um fim duro (só termina em vogal, r, n, s ou l)
      const feio = /([aeiou])\1/i.test(t) || /[^aeiouãáéíóúâêôõ]{2}$/i.test(t) || /[^aeiouãáéíóúâêôõ]{3}/i.test(t) || /[^aeiouãáéíóúâêôõrnsl]$/i.test(t);
      if (t !== s && t.length >= 3 && !feio) return t;
    }
    return s + 'ã';
  }
  Sec.deturpaNome = deturpaNome;

  const fundadores = (S) => S.people.slice().sort((a, b) => a.id - b.id).slice(0, 2);
  // as mudanças do mito, cada uma com quando pode nascer e o que o povo diz
  const TRACOS = [
    { k: 'dorme', pode: () => true, rival: null,
      txt: (D) => 'Dizem que ' + D + ' adormeceu depois de fazer o mundo, e que um dia vai acordar.' },
    { k: 'longe', pode: (S, x) => x.silencio >= 2, rival: null,
      txt: (D) => 'Contam que ' + D + ' foi embora para trás das montanhas e se esqueceu do povo.' },
    { k: 'castiga', pode: (S, x) => x.medo, rival: null,
      txt: (D) => 'Os antigos juram que ' + D + ' manda o raio em quem trabalha no dia de descanso.' },
    { k: 'oferenda', pode: (S, x) => x.idade >= 1, rival: null,
      txt: (D) => 'Os sacerdotes ensinam que ' + D + ' só escuta quem leva comida ao altar, e quem decide quanto é são eles.' },
    { k: 'dois', pode: (S, x) => x.cuidado && x.medo, rival: null,
      txt: (D) => 'Uns dizem que eram dois: ' + D + ', que cuida, e um irmão, que castiga. E brigam por isso.' },
    { k: 'sol', pode: (S, x) => x.idade < 5, rival: { k: 'sol', nome: 'o Sol', frase: 'muitos rezam ao Sol' },
      txt: (D) => 'Muitos já rezam ao Sol, que vê tudo de dia. Para eles, ' + D + ' era só um nome antigo do Sol.' },
    { k: 'ancestral', pode: (S, x) => !!x.fundador, rival: { k: 'ancestrais', nome: 'os ancestrais', frase: 'muitos rezam aos ancestrais' },
      txt: (D, x) => 'Dizem que ' + D + ' nunca existiu: quem fez tudo foi ' + x.fundador + ', ' + (x.fundadora ? 'a primeira mãe' : 'o primeiro pai') + ', e é aos ancestrais que se reza agora.' },
    { k: 'rei', pode: (S, x) => x.idade >= 4, rival: null,
      txt: (D) => 'Quem governa diz que fala em nome de ' + D + ', e que obedecer a quem governa é obedecer ao céu.' },
    { k: 'razao', pode: (S, x) => x.idade >= 7, rival: { k: 'razao', nome: 'a razão', frase: 'muitos só acreditam na razão' },
      txt: (D) => 'Os sábios ensinam que o raio é só o tempo e a cura é só remédio. ' + D + ' virou história de vó.' },
  ];
  Sec.TRACOS = TRACOS;
  // o que o povo diz hoje (com o nome de hoje)
  Sec.tracoTxt = function (S, q) {
    if (q.k === 'nome') return 'Já ninguém diz ' + verdadeiro(S) + '. O povo chama você de ' + Sec.nome(S) + '.';
    const d = TRACOS.find((z) => z.k === q.k);
    return d ? d.txt(Sec.nome(S), q.x || {}) : q.txt;
  };
  function contexto(S) {
    const m = Sec.mito(S), cs = (S.memoria && S.memoria.contos) || [];
    const f = fundadores(S)[0];
    return {
      idade: E() && S.eras ? E().idade(S) : 0,
      silencio: m ? m.ger : 0,
      medo: cs.some((c) => c.tone < 0) || (S.god && S.god.align < -10),
      cuidado: cs.some((c) => c.tone > 0) || (S.god && S.god.align > 10),
      fundador: f ? f.name : '', fundadora: f ? f.sex === 'F' : false,
    };
  }
  // uma geração sem Deus: o mito muda (às vezes de nome, às vezes de feito; às vezes nasce outra crença)
  function geracao(S, sec) {
    const m = Sec.mito(S);
    m.ger++;
    const x = contexto(S), Sm = Sim();
    // o nome: da segunda geração em diante
    if (m.ger >= 2 && S.rng.next() < 0.4) {
      const antes = Sec.nome(S), novo = deturpaNome(S, antes);
      m.nome = novo;
      const t = { k: 'nome', t: S.t, txt: 'Já ninguém diz ' + verdadeiro(S) + '. O povo chama você de ' + novo + '.' };
      if (!m.tracos.some((q) => q.k === 'nome')) m.tracos.push(t); else m.tracos.find((q) => q.k === 'nome').txt = t.txt;
      chron(S, sec, 'O nome de Deus mudou de boca em boca: os mais novos dizem ' + novo + '.');
    }
    if (S.rng.next() < 0.6) {
      const livres = TRACOS.filter((d) => !m.tracos.some((q) => q.k === d.k) && d.pode(S, x));
      if (livres.length) {
        const d = livres[S.rng.int(0, livres.length - 1)];
        const txt = d.txt(Sec.nome(S), x);
        m.tracos.push({ k: d.k, t: S.t, txt, x: { fundador: x.fundador, fundadora: x.fundadora } });
        if (d.rival && !m.rival) m.rival = Object.assign({ t: S.t }, d.rival);
        chron(S, sec, txt);
        // o conto de medo puxa os contos para o medo; o dos sacerdotes e o do rei, também um pouco
        if (d.k === 'castiga' || d.k === 'dois') for (const c of (S.memoria && S.memoria.contos) || []) if (c.tone > -1 && S.rng.next() < 0.4) c.tone--;
      }
    }
    if (Sm) Sm.refresh(S);
  }

  // como está a lembrança de Deus agora
  Sec.estado = function (S) {
    const m = Sec.mito(S);
    if (!m) return { k: 'lembrado', fe: 50, sabem: 1 };
    const Fm = F(), ids = new Set(((S.memoria && S.memoria.contos) || []).map((c) => c.id));
    let n = 0, fe = 0, sabem = 0;
    for (const p of S.people) {
      if (!p.alive || p.fora || Fm.age(S, p) < 12) continue;
      n++; fe += p.fe || 0;
      if (p.contos && Object.keys(p.contos).some((id) => ids.has(+id))) sabem++;
    }
    const mf = n ? fe / n : 50, fs = n ? sabem / n : 0, tr = m.tracos.length;
    const k = !tr && mf >= 45 ? 'lembrado' : fs < 0.08 && mf < 18 ? 'esquecido' : fs < 0.3 || mf < 30 ? 'lenda' : tr ? 'deturpado' : 'lembrado';
    return { k, fe: Math.round(mf), sabem: fs };
  };
  Sec.ESTADO = {
    lembrado: { nome: 'Lembrado', txt: 'O povo ainda sabe quem você é.' },
    deturpado: { nome: 'Deturpado', txt: 'O povo lembra de você, mas do jeito errado.' },
    lenda: { nome: 'Lenda', txt: 'Para a maioria, você virou história antiga.' },
    esquecido: { nome: 'Esquecido', txt: 'Quase ninguém lembra que você existe.' },
  };

  // ---------- o salto ----------
  function chron(S, sec, text) {
    const e = { t: S.t, text, sec: 1 };
    S.chron.push(e);
    if (sec) sec.marcas.push(e);
  }
  Sec.inicio = function (S, job) {
    const m = Sec.mito(S), Fm = F();
    const vivos = S.people.filter((p) => p.alive && !p.fora);
    job.sec = {
      t0: S.t, ate: job.saltoAte, ano0: Sim().clock(S.t).year, idade0: E() && S.eras ? E().idade(S) : 0, pop0: vivos.length,
      chron0: S.chron.length, marcas: [], nasc: 0, mort: 0, covas: [], gerT: S.t, nome0: Sec.nome(S), est0: m ? Sec.estado(S).k : 'lembrado',
      modo: S.soc ? S.soc.modo : '', velhos: vivos.filter((p) => Fm.age(S, p) >= 12).map((p) => p.id),
    };
    if (m) { m.saltos++; if (!m.gerT) m.gerT = S.god.lastGrace > 0 ? S.god.lastGrace : S.t; }
    if (S.soc && S.soc.modo === 'pede') S.soc.modo = 'decide';   // longe dos olhos, o povo decide sem pedir
  };
  // antes do dia resumido do passo: o tempo anda (o passo menos um dia)
  Sec.antes = function (S, job) {
    S.t += Math.min(Sec.PASSO_D * DAY() - DAY(), Math.max(0, job.saltoAte - DAY() - S.t));
    S.ck = Sim().clock(S.t);
    planejaObras(S, job.sec);
  };
  // depois do dia resumido: o resto do passo (gente, descobertas, fé e contos)
  Sec.depois = function (S, job) {
    const sec = job.sec, f = Sec.PASSO_D / C.YEAR_DAYS;
    demografia(S, sec, f);
    pratica(S, f);
    saberes(S, sec);
    fe(S, f);
    const m = Sec.mito(S);
    if (m && S.t - (m.gerT || sec.t0) >= Sec.GERACAO * YEAR()) {   // lastGrace começa em -1e9 (Deus que nunca agiu)
      m.gerT = S.t;
      // só vale geração de silêncio: Deus não agiu desde a anterior
      if (!(S.god.lastGrace > S.t - Sec.GERACAO * YEAR())) geracao(S, sec);
    }
    limpa(S, sec);
  };
  Sec.fim = function (S, job) {
    const sec = job.sec;
    if (!sec || sec.fechado) return;
    sec.fechado = true;
    if (S.soc && sec.modo === 'pede') S.soc.modo = 'pede';
    // a crônica do salto: só o que conta a história (descobertas, eras, o mito); nascimentos e mortes viram números
    const novas = S.chron.slice(sec.chron0);
    const eras = new Set(((E() && E().IDADES) || []).map((I) => I.txt).concat(((E() && E().IDADES) || []).map((I) => I.txtM)));
    const fica = novas.filter((c) => c.sec || c.disc || eras.has(c.text) || /escrita|nome a Deus/.test(c.text));
    S.chron.length = sec.chron0;
    for (const c of fica) S.chron.push(c);
    const anos = Math.round((S.t - sec.t0) / YEAR());
    chron(S, null, 'Passaram ' + anos + ' anos sem que Deus olhasse. Nasceram ' + sec.nasc + ' e morreram ' + sec.mort + '.' +
      (sec.velhos.length && !S.people.some((p) => p.alive && sec.velhos.indexOf(p.id) >= 0) ? ' Ninguém que viu ' + sec.nome0 + ' agir está vivo.' : ''));
    S.events.length = 0;
    if (F().reindex) F().reindex(S);
    if (G.Povos && G.Povos.recount) G.Povos.recount(S);
    Sim().refresh(S);
  };
  Sec.resumo = function (S, job) {
    const sec = job.sec;
    if (!sec) return null;
    const m = Sec.mito(S), est = Sec.estado(S), I = (E() && E().IDADES) || [];
    const idade = E() && S.eras ? E().idade(S) : 0;
    return {
      anos: Math.round((S.t - sec.t0) / YEAR()), nasc: sec.nasc, mort: sec.mort, pop0: sec.pop0, pop: S.people.filter((p) => p.alive && !p.fora).length,
      idade0: I[sec.idade0] ? I[sec.idade0].nome : '', idade: I[idade] ? I[idade].nome : '', mudouIdade: idade !== sec.idade0,
      nome: verdadeiro(S), chamam: Sec.nome(S), estado: est.k, fe: est.fe, sabem: Math.round(est.sabem * 100),
      tracos: m ? m.tracos.map((q) => Sec.tracoTxt(S, q)) : [], rival: m && m.rival ? m.rival.frase || m.rival.nome : '',
      vivoViu: S.people.some((p) => p.alive && sec.velhos.indexOf(p.id) >= 0),
    };
  };

  // quem nasce, quem forma par, quem morre (o resto do passo; o dia resumido já fez o dele)
  function demografia(S, sec, f) {
    const Fm = F(), Sm = Sim(), rng = S.rng;
    const vivos = S.people.filter((p) => p.alive && !p.fora);
    let n = vivos.length;
    const K = Math.min(Sec.POP_MAX, Math.max(10, (Fm.bedsTotal ? Fm.bedsTotal(S) : n * 2) / 2 * 1.2 + 4));
    const espaco = Math.max(0, 1 - n / K);
    // os pares novos
    const sos = vivos.filter((p) => Fm.canBond(S, p) && !Fm.partners(S, p).length);
    for (const a of sos) {
      if (Fm.partners(S, a).length || rng.next() >= 0.4 * f) continue;
      const cand = sos.filter((b) => b !== a && b.sex !== a.sex && !Fm.partners(S, b).length && !Fm.closeKin(S, a, b));
      if (cand.length) Fm.link(S, a, cand[rng.int(0, cand.length - 1)], 30);
      // ninguém daqui que não seja parente: de vez em quando chega alguém de fora e fica (é o viajante do jogo aberto)
      else if (Fm.age(S, a) <= 40 && rng.next() < 0.25 * f && n < Sec.POP_MAX) { const q = forasteiro(S, a.sex === 'F' ? 'M' : 'F', a); Fm.link(S, a, q, 30); n++; sec.chegaram = (sec.chegaram || 0) + 1; }
    }
    // os filhos
    for (const w of vivos) {
      if (w.sex !== 'F' || w.carriedBy || w.preg || n >= Sec.POP_MAX) continue;
      const ba = Fm.bodyAge(S, w);
      if (ba < 18 || ba > C.FERTILE_MAX) continue;
      const dad = Fm.partners(S, w).find((q) => q.sex === 'M' && q.alive && !q.fora);
      if (!dad || rng.next() >= 0.55 * f * (0.1 + espaco)) continue;
      for (const b of S.people) if (b.alive && b.carriedBy === w.id) b.carriedBy = dad.alive && !Fm.carrying(S, dad) ? dad.id : 0;
      const sex = rng.chance(0.5) ? 'F' : 'M';
      const baby = Fm.makeBaby(S, w, dad, sex, Fm.pickName(S, sex, w, dad));
      baby.born = S.t - rng.int(0, Sec.PASSO_D - 1) * DAY();   // nasceu em algum dia do passo
      if (G.Povos) G.Povos.inherit(S, baby, w, dad);
      if (Fm.age(S, baby) >= 1) baby.carriedBy = 0;
      S.people.push(baby);
      S.stats.births = (S.stats.births || 0) + 1;
      sec.nasc++; n++;
    }
    // quem morre: a velhice (a do dia resumido conta um dia só), a doença, o acidente. Nunca o povo inteiro
    const medicina = Dz() && Dz().saber(S, 'medicina') ? C.MEDICINA_OLD : 1;
    for (const p of vivos) {
      if (!p.alive || n <= 4) continue;
      const a = Fm.age(S, p), velho = p.velho || C.OLD_AGE;
      const q = a >= velho ? (C.OLD_DEATH_BASE + (a - velho) * C.OLD_DEATH_STEP) * medicina * f : (a < 5 ? 0.012 : 0.004) * f;
      if (rng.next() >= q) continue;
      if (a >= velho) p.dmg.velhice = 999; else p.dmg.doenca = 999;
      p.needs.saude = -999;
      Sm.die(S, p);
      sec.mort++; n--;
    }
    // um povo pequeno demais, sem casal que possa ter filhos, recebe gente de fora (é assim que o mundo segue)
    if (n < 8 && !vivos.some((w) => w.alive && w.sex === 'F' && Fm.bodyAge(S, w) >= 18 && Fm.bodyAge(S, w) <= C.FERTILE_MAX && Fm.partners(S, w).some((q) => q.alive && q.sex === 'M'))) chegam(S, sec);
  }
  function forasteiro(S, sex, par) {
    const Fm = F(), p = Sim().makePerson(S, sex, Fm.pickName(S, sex), Math.max(18, Fm.age(S, par) + S.rng.int(-3, 3)));
    p.x = par.x; p.y = par.y; p.px = p.x; p.py = p.y;
    p.fe = 10 + S.rng.int(0, 20);   // de fora: do Deus deste lugar, só ouviu falar
    p.lastAge = Fm.age(S, p);
    S.people.push(p);
    if (G.Povos) G.Povos.inherit(S, p, null, null);
    return p;
  }
  function chegam(S, sec) {
    const Fm = F(), Sm = Sim();
    const par = [];
    for (const sex of ['F', 'M']) {
      const p = Sm.makePerson(S, sex, Fm.pickName(S, sex), 20 + S.rng.int(0, 6));
      p.x = S.camp.x + 1 + par.length; p.y = S.camp.y + 2; p.px = p.x; p.py = p.y;
      p.fe = 15 + S.rng.int(0, 15);   // gente de fora: ouviu falar de Deus, se tanto
      p.lastAge = Fm.age(S, p);
      S.people.push(p);
      par.push(p);
    }
    Fm.link(S, par[0], par[1], 40);
    if (G.Povos) for (const p of par) G.Povos.inherit(S, p, null, null);
    chron(S, sec, par[0].name + ' e ' + par[1].name + ' chegaram de longe e ficaram. Do Deus deste lugar, só tinham ouvido falar.');
  }
  // a prática das descobertas abertas anda no passo inteiro: cada uma sai em uns 8 anos (mais depressa com mais gente)
  function pratica(S, f) {
    const t = S.tech;
    if (!t) return;
    const n = S.people.filter((p) => p.alive && !p.fora).length, ritmo = f / 8 * clamp(n / 20, 0.5, 2);
    const add = (id, need) => { if (!t.known[id] && need) t.prat[id] = Math.max(t.prat[id] || 0, 0) + need * ritmo; };
    const T = G.Tech;
    const o = T.open && T.open(S);
    if (o) add(o, T.need(o));
    for (const [M, ord] of [[G.Inv, G.Inv && G.Inv.ORDER], [G.Campo, G.Campo && G.Campo.ORDER], [G.Minas, G.Minas && G.Minas.ORDER]]) {
      if (!M || !ord) continue;
      for (const id of ord) if (M.isOpen(S, id)) add(id, M.need(id));
    }
  }
  // os saberes que Deus daria: depois de muito tempo, o povo chega a eles sozinho (a escrita primeiro)
  function saberes(S, sec) {
    const g = S.god;
    if (!g || !Dz()) return;
    g.saber = g.saber || {};
    const idade = E() && S.eras ? E().idade(S) : 0, anos = (S.t - sec.t0) / YEAR();
    if (!g.saber.escrita && idade >= 3 && anos >= 30 && S.rng.next() < 0.08) {
      g.saber.escrita = S.t;
      chron(S, sec, 'Sem esperar por Deus, o povo inventou a escrita: riscos no barro que guardam o que se diz.');
    }
    if (!g.saber.medicina && idade >= 4 && anos >= 60 && S.rng.next() < 0.05) {
      g.saber.medicina = S.t;
      chron(S, sec, 'De tanto errar e acertar com as ervas, o povo aprendeu a medicina sozinho.');
    }
  }
  // a fé esfria sem Deus; quem sabe os contos ainda se aquece neles; as crianças aprendem os contos dos pais, e o conto
  // muda a cada boca
  function fe(S, f) {
    const Fm = F(), cs = (S.memoria && S.memoria.contos) || [], byId = new Map(cs.map((c) => [c.id, c]));
    const idade = E() && S.eras ? E().idade(S) : 0;
    const esfria = (0.55 + (idade >= 7 ? 0.45 : 0)) * f;
    for (const p of S.people) {
      if (!p.alive || p.fora) continue;
      const sabe = p.contos ? Object.keys(p.contos).filter((id) => byId.has(+id)) : [];
      p.fe = clamp((Number.isFinite(p.fe) ? p.fe : 50) - esfria + (sabe.length ? 0.3 * f : 0), 2, 100);
      const a = Fm.age(S, p);
      if (a < 3) continue;
      // quem ainda não sabe um conto aprende com a mãe ou o pai (ou com qualquer um, mais raro)
      if (a <= 16 || S.rng.next() < 0.15 * f) {
        const pai = Fm.person(S, p.mother) || Fm.person(S, p.father);
        const de = pai && pai.alive && pai.contos ? pai : null;
        if (!de) continue;
        for (const id of Object.keys(de.contos)) {
          const c = byId.get(+id);
          if (!c || (p.contos && p.contos[id] !== undefined) || S.rng.next() >= 0.5 * f) continue;
          const g = de.contos[id] + 1;
          (p.contos || (p.contos = {}))[id] = g;
          if (g > c.gen) c.gen = g;
          // quem conta sem ter visto muda um detalhe
          if (S.rng.next() < 0.3) { if (c.mag < 2) c.mag++; else if (S.rng.next() < 0.3 && Math.abs(c.tone) < 1) c.tone += S.rng.chance(0.5) ? 1 : -1; }
          p.fe = clamp(p.fe + 2, 2, 100);
        }
      }
    }
  }
  // o povo marca sozinho a obra que a próxima idade pede (o marco), quando o resto já está perto
  function lugar(S, t) {
    if (G.Urbe) { const u = G.Urbe.lugar(S, t, null); if (u && G.Urbe.prepara(S, t, u.x, u.y)) return u; }   // 0.52
    for (let r = 3; r < 30; r++) for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
      if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
      const x = S.camp.x + dx, y = S.camp.y + dy;
      if (!Sim().canPlace(S, t, x, y)) return { x, y };
    }
    return null;
  }
  // a obra que dá para marcar agora para chegar a t: ela mesma, ou a que ela pede (a marcenaria para as tábuas...)
  function precisa(S, t, fundo) {
    const d = C.BUILD[t];
    if (!d || fundo > 3 || S.buildings.some((b) => b.type === t)) return null;
    if (G.Tech.buildOpen(S, t)) return t;
    const why = String((G.Obras && G.Obras.openWhy(S, t)) || '').toLowerCase();
    if (!why) return null;
    for (const k in C.BUILD) {
      const nm = String(C.BUILD[k].name || '').toLowerCase();
      if (k !== t && nm.length > 3 && why.indexOf(nm) >= 0) { const r = precisa(S, k, fundo + 1); if (r) return r; }
    }
    return null;
  }
  function planejaObras(S, sec) {
    // sem fogueira nenhuma, o povo acende a sua (é ela que abre a primeira descoberta)
    if (!S.buildings.some((b) => b.type === 'fogueira')) {
      const at = lugar(S, 'fogueira');
      if (at) Sim().placeBlueprint(S, 'fogueira', at.x, at.y);
      return;
    }
    const Er = E();
    if (!Er || !S.eras || S.buildings.some((b) => !b.built && b.marco)) return;
    const I = Er.IDADES[Er.idade(S) + 1];
    if (!I || !I.marco || I.marco.some((t) => S.buildings.some((b) => b.type === t))) return;
    const n = S.people.filter((p) => p.alive && !p.fora).length;
    if (n < I.gente * 0.7) return;
    let t = null;
    for (const k of I.marco) { t = precisa(S, k, 0); if (t) break; }
    if (!t) return;
    const at = lugar(S, t);
    if (!at) return;
    const b = Sim().placeBlueprint(S, t, at.x, at.y);
    if (b) b.marco = 1;
  }
  // quem morreu no salto sai da lista; das covas novas, ficam as mais recentes
  function limpa(S, sec) {
    const sai = S.people.filter((p) => !p.alive && !p.fora && p.diedAt >= sec.t0);
    if (sai.length) {
      const ids = new Set(sai.map((p) => p.id));
      S.people = S.people.filter((p) => !ids.has(p.id));
      for (const p of S.people) {
        if (!p.alive) continue;
        for (const k of ['rel', 'bonds', 'feud']) if (p[k]) for (const id in p[k]) if (ids.has(+id)) delete p[k][id];
      }
      for (const b of S.buildings) if (b.beds) b.beds = b.beds.filter((id) => !ids.has(id));
      if (S.memoria && S.memoria.corpos) S.memoria.corpos = S.memoria.corpos.filter((c) => !ids.has(c.pid));
      if (F().reindex) F().reindex(S);
    }
    const w = S.world;
    if (w && w.objs) {
      const covas = w.objs.filter((o) => o.k === 'grave' && o.t >= sec.t0);
      if (covas.length > Sec.COVAS) {
        covas.sort((a, b) => a.t - b.t);
        for (const o of covas.slice(0, covas.length - Sec.COVAS)) G.W.removeObj(w, o);
      }
    }
  }

  // ---------- a volta: Deus age de novo e reconquista a fé ----------
  // o primeiro ato depois de uma geração de silêncio espanta; os atos vistos desfazem o mito errado, um traço por vez;
  // a revelação e o sermão devolvem o nome verdadeiro
  function depoisDeAgir(S, kind, x, y, antes) {
    const m = S.god && S.god.mito;
    if (!m || S.safe) return;
    const desde = antes > 0 ? antes : 0, Sm = Sim(), silencio = (S.t - desde) / YEAR();   // Deus que nunca agiu: o silêncio conta desde o começo do mundo
    const longe = (q) => x === undefined || Math.hypot(q.x - x, q.y - y) <= 14;
    if (silencio >= Sec.GERACAO) {
      const n = Math.round(silencio);
      let viram = 0;
      for (const q of S.people) if (q.alive && !q.fora && longe(q) && (q.fe || 0) < 40) { Gd().faith(S, q, 12); viram++; }
      Sm.chron(S, 'Depois de ' + n + ' anos de silêncio, o céu respondeu. ' + (viram ? 'Quem viu não acredita: ' + Sec.nome(S) + ' existe.' : 'Ninguém viu, mas o mundo sentiu.'));
      m.volta = S.t; m.atos = 0;
      S.events.push({ k: 'toast', text: 'Depois de ' + n + ' anos, o povo sentiu você de novo.', tone: 'good' });
      return;
    }
    if (!m.tracos.length && !m.rival) return;
    m.atos++;
    if (kind === 'revelacao' && m.nome) { corrigeNome(S, 'Num sonho, alguém ouviu o nome verdadeiro'); return; }
    if (m.atos >= 3) {
      m.atos = 0;
      const i = m.tracos.findIndex((q) => q.k !== 'nome');
      if (i >= 0) {
        const q = m.tracos.splice(i, 1)[0];
        m.corrigidos++;
        const D = Sec.nome(S);
        Sm.chron(S, {
          dorme: 'Ninguém mais diz que ' + D + ' dorme: ' + D + ' está acordado, e o povo viu.',
          longe: 'Já não contam que ' + D + ' foi embora: ' + D + ' voltou.',
          castiga: 'O povo deixou de dizer que ' + D + ' castiga quem descansa.',
          oferenda: 'O povo viu ' + D + ' agir sem oferenda nenhuma, e os sacerdotes perderam a voz.',
          dois: 'Já não falam em dois: ' + D + ' é um só.',
          sol: 'Rezam ao Sol cada vez menos: quem respondeu foi ' + D + '.',
          ancestral: 'Os ancestrais voltam a ser lembrados como gente: quem age é ' + D + '.',
          rei: 'O povo viu que ' + D + ' age sem pedir licença a quem governa.',
          razao: 'Nem os sábios explicam o que viram: ' + D + ' existe.',
        }[q.k] || 'Um engano antigo sobre ' + D + ' se desfez.');
        if (m.rival && TRACOS.some((d) => d.k === q.k && d.rival && d.rival.k === m.rival.k)) m.rival = null;
        if (!m.tracos.length && !m.rival) Sm.chron(S, 'O povo voltou a saber quem é ' + Sec.nome(S) + '.');
      }
    }
  }
  function corrigeNome(S, como) {
    const m = S.god && S.god.mito;
    if (!m || !m.nome) return;
    const velho = m.nome;
    m.nome = '';
    m.tracos = m.tracos.filter((q) => q.k !== 'nome');
    m.corrigidos++;
    Sim().chron(S, como + ': ' + verdadeiro(S) + '. Quem dizia ' + velho + ' volta a dizer ' + verdadeiro(S) + '.');
    if (!m.tracos.length && !m.rival) Sim().chron(S, 'O povo voltou a saber quem é ' + verdadeiro(S) + '.');
  }
  Sec.corrigeNome = corrigeNome;

  // os ganchos: o nome que o povo usa, o ato de Deus, o sermão, e a fé de quem segue outra crença (pega menos)
  function liga() {
    const D = Dz(), God = Gd();
    if (D && D.call && !D.call.sec) {
      const call0 = D.call;
      D.call = function (S) { const m = S && S.god && S.god.mito; return (m && m.nome) || call0(S); };
      D.call.sec = 1;
    }
    if (God && God.cast && !God.cast.sec) {
      const cast0 = God.cast;
      God.cast = function (S, kind, x, y, free) {
        const antes = S && S.god ? S.god.lastGrace : 0;
        const r = cast0.apply(this, arguments);
        if (r && r.ok !== false && !free) { try { depoisDeAgir(S, kind, x + 0.5, y + 0.5, antes); } catch (e) { /* o mito não pode travar o milagre */ } }
        return r;
      };
      God.cast.sec = 1;
    }
    if (D && D.onSermon && !D.onSermon.sec) {
      const ser0 = D.onSermon;
      D.onSermon = function (S, p) {
        const r = ser0.apply(this, arguments);
        const m = S && S.god && S.god.mito;
        if (m && m.nome && S.rng.next() < 0.5) corrigeNome(S, p.name + ' pregou o nome antigo');
        return r;
      };
      D.onSermon.sec = 1;
    }
    if (God && God.faith && !God.faith.sec) {
      const faith0 = God.faith;
      God.faith = function (S, p, delta) {
        const m = S && S.god && S.god.mito;
        if (m && m.rival && delta > 0 && p && (p.fe || 0) < 30) delta *= 0.6;   // quem reza a outro custa a voltar
        return faith0.call(this, S, p, delta);
      };
      God.faith.sec = 1;
    }
  }
  Sec.liga = liga;
  liga();
})(globalThis.G = globalThis.G || {});
