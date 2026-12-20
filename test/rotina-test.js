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

// ---------- 0.55: presente em dobro, Bênção e versão completa ----------
const D8 = '2026-12-18', D9 = '2026-12-19';
S.rotina.ultimoPresente = ''; S.god.poder = 0;
const simples = Ro.pegaPresente(S, D8);
t(Ro.podeDobrar(S, D8), 'quem recebeu o presente simples ainda pode dobrar');
const mais = Ro.dobraPresente(S, D8);
t(mais === simples && S.god.poder === simples * 2, 'dobrar dá o mesmo tanto outra vez', simples + ' / ' + mais);
t(Ro.dobraPresente(S, D8) === 0 && !Ro.podeDobrar(S, D8), 'dobra uma vez só por dia');
S.rotina.ultimoPresente = ''; S.rotina.serie = 0; S.god.poder = 0;
t(Ro.pegaPresente(S, D9, 2) === Ro.valorPresente(S, 1) * 2 && !Ro.podeDobrar(S, D9), 'receber já em dobro não deixa dobrar de novo');
// a Bênção: dobra o Poder que entra, não a glória; pausa com o tempo fora; acaba sozinha
S.god.poder = 0; const gl0 = S.god.glory;
God.gain(S, 10);
t(S.god.poder === 10, 'sem Bênção, o Poder entra como sempre', S.god.poder);
t(Ro.bencaoResta(S) === 0 && Ro.abencoa(S) === 600 && Ro.abencoado(S), 'a Bênção dura 600 segundos');
God.gain(S, 10);
t(S.god.poder === 30 && S.god.glory === gl0 + 20, 'com a Bênção, Poder em dobro e glória normal', S.god.poder + ' / ' + (S.god.glory - gl0));
S.safe = true; God.gain(S, 10); S.safe = false;
t(S.god.poder === 40, 'o tempo fora não é abençoado', S.god.poder);
S.god.poder = God.teto(S) - 1; God.gain(S, 10);
t(S.god.poder === God.teto(S), 'a Bênção respeita o teto do nível');
t(God.gain({ base: S, god: S.god }, 1) === undefined && Ro.abencoado({ base: S }), 'a outra tribo, com o mesmo Deus, também é abençoada');
t(!Ro.gastaBencao(S, 599) && Ro.bencaoResta(S) === 1, 'o relógio desce com o mundo andando');
const S3 = Save.deserialize(JSON.parse(JSON.stringify(Save.serialize(S))));
t(Ro.bencaoResta(S3) === 1 && S3.rotina.dobrado === D9, 'o que falta da Bênção vai e volta no save');
t(Ro.gastaBencao(S, 5) && !Ro.abencoado(S) && !Ro.gastaBencao(S, 5), 'a Bênção acaba e avisa uma vez');
// versão completa: um pedido a mais, sem trocar os três do dia
S.rotina.dia = ''; const tres = Ro.pedidos(S, D9).map((p) => p.id);
Ro.completo = true;
const quatro = Ro.pedidos(S, D9).map((p) => p.id);
t(quatro.length === 4 && quatro.slice(0, 3).join() === tres.join() && new Set(quatro).size === 4, 'a versão completa soma o quarto pedido', quatro.join());
S.rotina.dia = '';
t(Ro.pedidos(S, D9).length === 4, 'no dia novo a versão completa já abre com quatro');
Ro.completo = false;
t(Ro.pedidos(S, D9).length === 4, 'sem a versão completa, o dia que já começou fica como estava');
// save da 0.54 (sem os campos novos) abre e segue valendo
const velho = JSON.parse(JSON.stringify(Save.serialize(S))); velho.rotina = { dia: D8, ultimoPresente: D8, serie: 3, pedidos: [{ id: 'oracao', base: 0, feito: true }, { id: 'milagre', base: 0, feito: false }, { id: 'dias', base: 0, feito: false }], bonus: false };
const S4 = Save.deserialize(velho);
const ped4 = Ro.pedidos(S4, D8);   // antes de o dia virar
t(ped4.length === 3 && ped4[0].feito && !Ro.abencoado(S4) && Ro.diaDaSerie(S4, D9) === 4, 'o save de antes da 0.55 abre com a série e os pedidos no lugar');
velho.rotina = null;
t(Ro.pedidos(Save.deserialize(velho), D9).length === 3, 'o save sem rotina também abre');

console.log('\n' + ok + ' ok, ' + falhas + ' falhas');
process.exit(falhas ? 1 : 0);
