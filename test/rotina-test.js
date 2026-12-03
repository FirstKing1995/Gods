// Gods · testes da rotina (0.54): o presente do dia, a série de dias seguidos e os pedidos do dia. Uso: node test/rotina-test.js
const path = require('path');
globalThis.G = globalThis.G || {};
for (const f of ['core', 'config', 'world', 'sim', 'family', 'life', 'tech', 'invencoes', 'obras', 'urbe', 'fauna', 'bichos', 'campo', 'ai', 'god', 'deus', 'narrator', 'povos', 'save', 'rotina']) require(path.join(__dirname, '..', 'js', f + '.js'));
G.CFG.WORLD_GEN = 1;
const { Sim, Save, Rotina: Ro, God } = G;
let ok = 0, falhas = 0;
const t = (cond, nome, extra) => { if (cond) ok++; else { falhas++; console.log('FALHA · ' + nome + (extra !== undefined ? ' · ' + extra : '')); } };

const w = G.W.generate(7);
const S = Sim.newGame(7, G.W.bestSite(w), null, w);
const D1 = '2026-12-01', D2 = '2026-12-02', D3 = '2026-12-03', D5 = '2026-12-05';

// datas
t(Ro.hoje(new Date(2026, 0, 5)) === '2026-01-05', 'a data local vira AAAA-MM-DD', Ro.hoje(new Date(2026, 0, 5)));
t(Ro.diasEntre('2026-12-31', '2027-01-01') === 1 && Ro.diasEntre(D1, D5) === 4, 'dias entre datas (virada do ano)');

// presente: um por dia, a série sobe em dias seguidos e volta a 1 depois de um buraco
t(Ro.temPresente(S, D1) && Ro.diaDaSerie(S, D1) === 1, 'o primeiro presente é o dia 1');
S.god.poder = 0;
const p1 = Ro.pegaPresente(S, D1);
t(p1 > 0 && S.god.poder === p1, 'o presente dá Poder', p1 + ' / ' + S.god.poder);
t(Ro.pegaPresente(S, D1) === 0 && !Ro.temPresente(S, D1), 'só um presente por dia');
t(Ro.diaDaSerie(S, D2) === 2, 'dia seguido sobe a série');
S.god.poder = 0;
const p2 = Ro.pegaPresente(S, D2);
t(p2 > p1, 'o presente cresce com a série', p1 + ' → ' + p2);
Ro.pegaPresente(S, D3);
t(S.rotina.serie === 3 && Ro.diaDaSerie(S, D5) === 1, 'pular um dia recomeça a série', S.rotina.serie + ' / ' + Ro.diaDaSerie(S, D5));
// a série de 7 dá a volta
S.rotina.serie = 7; S.rotina.ultimoPresente = '2026-12-04';
t(Ro.diaDaSerie(S, D5) === 1, 'depois do dia 7 a série recomeça');
S.rotina.serie = 6; S.rotina.ultimoPresente = '2026-12-04'; S.god.poder = 0;
const p7 = Ro.pegaPresente(S, D5);
t(p7 >= God.teto(S) * 0.45, 'o dia 7 é o presente grande', p7 + ' de ' + God.teto(S));
// o presente passa do teto, mas não do dobro
S.god.poder = God.teto(S) * 2 - 1; S.rotina.ultimoPresente = ''; Ro.pegaPresente(S, '2026-12-10');
t(S.god.poder <= God.teto(S) * 2, 'o Poder do presente para no dobro do teto', S.god.poder);

// pedidos: três, sempre os mesmos no mesmo dia, sem repetir
const ids = Ro.pedidos(S, D1).map((p) => p.id);
t(ids.length === 3 && new Set(ids).size === 3, 'três pedidos diferentes', ids.join(','));
S.rotina.dia = '';
t(Ro.pedidos(S, D1).map((p) => p.id).join() === ids.join(), 'o mesmo dia sorteia os mesmos pedidos');
let difere = false;
for (let d = 2; d < 12 && !difere; d++) { S.rotina.dia = ''; if (Ro.pedidos(S, '2026-11-' + String(d).padStart(2, '0')).map((p) => p.id).join() !== ids.join()) difere = true; }
t(difere, 'outros dias trazem outros pedidos');
t(!Ro.POOL.nascer || !Ro.pedidos(S, D1).some((p) => p.id === 'nascer') || S.stats.births > 0, 'nascer só aparece depois do primeiro filho');

// progresso e prêmio: força os três pedidos de hoje e cumpre um por um
S.rotina.dia = ''; Ro.estado(S, D2);
S.rotina.pedidos = [{ id: 'oracao', base: 0, feito: false }, { id: 'milagre', base: 0, feito: false }, { id: 'dias', base: 0, feito: false }];
for (const p of S.rotina.pedidos) p.base = Ro.POOL[p.id].conta(S);
t(Ro.prontos(S, D2) === 0 && Ro.recolhe(S, 'oracao', D2) === 0, 'pedido sem cumprir não paga');
S.god.answered += 2;
const ped = Ro.pedidos(S, D2).find((p) => p.id === 'oracao');
t(ped.pronto && ped.v === 2, 'o progresso conta do começo do dia', JSON.stringify(ped));
S.god.poder = 0;
const g1 = Ro.recolhe(S, 'oracao', D2);
t(g1 > 0 && S.god.poder === g1 && Ro.recolhe(S, 'oracao', D2) === 0, 'o prêmio vem uma vez só', g1);
S.god.miracles += 5;
const g2 = Ro.recolhe(S, 'milagre', D2);
Sim.advance(S, 2 * G.CFG.DAY_MIN + 5);
t(Ro.prontos(S, D2) === 1, 'dois dias acompanhados cumprem o pedido', Ro.prontos(S, D2));
const g3 = Ro.recolhe(S, 'dias', D2);
t(g3 > g2 && S.rotina.bonus, 'o terceiro pedido traz o bônus', g2 + ' / ' + g3);
S.rotina.ultimoPresente = D2;
t(Ro.avisos(S, D2) === 0, 'sem avisos depois de tudo recolhido', Ro.avisos(S, D2));
t(Ro.avisos(S, '2026-12-20') >= 1, 'o dia novo traz aviso de presente');

// o save leva a rotina
const S2 = Save.deserialize(JSON.parse(JSON.stringify(Save.serialize(S))));
t(S2 && S2.rotina && S2.rotina.serie === S.rotina.serie && S2.rotina.pedidos.length === 3, 'a rotina vai e volta no save');

console.log('\n' + ok + ' ok, ' + falhas + ' falhas');
process.exit(falhas ? 1 : 0);
