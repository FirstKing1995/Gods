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

## Fontes (SIL Open Font License 1.1)
- Pixelify Sans e Crimson Pro (Google Fonts, cópias do fontsource); Jersey 10, The Soft Type Project (só os números, em `css/digits.css`).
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
