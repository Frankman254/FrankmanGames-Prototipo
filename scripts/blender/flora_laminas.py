"""Plantas pequeñas de las láminas propias de sabana, costa y sotobosque."""

import json
import math
import sys
from pathlib import Path

import bpy
import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parent))
from flora_rebanada import (ROOT, TAU, UP, CORTEZA, PAJA, Pieza, VERDE, VERDE_CLARO, VERDE_OSC,
                             exportar, flor, fronda, hor, hx, material, mezcla, pasto, pinnada)


def hoja(p, base, angle, length, width, shade, lift=.07):
    fronda(p, base, angle, length, lift, width, VERDE_OSC, shade, VERDE_CLARO, filas=5, sierra=.18)


def tallo(p, positions, width, woody=False):
    tone = CORTEZA if woody else VERDE
    radii = np.linspace(width, width * .37, len(positions))
    p.tubo(positions, radii, 5 if woody else 3, [tone * .84] + [tone] * (len(positions) - 1),
           tapa=False, base=woody)


def campanilla():
    p = Pieza('campanilla_playa', 201)
    throat, rim = hx('a73967'), hx('ef9ac1')
    for i in range(4):
        a = TAU * i / 4 + p.r.uniform(-.35, .32)
        d = hor(a)
        origin = d * .04
        bend = d * p.r.uniform(.20, .31) + UP * .04
        tip = bend + d * .16 + UP * p.r.uniform(.08, .19)
        tallo(p, [origin, bend, tip], .014)
        for j in (-1, 1):
            hoja(p, bend, a + j * .95, .18, .061, hx('658741'))
            hoja(p, origin * .57 + bend * .43, a + j * 1.44, .14, .052, hx('54773d'))
        n = (UP * .85 + d * .69)
        n /= np.linalg.norm(n)
        u = hor(a + math.pi / 2)
        v = np.cross(n, u)
        vertices, colors, faces = [], [], []
        for r, h, col in ((.018, 0, throat), (.034, .06, hx('bd508a')), (.092, .108, rim)):
            for j in range(10):
                angle = TAU * j / 10
                f = .83 if j % 2 and h > .1 else 1
                vertices.append(tip + n * h + (u * math.cos(angle) + v * math.sin(angle)) * r * f)
                colors.append(col * (1 if j % 2 == 0 else .89))
        for row in range(2):
            for j in range(10):
                a0, a1 = row * 10 + j, row * 10 + (j + 1) % 10
                faces.append((a0, a1, a1 + 10, a0 + 10))
        p.add(vertices, faces, colors)
        p.add(vertices, [tuple(reversed(face)) for face in faces], np.asarray(colors) * .84)
    return p


def caracucha():
    p = Pieza('caracucha', 202)
    trunk = [UP * 0, np.array([.08, -.02, .26]), np.array([.01, .04, .53])]
    tallo(p, trunk, .094, woody=True)
    for i in range(5):
        a = i * TAU / 5 + .12
        base = trunk[1] if i % 2 else trunk[2]
        end = hor(a) * p.r.uniform(.32, .49) + UP * p.r.uniform(.62, .86)
        tallo(p, [base, base * .38 + end * .62 - UP * .09, end], .054, woody=True)
        for j in range(5):
            hoja(p, end, a + j * TAU / 5, p.r.uniform(.22, .31), .071, hx('65823b'), .065)
        for j in range(3):
            at = end + hor(a + j * 2.39) * .077 + UP * (.062 + .018 * j)
            tallo(p, [end, at], .009)
            flor(p, at, UP + hor(a) * .4, .069, hx('f4e9bc'), hx('eca83e'))
    return p


def lantana():
    p = Pieza('lantana', 203)
    palette = [hx('f5a139'), hx('ee6248'), hx('f0b83f')]
    for i in range(7):
        a = i * TAU / 7
        d = hor(a)
        mid = d * .19 + UP * .18
        tip = d * p.r.uniform(.30, .47) + UP * p.r.uniform(.34, .61)
        tallo(p, [d * .045, mid, tip], .016, woody=True)
        for j in (-1, 1):
            hoja(p, mid, a + j, .22, .064, hx('597a34'))
            hoja(p, tip - UP * .06, a + j * 1.1, .19, .057, hx('719143'), .035)
        for j in range(5):
            at = tip + hor(j * 2.39 + a) * .043 + UP * (.008 + .008 * j)
            flor(p, at, UP + hor(a) * .24, .026, palette[i % 3], hx('f7cd62'), petalos=4)
    return p


def dormidera():
    p = Pieza('dormidera', 204)
    light, base = hx('f5a0c5'), hx('ab437c')
    for i in range(5):
        a = i * TAU / 5 + .31
        d = hor(a)
        mid = d * .12 + UP * .11
        tip = d * p.r.uniform(.21, .33) + UP * p.r.uniform(.19, .30)
        tallo(p, [d * .02, mid, tip], .012)
        for side in (-1, 1):
            pinnada(p, mid, a + side * 1.05, .19, .065, .060, .015,
                    VERDE_OSC, VERDE, VERDE_CLARO, pares=5, filas_f=1)
        center = tip + UP * (.075 if i % 2 else .11)
        tallo(p, [tip, center], .006)
        p.bola(center, (.049, .049, .052), 2,
               lambda vertices, at: mezcla(base, light, np.clip(.5 + (vertices[:, 2] - at[2]) * 9, 0, 1)),
               ruido=.13, freq=7, seed=204 + i)
    return p


def boton():
    p = Pieza('boton_oro', 205)
    for i in range(6):
        a = i * TAU / 6
        d = hor(a)
        tip = d * p.r.uniform(.06, .24) + UP * p.r.uniform(.23, .45)
        mid = tip * .44
        tallo(p, [d * .018, mid, tip], .009)
        for j in (-1, 1):
            hoja(p, mid, a + j * .97, .17, .052, hx('6a8234'), .04)
        flor(p, tip, UP + d * .27, .058, hx('f2c43e'), hx('c88b25'), petalos=9)
    return p


def briznas_sabana():
    """Malla liviana que se instancia en el anillo de hierba del mundo."""
    p = Pieza('briznas_sabana', 207)
    green, sun = hx('638237'), hx('a6a353')
    for i in range(7):
        a = i * 2.40 + p.r.uniform(-.31, .31)
        d = hor(a)
        side = hor(a + math.pi / 2)
        height = p.r.uniform(.23, .45)
        bend = p.r.uniform(.12, .24)
        start = d * p.r.uniform(.016, .09) - UP * .023
        joints = [start, start + d * bend * .22 + UP * height * .46,
                  start + d * bend * .58 + UP * height * .83, start + d * bend + UP * height]
        width = p.r.uniform(.022, .035)
        top = mezcla(green, sun, p.r.uniform(.09, .83))
        p.tira(joints, [side, side + UP * .10, side + UP * .18, side],
               [width * .68, width, width * .42, 0], [green * .67, green, top, top * 1.13], doble=False)
    return p


def main():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.context.preferences.filepaths.save_version = 0
    mats = material('flora_laminas:vertice')
    plants = [campanilla(), caracucha(), lantana(), dormidera(), boton(), briznas_sabana(),
              pasto('paja_colorada', 206, 14, .87, .48, hx('713725'), hx('ba6840'),
                    ancho=.020, panicula=PAJA)]
    objects = [plant.objeto(mats) for plant in plants]
    exportar('flora_laminas', objects)
    bpy.ops.wm.save_as_mainfile(filepath=str(ROOT / 'arte/blender/flora_laminas.blend'), compress=True)
    bounds = {}
    for obj in objects:
        vertices = np.array([vert.co[:] for vert in obj.data.vertices])
        dims = vertices.max(0) - vertices.min(0)
        bounds[obj.name] = dict(zip(('w', 'd', 'h'), map(lambda d: round(float(d), 2), dims)))
    out = ROOT / 'work/codex-cdxflora01'
    out.mkdir(exist_ok=True)
    (out / 'huellas.json').write_text(json.dumps(bounds, indent=2))


if __name__ == '__main__':
    main()
