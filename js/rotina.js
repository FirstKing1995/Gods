/* Gods · 0.54: a rotina de quem volta todo dia. Sem DOM.
   - o presente do dia: um por dia do calendário de verdade; voltar em dias seguidos sobe a série (1 a 7, depois recomeça),
     e o presente cresce com ela. É Poder, medido pelo teto do nível (vale o mesmo no começo e no fim do jogo).
   - os pedidos do dia: três pedidos pequenos do povo, sorteados por dia; o progresso conta do momento em que o dia
     começou para este mundo. Cada pedido cumprido dá Poder, e os três juntos dão um bônus.
   O dia é a data local (AAAA-MM-DD); os testes passam a data. Tudo mora em S.rotina, salvo junto com o mundo. */
(function (G) {
  'use strict';
  const Ro = G.Rotina = {};
  const PRESENTE = [0.10, 0.14, 0.18, 0.22, 0.28, 0.34, 0.50];   // fração do teto de Poder, dia 1 a 7 da série
  const PEDIDO = 0.12, BONUS = 0.20;
  // cada pedido: o que conta (um número que só cresce) e a meta
  const POOL = {
    oracao: { txt: 'Atenda {n} orações', n: 2, conta: (S) => (S.god && S.god.answered) || 0 },
    milagre: { txt: 'Faça {n} milagres', n: 3, conta: (S) => (S.god && S.god.miracles) || 0 },
    dias: { txt: 'Acompanhe {n} dias do povo', n: 2, conta: (S) => Math.floor(S.t / G.CFG.DAY_MIN) },
    frutas: { txt: 'O povo colhe {n} frutas', n: 30, conta: (S) => (S.stats.got && S.stats.got.frutas) || 0 },
    peixe: { txt: 'O povo pesca {n} peixes', n: 8, conta: (S) => (S.stats.got && S.stats.got.peixe) || 0 },
    festa: { txt: 'Veja uma festa ao pé do fogo', n: 1, conta: (S) => S.stats.parties || 0 },
    nascer: { txt: 'Veja nascer uma criança', n: 1, conta: (S) => S.stats.births || 0 },
  };
  Ro.POOL = POOL;
  // 0.55: a versão completa (main.js liga) traz mais um pedido por dia; a Bênção dobra o Poder que entra por 10 minutos
  Ro.completo = false;
  Ro.BENCAO_SEG = 600; Ro.BENCAO_DIA = 3;
  const QUANTOS = () => (Ro.completo ? 4 : 3);

  Ro.hoje = function (d) {
    d = d || new Date();
    const p = (n) => String(n).padStart(2, '0');
    return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate());
  };
  // dias entre duas datas AAAA-MM-DD (b - a)
  const diasEntre = (a, b) => Math.round((Date.UTC(...b.split('-').map((v, i) => +v - (i === 1 ? 1 : 0))) - Date.UTC(...a.split('-').map((v, i) => +v - (i === 1 ? 1 : 0)))) / 864e5);
  Ro.diasEntre = diasEntre;
  // sorteio fixo pela data e pela semente do mundo: o mesmo dia dá os mesmos pedidos, mesmo recarregando
  function sorteia(S, dia, q) {
    let h = 2166136261;
    for (const ch of dia + ':' + ((S.world && S.world.seed) || 0)) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619) >>> 0; }
    const ids = Object.keys(POOL).filter((k) => k !== 'nascer' || (S.stats.births || 0) > 0);   // nascer só depois do primeiro filho
    const out = [];
    while (out.length < q && ids.length) { h = Math.imul(h ^ (h >>> 13), 1274126177) >>> 0; out.push(ids.splice(h % ids.length, 1)[0]); }
    return out;
  }
  const teto = (S) => (G.God && G.God.teto ? G.God.teto(S) : 100);
  const ganha = (S, fr) => {
    const n = Math.max(1, Math.round(teto(S) * fr));
    // o presente passa do teto (até o dobro): é um agrado, não some porque a barra estava cheia
    const g = S.god; if (!g) return 0;
    g.poder = Math.max(g.poder, Math.min(teto(S) * 2, g.poder + n)); g.glory = (g.glory || 0) + n;
    return n;
  };

  // abre o dia (ou só devolve o estado): chame ao entrar no jogo e de vez em quando
  Ro.estado = function (S, dia) {
    dia = dia || Ro.hoje();
    let r = S.rotina;
    if (!r) r = S.rotina = { dia: '', ultimoPresente: '', serie: 0, pedidos: [], bonus: false };
    const novo = (id) => ({ id, base: POOL[id].conta(S), feito: false });
    if (r.dia !== dia) {
      r.dia = dia; r.bonus = false;
      r.pedidos = sorteia(S, dia, QUANTOS()).map(novo);
    } else if (Ro.completo && r.pedidos.length === 3) {   // 0.55: virou versão completa no meio do dia: o quarto pedido entra
      const id = sorteia(S, dia, 7).find((k) => !r.pedidos.some((p) => p.id === k));
      if (id) r.pedidos.push(novo(id));
    }
    return r;
  };
  // o presente já está esperando?
  Ro.temPresente = (S, dia) => Ro.estado(S, dia).ultimoPresente !== (dia || Ro.hoje());
  // qual dia da série o presente de hoje vale (1 a 7)
  Ro.diaDaSerie = function (S, dia) {
    dia = dia || Ro.hoje();
    const r = Ro.estado(S, dia);
    if (r.ultimoPresente === dia) return r.serie;
    const seguido = r.ultimoPresente && diasEntre(r.ultimoPresente, dia) === 1;
    return seguido ? (r.serie % 7) + 1 : 1;
  };
  Ro.valorPresente = (S, k) => Math.max(1, Math.round(teto(S) * PRESENTE[(k - 1) % 7]));
  // vezes: 2 = em dobro (anúncio ou versão completa)
  Ro.pegaPresente = function (S, dia, vezes) {
    dia = dia || Ro.hoje();
    if (!Ro.temPresente(S, dia)) return 0;
    const k = Ro.diaDaSerie(S, dia), r = S.rotina;
    r.serie = k; r.ultimoPresente = dia;
    if (vezes === 2) r.dobrado = dia;
    return ganha(S, PRESENTE[k - 1] * (vezes === 2 ? 2 : 1));
  };
  // 0.55: quem já recebeu o presente simples ainda pode dobrar no mesmo dia (uma vez)
  Ro.podeDobrar = (S, dia) => { dia = dia || Ro.hoje(); const r = Ro.estado(S, dia); return r.ultimoPresente === dia && r.dobrado !== dia; };
  Ro.dobraPresente = function (S, dia) {
    dia = dia || Ro.hoje();
    if (!Ro.podeDobrar(S, dia)) return 0;
    S.rotina.dobrado = dia;
    return ganha(S, PRESENTE[(S.rotina.serie - 1) % 7]);
  };

  // ---------- 0.55: a hora da fé (no código, bencao; na tela não, para não confundir com o milagre Bênção): Poder em dobro por 10 minutos de jogo aberto e andando ----------
  // o resto do tempo fica no save, em segundos de relógio; pausado ou fechado, não gasta (e o tempo fora não é abençoado)
  const raiz = (S) => S.base || S;   // as outras tribos dividem o mesmo Deus
  Ro.bencaoResta = (S) => { const r = S && raiz(S).rotina; return (r && r.bencao) || 0; };
  Ro.abencoado = (S) => !S.safe && !S.resumido && Ro.bencaoResta(S) > 0;
  Ro.abencoa = function (S) { const r = Ro.estado(raiz(S)); r.bencao = (r.bencao || 0) + Ro.BENCAO_SEG; return r.bencao; };
  // dt em segundos de relógio, só com o mundo andando; devolve true no instante em que ela acaba
  Ro.gastaBencao = function (S, dt) {
    const r = raiz(S).rotina;
    if (!r || !(r.bencao > 0)) return false;
    r.bencao = Math.max(0, r.bencao - dt);
    return r.bencao === 0;
  };
  // os pedidos de hoje, com o progresso
  Ro.pedidos = function (S, dia) {
    const r = Ro.estado(S, dia);
    return r.pedidos.map((p) => {
      const P = POOL[p.id]; if (!P) return null;
      const v = Math.max(0, P.conta(S) - p.base);
      return { id: p.id, txt: P.txt.replace('{n}', P.n), feito: p.feito, pronto: !p.feito && v >= P.n, v: Math.min(v, P.n), n: P.n, premio: Math.max(1, Math.round(teto(S) * PEDIDO)) };
    }).filter(Boolean);
  };
  Ro.prontos = (S, dia) => Ro.pedidos(S, dia).filter((p) => p.pronto).length;
  // recolhe o prêmio de um pedido cumprido; o último traz o bônus junto
  Ro.recolhe = function (S, id, dia) {
    const r = Ro.estado(S, dia);
    const p = r.pedidos.find((q) => q.id === id), q = Ro.pedidos(S, dia).find((x) => x.id === id);
    if (!p || !q || !q.pronto) return 0;
    p.feito = true;
    let n = ganha(S, PEDIDO);
    if (!r.bonus && r.pedidos.every((x) => x.feito)) { r.bonus = true; n += ganha(S, BONUS); }
    return n;
  };
  Ro.avisos = (S, dia) => (Ro.temPresente(S, dia) ? 1 : 0) + Ro.prontos(S, dia);
})(globalThis.G = globalThis.G || {});
