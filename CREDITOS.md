# Gods · créditos de terceiros

A arte e os efeitos sonoros do Gods são feitos por código. A partir da 0.23 entram também as peças abaixo,
todas **CC0 (domínio público)**: livres para uso comercial, sem obrigação de crédito. O crédito fica aqui por gentileza.

## Imagens
- **Cozy assets pack 1.0**, Ishtar Pixels: https://ishtarpixels.itch.io/cozy-pack-asset (árvores e pedras, em `js/pacote.js`).
  As cores da natureza da 0.23 também foram inspiradas nesse pacote.

## Som ambiente (Freesound, CC0), em `som/amb/`
- dia: Spring Birds & Woodpeckers (Loop), Resaural, https://freesound.org/s/634511/
- brisa: Wind Through Leaves, zenosounds, https://freesound.org/s/876392/
- rio: Creek_loop_02, andrew1280, https://freesound.org/s/728092/
- noite: Crickets during the night, felix.blume, https://freesound.org/s/479041/
- fogo: Country Field Campfire Windy Nature, szegvari, https://freesound.org/s/625507/
- chuva: Soft Rain Ambience, visionear, https://freesound.org/s/573335/

## Música (OpenGameArt, CC0), em `som/musica/`, de cynicmusic
- Another August: https://opengameart.org/content/another-august
- November Snow: https://opengameart.org/content/november-snow
- Happy Lullaby (song17): https://opengameart.org/content/happy-lullaby-song17
- Town Theme RPG: https://opengameart.org/content/town-theme-rpg

## Efeitos sonoros (0.50.1), em `som/sfx/`
Tocados por `js/audio.js` (tabela AMOSTRA); se um arquivo não carregar, o jogo usa o som sintetizado de antes.
- **Ninja Adventure Asset Pack**, de pixel-boy e AAA: https://pixel-boy.itch.io/ninja-adventure-asset-pack. **CC0 1.0**.
  acerto1/2 = Sounds/Hit & Impact/Hit1, Hit2; agua1/2/3 = Sounds/Elemental/Water1, Water2, Water5; asas1/2 = Sounds/Creature/Wings, Wings2;
  bencao1/2 = Sounds/Magic & Skill/Magic1, Spirit; cura1/2 = Magic & Skill/Heal, Heal2; fogo1/2 = Elemental/Fire, Fire2;
  gota = Elemental/WaterDrop; obra1 = Sounds/Bonus/Bonus; trovao = Sounds/Ambient/Storm (cortado em 3,5 s);
  descoberta = Jingles/Secret1; meta = Jingles/Success1; nivel = Jingles/LevelUp1.
- **Interface Sounds**, de Kenney: https://kenney.nl/assets/interface-sounds. **CC0 1.0**. clique1 = click_001; clique3 = select_001.
- **RPG Audio**, de Kenney: https://kenney.nl/assets/rpg-audio. **CC0 1.0**. machado1 = chop; machado2 = knifeSlice; obra2 = bookPlace1.
- Todos convertidos para mp3 mono; os pacotes originais, com a licença, ficam fora do jogo, em `GODS/pacotes/`.

## Música (0.50.1), em `som/musica/`, do Ninja Adventure (CC0 1.0)
- vila-calma = 33 - Calm Village; paz = 5 - Peaceful; sossego = 27 - Chill; vila = 36 - Village;
  ensolarado = 31 - Sunny; clareira = 11 - Clearing; sonho = 22 - Dream.

## Arte da abertura (0.54), em `arte/`
- **cena-larga.webp, cena-pe.webp e logo.webp**: geradas no Gemini (Google), na conta do autor do jogo, em 03/12/2026, a partir de pedidos escritos para o Gods (a roda da fogueira com os quatro povos, o rito da erva-do-sonho e a luz divina; a logo pintada a pincel). Os pedidos e os originais ficam fora do jogo, em `GODS/arte-abertura/`. A animação por cima (fogo, fumaça, feixe, estrelas, vaga-lumes) é feita por código em `js/abertura.js`.
- **cena-larga.mp4 e cena-pe.mp4** (0.54.3): vídeos gerados no Veo, pelo Gemini (Google), na conta do autor do jogo, em 03/12/2026, a partir das pinturas acima, com um pedido de loop calmo e luz mais suave. O loop sem emenda (o fim esmaece no começo) e o corte foram feitos com ffmpeg; os originais e os pedidos ficam em `GODS/arte-abertura/video/`. O vídeo toca mudo.
- O som da abertura reaproveita o ambiente gravado (noite e fogo) e a faixa sonho, já listados acima.

## Fontes (SIL Open Font License 1.1)
- Pixelify Sans e Crimson Pro (Google Fonts, cópias do fontsource); Jersey 10, The Soft Type Project (só os números, em `css/digits.css`).
- 0.54: Nunito (interface) e Fraunces (logo e títulos), Google Fonts, SIL Open Font License 1.1 (`licencas/OFL-fontes.txt`), recorte latino embutido em `css/fonts.css`.
  Desde a 0.41 elas vão dentro do jogo, em `css/fonts.css`; o texto da licença está em `licencas/OFL-fontes.txt`.

## Efeitos animados (0.42), em `js/efeitos.js`
- **PVFX Foundry 1.0.0**, de nerijs: https://nerijs.itch.io/pvfx-foundry. **CC0 1.0** (domínio público, uso comercial livre).
  Gerados por programa próprio do autor (Pixel VFX Studio), sem arte de terceiros; o kit de desenho que ele usa
  (pixelfx, de Patch e Hugo Duprez, licença MIT) não vem junto, só é creditado. O pacote original e a licença
  ficam fora do jogo, em `GODS/pacotes/pvfx-foundry`; `tools/efeitos.js` escolhe e embute os 23 efeitos usados.

## Arte gerada por IA (0.48 e 0.49), em `js/arte-ia.js`
Para vender (Steam e outras lojas pedem que se declare conteúdo gerado por IA): a partir da 0.48, parte da arte foi
gerada com IA nas contas do autor e depois reduzida e ajustada por script.
- **Gemini (Google, conta Plus do autor):** a folha de natureza (árvores, arbustos, pedras, toco, flores, taboa,
  vitórias-régias, cogumelos). Original em `GODS/arte-ia/brutos/gods_natureza1.png`; recorte em `GODS/arte-ia/tools/recorta.py`.
- **Gemini, na 0.49:** o acampamento (esteira, lenha, pedras, potes, cestos, couros, varal de peixe), três folhas de
  gente (crianças, adultos, idosos, elfos, anões e feras, de frente e de costas), as casas por era (tenda, barraca de
  couro, iurta, oca, cabana, casas e sobrado) e duas folhas de obras (moquém, forno, armazém, oficinas, templo, escola,
  mercado, castelo e outras). Originais em `GODS/arte-ia/brutos/gods_acampamento1.png`, `gods_povo1-3.png`,
  `gods_casas1.png` e `gods_obras1-2.png`. A neve do inverno é feita por código em cima dessa arte.
- **Gemini, na 0.49.2:** as obras das eras modernas e os bichos (do mato e de criação). Originais em
  `GODS/arte-ia/brutos/gods_obras3.png` e `gods_bichos1.png`.
- **PixelLab (conta do autor):** o piso de capim e água (tileset `dece73ea-8624-4684-881d-2d3dddd185a4`), usado como textura do chão.
O pedido de cada imagem fica anotado em `GODS/arte-ia/PEDIDOS.md`.
