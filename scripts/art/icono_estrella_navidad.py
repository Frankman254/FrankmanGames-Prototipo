"""Icono de la Estrella de papel (misión de Navidad): estrella de papel de seda con varillas de caña.

Dibujo propio y determinista con Pillow, sin imágenes externas. Uso: python3 scripts/art/icono_estrella_navidad.py
"""
import math
from pathlib import Path

from PIL import Image, ImageDraw, ImageFilter

N, S = 256, 4
SALIDA = Path(__file__).resolve().parents[2] / 'assets/icons/items/q_estrella_navidad.png'


def punto(r, grados, cx=N / 2, cy=N / 2 - 6):
    a = math.radians(grados - 90)
    return ((cx + r * math.cos(a)) * S, (cy + r * math.sin(a)) * S)


img = Image.new('RGBA', (N * S, N * S), (0, 0, 0, 0))
contorno = [punto(92 if i % 2 == 0 else 40, i * 36) for i in range(10)]
sombra = Image.new('RGBA', img.size, (0, 0, 0, 0))
ImageDraw.Draw(sombra).polygon([(x, y + 7 * S) for x, y in contorno], fill=(40, 16, 6, 120))
img.alpha_composite(sombra.filter(ImageFilter.GaussianBlur(5 * S)))
d = ImageDraw.Draw(img)
# Flecos de papel en las dos puntas de abajo.
for g in (144, 216):
    x, y = punto(88, g)
    for k, c in enumerate([(214, 52, 62), (38, 150, 140), (244, 240, 226)]):
        dx = (k - 1) * 8 * S
        d.line([(x, y), (x + dx, y + 30 * S)], fill=c + (255,), width=5 * S)
d.line(contorno + contorno[:2], fill=(74, 34, 14, 255), width=11 * S, joint='curve')
d.polygon(contorno, fill=(248, 190, 54, 255))
# Cada punta, plegada: una cara clara y otra oscura.
c = punto(0, 0)
for i in range(0, 10, 2):
    d.polygon([c, contorno[i], contorno[(i + 1) % 10]], fill=(226, 138, 30, 255))
    d.polygon([c, contorno[i], contorno[i - 1]], fill=(255, 219, 104, 255))
for i in range(0, 10, 2):
    d.line([c, contorno[i]], fill=(134, 78, 30, 255), width=3 * S)
for r, col in ((21, (74, 34, 14)), (17, (214, 52, 62)), (10, (255, 240, 196))):
    d.ellipse([c[0] - r * S, c[1] - r * S, c[0] + r * S, c[1] + r * S], fill=col + (255,))
img.resize((N, N), Image.LANCZOS).save(SALIDA)
