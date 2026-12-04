# Duendes de la rebanada (REB-17, creador 2026-12-04): modelos propios para duende_tirapiedras,
# duende_escondedor y duende_ladron, que hasta hoy eran el arquero o el héroe a escala reducida.
# Provisionales hasta que el creador los apruebe.
#
# Rasgos comunes (del folclore del duende del campo, docs/diseno/04_BESTIARIO.md): cuerpo pequeño
# (≈0,85 m con sombrero), sombrero de paja de ala muy ancha, orejas grandes, nariz larga y los
# PIES AL REVÉS (dedos hacia atrás), que es lo que lo distingue a primera vista. Cada variante lleva
# lo suyo:
#   tirapiedras  honda en la mano derecha y bolsa de piedras al cinto
#   escondedor   capa de hojas y sombrero aún más ancho; anda agachado
#   ladron       saco al hombro y pañuelo al cuello
# Formas, proporciones y colores propios; nada copiado de otro juego. Método de fg_bicho.py.
#
#   B=/Applications/Blender.app/Contents/MacOS/Blender
#   $B -b --factory-startup --python scripts/blender/duendes.py -- [tirapiedras escondedor ladron]
# Escribe assets/models/duende_<id>.glb y arte/blender/duendes_<id>.blend. Clips: Reposo, Caminar,
# Atacar, Golpeado y Morir. El tirapiedras sale como duende_tirapiedras_reb17.glb para no pisar el
# duende_tirapiedras.glb de FA-20 (tiradores.py), que sigue en el repo para que el creador compare.
import math
import os
import sys

import numpy as np

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import fg_bicho as fb  # noqa: E402
from fg_bicho import V, R, ss  # noqa: E402

ARGS = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
QUE = [a for a in ARGS if not a.startswith('--')] or ['tirapiedras', 'escondedor', 'ladron']

ARCHIVO = {'tirapiedras': 'duende_tirapiedras_reb17'}
VARIANTES = {
    'tirapiedras': dict(skin='#a3825e', cloth='#8c7a52', trim='#a8432c', hair='#d9b860', gear='#5a3a22'),
    'escondedor': dict(skin='#8f7a58', cloth='#556f36', trim='#7d9a3e', hair='#c9a54e', gear='#4a3320'),
    'ladron': dict(skin='#9a7a5c', cloth='#5b5066', trim='#b33a3a', hair='#cfa956', gear='#8a6d45'),
}
FIJOS = {'ojo': ((0.05, 0.04, 0.03), 0.2), 'piedra': ((0.42, 0.41, 0.39), 0.85)}


def harapos(ob, z0, amp, n=9, seed=0):
    """Bajo deshilachado: los vértices del borde inferior bajan en picos irregulares."""
    co = fb.coords(ob)
    a = np.arctan2(co[:, 0], co[:, 1])
    rng = np.random.default_rng(seed)
    ph = rng.uniform(0, 6.28, 3)
    pico = np.abs(np.sin(n * a / 2 + ph[0])) ** 0.6 * (0.7 + 0.3 * np.sin(3 * a + ph[1]))
    w = 1 - ss(z0, z0 + 0.05, co[:, 2])
    co[:, 2] -= amp * pico * w
    fb.set_coords(ob, co)


def duende(var):
    nombre = f'duende_{var}'
    b = fb.Bicho(nombre, VARIANTES[var], FIJOS)
    ala = 0.29 if var == 'escondedor' else 0.245

    # --- cabeza: cráneo, mejillas, frente, nariz larga y barbilla
    m = fb.Meta('cabeza_meta', res=0.008)
    m.ell((0, 0.005, 0.615), 0.110, 0.100, 0.098)
    m.ell((0, -0.035, 0.568), 0.090, 0.072, 0.058)                    # mandíbula
    m.ell((0, -0.072, 0.652), 0.078, 0.028, 0.022)                    # cejo
    for s in (-1, 1):
        m.ell((0.054 * s, -0.068, 0.585), 0.042, 0.034, 0.034)        # mofletes
    m.ell((0, -0.118, 0.600), 0.022, 0.040, 0.024, rot=(R(18), 0, 0))  # raíz de la nariz
    m.ell((0, -0.160, 0.585), 0.018, 0.034, 0.020, rot=(R(28), 0, 0))  # nariz larga
    m.ell((0, -0.185, 0.572), 0.021, 0.020, 0.020)                    # punta
    m.ell((0, 0.0, 0.525), 0.05, 0.048, 0.035)                        # cuello corto
    cab = b.esculpir('cabeza', m, 'skin', voxel=0.0065, smooth=(0.5, 4), tris=1250)
    co = fb.coords(cab)
    fb.set_col(cab, 0.86 + 0.14 * ss(0.55, 0.66, co[:, 2]) - 0.1 * ss(-0.06, -0.12, co[:, 1]) * 0
               + 0.06 * ss(-0.15, -0.19, co[:, 1]))
    # orejas grandes y puntiagudas, hacia fuera y arriba
    for s in (-1, 1):
        b.ellipsoid(f'oreja_{s}', (0.135 * s, 0.01, 0.62), (0.072, 0.014, 0.034), 'skin',
                    rot=(0, R(-22 * s), R(-14 * s)), seg=12, rings=7, gray=0.9)
    for s in (-1, 1):
        b.ellipsoid(f'ojo_{s}', (0.040 * s, -0.093, 0.622), (0.017, 0.012, 0.019), 'ojo', seg=10, rings=7)

    # --- sombrero de paja: ala ancha, copa cónica doblada hacia atrás, cinta
    zb = 0.668
    alaob = b.ellipsoid('ala', (0, 0.01, zb), (ala, ala * 0.97, 0.016), 'hair', seg=24, rings=6,
                        gray=lambda c: 0.82 + 0.18 * ss(ala * 0.3, ala * 0.95, np.hypot(c[:, 0], c[:, 1] - 0.01)))
    co = fb.coords(alaob)
    rr = np.hypot(co[:, 0], co[:, 1] - 0.01)
    co[:, 2] += 0.032 * ss(ala * 0.55, ala, rr) ** 1.5 - 0.012 * ss(0.10, 0.0, co[:, 1] + 0.1) * ss(ala * 0.5, ala, rr)
    fb.set_coords(alaob, co)                                       # ala que se levanta en el borde
    copa = [V((0, 0.012, zb)), V((0, 0.014, zb + 0.035)), V((0, 0.018, zb + 0.07)), V((0, 0.022, zb + 0.095)),
            V((0, 0.026, zb + 0.112)), V((0, 0.028, zb + 0.118))]
    b.tube('copa', copa, [0.118, 0.117, 0.110, 0.090, 0.056, 0.012], 'hair', seg=16,
           cols=[0.8, 0.95, 0.9, 1.0, 0.95, 0.9])
    anillo = [V((0.121 * math.cos(t), 0.012 + 0.121 * math.sin(t), zb + 0.022))
              for t in np.linspace(0, 2 * math.pi, 17)]
    b.tube('cinta', anillo, [0.013] * 17, 'trim', seg=6, caps=(False, False), cols=[0.9] * 17)

    # --- túnica de harapos (el torso)
    m = fb.Meta('tunica_meta', res=0.008)
    m.ell((0, -0.012, 0.37), 0.122, 0.108, 0.115)                     # barriga
    m.ell((0, 0.0, 0.455), 0.112, 0.085, 0.07)                        # pecho
    m.ell((0, 0.004, 0.29), 0.122, 0.105, 0.065)                      # faldón
    for s in (-1, 1):
        m.ell((0.105 * s, 0.0, 0.465), 0.05, 0.05, 0.04)              # hombros
    tun = b.esculpir('tunica', m, 'cloth', voxel=0.008, smooth=(0.5, 4), tris=950)
    harapos(tun, 0.255, 0.045, n=11, seed=3)
    co = fb.coords(tun)
    fb.set_col(tun, 0.78 + 0.22 * ss(0.24, 0.42, co[:, 2]))
    cint = [V((0.124 * math.cos(t), -0.01 + 0.112 * math.sin(t), 0.335)) for t in np.linspace(0, 2 * math.pi, 17)]
    cint = fb.sobre(tun, cint, [0.004] * 17, eje=(0.0, -0.01))
    b.tube('cinturon', cint, [0.016] * 17, 'trim', seg=6, caps=(False, False), cols=[0.85] * 17)

    # --- brazos largos con manga corta, manos grandes
    for s, sd in ((1, 'L'), (-1, 'R')):
        sh, el, wr = V((0.11 * s, 0.0, 0.47)), V((0.17 * s, 0.012, 0.36)), V((0.19 * s, -0.02, 0.262))
        b.tube(f'brazo_{sd}', [sh, sh.lerp(el, 0.5), el, el.lerp(wr, 0.5), wr], [0.03, 0.028, 0.025, 0.023, 0.021],
               'skin', seg=8, cols=[0.85, 0.9, 0.88, 0.92, 0.9])
        b.tube(f'manga_{sd}', [sh + V((-0.02 * s, 0, 0.012)), sh, sh.lerp(el, 0.4)], [0.036, 0.043, 0.04],
               'cloth', seg=12, cols=[0.9, 0.85, 0.75])
        b.ellipsoid(f'mano_{sd}', wr + V((0.006 * s, -0.008, -0.035)), (0.026, 0.03, 0.04), 'skin', seg=10, rings=7)
        b.ellipsoid(f'pulgar_{sd}', wr + V((-0.012 * s, -0.03, -0.02)), (0.011, 0.02, 0.012), 'skin',
                    rot=(R(-30), 0, 0), seg=8, rings=5)

    # --- piernas flacas y PIES AL REVÉS (talón delante, dedos atrás)
    for s, sd in ((1, 'L'), (-1, 'R')):
        hp, kn, an = V((0.06 * s, 0.0, 0.30)), V((0.066 * s, -0.016, 0.165)), V((0.066 * s, 0.0, 0.055))
        b.tube(f'pierna_{sd}', [hp, hp.lerp(kn, 0.5), kn, kn.lerp(an, 0.5), an], [0.034, 0.03, 0.027, 0.024, 0.022],
               'skin', seg=8, cols=[0.8, 0.85, 0.9, 0.88, 0.85])
        b.ellipsoid(f'pie_{sd}', (0.066 * s, 0.035, 0.026), (0.036, 0.068, 0.026), 'skin', seg=12, rings=7,
                    gray=0.85)
        for k, dx in enumerate((-0.022, 0.0, 0.022)):
            b.ellipsoid(f'dedo_{sd}{k}', (0.066 * s + dx, 0.098 - 0.006 * abs(k - 1), 0.016), (0.012, 0.02, 0.014),
                        'skin', seg=8, rings=5, gray=0.8)

    # --- lo de cada variante
    if var == 'tirapiedras':
        mano = V((-0.196, -0.03, 0.225))
        cuerda = [mano, mano + V((-0.005, -0.01, -0.05)), mano + V((-0.01, -0.025, -0.10)), mano + V((-0.01, -0.03, -0.13))]
        b.tube('honda', cuerda, [0.006] * 4, 'gear', seg=5)
        b.ellipsoid('cazoleta', mano + V((-0.01, -0.03, -0.145)), (0.024, 0.024, 0.016), 'gear', seg=10, rings=6)
        b.ellipsoid('piedra_honda', mano + V((-0.01, -0.03, -0.14)), (0.016, 0.016, 0.015), 'piedra', seg=8, rings=6)
        b.ellipsoid('bolsa', (0.118, -0.045, 0.29), (0.045, 0.04, 0.05), 'gear', seg=12, rings=8, gray=0.85)
        for k, (dx, dy) in enumerate(((-0.012, -0.01), (0.014, 0.004), (0.0, 0.018))):
            b.ellipsoid(f'piedra_{k}', (0.118 + dx, -0.045 + dy, 0.336), (0.016, 0.015, 0.013), 'piedra', seg=8, rings=5)
    elif var == 'escondedor':
        rng = np.random.default_rng(7)
        for k in range(14):
            ang = R(-118 + 236 * k / 13) + rng.uniform(-0.08, 0.08)        # capa: espalda y hombros
            z = 0.47 - 0.17 * (k % 3) / 2 + rng.uniform(-0.02, 0.02)
            rr = 0.118 + 0.02 * (1 - (k % 3) / 2)
            c = V((rr * math.sin(ang), 0.012 + rr * math.cos(ang), z))
            b.ellipsoid(f'hoja_{k}', c, (0.045, 0.012, 0.085), 'trim',
                        rot=(R(rng.uniform(-12, 12)), R(rng.uniform(-15, 15)), -ang), seg=7, rings=5,
                        gray=lambda cc: 0.75 + 0.25 * ss(0.30, 0.50, cc[:, 2]))
    elif var == 'ladron':
        b.ellipsoid('saco', (-0.06, 0.15, 0.50), (0.10, 0.085, 0.12), 'gear', rot=(R(-10), R(18), 0), seg=14, rings=9,
                    gray=lambda c: 0.75 + 0.25 * ss(0.40, 0.60, c[:, 2]))
        b.tube('nudo', [V((-0.03, 0.12, 0.61)), V((-0.04, 0.13, 0.63)), V((-0.05, 0.14, 0.64))], [0.03, 0.02, 0.012],
               'gear', seg=7)
        correa = [V((0.09, -0.06, 0.48)).lerp(V((-0.11, -0.02, 0.34)), t) for t in np.linspace(0, 1, 7)]
        b.tube('correa', fb.sobre(b.piezas[[o.name for o in b.piezas].index('tunica')], correa, [0.006] * 7),
               [0.011] * 7, 'gear', seg=5)
        b.tube('panuelo', [V((0, -0.062, 0.522)), V((0, -0.084, 0.495)), V((0, -0.094, 0.462)), V((0, -0.096, 0.44))],
               [0.058, 0.042, 0.02, 0.004], 'trim', seg=10, flat=0.3, up=(0, 1, 0), cols=[0.85, 0.95, 1.0, 0.9])
        nudo = [V((0.05 * math.cos(t), 0.002 + 0.05 * math.sin(t), 0.525)) for t in np.linspace(0, 2 * math.pi, 13)]
        b.tube('cuello_panuelo', nudo, [0.015] * 13, 'trim', seg=6, caps=(False, False))

    b.oclusion(fuerza=0.45, alcance=0.08, por_pieza={'ojo': 0.1})
    b.uv()

    # --- esqueleto (mismos nombres que el bípedo de la casa)
    bones = [('hips', None, (0, 0, 0.30), (0, 0, 0.38)),
             ('spine', 'hips', (0, 0, 0.38), (0, 0, 0.45)),
             ('chest', 'spine', (0, 0, 0.45), (0, 0, 0.52)),
             ('head', 'chest', (0, 0, 0.52), (0, 0, 0.72))]
    for s, sd in ((1, 'L'), (-1, 'R')):
        bones += [(f'upperArm_{sd}', 'chest', (0.11 * s, 0.0, 0.47), (0.17 * s, 0.012, 0.36)),
                  (f'foreArm_{sd}', f'upperArm_{sd}', (0.17 * s, 0.012, 0.36), (0.19 * s, -0.02, 0.262)),
                  (f'hand_{sd}', f'foreArm_{sd}', (0.19 * s, -0.02, 0.262), (0.196 * s, -0.03, 0.20)),
                  (f'thigh_{sd}', 'hips', (0.06 * s, 0.0, 0.30), (0.066 * s, -0.016, 0.165)),
                  (f'shin_{sd}', f'thigh_{sd}', (0.066 * s, -0.016, 0.165), (0.066 * s, 0.0, 0.055)),
                  (f'foot_{sd}', f'shin_{sd}', (0.066 * s, 0.0, 0.055), (0.066 * s, 0.10, 0.015))]
    b.esqueleto(bones)

    for ob in b.piezas:
        nm = ob.name
        co = fb.coords(ob)
        sd = nm.split('_')[-1][:1] if '_' in nm else ''
        if nm.startswith(('cabeza', 'oreja', 'ojo', 'ala', 'copa', 'cinta', 'nudo')):
            if nm == 'cabeza':
                b.pesar(ob, {'head': 1, 'chest': 1 - ss(0.50, 0.54, co[:, 2])}, caida=6)
            else:
                b.rigido(ob, 'head')
        elif nm == 'tunica':
            L = (co[:, 0] > 0).astype(float)
            low = 1 - ss(0.24, 0.31, co[:, 2])
            b.pesar(ob, {'hips': 1, 'spine': 1, 'chest': 1, 'thigh_L': low * L, 'thigh_R': low * (1 - L),
                         'upperArm_L': ss(0.10, 0.14, co[:, 0]), 'upperArm_R': ss(-0.10, -0.14, co[:, 0])},
                    suave=2, caida=4, margen=0.05)
        elif nm == 'cinturon':
            b.pesar(ob, {'hips': 1, 'spine': 1}, caida=4)
        elif nm.startswith(('brazo_', 'manga_')):
            b.pesar(ob, {f'upperArm_{sd}': 1, f'foreArm_{sd}': 1, 'chest': 0.2}, caida=6, margen=0.02)
        elif nm.startswith(('mano_', 'pulgar_')):
            b.rigido(ob, f'hand_{sd}')
        elif nm.startswith('pierna_'):
            b.pesar(ob, {f'thigh_{sd}': 1, f'shin_{sd}': 1, 'hips': 0.1}, caida=6, margen=0.02)
        elif nm.startswith(('pie_', 'dedo_')):
            sd = nm.split('_')[1][0]
            b.pesar(ob, {f'foot_{sd}': 1, f'shin_{sd}': 0.25}, caida=4, margen=0.02)
        elif nm in ('honda', 'cazoleta', 'piedra_honda'):
            b.rigido(ob, 'hand_R')
        elif nm.startswith(('bolsa', 'piedra_')):
            b.rigido(ob, 'hips')
        elif nm.startswith('hoja_'):
            b.pesar(ob, {'chest': ss(0.36, 0.46, co[:, 2]) + 0.01, 'spine': 1, 'hips': 1 - ss(0.30, 0.38, co[:, 2])},
                    caida=3, margen=0.05)
        elif nm in ('saco', 'correa', 'panuelo', 'cuello_panuelo'):
            b.rigido(ob, 'chest')
        else:
            raise SystemExit(f'pieza sin pesos: {nm}')
    b.unir()

    # --- clips. Grados en ejes del modelo (mira a −Y). Huesos que bajan (muslo, brazo): +X = hacia atrás.
    # Huesos que suben (cadera, pecho, cabeza): +X = inclinarse hacia delante.
    agachado = var == 'escondedor'

    def M(*ds):
        out = {}
        for d in ds:
            for kk, v in d.items():
                o = out.get(kk, (0, 0, 0))
                out[kk] = v if kk.startswith('S:') else (o[0] + v[0], o[1] + v[1], o[2] + v[2])
        return out

    def brazo(sd, atras=0.0, fuera=0.0, codo=0.0, mano=0.0):
        s = 1 if sd == 'L' else -1
        return {f'upperArm_{sd}': (atras, -s * fuera, 0), f'foreArm_{sd}': (-codo, 0, 0), f'hand_{sd}': (mano, 0, 0)}

    def pierna(sd, atras=0.0, rodilla=0.0, pie=0.0):
        return {f'thigh_{sd}': (atras, 0, 0), f'shin_{sd}': (rodilla, 0, 0), f'foot_{sd}': (pie, 0, 0)}

    base = M(brazo('L', fuera=8, codo=12), brazo('R', fuera=8, codo=12))
    if agachado:
        base = M(base, {'hips': (18, 0, 0), 'chest': (10, 0, 0), 'head': (-22, 0, 0)},
                 pierna('L', atras=-32, rodilla=50, pie=-18), pierna('R', atras=-32, rodilla=50, pie=-18),
                 brazo('L', atras=-25, codo=30), brazo('R', atras=-25, codo=30))
    else:
        base = M(base, pierna('L', atras=-6, rodilla=10, pie=-4), pierna('R', atras=-6, rodilla=10, pie=-4),
                 {'hips': (4, 0, 0)})

    b.clip('Reposo', [
        (1, base),
        (16, M(base, {'chest': (3, 0, 4), 'head': (-3, 0, 10)}, brazo('L', fuera=4), brazo('R', fuera=4))),
        (31, M(base, {'chest': (-1, 0, 0), 'head': (2, 0, 0)})),
        (46, M(base, {'chest': (3, 0, -4), 'head': (-3, 0, -10)}, brazo('L', fuera=4), brazo('R', fuera=4))),
        (61, base),
    ])

    def zanc(sd, fase):
        """fase: 0 adelante y apoyado, 1 pasando (levantado), 2 atrás, 3 subiendo."""
        return {0: pierna(sd, atras=-28, rodilla=8, pie=0), 1: pierna(sd, atras=-8, rodilla=55, pie=10),
                2: pierna(sd, atras=24, rodilla=12, pie=-12), 3: pierna(sd, atras=10, rodilla=40, pie=8)}[fase]

    def pas(fl, fr, giro):
        bL = brazo('L', atras=22 * giro, codo=18)
        bR = brazo('R', atras=-22 * giro, codo=18)
        return M(base, zanc('L', fl), zanc('R', fr), bL, bR, {'hips': (0, 4 * giro, 7 * giro), 'chest': (4, 0, -8 * giro)})

    b.clip('Caminar', [
        (1, pas(0, 2, 1)), (7, pas(3, 1, 0)), (13, pas(2, 0, -1)), (19, pas(1, 3, 0)), (25, pas(0, 2, 1)),
    ])
    if var == 'tirapiedras':
        atk = [
            (1, base),
            (9, M(base, brazo('R', atras=-128, fuera=-40, codo=40), brazo('L', atras=-40, codo=20),
                  {'chest': (-12, 0, 25), 'hips': (-4, 0, 10), 'head': (8, 0, -20)},
                  pierna('L', atras=-20, rodilla=15), pierna('R', atras=10, rodilla=15))),
            (14, M(base, brazo('R', atras=-75, fuera=5, codo=0, mano=-20), brazo('L', atras=20, codo=20),
                   {'chest': (18, 0, -20), 'hips': (8, 0, -10), 'head': (-8, 0, 12)},
                   pierna('L', atras=-30, rodilla=20), pierna('R', atras=20, rodilla=20)), (0, -0.04, 0)),
            (20, M(base, brazo('R', atras=-30, codo=10), {'chest': (10, 0, -8)}), (0, -0.03, 0)),
            (31, base),
        ]
    else:
        atk = [
            (1, base),
            (8, M(base, brazo('L', atras=45, fuera=25, codo=40), brazo('R', atras=45, fuera=25, codo=40),
                  {'chest': (-14, 0, 0), 'head': (10, 0, 0), 'hips': (6, 0, 0)},
                  pierna('L', atras=-30, rodilla=50, pie=-10), pierna('R', atras=-30, rodilla=50, pie=-10)), (0, 0.03, 0)),
            (14, M(base, brazo('L', atras=-85, fuera=10, codo=5), brazo('R', atras=-85, fuera=10, codo=5),
                   {'chest': (25, 0, 0), 'head': (-15, 0, 0), 'hips': (10, 0, 0)},
                   pierna('L', atras=-40, rodilla=20), pierna('R', atras=25, rodilla=10)), (0, -0.10, 0)),
            (20, M(base, brazo('L', atras=-50, codo=20), brazo('R', atras=-50, codo=20), {'chest': (12, 0, 0)}),
             (0, -0.06, 0)),
            (31, base),
        ]
    b.clip('Atacar', atk)
    b.clip('Golpeado', [
        (1, base),
        (4, M(base, {'chest': (-18, 6, 0), 'head': (-20, 0, 8), 'hips': (-6, 0, 0)},
              brazo('L', fuera=35, codo=30), brazo('R', fuera=35, codo=30)), (0, 0.05, 0)),
        (13, base),
    ])
    b.clip('Morir', [
        (1, base),
        (7, M(base, {'chest': (-20, 0, 6), 'head': (-25, 0, 0)}, brazo('L', fuera=40, codo=30), brazo('R', fuera=40, codo=30),
              pierna('L', atras=-10, rodilla=30), pierna('R', atras=-10, rodilla=30)), (0, 0.04, 0)),
        (16, M(base, {'hips': (-55, 0, 0), 'chest': (-10, 0, 0), 'head': (-10, 0, 0)},
               brazo('L', fuera=60, codo=20), brazo('R', fuera=60, codo=20),
               pierna('L', atras=-30, rodilla=50), pierna('R', atras=-20, rodilla=40)), (0, 0.12, 0)),
        (24, M(base, {'hips': (-88, 0, 0), 'chest': (0, 0, 0), 'head': (8, 0, 15)},
               brazo('L', fuera=80, codo=10), brazo('R', fuera=75, codo=15),
               pierna('L', atras=10, rodilla=40), pierna('R', atras=0, rodilla=30)), (0, 0.22, 0)),
        (30, M(base, {'hips': (-84, 0, 0), 'head': (4, 0, 18)}, brazo('L', fuera=82, codo=10), brazo('R', fuera=78, codo=15),
               pierna('L', atras=6, rodilla=36), pierna('R', atras=-4, rodilla=28)), (0, 0.22, 0)),
        (41, M(base, {'hips': (-88, 0, 0), 'head': (6, 0, 20)}, brazo('L', fuera=85, codo=8), brazo('R', fuera=80, codo=12),
               pierna('L', atras=10, rodilla=38), pierna('R', atras=0, rodilla=30)), (0, 0.22, 0)),
    ])
    archivo = ARCHIVO.get(var, nombre)
    return b.exportar(f'{archivo}.glb', f'duendes_{nombre}.blend')


for v in QUE:
    duende(v)
