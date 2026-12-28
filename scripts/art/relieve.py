"""Relieve 2D: convierte siluetas en piezas de metal, madera, nácar o piedra con volumen y luz.

Cada pieza es una máscara dibujada con Pillow. La distancia al borde da la altura, la altura da la
normal y la normal da el brillo. Las capas se apilan con su sombra. Todo es propio y determinista;
no lee ninguna imagen. Lo usa `render_marcos.py`.
"""

import math

import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage as nd

LUZ = np.array([-0.45, -0.68, 0.58])
LUZ = LUZ / np.linalg.norm(LUZ)


def _hex(c):
    return np.array([int(c[i : i + 2], 16) for i in (1, 3, 5)], float) / 255


def rampa(*paradas):
    """[(valor 0–1, '#rrggbb'), …] → función que colorea un mapa de valores."""
    v = np.array([p[0] for p in paradas])
    c = np.array([_hex(p[1]) for p in paradas])
    return lambda x: np.stack([np.interp(x, v, c[:, i]) for i in range(3)], -1)


# Paradas: sombra honda, rebote cálido, tono medio, claro y reflejo.
MATERIALES = {
    'oro': dict(r=rampa((0, '#3a1706'), (0.25, '#8a4a12'), (0.5, '#d08d25'), (0.74, '#f6cc5c'), (1, '#fff3b8')), brillo=0.75, pot=26),
    'oro_viejo': dict(r=rampa((0, '#2a1407'), (0.28, '#6b3d12'), (0.52, '#a87326'), (0.76, '#dcae52'), (1, '#fbe6a6')), brillo=0.45, pot=18),
    'laton': dict(r=rampa((0, '#33200c'), (0.3, '#7a5420'), (0.55, '#b98d3d'), (0.78, '#e8c877'), (1, '#fff4cd')), brillo=0.6, pot=30),
    'plata': dict(r=rampa((0, '#1d2433'), (0.28, '#5a6880'), (0.52, '#9fb0c4'), (0.76, '#dbe6ef'), (1, '#ffffff')), brillo=0.7, pot=30),
    'hierro': dict(r=rampa((0, '#08090d'), (0.35, '#1f232c'), (0.6, '#3c434f'), (0.82, '#77818f'), (1, '#c9d3dc')), brillo=0.5, pot=20),
    'caoba': dict(r=rampa((0, '#1d0705'), (0.3, '#4a170c'), (0.55, '#7e2e16'), (0.78, '#b0532a'), (1, '#e59a5c')), brillo=0.3, pot=14),
    'nacar': dict(r=rampa((0, '#6b7f93'), (0.3, '#a9bccb'), (0.55, '#dfe8ea'), (0.8, '#f8fbf6'), (1, '#ffffff')), brillo=0.6, pot=36, iris=0.46),
    'perla': dict(r=rampa((0, '#6d5a57'), (0.3, '#b7a49a'), (0.55, '#ebdfd2'), (0.8, '#fffaf0'), (1, '#ffffff')), brillo=0.9, pot=40, iris=0.10),
    'nube': dict(r=rampa((0, '#4d3f66'), (0.25, '#94819f'), (0.5, '#dcc8cc'), (0.74, '#fff0dc'), (1, '#ffffff')), brillo=0.12, pot=8),
    'jade': dict(r=rampa((0, '#02201a'), (0.3, '#07543f'), (0.55, '#159a70'), (0.8, '#5fe0ad'), (1, '#e6fff2')), brillo=1.0, pot=46),
    'rubi': dict(r=rampa((0, '#2b0308'), (0.3, '#7a0b1c'), (0.55, '#c91f35'), (0.8, '#ff6d6d'), (1, '#ffe9e2')), brillo=1.0, pot=46),
    'turquesa': dict(r=rampa((0, '#04262e'), (0.3, '#0d5f69'), (0.55, '#1fa6a8'), (0.8, '#7fe6da'), (1, '#f0fffb')), brillo=0.9, pot=40),
    'terracota': dict(r=rampa((0, '#2b0d06'), (0.3, '#7a2c13'), (0.55, '#b9512a'), (0.8, '#e08a55'), (1, '#ffd0a4')), brillo=0.18, pot=10),
    'engobe': dict(r=rampa((0, '#5a4028'), (0.3, '#b7946a'), (0.55, '#ecd6ad'), (0.8, '#fdf1d6'), (1, '#ffffff')), brillo=0.12, pot=10),
    'tizne': dict(r=rampa((0, '#050202'), (0.5, '#21110d'), (0.8, '#4a2c22'), (1, '#a07a66')), brillo=0.2, pot=12),
    'coral': dict(r=rampa((0, '#4a0713'), (0.3, '#b32c34'), (0.55, '#f0645a'), (0.8, '#ffab93'), (1, '#fff0e2')), brillo=0.35, pot=20),
    'arena': dict(r=rampa((0, '#5a3b22'), (0.3, '#b48a56'), (0.55, '#e6c78f'), (0.8, '#fbeac4'), (1, '#ffffff')), brillo=0.2, pot=14),
    'bejuco': dict(r=rampa((0, '#1a0e06'), (0.3, '#4b2f16'), (0.55, '#7d5629'), (0.8, '#b58b4e'), (1, '#efd49a')), brillo=0.22, pot=14),
    'follaje': dict(r=rampa((0, '#04200d'), (0.3, '#0f5a28'), (0.55, '#2f9a3f'), (0.8, '#8ad760'), (1, '#f0ffc0')), brillo=0.4, pot=22),
    'petalo': dict(r=rampa((0, '#5f4a78'), (0.3, '#b7a2cf'), (0.55, '#f0e6f5'), (0.8, '#fffaff'), (1, '#ffffff')), brillo=0.25, pot=16),
    'violeta': dict(r=rampa((0, '#26063a'), (0.3, '#6a1b8f'), (0.55, '#a946cf'), (0.8, '#df96f2'), (1, '#ffe9ff')), brillo=0.35, pot=18),
    'cristal': dict(r=rampa((0, '#0c1c30'), (0.3, '#3d6484'), (0.55, '#93bcd2'), (0.8, '#e2f5fa'), (1, '#ffffff')), brillo=1.0, pot=30, iris=0.22),
    'grana': dict(r=rampa((0, '#250305'), (0.3, '#780c14'), (0.55, '#c8202a'), (0.8, '#f56a50'), (1, '#ffd9b8')), brillo=0.35, pot=18),
    'maiz': dict(r=rampa((0, '#4c2503'), (0.3, '#b56a08'), (0.55, '#f2ab1d'), (0.8, '#ffdf6b'), (1, '#fffbd8')), brillo=0.35, pot=18),
    'anil': dict(r=rampa((0, '#050f33'), (0.3, '#14358a'), (0.55, '#2f69d6'), (0.8, '#86b8ff'), (1, '#eef7ff')), brillo=0.35, pot=18),
    'fondo': dict(r=rampa((0, '#120807'), (0.5, '#24120e'), (1, '#4a2a1c')), brillo=0.1, pot=8),
}


class Lienzo:
    """Lienzo en unidades CSS. `esc` = píxeles finales por unidad; se dibuja a `ss` veces eso."""

    def __init__(self, w, h, esc=3, ss=3, semilla=7, zurda=False):
        # `zurda`: se dibuja a la izquierda y luego se voltea; la luz va al revés para que al voltear venga del mismo lado.
        self.zurda = zurda
        self.luz = LUZ * np.array([-1 if zurda else 1, 1, 1])
        self.w, self.h, self.esc, self.ss = w, h, esc, ss
        self.k = esc * ss
        self.shape = (round(h * self.k), round(w * self.k))
        self.rgb = np.zeros((*self.shape, 3))
        self.a = np.zeros(self.shape)
        rng = np.random.default_rng(semilla)
        n = nd.gaussian_filter(rng.standard_normal(self.shape), self.k * 0.9, mode='wrap')
        self.ruido = n / n.std()
        f = nd.gaussian_filter(rng.standard_normal(self.shape), self.k * 0.16, mode='wrap')
        self.fino = f / f.std()
        self.y, self.x = (np.mgrid[0 : self.shape[0], 0 : self.shape[1]] + 0.5) / self.k

    # ── Siluetas ──────────────────────────────────────────────────────────
    def mascara(self, dibujar):
        im = Image.new('L', (self.shape[1], self.shape[0]), 0)
        dibujar(ImageDraw.Draw(im), self.k)
        return np.asarray(im) > 127

    def poli(self, *formas):
        def d(g, k):
            for pts in formas:
                g.polygon([(x * k, y * k) for x, y in pts], fill=255)

        return self.mascara(d)

    def trazo(self, *trazos):
        """Trazos de grosor variable: cada uno es una lista de (x, y, radio)."""

        def d(g, k):
            for pts in trazos:
                for (x0, y0, r0), (x1, y1, r1) in zip(pts, pts[1:]):
                    n = max(1, int(math.hypot(x1 - x0, y1 - y0) * k / 1.5))
                    for i in range(n + 1):
                        t = i / n
                        x, y, r = (x0 + (x1 - x0) * t) * k, (y0 + (y1 - y0) * t) * k, (r0 + (r1 - r0) * t) * k
                        g.ellipse((x - r, y - r, x + r, y + r), fill=255)

        return self.mascara(d)

    def disco(self, *cs):
        m = np.zeros(self.shape, bool)
        for x, y, r in cs:
            m |= (self.x - x) ** 2 + (self.y - y) ** 2 < r * r
        return m

    def caja(self, x0, y0, x1, y1, r=0.0):
        cx, cy = (x0 + x1) / 2, (y0 + y1) / 2
        qx, qy = np.abs(self.x - cx) - (x1 - x0) / 2 + r, np.abs(self.y - cy) - (y1 - y0) / 2 + r
        return np.hypot(np.maximum(qx, 0), np.maximum(qy, 0)) + np.minimum(np.maximum(qx, qy), 0) < r + 1e-6

    # ── Volumen ───────────────────────────────────────────────────────────
    def altura(self, m, canto, suave=0.25):
        """Perfil redondeado de radio `canto` (unidades CSS) desde el borde de la silueta."""
        # Se amplía envolviendo para que las franjas repetidas no se corten en el borde del lienzo.
        d = nd.distance_transform_edt(np.pad(m, 8, mode='edge'))[8:-8, 8:-8] / self.k
        t = np.clip(d / canto, 0, 1)
        return nd.gaussian_filter(canto * np.sqrt(1 - (1 - t) ** 2), suave * self.k)

    def pieza(self, m, mat, canto=1.5, h=None, grabado=None, sombra=0.55, caida=1.0, filo=0.55, suave=0.22, tinte=None, fuerza=1.0):
        """Pinta una capa: `grabado` es altura añadida (surcos en negativo) y `tinte`, un color por píxel."""
        mt = MATERIALES[mat]
        H = self.altura(m, canto, suave) if h is None else h
        if grabado is not None:
            H = H + grabado
        H = H + 0.005 * self.fino * (2.4 if mat == 'hierro' else 1) + 0.03 * self.ruido
        gy, gx = np.gradient(H * self.k * fuerza)
        nz = 1 / np.sqrt(gx**2 + gy**2 + 1)
        nx, ny = -gx * nz, -gy * nz
        dif = nx * self.luz[0] + ny * self.luz[1] + nz * self.luz[2]
        # Reflejo de un cielo claro arriba y una tierra cálida abajo, con horizonte marcado: es lo que da aspecto de metal.
        ry = 2 * nz * ny
        horizonte = 1 / (1 + np.exp(ry * 7 + 0.5))
        v = 0.10 + 0.50 * np.clip(dif, 0, 1) + 0.30 * horizonte + 0.12 * np.clip(-dif, 0, 1)
        hz = self.luz + np.array([0, 0, 1])
        hz = hz / np.linalg.norm(hz)
        esp = np.clip(nx * hz[0] + ny * hz[1] + nz * hz[2], 0, 1) ** mt['pot']
        # Lo hondo se oscurece: comparar la altura con la de alrededor.
        hondo = np.clip((nd.gaussian_filter(H, 0.9 * self.k) - H) * 0.55, -0.12, 0.35)
        v = np.clip(v - hondo + 0.02 * self.ruido, 0, 1)
        col = mt['r'](v)
        if tinte is not None:
            col = np.clip(col * tinte, 0, 1)
        if mt.get('iris'):
            f = 2.2 * nx - 1.6 * ny + 0.45 * self.ruido + (self.x + self.y) * 0.09
            arco = 0.5 + 0.5 * np.cos(2 * np.pi * (f[..., None] + np.array([0.0, 0.33, 0.67])))
            col = col * (1 - mt['iris']) + mt['iris'] * (0.35 + 0.65 * arco) * (0.55 + 0.45 * v[..., None])
        col = np.clip(col + esp[..., None] * mt['brillo'] * np.array([1, 0.97, 0.88]), 0, 1)
        self._capa(m, col, sombra, caida, filo)

    def _capa(self, m, col, sombra, caida, filo):
        k = self.k
        mf = m.astype(float)
        if sombra:
            s = nd.gaussian_filter(nd.shift(mf, (caida * k, (-0.45 if self.zurda else 0.45) * caida * k), order=0, mode='nearest'), 0.75 * caida * k, mode='nearest')
            self._sobre(np.zeros(3) + np.array([0.05, 0.02, 0.02]), np.clip(s * sombra * 1.25, 0, 1))
        if filo:
            f = nd.gaussian_filter(nd.binary_dilation(m, iterations=max(1, round(filo * k * 0.8))).astype(float), 0.18 * k, mode='nearest')
            self._sobre(np.array([0.10, 0.045, 0.03]), f * 0.85)
        self._sobre(col, nd.gaussian_filter(mf, 0.6))

    def _sobre(self, col, a):
        ao = a + self.a * (1 - a)
        with np.errstate(divide='ignore', invalid='ignore'):
            c = (col * a[..., None] + self.rgb * (self.a * (1 - a))[..., None]) / ao[..., None]
        self.rgb = np.where(ao[..., None] > 1e-6, c, 0)
        self.a = ao

    def gema(self, x, y, rx, ry, mat, engaste='oro', borde=1.1):
        """Piedra pulida en su engaste, con luz que entra por arriba y sale por abajo."""
        e = ((self.x - x) / (rx + borde)) ** 2 + ((self.y - y) / (ry + borde)) ** 2 < 1
        self.pieza(e, engaste, canto=borde)
        q = ((self.x - x) / rx) ** 2 + ((self.y - y) / ry) ** 2
        m = q < 1
        h = min(rx, ry) * 0.75 * np.sqrt(np.clip(1 - q, 0, 1))
        dentro = 1 + 0.55 * np.clip((self.y - y) / ry, -1, 1)[..., None] * np.clip(1 - q, 0, 1)[..., None]
        self.pieza(m, mat, h=h, sombra=0, filo=0.35, tinte=dentro)
        r = min(rx, ry)
        b = np.exp(-(((self.x - x + 0.34 * rx) / (0.30 * r)) ** 2 + ((self.y - y + 0.42 * ry) / (0.17 * r)) ** 2))
        self._sobre(np.ones(3), np.where(m, b * 0.9, 0))

    def imagen(self):
        a = np.clip(self.a, 0, 1)
        im = np.dstack([self.rgb * a[..., None], a])
        s = self.ss
        im = im.reshape(self.shape[0] // s, s, self.shape[1] // s, s, 4).mean((1, 3))
        with np.errstate(divide='ignore', invalid='ignore'):
            rgb = np.where(im[..., 3:] > 1e-4, im[..., :3] / im[..., 3:], 0)
        out = Image.fromarray((np.dstack([np.clip(rgb, 0, 1), im[..., 3]]) * 255 + 0.5).astype('uint8'), 'RGBA')
        return out.transpose(Image.Transpose.FLIP_LEFT_RIGHT) if self.zurda else out


# ── Trazados ─────────────────────────────────────────────────────────────


def bezier(*p, n=26):
    p = np.array(p, float)
    t = np.linspace(0, 1, n)[:, None]
    while True:
        if len(p) == 4:
            return (1 - t) ** 3 * p[0] + 3 * (1 - t) ** 2 * t * p[1] + 3 * (1 - t) * t**2 * p[2] + t**3 * p[3]
        if len(p) == 3:
            return (1 - t) ** 2 * p[0] + 2 * (1 - t) * t * p[1] + t**2 * p[2]
        return (1 - t) * p[0] + t * p[1]


def espiral(cx, cy, r, vueltas, sentido, desde, fin=0.12, n=22):
    """De fuera hacia el centro. `desde` en vueltas; `sentido` 1 = horario en pantalla."""
    m = int(abs(vueltas) * n) + 2
    t = np.linspace(0, 1, m)
    a = (desde + sentido * vueltas * t) * 2 * math.pi
    rr = r * (1 - (1 - fin) * t**0.82)
    return np.stack([cx + np.cos(a) * rr, cy + np.sin(a) * rr], 1)


def grosor(pts, r0, r1, panza=0.0, boton=0.0):
    """Añade el radio a lo largo del trazo; `boton` engorda la punta, como un remate de forja."""
    t = np.linspace(0, 1, len(pts))
    r = r0 + (r1 - r0) * t + panza * np.sin(np.pi * t)
    out = [(x, y, max(0.12, rr)) for (x, y), rr in zip(pts, r)]
    if boton:
        x, y, _ = out[-1]
        out[-1] = (x, y, boton)
        out.append((x, y, boton))
    return out


def voluta(x0, y0, cx, cy, r, vueltas, sentido, desde, r0, r1, panza=0.0, boton=0.0, tiro=0.55, punta=None):
    """Tallo que sale de (x0, y0) y entra en la espiral siguiendo su tangente."""
    e = espiral(cx, cy, r, vueltas, sentido, desde)
    d = (e[1] - e[0]) / (np.hypot(*(e[1] - e[0])) + 1e-9)
    L = math.hypot(e[0][0] - x0, e[0][1] - y0)
    tallo = bezier((x0, y0), tuple(e[0] - d * L * tiro), tuple(e[0]), n=18)
    g = grosor(np.vstack([tallo[:-1], e]), r0, r1, panza, boton)
    # El arranque se afila, como un hilo soldado a otro; los que salen del canto del aviso (x ≥ 190) entran enteros.
    if punta if punta is not None else x0 < 190:
        g = [(x, y, max(0.2, q * min(1, 0.18 + i / 13))) for i, (x, y, q) in enumerate(g)]
    return g


def hoja(x, y, ang, largo, ancho, curva=0.0, n=24):
    """Hoja apuntada desde (x, y), en grados; `curva` la dobla hacia un lado."""
    t = np.linspace(0, 1, n)
    w = ancho * np.sin(np.pi * t**0.72) ** 0.9 * 0.5
    a = math.radians(ang)
    u, v = np.array([math.cos(a), math.sin(a)]), np.array([-math.sin(a), math.cos(a)])
    eje = np.outer(t * largo, u) + np.outer(curva * largo * t**2, v)
    izq, der = eje + np.outer(w, v), eje - np.outer(w, v)
    return [(x + px, y + py) for px, py in np.vstack([izq, der[::-1]])]


def espejo(trazo, eje):
    return [(2 * eje - p[0], *p[1:]) for p in trazo]


def diagonal(trazo):
    """Refleja sobre la diagonal x = y (para las esquinas)."""
    return [(p[1], p[0], *p[2:]) for p in trazo]
