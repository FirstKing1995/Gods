# Faz os ícones e a imagem de compartilhar (arte/capa.jpg) com a arte da abertura. Uso: python tools/capa.py (Pillow)
from pathlib import Path
from PIL import Image, ImageChops, ImageFilter
A = Path(__file__).resolve().parent.parent / 'arte'
cena = Image.open(A / 'cena-larga.webp').convert('RGB'); logo = Image.open(A / 'logo.webp').convert('RGBA')
# capa 1200 x 630: a roda à direita, a logo no céu à esquerda
c = cena.crop((304, 0, 1584, 672)).resize((1200, 630), Image.LANCZOS).convert('RGBA')
l = logo.resize((600, round(600 * logo.height / logo.width)), Image.LANCZOS)
c.alpha_composite(l, (22, 70)); c.convert('RGB').save(A / 'capa.jpg', quality=88, optimize=True)
# ícone: o G da logo no céu da abertura, com folga para o recorte redondo do Android
i = cena.crop((430, 60, 700, 330)).resize((512, 512), Image.LANCZOS).convert('RGBA')
g = logo.crop((70, 36, 338, 392)); g = g.resize((round(g.width * 350 / g.height), 350), Image.LANCZOS)
m = Image.new('L', g.size, 0); m.paste(255, (26, 26, g.width - 26, g.height - 26)); m = m.filter(ImageFilter.GaussianBlur(11))   # o brilho some antes do corte
g.putalpha(ImageChops.multiply(g.getchannel('A'), m))
i.alpha_composite(g, ((512 - g.width) // 2, 78)); i = i.convert('RGB')
for n in (512, 192, 180): i.resize((n, n), Image.LANCZOS).save(A / f'icone-{n}.png', optimize=True)
