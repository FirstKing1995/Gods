/* Gods · laço principal, telas, conta, save e controles (mouse, toque e teclado). */
(function (G) {
  'use strict';
  const C = G.CFG, R = G.R, UI = G.UI, Sim = G.Sim, Save = G.Save, A = G.Art, W = G.W, Net = G.Net, God = G.God;
  const $ = (s) => document.querySelector(s);
  const TS = C.TILE;
  const ZOOMS = [0.5, 1, 2, 3, 4, 5, 6];   // 0.16: 0,5 para ver de longe o mapa maior
  // 0.16: o tamanho e o nome do que se posiciona (as obras, e o centro, que não é obra: é o lugar do estoque)
  const bdef = (t) => C.BUILD[t] || (t === 'centro' ? { name: 'Novo centro', w: 2, h: 2 } : null);

  let mode = 'title';
  let S = null, speed = 1, acc = 0, lastT = 0, lastSave = 0, lastCloud = 0, cloudBusy = false;
  let demo = null, demoDir = { x: 1, y: 0.35 };
  let siteWorld = null, siteSeed = 0, siteSel = null;
  let placing = null, casting = null, roading = null;   // placing: a obra que está sendo posicionada (veja startPlacing)
  let camTarget = null, holdSim = false, holdDrawn = false;
  let simLag = 0, lagShown = false;                      // 0.14: perto de 1, o mundo não está acompanhando a velocidade pedida
  let follow = null;                                     // quem a câmera segue (veja setFollow)
  const rng = new G.RNG((Date.now() ^ 0x5bd1e995) >>> 0);

  // 0.55: anúncio com prêmio e versão completa (js/recompensa.js, cópia do módulo comum do Brasa). Sem ele, o jogo segue igual.
  const Premio = globalThis.Recompensa || null;
  // o anúncio cobre a tela: o mundo para (o laço olha anuncio) e o som cala; depois tudo volta como estava
  let anuncio = false;
  function cobre(sim) {
    anuncio = sim; acc = 0; lastT = 0;
    if (G.Audio) G.Audio.cobre(sim);
  }
  function ligaPremio() {
    if (!Premio) return;
    const muda = (tem) => { G.Rotina.completo = !!tem; UI.completo(!!tem); };
    Premio.iniciar({ jogo: 'gods', nome: 'Gods', completo: 'gods-completo', preco: 'R$ 9,99', pausar: cobre });
    Premio.aoMudar(muda); muda(Premio.premium());
  }
  // 0.55: o servidor tem versão mais nova? A tela de título se recarrega sozinha (uma vez por versão), sem tocar em mundo aberto
  function confereVersao() {
    if (!/^https?:$/.test(location.protocol)) return;
    if (/[?&]atualizar=/.test(location.search)) history.replaceState(null, '', location.pathname + location.search.replace(/[?&]atualizar=[^&]*/, '').replace(/^&/, '?') + location.hash);
    fetch('versao.json?t=' + Date.now(), { cache: 'no-store' }).then((r) => (r.ok ? r.json() : {})).then(({ v }) => {
      if (!v || v === C.VERSION || mode !== 'title') return;
      if (sessionStorage.getItem('gods.atualizou') === v) return;
      sessionStorage.setItem('gods.atualizou', v);
      location.replace(location.pathname + '?atualizar=' + v + (location.search ? '&' + location.search.slice(1) : '') + location.hash);
    }).catch(() => {});
  }

  function setMode(m) {
    mode = m;
    document.body.dataset.mode = m;
    $('#scr-title').hidden = m !== 'title';
    if (G.Abertura) { if (m === 'title') G.Abertura.liga(); else G.Abertura.desliga(); }   // 0.54: a cena da abertura
    $('#scr-site').hidden = m !== 'site';
    $('#hud').hidden = !(m === 'game' || m === 'over');
    $('#scr-over').hidden = m !== 'over';
    if (m !== 'game') { cancelPlacing(); cancelCasting(); stopRoad(true); setFollow(0); }
    R.overlay.ring = null;
    if (m !== 'game' && m !== 'over') { R.overlay.selPerson = 0; R.overlay.selBuilding = 0; }
  }

  // ---------- conta ----------
  const session = () => (Net.enabled() ? Net.session() : null);
  // 0.16: o mundo mais recente desta conta (ou sem conta) que ainda está de pé: { id, d }
  function localSaveFor(email) {
    for (const m of Save.list()) {
      if (m.over || (m.conta || '') !== (email || '')) continue;
      const d = Save.read(m.id);
      if (d && d.game === 'genesis' && !d.over) return { id: m.id, d };
    }
    return null;
  }
  async function login(tab, f) {
    let res;
    if (tab === 'criar') {
      res = await Net.call('cadastrar', f, 45000);
      // a conta pode ter sido criada mesmo com a resposta perdida no caminho (o servidor acorda devagar), ou numa
      // tentativa anterior: com os mesmos dados, entra direto
      if (!res.ok && (res.offline || res.estranha || res.falha || /Já existe/.test(res.erro || ''))) {
        const r2 = await Net.call('entrar', { email: f.email, senha: f.senha }, 45000);
        if (r2.ok) res = r2;
      }
    } else res = await Net.call('entrar', { email: f.email, senha: f.senha }, 45000);
    if (res.ok) {
      Net.setSession({ token: res.token, nome: res.usuario.nome, email: res.usuario.email, mundo: res.mundo || null });
      UI.toast(tab === 'criar' ? 'Conta criada. Bem-vindo, ' + res.usuario.nome + '.' : 'Bem-vindo de volta, ' + res.usuario.nome + '.', 'good');
      showTitle();
    }
    return res;
  }
  async function logout() {
    const s = session();
    if (s) Net.call('sair', { token: s.token });
    Net.setSession(null);
    showTitle();
  }
  async function openRanking() {
    UI.ranking([], 'Carregando…');
    const res = await Net.call('ranking', {});
    UI.ranking(res.ok ? res.lista : [], res.ok ? '' : res.erro);
  }

  // ---------- título ----------
  function showTitle() {
    if (!demo && !G.Abertura) {
      demo = W.generate(20260926);
      const s = W.bestSite(demo);
      R.cam.x = (s.x - 6) * TS; R.cam.y = s.y * TS;
    }
    R.cam.zoom = 3;
    const net = Net.enabled(), s = session();
    if (net) Net.warm();   // acorda o servidor enquanto o jogador olha a tela de título
    $('#acct-actions').hidden = !net || !!s;
    $('#btn-logout').hidden = !s;
    $('#btn-ranking').hidden = !net;
    $('#acct-line').hidden = !s;
    if (s) $('#acct-line').textContent = 'Conectado como ' + s.nome;
    const loc = localSaveFor(s ? s.email : ''), d = loc && loc.d;
    const cloud = s && s.mundo && !s.mundo.fim && Save.atual(s.mundo) ? s.mundo : null;   // 0.52: o mundo da nuvem de antes do recomeço não conta
    const has = (d && !d.over) || !!cloud;
    $('#btn-continue').hidden = !has;
    $('#continue-info').hidden = !has;
    // 0.16: todos os mundos guardados neste aparelho
    const nm = Save.list().length;
    $('#btn-mundos').hidden = nm < 1 || (nm === 1 && has && !cloud);
    $('#btn-mundos').textContent = 'Seus mundos (' + nm + ')';
    if (has) {
      // a data e quantos são (os nomes ficam no jogo: com uma aldeia grande, a linha não cabia)
      const gente = (n) => (n === 1 ? '1 pessoa' : n + ' pessoas');
      if (d && !d.over) {
        const n = d.people.filter((p) => p.alive).length;
        const m = Save.list().find((x) => x.id === loc.id);
        $('#continue-info').textContent = (m && m.casal ? m.casal + ' · ' : '') + Sim.dateText(d.t) + ' · ' + (n ? gente(n) : 'ninguém vivo');
      } else {
        $('#continue-info').textContent = 'Ano ' + cloud.ano + ', ' + String(cloud.estacao).toLowerCase() + ', dia ' + cloud.dia + (cloud.vivos ? ' · ' + gente(cloud.vivos) : '') + ' (na nuvem)';
      }
    }
    setMode('title');
  }

  // 0.16: a lista dos mundos guardados neste aparelho (jogar ou apagar cada um; apagar pede confirmação)
  function openMundos() {
    const box = $('#mundos-list'), s = session(), email = s ? s.email : '';
    const gente = (n) => (n === 1 ? '1 pessoa' : n + ' pessoas');
    const tam = (n) => { const z = C.MAP_SIZES.find((q) => q.n === n); return z ? z.name.toLowerCase() : n + '×' + n; };
    box.innerHTML = '';
    const l = Save.list();
    if (!l.length) box.innerHTML = '<li class="small muted">Nenhum mundo guardado neste aparelho.</li>';
    for (const m of l) {
      const li = document.createElement('li');
      li.className = 'mundo-row' + (m.over ? ' fim' : '');
      const quando = m.savedAt ? new Date(m.savedAt).toLocaleDateString('pt-BR', { day: '2-digit', month: 'short' }) : '';
      const info = document.createElement('div');
      info.className = 'mundo-info';
      const h = document.createElement('strong'); h.textContent = m.casal || 'Um casal';
      const p1 = document.createElement('span'); p1.className = 'small';
      p1.textContent = (m.local ? m.local.charAt(0).toUpperCase() + m.local.slice(1) + ' · ' : '') + 'mundo ' + tam(m.size) + (m.aldeia ? ' · já é aldeia' : '');
      const p2 = document.createElement('span'); p2.className = 'small muted';
      p2.textContent = (m.over ? 'O povo acabou' : Sim.dateText(m.t) + ' · ' + gente(m.vivos)) + (quando ? ' · jogado em ' + quando : '') + (m.conta && m.conta !== email ? ' · de outra conta' : '');
      info.append(h, p1, p2);
      const acts = document.createElement('div');
      acts.className = 'mundo-acts';
      const go = document.createElement('button');
      go.className = 'btn btn-small btn-gold'; go.type = 'button'; go.textContent = m.over ? 'Ver' : 'Jogar';
      go.addEventListener('click', () => continueGame(m.id));
      const del = document.createElement('button');
      del.className = 'btn btn-small'; del.type = 'button'; del.textContent = 'Apagar';
      del.addEventListener('click', () => {
        if (del.dataset.sure !== '1') { del.dataset.sure = '1'; del.textContent = 'Apagar mesmo?'; del.classList.add('danger'); setTimeout(() => { del.dataset.sure = ''; del.textContent = 'Apagar'; del.classList.remove('danger'); }, 3500); return; }
        Save.remove(m.id);
        openMundos();
        showTitle();
      });
      acts.append(go, del);
      li.append(info, acts);
      box.appendChild(li);
    }
    $('#modal-mundos').hidden = false;
  }
  // id (0.16): abrir um mundo escolhido na lista; sem id, o mais recente (e o da nuvem, se for mais novo)
  async function continueGame(id) {
    const s = session();
    const loc = typeof id === 'string' && id ? { id, d: Save.read(id) } : localSaveFor(s ? s.email : '');
    let d = loc ? loc.d : null, slot = loc ? loc.id : '';
    let nowTrusted = Date.now();
    // a nuvem guarda um mundo por conta: só entra quando é o mesmo mundo, ou quando não se escolheu outro
    if (s && (!id || (d && (d.conta || '') === s.email))) {
      $('#btn-continue').disabled = true; $('#btn-continue').textContent = 'Buscando seu mundo…';
      const res = await Net.call('carregar', { token: s.token });
      $('#btn-continue').disabled = false; $('#btn-continue').textContent = 'Continuar';
      if (res.ok) {
        nowTrusted = res.now;
        if (res.dados) {
          let cloudD = null;
          try { cloudD = JSON.parse(res.dados); } catch (e) { cloudD = null; }
          if (cloudD && !Save.atual(cloudD)) cloudD = null;   // 0.52: de antes do recomeço
          const mesmo = cloudD && d && cloudD.seed === d.seed;
          if (cloudD && (!d || ((!id || mesmo) && (res.savedAt || 0) > (d.savedAt || 0) + 1000))) {
            if (!mesmo) { const m = Save.list().find((x) => x.seed === cloudD.seed && (x.conta || '') === s.email); slot = m ? m.id : ''; }
            cloudD.savedAt = res.savedAt; d = cloudD;
          }
        }
      } else if (res.sessao === false) { UI.toast('Sua sessão expirou. Entre de novo.', 'warn'); showTitle(); return; }
      else if (!d) { UI.toast(res.erro || 'Não deu para buscar o mundo.', 'warn'); return; }
      else { UI.toast('Sem conexão: abrindo o save deste aparelho.', 'warn'); nowTrusted = Net.now(); }
    }
    const st = d && Save.deserialize(d);
    if (!st) { UI.toast('Não achei um mundo salvo.', 'warn'); showTitle(); return; }
    if (slot) Save.slot = slot; else Save.newSlot();
    $('#modal-mundos').hidden = true;
    S = st;
    enterGame();
    // o mundo seguiu com o jogo fechado
    const minutes = S.over ? 0 : G.Offline.minutesFor(nowTrusted - (d.savedAt || nowTrusted), S);
    if (minutes >= C.DAY_MIN / 24) {
      holdSim = true; holdDrawn = false;
      // em fatias: ausências longas não travam a tela (0.12: quase tudo em dias resumidos; "Entrar agora" corta o resto)
      const job = G.Offline.runAsync(S, minutes, (f, j) => UI.awayProgress(f, minutes, j), (r) => {
        for (const T of tribos()) if (T !== S && !T.over) { try { G.Offline.run(T, minutes); } catch (e) { /* a outra tribo segue de onde está */ } T.events.length = 0; }   // 0.28
        UI.consume(S, 0, true);
        R.invalidate();
        UI.bind(S);
        UI.away(r, () => { holdSim = false; checkPending(); });
        save();
      });
      UI.awayProgress(0, minutes, job);
    } else setTimeout(checkPending, 400);
  }
  // viajantes esperando resposta (a janela fecha com o jogo; aqui ela volta)
  function checkPending() {
    if (!S || mode !== 'game') return;
    const g = G.Narr.pending(S);
    if (g) askChoice(g.id);
    if (S.stats.eraEnd && !S.stats.eraSeen) showEra();   // a era fechou com o jogo fechado
    if (G.Deus && G.Deus.pending(S)) setTimeout(showGodPending, 900);   // Deus subiu de nível com o jogo fechado
    if (G.Memoria && G.Memoria.pending(S)) setTimeout(showMemPending, 1300);   // Etapa 13: a pergunta do rito ficou esperando
    if (G.Soc && S.soc && G.Soc.pendInfo(S)) setTimeout(showSocPending, 1700);   // Etapa 14: o aviso de quem vai embora ficou esperando
  }
  // uma janela por vez: espera a outra fechar
  const modalOpen = () => ['#modal-birth', '#modal-choice', '#modal-away', '#modal-era', '#modal-dom'].some((id) => !$(id).hidden);
  // Etapa 11: Deus subiu de nível (o nome que o povo dá, o dom): pausa e pergunta, uma janela por vez
  function showGodPending() {
    if (!S || S.safe || mode !== 'game' || !G.Deus || !G.Deus.pending(S)) return;
    if (!$('#modal-dom').hidden) return;
    if (modalOpen()) { setTimeout(showGodPending, 700); return; }
    $('#modal-deus').hidden = true;
    const before = speed;
    setSpeed(0);
    UI.godPending(() => { setSpeed(before || 1); save(); if (G.Memoria && G.Memoria.pending(S)) setTimeout(showMemPending, 500); });
  }
  // Etapa 13: o povo achou a erva-do-sonho, ou alguém perguntou no rito: pausa e espera a resposta (uma janela por vez)
  function showMemPending() {
    if (!S || S.safe || mode !== 'game' || !G.Memoria || !G.Memoria.pending(S)) return;
    if (modalOpen()) { setTimeout(showMemPending, 700); return; }
    $('#modal-deus').hidden = true;
    const before = speed;
    setSpeed(0);
    UI.memPending(() => { setSpeed(before || 1); save(); if (G.Deus && G.Deus.pending(S)) setTimeout(showGodPending, 500); });
  }
  // Etapa 14: o grupo que avisou que vai embora, o inocente que o povo vai mandar embora: pausa e pergunta
  function showSocPending() {
    if (!S || S.safe || mode !== 'game' || !G.Soc || !S.soc || !G.Soc.pendInfo(S)) return;
    if (modalOpen()) { setTimeout(showSocPending, 700); return; }
    $('#modal-deus').hidden = true;
    const before = speed;
    setSpeed(0);
    UI.socPending(() => { setSpeed(before || 1); save(); if (G.Deus && G.Deus.pending(S)) setTimeout(showGodPending, 500); else if (G.Memoria && G.Memoria.pending(S)) setTimeout(showMemPending, 500); });
  }
  // o fogo posto: pausa e pergunta (mandar a Chuva ou deixar com o povo); a câmera vai até a obra
  function showSocFire(bid) {
    if (!S || S.safe || mode !== 'game' || !G.Soc || !S.soc) return;
    const b = Sim.building(S, bid);
    if (!b || !b.fogo) return;
    if (modalOpen()) { setTimeout(() => showSocFire(bid), 700); return; }
    $('#modal-deus').hidden = true;
    const before = speed;
    setSpeed(0);
    if (!follow) camTarget = { x: (b.x + b.w / 2) * TS, y: (b.y + b.h / 2) * TS };
    // na volta o tempo segue em 1x, para dar para ver o que acontece com a obra
    if (!UI.fogo(bid, () => { setSpeed(1); save(); })) setSpeed(before || 1);
  }
  // castigar alguém: pausa, mostra o que você viu e as seis medidas; volta: a aba de Deus de onde veio ('' = a ficha)
  function showCastigo(pid, volta) {
    if (!S || S.safe || mode !== 'game' || !G.Soc || !S.soc) return;
    if (modalOpen()) return;
    const before = speed;
    setSpeed(0);
    if (!UI.castigo(pid, () => { setSpeed(before || 1); save(); if (volta) UI.deus(volta); })) setSpeed(before || 1);
  }
  // fim da Era da Família: pausa e mostra o que o povo construiu
  function showEra() {
    if (!S || S.safe || mode !== 'game' || S.stats.eraSeen) return;
    if (modalOpen()) { setTimeout(showEra, 800); return; }
    S.stats.eraSeen = true;
    const before = speed;
    setSpeed(0);
    UI.eraEnd(() => { setSpeed(before || 1); save(); });
  }
  function askChoice(gid) {
    if (!S || S.safe || mode !== 'game') return;
    if (modalOpen()) { setTimeout(() => askChoice(gid), 600); return; }
    const g = S.narr.groups[gid];
    if (!g || g.state !== 'esperando') return;
    const before = speed;
    setSpeed(0);
    UI.choice(gid, (accept) => {
      if (accept !== null) G.Narr.decide(S, gid, accept);
      UI.update(0, true);
      setSpeed(before || 1);
      save();
    });
  }

  // ---------- escolha do local ----------
  // 0.16: o tamanho do mundo novo (fica lembrado neste aparelho)
  // 0.52: os mundos deste aparelho de antes do recomeço saem antes de tudo (o tamanho lembrado também volta ao padrão)
  const zerados = Save.zera();
  let mapSize = C.MAP_NEW;
  try { const v = +localStorage.getItem('gods.tamanho'); if (C.MAP_SIZES.some((z) => z.n === v)) mapSize = v; } catch (e) { /* sem guardar */ }
  function sizeButtons() {
    const box = $('#size-opts');
    if (!box) return;
    box.innerHTML = '';
    for (const z of C.MAP_SIZES) {
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'seg' + (z.n === mapSize ? ' on' : '');
      b.textContent = z.name; b.title = z.n + ' × ' + z.n + ' passos';
      b.setAttribute('aria-pressed', z.n === mapSize ? 'true' : 'false');
      b.addEventListener('click', () => {
        if (z.n === mapSize) return;
        mapSize = z.n;
        try { localStorage.setItem('gods.tamanho', String(z.n)); } catch (e) { /* sem guardar */ }
        newSiteWorld(siteSeed);
      });
      box.appendChild(b);
    }
  }
  function newSiteWorld(keepSeed) {
    siteSeed = typeof keepSeed === 'number' && keepSeed ? keepSeed : rng.int(1, 2147483646);
    siteWorld = W.generate(siteSeed, mapSize);
    siteSel = null;
    R.invalidate();
    R.cam.x = siteWorld.W * TS / 2; R.cam.y = siteWorld.H * TS / 2;
    R.cam.zoom = Math.max(0.08, R.fitZoom(siteWorld));
    sizeButtons();
    $('#seed-label').textContent = 'Mundo ' + siteSeed;
    UI.siteInfo(siteWorld, null);
    const best = W.bestSite(siteWorld);
    if (best) pickSite(best.x, best.y);
  }
  function pickSite(tx, ty) {
    const s = W.evalSite(siteWorld, tx, ty);
    siteSel = s;
    R.overlay.ring = { x: tx, y: ty, r: 10, ok: s.valid };
    UI.siteInfo(siteWorld, s);
  }
  function startGame(names, kind, raca) {
    S = Sim.newGame(siteSeed, { x: siteSel.x, y: siteSel.y }, names, siteWorld, raca);
    if (kind) G.Narr.setKind(S, kind);
    siteWorld = null;
    Save.newSlot();   // 0.16: o mundo novo vai para uma gaveta nova; os outros continuam guardados
    enterGame();
    R.overlay.beam = { x: S.camp.x + 1, y: S.camp.y + 1, t0: performance.now() };
    save(true);
  }
  function enterGame() {
    R.invalidate();
    R.cam.x = (S.camp.x + 1) * TS; R.cam.y = (S.camp.y + 1) * TS;
    R.cam.zoom = UI.isMobile() ? 2 : 3;
    speed = 1; acc = 0; lastSave = performance.now(); lastCloud = performance.now();
    UI.bind(S);
    UI.sheet('');
    setMode(S.over ? 'over' : 'game');
    if (S.over) UI.showOver(S);
  }

  // ---------- salvar ----------
  // 0.28: as tribos. S é a tribo que você está olhando (painéis, vontades, obras); as outras vivem junto
  const raiz = () => (G.Tribos ? G.Tribos.raiz(S) : S);
  const tribos = () => (S && G.Tribos ? G.Tribos.todas(S) : S ? [S] : []);
  function trocaTribo(T) {
    if (!T || T === S) return;
    S = T;
    follow = 0; camTarget = { x: (S.camp.x + 1) * TS, y: (S.camp.y + 1) * TS };
    UI.select(0, 0);
    UI.bind(S);
    UI.update(0, true);
    UI.toast('Agora você olha por ' + G.Tribos.nome(S) + '.', 'good');
  }
  function save(forceCloud) {
    if (!S) return false;
    const s = session();
    const txt = Save.store(raiz(), { conta: s ? s.email : '' });   // 0.28: a primeira tribo leva as outras
    lastSave = performance.now();
    const el = $('#save-status');
    const hora = new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
    if (el) el.textContent = txt ? 'Salvo neste aparelho às ' + hora + '.' : Save.erro === 'cheio' ? 'Acabou o espaço deste navegador. Apague um mundo antigo em Seus mundos, na tela de início.' : 'Este navegador não deixou salvar.';
    // avisa uma vez quando o espaço acaba (senão o jogo segue sem guardar e ninguém percebe)
    if (!txt && Save.erro === 'cheio' && !save.avisou) { save.avisou = true; UI.toast('Sem espaço para salvar. Apague um mundo antigo em Seus mundos.', 'warn'); }
    if (s && txt && (forceCloud || performance.now() - lastCloud > C.CLOUD_SAVE_SEC * 1000)) cloudSave(txt);
    return !!txt;
  }
  async function cloudSave(txt) {
    const s = session();
    if (!s || cloudBusy) return;
    cloudBusy = true; lastCloud = performance.now();
    const res = await Net.call('salvar', { token: s.token, dados: txt, resumo: Save.summary(raiz()) });
    if (res.ok) recadosChegaram(s);   // Etapa 22: o que outros deuses mandaram
    cloudBusy = false;
    const el = $('#save-status');
    if (res.ok) {
      s.mundo = Save.summary(raiz()); Net.setSession(s);
      if (el) el.textContent = 'Salvo na nuvem e neste aparelho às ' + new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }) + '.';
    } else if (res.sessao === false) {
      UI.toast('Sua sessão expirou. O jogo segue salvando neste aparelho.', 'warn');
    } else if (el) el.textContent = res.erro || 'Não deu para salvar na nuvem agora.';
  }
  function beaconSave() {
    if (!S) return;
    const s = session();
    const txt = Save.store(raiz(), { conta: s ? s.email : '' });
    if (s && txt) Net.beacon('salvar', { token: s.token, dados: txt, resumo: Save.summary(raiz()) });
  }

  // ---------- construção: posicionar antes de confirmar ----------
  // O toque (ou o clique) só posiciona o fantasma. Dá para mudar à vontade (tocar em outro lugar, arrastar o próprio
  // fantasma, as setas do teclado) e só "Confirmar" (ou Enter) marca a obra. No computador, antes do primeiro clique o
  // fantasma segue o mouse; no celular ele já nasce preso, no meio do mapa à vista.
  // opts (opcional) deixa outro fluxo usar o mesmo modo, por exemplo mover uma obra pronta:
  //   canPlace(x, y) → motivo ou ''   no lugar de Sim.canPlace (x, y: o tile do canto de cima da obra)
  //   onConfirm(x, y)                 no lugar de marcar a obra nova (devolver false mantém o modo aberto)
  //   onCancel()                      o jogador desistiu
  //   label, confirm                  o nome que aparece na faixa e o texto do botão de confirmar
  //   lv, kind                        o nível e o tipo de casa com que o fantasma é desenhado
  //   x, y                            o tile onde o fantasma começa (já preso)
  function startPlacing(type, opts) {
    if (mode !== 'game' || !S || !bdef(type)) return;
    if (!opts && placing && !placing.custom && placing.type === type) { cancelPlacing(); return; }   // o mesmo botão de novo: desiste
    cancelCasting(); stopRoad(true); cancelPlacing();
    const o = opts || {};
    placing = { type, o, custom: !!opts, x: 0, y: 0, pinned: false, ok: false, why: '', at: 0 };
    document.body.dataset.placing = type;
    if (UI.isMobile()) UI.sheet('');
    placeHint();
    if (o.x !== undefined && o.y !== undefined) { placing.pinned = true; setGhost(o.x, o.y); }
    else {
      const mob = UI.isMobile(), c = !mob && mouseAt ? mouseAt : viewCenter(), w = R.toWorld(c.x, c.y);
      placing.pinned = mob;   // no celular não há mouse para o fantasma seguir
      aimGhost(w.x, w.y);
    }
    UI.update(0, true);
  }
  // a faixa de dica (obra, milagre, caminho e cerca dividem a mesma)
  function hintBox(cls) {
    const hint = $('#place-hint');
    hint.hidden = false;
    hint.className = 'panel place-hint' + (cls ? ' ' + cls : '');
    return hint;
  }
  function showHint(text, onCancel) {
    const hint = hintBox();
    hint.innerHTML = `<span>${text}</span><button class="btn btn-small" id="place-cancel">Cancelar</button>`;
    $('#place-cancel').onclick = onCancel;
    positionHint();
  }
  // a faixa de quem posiciona: o nome da obra, a dica, se o lugar serve (ou por que não) e os dois botões.
  // É montada uma vez; depois só o texto e o botão mudam (o foco do teclado não se perde)
  function placeHint() {
    const hint = hintBox('placing'), P = placing;
    hint.innerHTML = `<div class="ph-text"><b class="ph-name"></b><span class="small muted ph-tip">Toque para posicionar, arraste para ajustar.</span><span class="small ph-why" role="status"></span></div>
      <div class="ph-actions"><button class="btn" id="place-cancel" type="button" title="Cancelar (Esc)">Cancelar</button><button class="btn btn-gold" id="place-ok" type="button" title="Confirmar (Enter)" disabled></button></div>`;
    hint.querySelector('.ph-name').textContent = P.o.label || bdef(P.type).name;
    $('#place-ok').textContent = P.o.confirm || 'Confirmar';
    $('#place-cancel').onclick = () => cancelPlacing();
    $('#place-ok').onclick = () => confirmPlacing();
    positionHint();
  }
  function paintPlaceHint() {
    const P = placing, why = $('#place-hint .ph-why'), ok = $('#place-ok');
    if (!P || !why || !ok) return;
    const text = P.ok ? 'Lugar livre.' : P.why + (/[.!?]$/.test(P.why) ? '' : '.');
    if (why.textContent !== text) why.textContent = text;
    why.classList.toggle('warn', !P.ok);
    why.classList.toggle('good', P.ok);
    const off = !P.pinned || !P.ok;   // sem lugar escolhido (ou que não serve), não há o que confirmar
    if (ok.disabled !== off) ok.disabled = off;
  }
  // a dica fica logo acima do painel de obras (que pode ter mais de uma fileira)
  function positionHint() {
    const hint = $('#place-hint'), panel = $('#p-construir');
    if (!hint || UI.isMobile() || !panel) { if (hint) hint.style.bottom = ''; return; }
    const r = panel.getBoundingClientRect();
    hint.style.bottom = r.height > 0 ? Math.round(window.innerHeight - r.top + 10) + 'px' : '';
  }
  function hideHint() { const h = $('#place-hint'); if (h) h.hidden = true; }
  // done: saiu porque confirmou (não é desistência)
  function cancelPlacing(done) {
    const P = placing;
    placing = null; R.overlay.ghost = null; if (!roading) R.overlay.urbe = null;
    const c = cv(); if (c) c.style.cursor = '';
    if (!casting && !roading) { delete document.body.dataset.placing; hideHint(); }
    if (P && !done && P.o.onCancel) P.o.onCancel();
  }
  // o tile do canto de cima da obra, com ela centrada no ponto tocado
  function footprint(type, wx, wy) {
    const d = bdef(type);
    return { x: Math.floor(wx / TS - (d.w - 1) / 2), y: Math.floor(wy / TS - (d.h - 1) / 2) };
  }
  // põe o fantasma num tile (sem sair do mapa) e confere se o lugar serve
  function setGhost(x, y) {
    const P = placing;
    if (!P || !S) return;
    const d = bdef(P.type), w = S.world;
    P.x = Math.max(0, Math.min(w.W - d.w, x | 0)); P.y = Math.max(0, Math.min(w.H - d.h, y | 0));
    P.why = (P.o.canPlace ? P.o.canPlace(P.x, P.y) : Sim.canPlace(S, P.type, P.x, P.y)) || '';
    P.ok = !P.why;
    R.overlay.ghost = { type: P.type, x: P.x, y: P.y, ok: P.ok, why: P.why, lv: P.o.lv || 1, kind: P.o.kind || null, pinned: P.pinned };
    // 0.52: o plano por baixo, com os lotes livres dessa obra nas quadras em volta
    if (G.Urbe && S.urbe && S.urbe.on && C.BUILD[P.type] && G.Urbe.cat(P.type) !== 'esp') R.overlay.urbe = { ruas: 1, lotes: P.type, hover: G.Urbe.quadra(S, P.x + bdef(P.type).w / 2, P.y + bdef(P.type).h / 2) };
    else R.overlay.urbe = null;
    paintPlaceHint();
  }
  function aimGhost(wx, wy) {
    if (!placing) return;
    const f = footprint(placing.type, wx, wy);
    const e = G.Urbe && S && !placing.custom && C.BUILD[placing.type] ? G.Urbe.encaixe(S, placing.type, f.x, f.y) : null;   // 0.52: encaixa no lote livre
    setGhost(e ? e.x : f.x, e ? e.y : f.y);
  }
  function pinGhost(wx, wy) { if (!placing) return; placing.pinned = true; aimGhost(wx, wy); }
  // o ponto da tela está em cima do fantasma? (com folga: o dedo é maior que o mouse, e o desenho passa do chão da obra)
  function overGhost(sx, sy, touch) {
    const P = placing, d = bdef(P.type), w = R.toWorld(sx, sy), m = (touch ? 14 : 4) / R.scale();
    return w.x >= P.x * TS - m && w.x <= (P.x + d.w) * TS + m && w.y >= P.y * TS - m - TS * 0.75 && w.y <= (P.y + d.h) * TS + m;
  }
  // o ponto da tela cai num tile da obra?
  function onGhost(sx, sy) {
    const P = placing, d = bdef(P.type), w = R.toWorld(sx, sy), tx = Math.floor(w.x / TS), ty = Math.floor(w.y / TS);
    return tx >= P.x && tx < P.x + d.w && ty >= P.y && ty < P.y + d.h;
  }
  // setas do teclado: um tile por vez; se o fantasma for sair da vista, a câmera vai atrás
  function nudgeGhost(dx, dy) {
    const P = placing;
    P.pinned = true;
    setGhost(P.x + dx, P.y + dy);
    if (follow) return;
    const d = bdef(P.type), cx = (P.x + d.w / 2) * TS, cy = (P.y + d.h / 2) * TS, s = R.toScreen(cx, cy), r = freeRect();
    if (s.x < r.l + 40 || s.x > r.r - 40 || s.y < r.t + 40 || s.y > r.b - 40) camTarget = { x: cx, y: cy };
  }
  // Confirmar: marca a obra (ou faz o que o fluxo pediu) e sai do modo
  function confirmPlacing() {
    const P = placing;
    if (!P || !S) return;
    P.pinned = true; setGhost(P.x, P.y);   // confere de novo: o lugar pode ter mudado desde o último toque
    if (!P.ok) { UI.toast(P.why + '.', 'warn'); return; }
    if (P.o.onConfirm) {
      if (P.o.onConfirm(P.x, P.y) === false) return;
      if (placing === P) cancelPlacing(true);
      UI.update(0, true);
      return;
    }
    const b = Sim.placeBlueprint(S, P.type, P.x, P.y);
    if (b) {
      const d = C.BUILD[b.type];
      const costs = Object.entries(Sim.jobOf(b) ? Sim.jobOf(b).cost : d.cost).map(([k, v]) => v + ' de ' + k);
      UI.toast(d.name + (d.a === 'o' ? ' marcado' : ' marcada') + '. ' + (costs.length ? 'Precisa de ' + (costs.length > 1 ? costs.slice(0, -1).join(', ') + ' e ' + costs[costs.length - 1] : costs[0]) + '.' : 'Só pede trabalho: o povo lavra a terra.'), '');
      if (!S.vontades.construir) UI.toast('Construir está proibido nas Vontades. Ninguém vai trabalhar na obra.', 'warn');
    }
    cancelPlacing(true);
    UI.update(0, true);
  }
  // os roteiros de teste marcam direto (G.debug.placeAt): posiciona e confirma
  function placeAt(wx, wy) { if (!placing) return; pinGhost(wx, wy); confirmPlacing(); }

  // ---------- o que do mapa está à vista ----------
  // o pedaço do mapa que nada cobre, em px da tela: no celular, entre as caixas do alto e a gaveta (ou a faixa) de
  // baixo; no computador, entre os painéis dos lados
  function freeRect() {
    const W = window.innerWidth, H = window.innerHeight, r = { l: 0, t: 0, r: W, b: H };
    const box = (el) => { if (typeof el === 'string') el = $(el); if (!el || el.hidden) return null; const b = el.getBoundingClientRect(); return b.width > 0 && b.height > 0 ? b : null; };
    const top = box('#clockbox') || box('#almanac'), hint = box('#place-hint'), nav = box('#mobnav');
    if (top) r.t = top.bottom;
    if (nav) r.b = nav.top;
    if (hint) r.b = Math.min(r.b, hint.top);
    if (UI.isMobile()) {
      const sh = document.body.dataset.sheet, drawer = sh ? box('.sheet[data-sheet="' + sh + '"]') : null;
      if (drawer) r.b = Math.min(r.b, drawer.top);
      const stock = box('#stock');
      if (stock && r.b - stock.bottom >= 90) r.t = Math.max(r.t, stock.bottom);   // cabendo, fica abaixo do estoque
    } else {
      const left = box('#p-vontades'), build = box('#p-construir');
      if (left) r.l = left.right;
      if (build) r.b = Math.min(r.b, build.top);
      for (const el of document.querySelectorAll('#col-right > .panel')) { const b = box(el); if (b) r.r = Math.min(r.r, b.left); }
    }
    return r;
  }
  // "o meio da tela" para a câmera: no celular, o meio do que sobra do mapa (a gaveta aberta cobre a metade de baixo)
  function viewCenter() {
    const c = { x: window.innerWidth / 2, y: window.innerHeight / 2 };
    if (UI.isMobile()) { const r = freeRect(); c.y = (r.t + r.b) / 2; }
    return c;
  }
  // quanto esse meio fica acima (ou abaixo) do centro de verdade, em px da tela. Medido de tempos em tempos enquanto a
  // câmera anda, e suavizado: abrir ou fechar a gaveta não dá tranco em quem está sendo seguido
  let offY = 0, offWant = 0, offAt = 0, offLive = false;
  function viewOff(now, dt) {
    if (!offLive || now - offAt > 250) {
      offAt = now;
      offWant = UI.isMobile() ? Math.round(viewCenter().y - window.innerHeight / 2) : 0;
      if (!offLive) offY = offWant;   // a câmera estava parada: começa do valor certo
      offLive = true;
    }
    offY += (offWant - offY) * Math.min(1, dt * 10);
    if (Math.abs(offWant - offY) < 0.5) offY = offWant;
    return offY;
  }

  // ---------- seguir alguém ----------
  // A câmera fica presa na pessoa, quadro a quadro, na posição interpolada (a mesma do desenho). Dentro da barraca,
  // fica na barraca; bebê de colo, em quem carrega. Cada vez que isso muda (entrou, saiu, trocou de colo), a câmera
  // desliza até o lugar novo em vez de pular. Solta: arrastar o mapa, WASD ou setas, escolher outra pessoa ou obra,
  // fechar a ficha, Esc, a pessoa morrer. O zoom não solta.
  const GLIDE_MS = 380;
  function followPos(p, alpha) {
    let q = p;
    if (p.carriedBy) { const c = S.people.find((x) => x.id === p.carriedBy && x.alive); if (c) q = c; }
    if (q.inTent) {
      const b = Sim.building(S, q.inTent);
      return b ? { x: (b.x + b.w / 2) * TS, y: (b.y + b.h / 2) * TS, mode: 'b' + b.id } : { x: q.x * TS, y: q.y * TS, mode: 'b' };
    }
    return { x: (q.px + (q.x - q.px) * alpha) * TS, y: (q.py + (q.y - q.py) * alpha) * TS - 4, mode: q === p ? 'a' : 'c' + q.id };
  }
  function setFollow(pid, quiet) {
    const p = pid && S && mode === 'game' ? S.people.find((q) => q.id === pid && q.alive) : null;
    if (!p) {
      if (!follow) return;
      follow = null; R.overlay.follow = 0; camTarget = null;
      if (S) UI.update(0, true);
      return;
    }
    if (follow && follow.id === pid) return;
    if (UI.sel.person !== pid) UI.select(pid, 0);   // seguir é também escolher: a ficha abre (e quem era seguido é solto)
    follow = { id: pid, mode: '', t0: 0, fx: 0, fy: 0 };
    camTarget = null; R.overlay.follow = pid;
    if (!quiet) UI.toast('Seguindo ' + p.name + '. Arraste o mapa para soltar.', '');
    UI.update(0, true);
  }
  // px do mundo → px do aparelho (inteiro): presa nessa grade, a câmera anda junto com o desenho e a pessoa não treme
  function devScale() { const c = cv(), k = c && c.clientWidth ? c.width / c.clientWidth : 1; return Math.max(1, Math.round(R.scale() * k)); }
  function followStep(now, alpha, off) {
    const p = S.people.find((q) => q.id === follow.id);
    if (!p || !p.alive) { setFollow(0); return; }
    const pos = followPos(p, alpha), tx = pos.x, ty = pos.y - off;
    if (pos.mode !== follow.mode) { follow.mode = pos.mode; follow.t0 = now; follow.fx = R.cam.x; follow.fy = R.cam.y; }
    const u = Math.min(1, (now - follow.t0) / GLIDE_MS);
    if (u < 1) { const k = u * u * (3 - 2 * u); R.cam.x = follow.fx + (tx - follow.fx) * k; R.cam.y = follow.fy + (ty - follow.fy) * k; }
    else { const s = devScale(); R.cam.x = Math.round(tx * s) / s; R.cam.y = Math.round(ty * s) / s; }
    clampCam();
  }

  // ---------- milagres ----------
  function startCasting(kind) {
    if (mode !== 'game' || !S) return;
    if (casting === kind) { cancelCasting(); return; }
    const why = God.canCast(S, kind);
    if (why) { UI.toast(why + (S.god.poder < God.cost(S, kind) ? ' O Poder nasce da fé do povo.' : ''), 'warn'); return; }
    cancelPlacing(); stopRoad(true);
    casting = kind;
    document.body.dataset.placing = 'milagre';
    const m = God.MIRACLES[kind];
    showHint('Toque no mapa para o milagre ' + m.name + '. ' + m.desc, cancelCasting);
    if (UI.isMobile()) UI.sheet('');
    const c = R.toWorld(window.innerWidth / 2, window.innerHeight / 2);
    aimCast(c.x, c.y);
    UI.update(0, true);
  }
  function aimCast(wx, wy) {
    if (!casting) return;
    const tx = Math.floor(wx / TS), ty = Math.floor(wy / TS);
    R.overlay.cast = { kind: casting, x: tx, y: ty, r: God.radius(S, casting), ok: Sim.isSeen(S, tx, ty) &&
      (casting !== 'cura' || !!God.curaTarget(S, tx, ty)) && (casting !== 'revelacao' || !!God.dreamTarget(S, tx, ty)) };
  }
  function cancelCasting() {
    casting = null; R.overlay.cast = null;
    if (!placing && !roading) { delete document.body.dataset.placing; hideHint(); }
  }

  // ---------- caminhos (Etapa 7): arrastar pelo chão marca os passos; o povo abre com a Vontade de Construir ----------
  function startRoad() {
    if (mode !== 'game' || !S) return;
    if (roading && !roading.fence) { stopRoad(); return; }
    cancelPlacing(); cancelCasting(); stopRoad(true);
    roading = { lv: 2, stroke: null };
    document.body.dataset.placing = 'caminho';
    roadHint();
    if (UI.isMobile()) UI.sheet('');
    UI.update(0, true);
  }
  // cercas (Etapa 10): o mesmo pincel dos caminhos
  function startFence() {
    if (mode !== 'game' || !S) return;
    if (!G.Tech.known(S, 'cerca')) { UI.toast('Cerca: vem com a descoberta da cerca (' + G.Campo.DEF.cerca.learn + ').', ''); return; }
    if (roading && roading.fence) { stopRoad(); return; }
    cancelPlacing(); cancelCasting(); stopRoad(true);
    roading = { lv: 1, stroke: null, fence: true };
    document.body.dataset.placing = 'cerca';
    roadHint();
    if (UI.isMobile()) UI.sheet('');
    UI.update(0, true);
  }
  // 0.52: o plano da cidade. Arrastar pinta a zona de cada quadra; os botões ligam o plano e as ruas
  function startZona() {
    if (mode !== 'game' || !S || !G.Urbe) return;
    if (roading && roading.zona !== undefined) { stopRoad(); return; }
    cancelPlacing(); cancelCasting(); stopRoad(true);
    G.Urbe.init(S);
    roading = { lv: 1, stroke: null, zona: 'res' };
    document.body.dataset.placing = 'zona';
    R.overlay.urbe = { ruas: 1, hover: null, zona: 'res' };
    roadHint();
    if (UI.isMobile()) UI.sheet('');
    UI.update(0, true);
  }
  function zonaHint() {
    const hint = hintBox('zona-hint'), u = G.Urbe.init(S), Z = G.Urbe.ZONAS, r = G.Urbe.resumo(S), z = roading.zona;
    const cam = (R.overlay.urbe && R.overlay.urbe.camada) || 'zonas', mc = G.Urbe.marco(S);   // 0.53
    const barra = (k) => { const v = Math.round((r.dem[k] || 0) * 100); return '<span class="dem" title="Procura por ' + Z[k].nome.toLowerCase() + '"><i style="height:' + Math.max(8, v) + '%;background:rgb(' + Z[k].cor + ')"></i></span>'; };
    hint.innerHTML = `<span><b>Plano da cidade.</b> ${UI.isMobile() ? 'Arraste com um dedo pelas quadras para pintar; com dois, mexe o mapa.' : 'Arraste pelas quadras para pintar a zona.'} A barrinha mostra a procura.</span>
      <span class="modes">${['res', 'civ', 'tra', 'cam', 'livre'].map((k) => `<button class="btn btn-small zbtn${z === k ? ' on' : ''}" data-zona="${k}" title="${Z[k].desc}"><b style="background:rgb(${Z[k].cor})"></b>${Z[k].nome}${k !== 'livre' ? barra(k) : ''}</button>`).join('')}
        <button class="btn btn-small${z === null ? ' on' : ''}" data-zona="" title="Devolve a quadra ao povo: ele escolhe a vocação pela primeira obra">Automático</button>
      </span>
      <span class="modes">
        <button class="btn btn-small${u.on ? ' on' : ''}" id="urbe-on" title="Com o plano, o povo põe as obras nos lotes das quadras. Sem ele, perto do que já existe, como antes.">Plano ${u.on ? 'ligado' : 'desligado'}</button>
        <button class="btn btn-small${u.ruas ? ' on' : ''}" id="urbe-ruas" title="O povo abre (de terra) as ruas das quadras que ganham obra. Com pedra sobrando, calça as do centro.">Ruas ${u.ruas ? 'o povo abre' : 'paradas'}</button>
        <span class="urbe-n">${r.casas} casas · ${r.camas} camas para ${r.vivos} · ruas ${r.ruas}/${r.plano}${r.fila ? ' · ' + r.fila + ' passos na fila' : ''}</span>
      </span>
      <span class="modes camadas" title="O que o mapa mostra">${[['zonas', 'Zonas'], ['valor', 'Valor do chão'], ['serv', 'Serviços'], ['mov', 'Movimento']].map(([k, nm]) => `<button class="btn btn-small${cam === k ? ' on' : ''}" data-camada="${k}" title="${CAMADA_DICA[k]}">${nm}</button>`).join('')}</span>
      <span class="urbe-marco"><b>${mc.nome}</b>${mc.prox ? ` · próximo: ${mc.prox.nome} (${mc.gente}/${mc.prox.gente} pessoas, ${mc.quadras}/${mc.prox.quadras} quadras vivas)<i class="barra"><i style="width:${Math.round(100 * Math.min(1, mc.gente / mc.prox.gente, mc.quadras / mc.prox.quadras))}%"></i></i>` : ' · o maior título'}</span>
      <span class="urbe-q" id="urbe-q">${UI.isMobile() ? 'Toque numa quadra' : 'Passe o mouse numa quadra'} para ver o valor do chão e o porquê.</span>
      <button class="btn btn-small" id="place-cancel">Pronto</button>`;
    hint.querySelectorAll('[data-camada]').forEach((b) => { b.onclick = () => { R.overlay.urbe.camada = b.dataset.camada; roadHint(); }; });
    hint.querySelectorAll('[data-zona]').forEach((b) => { b.onclick = () => { roading.zona = b.dataset.zona || null; R.overlay.urbe.zona = roading.zona; roadHint(); }; });
    $('#urbe-on').onclick = () => { u.on = u.on ? 0 : 1; UI.toast(u.on ? 'Plano da cidade ligado: as obras novas vão para os lotes das quadras.' : 'Plano desligado: o povo volta a construir perto do que já existe.', ''); roadHint(); };
    $('#urbe-ruas').onclick = () => { u.ruas = u.ruas ? 0 : 1; UI.toast(u.ruas ? 'O povo vai abrindo as ruas do plano.' : 'As ruas do plano ficam paradas (as marcadas continuam).', ''); roadHint(); };
    $('#place-cancel').onclick = () => stopRoad();
    positionHint();
  }
  // 0.53: o que cada camada do plano mostra
  const CAMADA_DICA = { zonas: 'A vocação de cada quadra e as ruas que faltam', valor: 'O quanto é bom morar em cada quadra (as estrelas são o nível): água, serviços, rua e mata somam; oficina, curral e cemitério do lado tiram', serv: 'Até onde chega cada serviço: o fogo do bairro, o templo, a escola, o mercado', mov: 'Por onde o povo anda: do amarelo ao vermelho, onde passa mais gente' };
  // 0.53: o porquê do valor da quadra debaixo do cursor
  function quadraInfo(q) {
    const el = document.getElementById('urbe-q');
    if (!el || !q) return;
    const u = S.urbe, Z = G.Urbe.ZONAS, z = u.z[q.bx + ',' + q.by];
    if (q.bx === 0 && q.by === 0) { el.textContent = 'A praça do centro: o fogo, o estoque e a estátua.'; return; }
    const v = G.Urbe.valor(S, q.bx, q.by);
    el.innerHTML = '<b>' + (z ? Z[z].nome : 'Sem zona') + ' · valor ' + v.v + ' ' + '★'.repeat(v.nivel) + '☆'.repeat(3 - v.nivel) + '</b> ' + (v.it.length ? v.it.map((x) => x[0] + ' ' + (x[1] > 0 ? '+' : '') + x[1]).join(', ') : 'nada perto ainda');
  }
  function roadHint() {
    if (roading.zona !== undefined) { zonaHint(); return; }
    const hint = hintBox();
    const lv = roading.lv;
    if (roading.fence) {
      hint.innerHTML = `<span>${UI.isMobile() ? 'Arraste com um dedo para marcar a cerca; com dois, mexe o mapa.' : 'Arraste pelo chão para marcar a cerca (o botão direito mexe o mapa).'} Feche a volta toda: árvore, pedra e água também servem de parede.</span>
      <span class="modes">
        <button class="btn btn-small${lv === 1 ? ' on' : ''}" data-rlv="1" title="Cerca de vara: 1 madeira por passo. Em cima de caminho vira porteira.">Cercar</button>
        <button class="btn btn-small${lv === 0 ? ' on' : ''}" data-rlv="0" title="Desmancha a cerca marcada ou feita.">Desfazer</button>
      </span>
      <button class="btn btn-small" id="place-cancel">Pronto</button>`;
      hint.querySelectorAll('[data-rlv]').forEach((b) => { b.onclick = () => { roading.lv = +b.dataset.rlv; roadHint(); }; });
      $('#place-cancel').onclick = () => stopRoad();
      positionHint();
      return;
    }
    hint.innerHTML = `<span>${UI.isMobile() ? 'Arraste com um dedo para marcar; com dois, mexe o mapa.' : 'Arraste pelo chão para marcar o caminho (o botão direito mexe o mapa).'}</span>
      <span class="modes">
        <button class="btn btn-small${lv === 2 ? ' on' : ''}" data-rlv="2" title="Terra batida: só trabalho. Anda-se 30% mais rápido.">Terra</button>
        <button class="btn btn-small${lv === 3 ? ' on' : ''}" data-rlv="3" title="Pedra: 1 pedra por passo. Anda-se 45% mais rápido.">Pedra</button>
        <button class="btn btn-small${lv === 0 ? ' on' : ''}" data-rlv="0" title="Desmancha o caminho marcado ou feito.">Desfazer</button>
      </span>
      <button class="btn btn-small" id="place-cancel">Pronto</button>`;
    hint.querySelectorAll('[data-rlv]').forEach((b) => { b.onclick = () => { roading.lv = +b.dataset.rlv; roadHint(); }; });
    $('#place-cancel').onclick = () => stopRoad();
    positionHint();
  }
  function stopRoad(quiet) {
    if (!roading) return;
    roading = null; R.overlay.brush = null; if (!placing) R.overlay.urbe = null;
    if (!placing && !casting) { delete document.body.dataset.placing; hideHint(); }
    if (!quiet) UI.update(0, true);
  }
  function tileAt(wx, wy) {
    const w = S.world, tx = Math.floor(wx / TS), ty = Math.floor(wy / TS);
    return tx < 0 || ty < 0 || tx >= w.W || ty >= w.H ? -1 : ty * w.W + tx;
  }
  function paintRoad(i) {
    const st = roading && roading.stroke;
    if (!st || i < 0 || st.seen.has(i)) return;
    st.seen.add(i);
    if (roading.zona !== undefined) {
      const w = S.world, q = G.Urbe.quadra(S, i % w.W, (i / w.W) | 0), k = q.bx + ',' + q.by;
      if (st.quadras && st.quadras.has(k)) return;
      (st.quadras || (st.quadras = new Set())).add(k);
      const r = G.Urbe.pinta(S, i % w.W, (i / w.W) | 0, roading.zona);
      if (r.ok) { st.marked++; if (r.aviso) st.aviso = r.aviso; } else st.why = r.why;
      return;
    }
    if (roading.fence) {
      const K = G.Campo;
      if (roading.lv === 0) { if (K.markFence(S, i, false)) st.removed++; return; }
      if (K.markFence(S, i, true)) { st.marked++; return; }
      const why = K.fenceWhy(S, i);
      if (why) st.why = why; else st.had = true;   // já tinha cerca aqui
      return;
    }
    if (roading.lv === 0) { if (G.Obras.markRoad(S, i, 0)) st.removed++; return; }
    if (G.Obras.markRoad(S, i, roading.lv)) { st.marked++; return; }
    const why = G.Obras.roadWhy(S, i);
    if (why) st.why = why;
    else st.had = true;   // já tinha caminho igual ou melhor
  }
  // do passo anterior até o atual, sem pular (arrasto rápido)
  function paintLine(i0, i1) {
    const W = S.world.W;
    let x0 = i0 % W, y0 = (i0 / W) | 0;
    const x1 = i1 % W, y1 = (i1 / W) | 0;
    const dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1;
    let err = dx + dy;
    for (let k = 0; k < 400; k++) {
      paintRoad(y0 * W + x0);
      if (x0 === x1 && y0 === y1) break;
      const e2 = 2 * err;
      if (e2 >= dy) { err += dy; x0 += sx; }
      if (e2 <= dx) { err += dx; y0 += sy; }
    }
  }
  // o primeiro passo só é marcado quando o dedo anda (ou solta): se vier um segundo dedo, era para mexer o mapa
  function roadDown(sx, sy) {
    const w = R.toWorld(sx, sy), i = tileAt(w.x, w.y);
    roading.stroke = { seen: new Set(), marked: 0, removed: 0, why: '', had: false, last: i, pending: true, sx, sy };
  }
  function roadMove(sx, sy) {
    const w = R.toWorld(sx, sy), i = tileAt(w.x, w.y), st = roading.stroke;
    brushAt(i);
    if (!st) return;
    if (st.pending) { if (Math.hypot(sx - st.sx, sy - st.sy) < 5) return; st.pending = false; paintRoad(st.last); }
    if (i < 0 || i === st.last) return;
    if (st.last >= 0) paintLine(st.last, i); else paintRoad(i);
    st.last = i;
  }
  function roadUp(discard) {
    const st = roading && roading.stroke;
    if (!st) return;
    if (discard && st.pending) { roading.stroke = null; return; }
    if (st.pending) paintRoad(st.last);
    roading.stroke = null;
    if (roading.zona !== undefined) {
      const Z = G.Urbe.ZONAS, nm = roading.zona ? Z[roading.zona].nome.toLowerCase() : 'automático';
      if (st.marked) UI.toast(st.marked + (st.marked === 1 ? ' quadra' : ' quadras') + ' em ' + nm + '.' + (st.aviso ? ' ' + st.aviso + '.' : ''), '');
      else if (st.why) UI.toast(st.why + '.', 'warn');
      roadHint();
      UI.update(0, true);
      return;
    }
    if (roading.fence) { fenceDone(st); return; }
    if (st.marked) UI.toast(st.marked + (st.marked === 1 ? ' passo de caminho marcado' : ' passos de caminho marcados') + (roading.lv === 3 ? ', de pedra (1 pedra cada)' : '') + '. O povo abre com a Vontade de Construir.', '');
    else if (st.removed) UI.toast(st.removed + (st.removed === 1 ? ' passo desfeito.' : ' passos desfeitos.'), '');
    else if (st.why) UI.toast(st.why + '.', 'warn');
    else if (st.had && roading.lv) UI.toast('Aí já tem caminho' + (roading.lv === 3 ? ' de pedra.' : '.'), '');
    if (st.marked && !S.vontades.construir) UI.toast('Construir está proibido nas Vontades. Ninguém vai abrir o caminho.', 'warn');
    UI.update(0, true);
  }
  // fim de um traço de cerca: quanto marcou e se a volta da roça (ou do curral) fecha quando a cerca ficar pronta
  function fenceDone(st) {
    const K = G.Campo;
    if (st.marked) UI.toast(st.marked + (st.marked === 1 ? ' passo de cerca marcado' : ' passos de cerca marcados') + ' (1 madeira cada). O povo finca com a Vontade de Construir.', '');
    else if (st.removed) UI.toast(st.removed + (st.removed === 1 ? ' passo de cerca desfeito.' : ' passos de cerca desfeitos.'), '');
    else if (st.why) UI.toast(st.why + '.', 'warn');
    else if (st.had && roading.lv) UI.toast('Aí já tem cerca.', '');
    if (st.marked && !S.vontades.construir) UI.toast('Construir está proibido nas Vontades. Ninguém vai fincar a cerca.', 'warn');
    if (st.marked) {
      const near = S.buildings.filter((b) => (b.type === 'roca' || b.type === 'curral') && b.built && !K.enclosed(S, b));
      const closes = near.find((b) => !K.enclPlanned(S, b).open);
      if (closes) UI.toast('Com essa cerca pronta, ' + (closes.type === 'roca' ? 'a roça fica fechada' : 'o curral fica fechado') + '.', 'good');
      else if (near.length) {
        const w = S.world, lx = st.last % w.W, ly = (st.last / w.W) | 0;
        const b = near.find((q) => Math.hypot(q.x + 1.5 - lx, q.y + 1.5 - ly) < 14);
        if (b) UI.toast('A cerca ainda não fecha a volta ' + (b.type === 'roca' ? 'da roça' : 'do curral') + ': bicho entra pela brecha. Árvore, pedra e água contam como parede.', 'warn');
      }
    }
    UI.update(0, true);
  }
  // o passo debaixo do mouse
  function brushAt(i) {
    if (!roading) return;
    if (roading.zona !== undefined) {
      const w = S.world;
      if (i < 0) { R.overlay.urbe.hover = null; return; }
      const q = G.Urbe.quadra(S, i % w.W, (i / w.W) | 0), h0 = R.overlay.urbe.hover;
      R.overlay.urbe.hover = q; R.overlay.urbe.ok = !(q.bx === 0 && q.by === 0);
      if (!h0 || h0.bx !== q.bx || h0.by !== q.by) quadraInfo(q);   // 0.53
      return;
    }
    if (roading.fence) {
      const w = S.world, has = i >= 0 && !!(w.fence[i] || w.fenceJob[i]);
      R.overlay.brush = { tiles: [], lv: roading.lv, fence: true, hover: i, hoverOk: roading.lv === 0 ? has : i >= 0 && !has && !G.Campo.fenceWhy(S, i) };
      return;
    }
    const why = i >= 0 ? G.Obras.roadWhy(S, i) : 'fora';
    R.overlay.brush = { tiles: [], lv: roading.lv, hover: i, hoverOk: roading.lv === 0 ? i >= 0 && !!(S.world.road[i] >= 2 || S.world.roadJob[i]) : !why };
  }
  function castAt(wx, wy) {
    const kind = casting;
    const res = God.cast(S, kind, Math.floor(wx / TS), Math.floor(wy / TS));
    UI.toast(res.msg, res.ok ? (kind === 'raio' ? 'warn' : 'good') : 'warn');
    cancelCasting();
    UI.update(0, true);
  }

  // ---------- toque e mouse ----------
  const cv = () => $('#view');
  const ptrs = new Map();
  let drag = null, pinch = null;
  let mouseAt = null;   // onde o mouse está sobre o mapa (a obra escolhida pelo teclado já nasce ali)
  let lastTap = null;   // o último toque numa pessoa (dois toques seguidos: seguir)
  function onDown(e) {
    if (!$('#menu').hidden) $('#menu').hidden = true;   // tocar no mapa fecha o menu
    try { cv().setPointerCapture(e.pointerId); } catch (err) { /* o dedo já saiu: o toque segue valendo sem a captura */ }
    ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (ptrs.size === 2) {
      const [a, b] = [...ptrs.values()];
      pinch = { d: Math.hypot(a.x - b.x, a.y - b.y), zoom: R.cam.zoom, mx: (a.x + b.x) / 2, my: (a.y + b.y) / 2, cx: R.cam.x, cy: R.cam.y };
      drag = null;
      if (roading && roading.stroke) roadUp(true);
    } else if (roading && mode === 'game' && e.button === 0) {
      drag = null;
      roadDown(e.clientX, e.clientY);
    } else {
      drag = { x: e.clientX, y: e.clientY, cx: R.cam.x, cy: R.cam.y, moved: false, button: e.button };
      // em cima do fantasma preso, o arrasto leva a obra (tile a tile), não o mapa
      if (placing && placing.pinned && mode === 'game' && e.button === 0 && overGhost(e.clientX, e.clientY, e.pointerType !== 'mouse')) {
        const w = R.toWorld(e.clientX, e.clientY);
        drag.ghost = { x: placing.x, y: placing.y, wx: w.x, wy: w.y };
      }
    }
  }
  function onMove(e) {
    const p = ptrs.get(e.pointerId);
    if (p) { p.x = e.clientX; p.y = e.clientY; }
    if (e.pointerType === 'mouse') mouseAt = { x: e.clientX, y: e.clientY };
    if (pinch && ptrs.size === 2) {
      const [a, b] = [...ptrs.values()];
      const d = Math.hypot(a.x - b.x, a.y - b.y);
      const z = pinch.zoom * d / pinch.d;
      if (mode === 'site') R.cam.zoom = Math.max(0.08, Math.min(4, z));
      else R.cam.zoom = Math.max(0.5, Math.min(6, z));
      if (follow) return;   // seguindo alguém, a pinça só aproxima e afasta
      // os dois dedos também arrastam o mapa
      const s = R.scale();
      R.cam.x = pinch.cx - ((a.x + b.x) / 2 - pinch.mx) / s; R.cam.y = pinch.cy - ((a.y + b.y) / 2 - pinch.my) / s;
      clampCam();
      camTarget = null;
      return;
    }
    if (roading && mode === 'game' && !drag) { if (roading.stroke || e.pointerType === 'mouse') roadMove(e.clientX, e.clientY); return; }
    if (drag) {
      const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
      if (drag.ghost) {
        // a obra anda com o dedo, em tiles inteiros (pelo mundo, e não pela tela: a câmera pode estar seguindo alguém)
        if (!drag.moved && Math.hypot(dx, dy) > 6) drag.moved = true;
        if (drag.moved && placing) { const w = R.toWorld(e.clientX, e.clientY); setGhost(drag.ghost.x + Math.round((w.x - drag.ghost.wx) / TS), drag.ghost.y + Math.round((w.y - drag.ghost.wy) / TS)); }
        return;
      }
      if (!drag.moved && Math.hypot(dx, dy) > 6) {
        drag.moved = true; cv().classList.add('dragging');
        // arrastar o mapa solta quem era seguido; a câmera continua de onde estava, sem tranco
        if (follow || camTarget) { setFollow(0); camTarget = null; drag.cx = R.cam.x; drag.cy = R.cam.y; drag.x = e.clientX; drag.y = e.clientY; return; }
      }
      if (drag.moved) {
        const s = R.scale();
        R.cam.x = drag.cx - dx / s; R.cam.y = drag.cy - dy / s;
        clampCam(); camTarget = null;
      }
    }
    if (e.pointerType === 'mouse') {
      const w = R.toWorld(e.clientX, e.clientY);
      if (placing) {
        if (!placing.pinned) aimGhost(w.x, w.y);   // antes do primeiro clique, o fantasma segue o mouse
        else if (!drag) cv().style.cursor = overGhost(e.clientX, e.clientY) ? 'move' : '';
      }
      if (casting) aimCast(w.x, w.y);
    }
  }
  function onUp(e) {
    ptrs.delete(e.pointerId);
    if (pinch) { if (ptrs.size < 2) { pinch = null; if (mode !== 'site') R.cam.zoom = snapZoom(R.cam.zoom); } drag = null; return; }
    if (roading && roading.stroke) { roadUp(); return; }
    cv().classList.remove('dragging');
    // um toque em cima da obra que está sendo posicionada não muda nada (só na folga em volta dela ele a leva para lá)
    if (drag && !drag.moved && !(drag.ghost && placing && onGhost(e.clientX, e.clientY))) tap(e.clientX, e.clientY, drag.button);
    drag = null;
  }
  function snapZoom(z) { let best = ZOOMS[0]; for (const q of ZOOMS) if (Math.abs(q - z) < Math.abs(best - z)) best = q; return best; }
  function onWheel(e) {
    e.preventDefault();
    const before = R.toWorld(e.clientX, e.clientY);
    if (mode === 'site') R.cam.zoom = Math.max(0.08, Math.min(4, R.cam.zoom * (e.deltaY < 0 ? 1.25 : 0.8)));
    else {
      const i = ZOOMS.indexOf(snapZoom(R.cam.zoom));
      R.cam.zoom = ZOOMS[Math.max(0, Math.min(ZOOMS.length - 1, i + (e.deltaY < 0 ? 1 : -1)))];
    }
    const after = R.toWorld(e.clientX, e.clientY);
    R.cam.x += before.x - after.x; R.cam.y += before.y - after.y;
    clampCam(); camTarget = null;
  }
  function clampCam() {
    const w = S ? S.world : siteWorld || demo;
    if (!w) return;
    R.cam.x = Math.max(0, Math.min(w.W * TS, R.cam.x));
    R.cam.y = Math.max(0, Math.min(w.H * TS, R.cam.y));
  }
  function tap(sx, sy, button) {
    const w = R.toWorld(sx, sy);
    if (mode === 'site') { pickSite(Math.floor(w.x / TS), Math.floor(w.y / TS)); return; }
    if (mode !== 'game' || !S) return;
    if (casting) { if (button === 2) cancelCasting(); else castAt(w.x, w.y); return; }
    if (roading) return;
    // posicionando uma obra: o toque só leva o fantasma para lá (quem marca é o Confirmar)
    if (placing) { if (button === 2) cancelPlacing(); else pinGhost(w.x, w.y); return; }
    // dois toques (ou dois cliques) seguidos na mesma pessoa: a câmera passa a segui-la. Vale o lugar do primeiro
    // toque, e não onde ela está agora: a ficha pode ter aberto por cima e a câmera pode ter andado
    const now = performance.now(), twice = lastTap && now - lastTap.t < 450 && Math.hypot(sx - lastTap.x, sy - lastTap.y) < 28 && UI.sel.person === lastTap.pid;
    const pid2 = twice ? lastTap.pid : 0;
    lastTap = null;
    if (pid2 && button !== 2) { setFollow(pid2); return; }
    let best = null, bd = 1e9;
    for (const p of S.people) {
      if (!p.alive || p.inTent) continue;
      const px = p.x * TS, py = p.y * TS - 4;
      const d = Math.hypot(px - w.x, py - w.y);
      const reach = Math.max(10, 18 / R.scale());
      if (d < reach && d < bd) { bd = d; best = p; }
    }
    // Etapa 13: quem espera o enterro (no chão ou na esteira do velório): vale o toque mais perto, do corpo ou de quem está ao lado
    if (G.Memoria && S.memoria && S.memoria.corpos.length) {
      let corpo = null, cd = bd;
      for (const id of S.memoria.corpos) {
        const d = G.Family.person(S, id), c = d && d.corpo;
        if (!c || c.by || !Sim.isSeen(S, Math.floor(d.x), Math.floor(d.y))) continue;
        const dist = Math.hypot(d.x * TS - w.x, d.y * TS - 1 - w.y);
        if (dist < Math.max(9, 14 / R.scale()) && dist < cd) { cd = dist; corpo = d; }
      }
      if (corpo) { UI.select(corpo.id, 0); return; }
    }
    if (best) { UI.select(best.id, 0); tapped(best, sx, sy, now); return; }
    // Etapa 21: com o avatar, o toque no chão leva o corpo até lá
    if (G.Avatar && G.Avatar.ativo(S) && button !== 2) { G.Avatar.mover(S, Math.floor(w.x / TS), Math.floor(w.y / TS)); return; }
    // lobo ou viajante no mapa
    if (S.narr) {
      let ent = null, ed = 1e9;
      for (const e of S.narr.ents) {
        if (e.gone || !Sim.isSeen(S, Math.floor(e.x), Math.floor(e.y))) continue;
        const d = Math.hypot(e.x * TS - w.x, e.y * TS - 4 - w.y);
        if (d < Math.max(12, 18 / R.scale()) && d < ed) { ed = d; ent = e; }
      }
      if (ent && ent.k === 'lobo') { UI.toast('Lobo. Um Raio (R) perto dele abate um e espanta a matilha. Quem fica na luz do fogo aceso está a salvo. Com lança na mão, o povo revida.', 'warn'); return; }
      if (ent && ent.k === 'onca') { UI.toast(G.Bichos.oncaInfo, 'warn'); return; }
      if (ent) {
        const g = S.narr.groups[ent.gid];
        if (g && g.state === 'esperando') { askChoice(g.id); return; }
        UI.toast(ent.pd.name + (g && g.state === 'indo' ? ' segue viagem.' : ' vem pela trilha. Quando chegar, pede abrigo.'), '');
        return;
      }
    }
    // bichos de criação (Etapa 10)
    if (S.campo && S.campo.bichos.length) {
      let an = null, ad = 1e9;
      for (const a of S.campo.bichos) {
        const d = Math.hypot(a.x * TS - w.x, a.y * TS - 3 - w.y);
        if (d < Math.max(9, 14 / R.scale()) && d < ad) { ad = d; an = a; }
      }
      if (an) { UI.toast(G.Campo.info(S, an), ''); return; }
    }
    // bichos (Etapa 9: cada um com o seu jeito; o jacaré, se estiver n'água, é tocado onde aparecem os olhos)
    if (S.fauna) {
      let cap = null, cd = 1e9;
      for (const e of S.fauna.ents) {
        if (e.gone || e.hidden || !Sim.isSeen(S, Math.floor(e.x), Math.floor(e.y))) continue;
        const wet = e.sp === 'jacare' && e.inWater && e.wx !== undefined, ex = wet ? e.wx : e.x, ey = wet ? e.wy : e.y;
        const big = e.sp === 'anta' || e.sp === 'jacare' ? 4 : 0;
        const d = Math.hypot(ex * TS - w.x, ey * TS - 3 - w.y);
        if (d < Math.max(10 + big, 16 / R.scale()) && d < cd) { cd = d; cap = e; }
      }
      if (cap) { UI.toast(G.Bichos.info(S, cap), cap.sp === 'jacare' || cap.state === 'investida' ? 'warn' : ''); return; }
    }
    const tx = Math.floor(w.x / TS), ty = Math.floor(w.y / TS);
    // Etapa 13: as covas e a erva-do-sonho (a ficha de quem morreu diz onde está a cova e quem volta com flores)
    if (G.Memoria && S.memoria && tx >= 0 && ty >= 0 && tx < S.world.W && ty < S.world.H) {
      const o = Sim.isSeen(S, tx, ty) ? G.W.objAt(S.world, ty * S.world.W + tx) : null;
      if (o && o.k === 'grave') {
        const g = G.Memoria.graveInfo(S, o);
        if (g.pid) UI.select(g.pid, 0); else UI.toast('Uma cova antiga: ' + o.name + '.', '');
        return;
      }
      if (o && o.k === 'erva') {
        const e = S.memoria.erva;
        UI.toast(!e.known ? 'Uma erva de cheiro forte. Ninguém do povo reparou nela ainda.' : e.lei === 'proibido' ? 'Erva-do-sonho. Você proibiu: ninguém colhe.' : 'Erva-do-sonho. No dia do rito, quem conduz a roda vem colher uma folha. Veja em Deus → Memória.', '');
        return;
      }
    }
    // Etapa 14: o pedido do líder (o lugar com o ponto de interrogação) e a vila de fora
    if (G.Soc && S.soc) {
      const q = S.soc.pedidos.find((x) => (x.tiles ? x.tiles.indexOf(ty * S.world.W + tx) >= 0 : tx >= x.x && ty >= x.y && tx < x.x + C.BUILD[x.type].w && ty < x.y + C.BUILD[x.type].h));
      if (q) { UI.deus('sociedade'); return; }
      const v = S.soc.vila;
      if (v && !v.longe && Math.abs(tx - v.x) <= 2 && Math.abs(ty - v.y) <= 2 && Sim.isSeen(S, v.x, v.y)) {
        const vi = G.Soc.vilaInfo(S);
        UI.toast(vi.fim ? vi.nome + ': a vila de quem foi embora. Ficou vazia.' : vi.nome + ', a vila de quem foi embora: ' + (vi.pop === 1 ? '1 pessoa' : vi.pop + ' pessoas') + ', ' + vi.lacoTxt + ' com a aldeia. Veja em Deus → Sociedade.', '');
        return;
      }
    }
    const bid = S.world.bgrid[ty * S.world.W + tx];
    if (bid >= 0) {
      const inside = S.people.find((p) => p.alive && p.inTent === bid);
      if (inside && !UI.sel.building) { UI.select(inside.id, 0); tapped(inside, sx, sy, now); return; }
      UI.select(0, bid); return;
    }
    UI.select(0, 0);
    if (UI.isMobile()) UI.sheet('');
  }
  // alguém foi tocado no mapa e a ficha abriu
  let freshT = 0;
  function tapped(p, sx, sy, now) {
    lastTap = { pid: p.id, x: sx, y: sy, t: now };
    // por um instante a ficha deixa o toque passar: o segundo dos dois toques chega ao mapa mesmo que ela tenha
    // aberto por cima, e ninguém aperta sem querer um botão que acabou de aparecer debaixo do dedo
    document.body.dataset.fresh = '1';
    clearTimeout(freshT);
    freshT = setTimeout(() => { delete document.body.dataset.fresh; }, 450);
    // no celular a ficha cobre a metade de baixo do mapa: se cobriu quem foi tocado, a câmera vai até a pessoa aparecer
    if (!UI.isMobile() || follow) return;
    const r = freeRect(), s = R.toScreen(p.x * TS, p.y * TS);
    if (s.y > r.b - 14 || s.y < r.t + 30) camTarget = { x: p.x * TS, y: p.y * TS - 4 };
  }

  // ---------- teclado ----------
  let lastSpeed = 1;
  function setSpeed(i) { i = Math.max(0, Math.min(C.SPEEDS.length - 1, i | 0)); if (i > 0) lastSpeed = i; speed = i; UI.update(0, true); }
  // Etapa 17: o mapa do mundo, com a legenda das regiões (as que o povo ainda não conhece, apagadas)
  function abrirMapa() {
    if (!S) return;
    const info = G.R.mapaMundo(S, $('#mapa-cv'));
    const tam = (C.MAP_SIZES.find((m) => m.n === info.W) || { name: '' }).name;
    $('#mapa-info').textContent = 'Mapa ' + (tam ? tam.toLowerCase() + ' ' : '') + '(' + info.W + ' × ' + info.W + ' passos) · ' + info.visto + '% já visto pelo povo.' + (info.gen < 2 ? ' Este mundo é de antes das regiões.' : '');
    const leg = $('#mapa-legenda');
    leg.innerHTML = info.gen < 2 ? '' : G.RNAME.slice(1).map((n, k) => '<li class="' + (info.conhecidas.indexOf(n) >= 0 ? '' : 'nao') + '"><i style="background:' + G.R.REGCOR[k + 1] + '"></i>' + n + '</li>').join('') +
      '<li><i style="background:#f2da72"></i>o povo</li><li><i style="background:#e2cfa4"></i>obras</li>' + (S.soc && S.soc.vila && !S.soc.vila.fim ? '<li><i style="background:#c8423a"></i>' + S.soc.vila.nome + '</li>' : '');
    // Etapa 18: as terras além do mar, com a colônia (ou o botão de fundar)
    const ter = G.Mar && S.mar ? G.Mar.info(S).terras : [];
    $('#mapa-terras').innerHTML = ter.length ? '<h3>Terras além do mar</h3><ul>' + ter.map((t) => '<li><b>' + t.nome + '</b> · ' + t.mistura.join(', ').toLowerCase() + (t.povo ? '<br><span class="small muted">Lá vivem ' + t.povo + '.</span>' : '') +
      (t.colonia ? '<br><span class="small">Colônia ' + t.colonia.nome + ': ' + t.colonia.n + (t.colonia.n === 1 ? ' pessoa' : ' pessoas') + '.</span>' : '<br>' + (t.why ? '<span class="small muted">Fundar colônia: ' + t.why + '.</span>' : '<button type="button" class="btn btn-small btn-gold" data-fundar="' + t.id + '">Fundar colônia (' + C.COLONIA_GENTE + ' pessoas, ' + C.COLONIA_COMIDA + ' de comida)</button>')) + '</li>').join('') + '</ul>' : '';
    $('#modal-mapa').hidden = false;
  }
  // ---------- Etapa 22: outros deuses ----------
  // os recados que chegaram: aplicados no mundo aberto (o servidor marca como entregues)
  async function recadosChegaram(s) {
    if (!S || !G.Visita || !s) return;
    const res = await Net.call('recados', { token: s.token });
    if (!res.ok || !res.lista || !res.lista.length) return;
    for (const r of res.lista) G.Visita.aplicar(S, r);
    UI.toast(res.lista.length === 1 ? 'Um deus de longe mexeu no seu mundo. Veja a Crônica.' : res.lista.length + ' recados de deuses de longe chegaram. Veja a Crônica.', 'warn');
  }
  let visitado = null;
  async function abrirDeuses() {
    if (!S) return;
    const s = session();
    $('#modal-mapa').hidden = true;
    $('#modal-deuses').hidden = false;
    const ab = (S.visita && S.visita.abertura) || 'ajuda';
    $('#deuses-abertura').innerHTML = '<span class="small">Seu mundo:</span>' + Object.keys(G.Visita.ABERTURA).map((k) => '<button type="button" class="btn btn-small' + (k === ab ? ' btn-gold' : '') + '" data-abertura="' + k + '" title="' + G.Visita.ABERTURA[k] + '">' + { fechado: 'Fechado', ajuda: 'Só ajuda', aberto: 'Aberto' }[k] + '</button>').join('');
    if (!Net.enabled() || !s) { $('#deuses-corpo').innerHTML = '<p class="small muted">Para visitar outros mundos, entre com a sua conta na tela de início.</p>'; return; }
    $('#deuses-corpo').innerHTML = '<p class="small muted">Carregando…</p>';
    const res = await Net.call('ranking', {});
    const lista = res.ok ? (res.lista || []).filter((r) => r.id && r.nome !== s.nome) : [];
    if (!res.ok) { $('#deuses-corpo').innerHTML = '<p class="small muted">' + (res.erro || 'O servidor não respondeu.') + '</p>'; return; }
    if (lista.length && !lista[0].abertura) { $('#deuses-corpo').innerHTML = '<p class="small muted">O servidor ainda é de antes da visita (0.22): copie o novo apps-script/Code.gs na planilha e rode setup() de novo.</p>'; return; }
    $('#deuses-corpo').innerHTML = lista.length ? '<ul class="mapa-legenda">' + lista.map((r) => '<li><button type="button" class="btn btn-small" data-visitar="' + r.id + '"' + (r.abertura === 'fechado' ? ' disabled' : '') + '>' + r.nome + ' · ' + r.vivos + ' vivos' + (r.abertura === 'fechado' ? ' · fechado' : r.abertura === 'aberto' ? ' · aberto' : '') + '</button></li>').join('') + '</ul>' : '<p class="small muted">Ainda não há outros deuses com o mundo salvo na nuvem.</p>';
  }
  async function visitar(id) {
    const s = session();
    $('#deuses-corpo').innerHTML = '<p class="small muted">Abrindo o mundo…</p>';
    const res = await Net.call('visitar', { token: s.token, alvo: id });
    if (!res.ok) { $('#deuses-corpo').innerHTML = '<p class="small muted">' + (res.erro || 'Não deu para abrir.') + '</p>'; return; }
    let Sv;
    try { Sv = Save.deserialize(JSON.parse(res.dados)); } catch (e) { $('#deuses-corpo').innerHTML = '<p class="small muted">Esse mundo é de uma versão que não abre aqui.</p>'; return; }
    S.stats.visitas = (S.stats.visitas || 0) + 1;
    visitado = { id, nome: res.nome, abertura: res.abertura };
    const r = G.Visita.resumoDe(Sv), cv = document.createElement('canvas');
    R.mapaMundo(Sv, cv);
    $('#deuses-corpo').innerHTML = '<h3>O mundo de ' + res.nome + '</h3><p class="small">' + r.deus + ' · ano ' + r.ano + ', ' + r.estacao + ' · ' + r.vivos + ' vivos' + (r.lugar ? ' · ' + r.lugar : '') + (r.idade ? ' · ' + r.idade : '') + '</p>' +
      '<div class="mapa-wrap" id="deuses-mapa"></div><h3>A Crônica</h3><ul class="mapa-terras-cron small">' + r.cronica.map((t) => '<li>' + t.replace(/</g, '&lt;') + '</li>').join('') + '</ul>' +
      '<h3>Mandar</h3><div class="av-acoes">' + Object.keys(G.Visita.ATOS).map((k) => { const w = G.Visita.atoWhy(S, k, visitado), A = G.Visita.ATOS[k]; return '<button type="button" class="btn btn-small' + (A.ajuda ? '' : ' danger') + '" data-ato="' + k + '" title="' + A.desc + ' (' + A.custo + ' de Poder)' + (w ? ' · ' + w : '') + '"' + (w ? ' disabled' : '') + '>' + A.nome + '</button>'; }).join('') + '</div>';
    cv.id = 'mapa-cv-visita'; cv.style.width = '100%'; cv.style.imageRendering = 'pixelated';
    $('#deuses-mapa').appendChild(cv);
  }
  async function mandar(k) {
    const s = session(), why = G.Visita.atoWhy(S, k, visitado);
    if (why) { UI.toast('Agora não: ' + why + '.', 'warn'); return; }
    const res = await Net.call('recado', { token: s.token, alvo: visitado.id, tipo: k });
    if (!res.ok) { UI.toast(res.erro || 'Não deu para mandar.', 'warn'); return; }
    G.Visita.pagar(S, k);
    Sim.chron(S, 'Você mandou ' + G.Visita.ATOS[k].nome.toLowerCase() + ' para o mundo de ' + visitado.nome + '.');
    UI.toast('Recado mandado. Chega quando ' + visitado.nome + ' abrir o jogo.', 'good');
  }
  function onKey(e) {
    // quem digita num campo (ou escolhe numa lista) não aperta atalho; nem quem usa um atalho do navegador (Ctrl+R...)
    if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA' || e.target.tagName === 'SELECT')) return;
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (mode !== 'game' || anuncio) return;
    if (G.Olhos && S && G.Olhos.tecla(S, e)) return;   // 0.51: no corpo de alguém, as teclas andam e agem
    const k = e.key.toLowerCase();
    // posicionando uma obra: as setas levam o fantasma um tile (WASD segue mexendo o mapa) e Enter confirma
    // (o primeiro Enter prende o fantasma que ainda seguia o mouse). Com uma janela aberta, as teclas são dela.
    if (placing && (k === 'enter' || k.indexOf('arrow') === 0) && !document.querySelector('.modal:not([hidden])')) {
      if (k === 'enter') {
        if (e.target && e.target.closest && e.target.closest('#place-hint')) return;   // Enter num botão da faixa é o clique dele
        e.preventDefault();
        if (placing.pinned) confirmPlacing(); else { placing.pinned = true; setGhost(placing.x, placing.y); }
      } else {
        e.preventDefault();
        nudgeGhost(k === 'arrowleft' ? -1 : k === 'arrowright' ? 1 : 0, k === 'arrowup' ? -1 : k === 'arrowdown' ? 1 : 0);
      }
      return;
    }
    if (k === 'm' && !placing) { const md = $('#modal-mapa'); if (md.hidden) abrirMapa(); else md.hidden = true; return; }   // Etapa 17: o mapa do mundo
    if (k === ' ') { e.preventDefault(); setSpeed(speed === 0 ? (lastSpeed || 1) : 0); }
    else if (k >= '1' && k <= '6' && k.length === 1) setSpeed(+k);
    else if (k === 'f') startPlacing('fogueira');
    else if (k === 'b') startPlacing('barraca');
    else if (k === 'q') startCasting('calor');
    else if (k === 'r') startCasting('raio');
    else if (k === 'u') startCasting('chuva');
    else if (k === 'e') startCasting('cura');
    else if (k === 'v') startCasting('revelacao');
    else if (k === 'z') startCasting('bencao');   // Etapa 11
    else if (k === 'm' || k === 'j' || k === 'o' || k === 'g' || k === 'k' || k === 'l' || k === 'h' || k === 'y') {
      const t = { m: 'moquem', j: 'jirau', o: 'forno', g: 'armazem', k: 'marcenaria', l: 'tecelagem', h: 'roca', y: 'curral' }[k];
      if (G.Tech.buildOpen(S, t)) startPlacing(t);
      else { const d = C.BUILD[t], why = d.need && !G.Tech.known(S, d.need) ? 'vem com ' + G.Tech.DISC[d.need].name.toLowerCase() : G.Obras.openWhy(S, t); UI.toast(d.name + ': ' + why + '.', ''); }
    }
    else if (k === 'p') startRoad();
    else if (k === 'x') startFence();
    else if (k === 'i') { if ($('#modal-disc').hidden) UI.disc(); else $('#modal-disc').hidden = true; }
    else if (k === 't') { if ($('#modal-tree').hidden) UI.tree(); else $('#modal-tree').hidden = true; }
    else if (k === 'n' && G.Audio) { const on = G.Audio.toggle(); if (UI.syncSound) UI.syncSound(); UI.toast(on ? 'Som ligado.' : 'Som desligado.', ''); }
    else if (k === 'c') UI.sheet(document.body.dataset.sheet === 'cronica' ? '' : 'cronica');
    else if (k === 'escape') {
      if (!$('#modal-deus').hidden) $('#modal-deus').hidden = true;
      else if (!$('#menu').hidden) $('#menu').hidden = true; else if (placing) cancelPlacing(); else if (casting) cancelCasting(); else if (roading) stopRoad();
      else if (UI.sel && (UI.sel.person || UI.sel.building)) UI.select(0, 0);
      else if (document.body.dataset.sheet) UI.sheet('');
      else UI.closeAll();   // no computador: fecha os painéis abertos
    }
    else if (k === '+' || k === '=') { const i = ZOOMS.indexOf(snapZoom(R.cam.zoom)); R.cam.zoom = ZOOMS[Math.min(ZOOMS.length - 1, i + 1)]; }
    else if (k === '-') { const i = ZOOMS.indexOf(snapZoom(R.cam.zoom)); R.cam.zoom = ZOOMS[Math.max(0, i - 1)]; }
    else if ((k === ',' || k === '.' || k === '<' || k === '>') && UI.sel.person) UI.step(k === ',' || k === '<' ? -1 : 1);   // a ficha: anterior e próximo
    else if (['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].indexOf(k) >= 0) {
      setFollow(0);   // andar com o mapa solta quem era seguido
      const st = 48 / R.scale();
      if (k === 'w' || k === 'arrowup') R.cam.y -= st;
      if (k === 's' || k === 'arrowdown') R.cam.y += st;
      if (k === 'a' || k === 'arrowleft') R.cam.x -= st;
      if (k === 'd' || k === 'arrowright') R.cam.x += st;
      clampCam(); camTarget = null;
    }
  }

  // ---------- laço ----------
  function loop(now) {
    const dt = lastT ? Math.min(0.25, (now - lastT) / 1000) : 0;
    lastT = now;
    if (G.Audio) G.Audio.frame(S && (mode === 'game' || mode === 'over') && !holdSim ? S : null, mode, mode === 'game' ? speed : 1);
    if (G.Clima) G.Clima.frame(S && mode === 'game' ? S : null);   // 0.23: o tom do ar e a luz
    if (G.Ia && mode === 'game' && S && !holdSim) G.Ia.frame(S);   // 0.25: a IA nos momentos importantes
    if (mode === 'title' && G.Abertura && G.Abertura.ligada()) {
      G.Abertura.frame(now);   // 0.54
    } else if (mode === 'title') {
      R.cam.x += demoDir.x * 7 * dt; R.cam.y += demoDir.y * 7 * dt;
      if (demo && (R.cam.x < 30 * TS || R.cam.x > (demo.W - 30) * TS)) demoDir.x *= -1;
      if (demo && (R.cam.y < 30 * TS || R.cam.y > (demo.H - 30) * TS)) demoDir.y *= -1;
      R.draw(null, 1, now, demo);
    } else if (mode === 'site') {
      if (siteWorld) R.draw(null, 1, now, siteWorld);
    } else if (S) {
      if (mode === 'game' && speed > 0 && !holdSim && !anuncio && now >= R.pausaAte) {   // 0.42: a pausa do golpe congela o mundo um instante
        acc += dt * (C.DAY_MIN / C.REAL_SEC_PER_DAY) * C.SPEEDS[speed];
        if (G.Rotina.gastaBencao(S, dt)) UI.toast('A hora da fé acabou: o Poder volta ao ritmo de sempre.', '');   // 0.55
        // 0.14: a simulação tem um tanto de tempo por quadro (como nos jogos de cidade): se a aldeia é grande demais para a
        // velocidade pedida, o mundo anda o que dá e a tela segue fluida, em vez de travar tentando alcançar
        const t0 = performance.now();
        let n = 0;
        const ts = tribos();   // 0.28: todas as tribos andam no mesmo relógio
        while (acc >= C.STEP_MIN) { for (const T of ts) if (!T.over) Sim.step(T, C.STEP_MIN); acc -= C.STEP_MIN; n++; if (S.over || performance.now() - t0 > C.SIM_BUDGET_MS) break; }
        if (G.Tribos) G.Tribos.passo(S);
        if (acc > C.SIM_BACKLOG * C.STEP_MIN) { simLag = Math.min(1, simLag + 0.05); acc = C.SIM_BACKLOG * C.STEP_MIN; } else simLag = Math.max(0, simLag - 0.02);
        // o botão da velocidade avisa quando o mundo não acompanha
        const lag = simLag > 0.5;
        if (lag !== lagShown) {
          lagShown = lag;
          const b = document.querySelector('.spd.on');
          document.querySelectorAll('.spd.lag').forEach((x) => { x.classList.remove('lag'); x.removeAttribute('data-lag'); if (x.dataset.t0) x.title = x.dataset.t0; });
          if (lag && b) { b.classList.add('lag'); b.setAttribute('data-lag', '1'); b.dataset.t0 = b.dataset.t0 || b.title; b.title = b.dataset.t0 + ' · a aldeia é grande para esta velocidade: o mundo anda o que dá'; }
        }
      }
      const alpha = Math.min(1, acc / C.STEP_MIN);
      if (G.Olhos && mode === 'game' && !holdSim) G.Olhos.frame(S, dt, now, speed > 0 && now >= R.pausaAte);   // 0.51: o corpo possuído, nas suas mãos
      if (follow || camTarget) {
        const off = viewOff(now, dt) / R.scale();   // no celular, o alvo fica no meio do mapa à vista
        if (follow) followStep(now, alpha, off);
        else {
          const ty = camTarget.y - off;
          R.cam.x += (camTarget.x - R.cam.x) * Math.min(1, dt * 6);
          R.cam.y += (ty - R.cam.y) * Math.min(1, dt * 6);
          if (Math.hypot(camTarget.x - R.cam.x, ty - R.cam.y) < 1 && offY === offWant) camTarget = null;
        }
      } else offLive = false;
      // o lugar da obra que está sendo posicionada pode deixar de servir (ou passar a servir) com o tempo
      if (placing && now - placing.at > 400) { placing.at = now; setGhost(placing.x, placing.y); }
      // com o mundo seguindo fora (tempo offline), o mapa atrás da janela é desenhado uma vez só (inteiro) e fica
      // parado: o aparelho fica para o cálculo
      const fora = tribos().filter((T) => T !== S);   // 0.28: as outras tribos aparecem no mesmo mapa
      if (!holdSim && !(G.Olhos && G.Olhos.fp)) R.draw(S, alpha, now, null, fora);   // 0.51: na vista dos olhos, a primeira pessoa desenha
      else if (!holdDrawn) { holdDrawn = true; R.chunkBudget = 999; R.draw(S, alpha, now, null, fora); R.chunkBudget = 0; }
      if (!holdSim) {   // e os avisos esperam o resumo
        UI.consume(S, now);
        for (const T of fora) {   // 0.28: das outras tribos, só o que conta (com o nome da tribo na frente)
          for (const e of T.events) if (e.k === 'chron' || e.k === 'tribo') UI.toast(G.Tribos.nome(T).replace(/^./, (c) => c.toUpperCase()) + ': ' + e.text, e.k === 'tribo' ? e.tom : 'chron');
          T.events.length = 0;
        }
        UI.frame(now);
        UI.update(now);
        if (mode === 'game' && now - lastSave > 60000) save();
      }
    }
    requestAnimationFrame(loop);
  }

  // ---------- início ----------
  function boot(data) {
    // 0.52: um aviso na tela de título conta por que os mundos antigos sumiram
    if (zerados) setTimeout(() => UI.toast('O Gods recomeçou do zero na 0.52 (a cidade planejada e as terras novas): os mundos antigos deste aparelho foram apagados.', 'warn'), 1200);
    A.build();
    if (G.Clima) G.Clima.init();
    if (G.Ia) G.Ia.init();
    R.init($('#view'));
    if (G.Audio) G.Audio.init();
    UI.init({
      place: startPlacing,
      road: startRoad,
      roading: () => !!(roading && !roading.fence && roading.zona === undefined),
      fence: startFence,
      fencing: () => !!(roading && roading.fence),
      zona: startZona,
      zoning: () => !!(roading && roading.zona !== undefined),
      cast: startCasting,
      casting: () => casting,
      speed: setSpeed,
      getSpeed: () => speed,
      placing: () => (placing && !placing.custom ? placing.type : null),   // a obra nova que está sendo posicionada (acende o botão dela)
      save: () => { save(true); },
      guarda: () => save(false),   // 0.55: depois de um prêmio, sem esperar o minuto
      premio: Premio,
      toTitle: () => { save(true); S = null; showTitle(); },
      // 0.28: as tribos (criar, olhar por outra, sonho de irmandade e boato de discórdia)
      tribo: (acao, i, j) => {
        const ts = tribos();
        if (acao === 'criar') { const B = G.Tribos.criar(S); if (B) { UI.toast('Nasceu ' + B.tribo.nome + ': ' + B.people.map((p) => p.name).join(' e ') + '.', 'good'); save(); } return !!B; }
        if (acao === 'ver') { trocaTribo(ts[i]); return true; }
        if (acao === 'paz' || acao === 'discordia') return G.Tribos.influir(S, ts[i], ts[j], acao);
        return false;
      },
      center: (x, y) => { if (!follow) camTarget = { x, y }; },   // seguindo alguém, a câmera já tem dono
      // seguir alguém com a câmera: follow(pid) liga, follow(0) solta; following() diz quem (0: ninguém)
      follow: (pid) => setFollow(pid),
      following: () => (follow ? follow.id : 0),
      over: () => { if (S) { save(true); setMode('over'); UI.showOver(S); } },
      // nascimento: pausa e pede o nome
      choice: askChoice,
      // lobos à vista: o tempo volta para 1x (dá tempo de agir)
      alarm: () => { if (speed > 1) setSpeed(1); },
      era: showEra,
      godPending: showGodPending,
      memPending: showMemPending,
      socPending: showSocPending,
      socFire: showSocFire,
      castigo: showCastigo,
      panels: () => { positionHint(); offAt = 0; },   // abriu ou fechou painel: o mapa à vista mudou
      // 0.16: escolher o lugar do centro novo (o mesmo jeito de posicionar uma obra)
      centro: () => {
        if (!S || mode !== 'game') return;
        startPlacing('centro', {
          label: 'Novo centro', confirm: 'Mudar para cá',
          canPlace: (x, y) => Sim.campWhy(S, x, y),
          onConfirm: (x, y) => { if (!Sim.moveCamp(S, x, y)) return false; R.invalidate(); save(); return true; },
        });
      },
      birth: (pid) => {
        if (!S || S.safe || mode !== 'game') return;
        const baby = S.people.find((q) => q.id === pid);
        if (!baby) return;
        // 0.14: numa aldeia grande o nascimento não pausa (o nome sugerido fica; dá para trocar na ficha enquanto é pequeno)
        if (S.people.filter((q) => q.alive).length > C.CHRON_GRANDE && S.stats.births > 1) return;
        if (modalOpen()) { setTimeout(() => UI.hooks.birth(pid), 600); return; }
        const before = speed;
        setSpeed(0);
        UI.birth(baby, () => { setSpeed(before || 1); save(); });
      },
    });
    ligaPremio(); confereVersao();
    window.addEventListener('resize', () => { R.resize(); positionHint(); if (mode === 'site' && siteWorld) R.cam.zoom = Math.max(0.08, R.fitZoom(siteWorld)); });
    const c = $('#view');
    c.addEventListener('pointerdown', onDown);
    c.addEventListener('pointermove', onMove);
    c.addEventListener('pointerup', onUp);
    c.addEventListener('pointercancel', onUp);
    c.addEventListener('pointerleave', () => { mouseAt = null; });
    c.addEventListener('wheel', onWheel, { passive: false });
    c.addEventListener('contextmenu', (e) => e.preventDefault());
    window.addEventListener('keydown', onKey);
    document.addEventListener('visibilitychange', () => { if (document.hidden && mode === 'game') beaconSave(); });
    window.addEventListener('pagehide', () => { if (mode === 'game') beaconSave(); });

    $('#btn-new').addEventListener('click', (e) => UI.ocupado(e.currentTarget, 'Gerando o mundo…', () => { setMode('site'); newSiteWorld(); }));
    $('#btn-continue').addEventListener('click', continueGame);
    $('#btn-login').addEventListener('click', () => { Net.warm(); UI.acct('entrar', login); });
    $('#btn-signup').addEventListener('click', () => { Net.warm(); UI.acct('criar', login); });
    $('#btn-logout').addEventListener('click', logout);
    $('#btn-ranking').addEventListener('click', openRanking);
    $('#btn-reroll').addEventListener('click', newSiteWorld);
    $('#btn-start').addEventListener('click', () => {
      if (!siteSel || !siteSel.valid) return;
      UI.askNames(rng, startGame, null);
    });
    $('#btn-over-new').addEventListener('click', () => {
      const s = session();
      if (s) Net.call('apagar', { token: s.token }).then(() => { s.mundo = null; Net.setSession(s); });
      // 0.16: o mundo que acabou fica guardado (a lista mostra o fim; dá para apagar lá)
      S = null; Save.slot = ''; setMode('site'); newSiteWorld();
    });
    $('#btn-mundos').addEventListener('click', openMundos);
    // 0.41: exportar e importar o mundo como arquivo (o save mora no navegador; limpar os dados apagava tudo)
    $('#menu-export').addEventListener('click', () => {
      if (!S || !save(false)) { UI.toast('Não deu para preparar o arquivo agora.', 'warn'); return; }
      const d = Save.read(Save.slot);
      if (!d) { UI.toast('Não deu para preparar o arquivo agora.', 'warn'); return; }
      const url = URL.createObjectURL(new Blob([JSON.stringify(d)], { type: 'application/json' }));
      const a = document.createElement('a');
      a.href = url; a.download = Save.nomeArquivo(raiz());
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 4000);
      UI.toast('Mundo exportado: ' + a.download + '. Guarde o arquivo; dá para abrir em Importar mundo, na tela de início.', 'good');
    });
    $('#btn-importar').addEventListener('click', () => { const f = $('#file-importar'); f.value = ''; f.click(); });
    $('#file-importar').addEventListener('change', (e) => {
      const file = e.target.files && e.target.files[0];
      if (!file) return;
      if (file.size > 40e6) { UI.toast('Esse arquivo é grande demais para ser um mundo do Gods.', 'warn'); return; }
      const rd = new FileReader();
      rd.onload = () => {
        let d = null;
        try { d = JSON.parse(String(rd.result)); } catch (er) { d = null; }
        const id = d ? Save.importar(d) : null;
        if (!id && Save.erro === 'antigo') { UI.toast('Esse mundo é de antes da 0.52. Com a cidade planejada e as terras novas, o Gods recomeçou do zero e os mundos antigos não abrem mais.', 'warn'); return; }
        if (!id) { UI.toast(d && d.game === 'genesis' ? (Save.erro === 'cheio' ? 'Sem espaço neste navegador. Apague um mundo antigo em Seus mundos.' : 'Não deu para guardar o mundo.') : 'Esse arquivo não é um mundo do Gods.', 'warn'); return; }
        UI.toast('Mundo importado.', 'good');
        continueGame(id);
      };
      rd.readAsText(file);
    });
    $('#btn-mundos-close').addEventListener('click', () => { $('#modal-mundos').hidden = true; });
    $('#btn-mapa').addEventListener('click', () => abrirMapa());   // Etapa 17
    $('#btn-mapa-close').addEventListener('click', () => { $('#modal-mapa').hidden = true; });
    $('#btn-deuses').addEventListener('click', () => abrirDeuses());   // Etapa 22
    $('#btn-deuses-close').addEventListener('click', () => { $('#modal-deuses').hidden = true; visitado = null; });
    $('#modal-deuses').addEventListener('click', (e) => {
      const b = e.target.closest('[data-abertura],[data-visitar],[data-ato]'); if (!b || !S) return;
      if (b.dataset.abertura) { G.Visita.setAbertura(S, b.dataset.abertura); abrirDeuses(); }
      else if (b.dataset.visitar) visitar(b.dataset.visitar);
      else if (b.dataset.ato) mandar(b.dataset.ato);
    });
    $('#mapa-terras').addEventListener('click', (e) => {   // Etapa 18: fundar a colônia
      const b = e.target.closest('[data-fundar]'); if (!b || !S) return;
      const r = G.Mar.fundar(S, +b.dataset.fundar);
      UI.toast(r.ok ? 'O navio partiu para fundar ' + r.c.nome + '.' : 'Agora não: ' + r.why + '.', r.ok ? 'good' : 'warn');
      abrirMapa();
    });
    $('#btn-mundos-new').addEventListener('click', () => { $('#modal-mundos').hidden = true; setMode('site'); newSiteWorld(); });

    const hot = window.claude && window.claude.hot;
    if (hot && typeof hot.snapshot === 'function') {
      try { hot.snapshot(() => (S && mode === 'game' ? { save: Save.serialize(S), slot: Save.slot } : {})); } catch (e) { /* opcional */ }
    }
    if (data && data.save) {
      if (data.slot) Save.slot = data.slot;
      const st = Save.deserialize(data.save);
      if (st) { S = st; enterGame(); setTimeout(checkPending, 400); } else showTitle();
    } else showTitle();
    // confere a sessão em segundo plano (mundo na nuvem, relógio do servidor)
    if (session()) Net.call('hora', {}).then(() => {});

    G.debug = {
      get S() { return S; }, get mode() { return mode; }, get speed() { return speed; },
      advance(days) { if (S) { Sim.advance(S, days * C.DAY_MIN); UI.update(0, true); } },
      setSpeed, startPlacing, startCasting, startRoad, startFence, stopRoad, placeAt: (tx, ty) => placeAt((tx + 0.5) * TS, (ty + 0.5) * TS),
      castAt: (kind, tx, ty) => { startCasting(kind); if (casting) castAt((tx + 0.5) * TS, (ty + 0.5) * TS); },
      select: (pid) => UI.select(pid, 0, true), cam: R.cam, save: () => save(true),
      // posicionar e seguir, para os roteiros de teste: o fantasma (ou null), confirmar, cancelar; quem é seguido
      get placing() { return placing ? { type: placing.type, x: placing.x, y: placing.y, pinned: placing.pinned, ok: placing.ok, why: placing.why } : null; },
      confirmPlacing, cancelPlacing: () => cancelPlacing(), follow: setFollow, get following() { return follow ? follow.id : 0; },
    };
    requestAnimationFrame(loop);
  }

  const hot = typeof window !== 'undefined' && window.claude && window.claude.hot;
  const start = (data) => boot(data || {});
  if (hot && typeof hot.ready === 'function') hot.ready(start);
  else if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => start((hot && hot.data) || {}));
  else start((hot && hot.data) || {});
})(globalThis.G = globalThis.G || {});
