"""Quita triángulos de unos materiales de un GLB sin tocar huesos, pesos ni animaciones.

Uso: python3 scripts/blender/aligerar_glb.py modelo.glb material[,material…] triángulos_que_sobran
Junta cada vez la arista que menos cambia la forma (error cuadrático) y sólo reescribe índices: los vértices
que quedan son los de Codex. Usos, sobre la segunda versión de Codex:
  bocas_captain.glb marfil_humedo,marfil_fractura,concha_ocre,abisal,caliza 2370
  boquete_foreman.glb cafe,raiz_nueva,mimbre_oscuro,mimbre,raiz,musgo 3700
  ancon_driver.glb goma,cromo,acero_oscuro 1040
"""
import heapq
import json
import struct
import sys


def resta(a, b): return (a[0] - b[0], a[1] - b[1], a[2] - b[2])
def cruz(a, b): return (a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0])
def punto(a, b): return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]


def aligerar(pos, nor, tris, sobran):
    """Devuelve los triángulos (ternas de vértices) después de juntar aristas."""
    sitio = {}
    de = [sitio.setdefault(tuple(round(c, 5) for c in p), len(sitio)) for p in pos]
    lugar = list(sitio)
    copias = [[] for _ in lugar]
    for v, s in enumerate(de):
        copias[s].append(v)
    caras = {i: list(t) for i, t in enumerate(tris)}
    en = [set() for _ in lugar]
    q = [[0.0] * 10 for _ in lugar]
    for i, t in caras.items():
        a, b, c = (lugar[de[v]] for v in t)
        n = cruz(resta(b, a), resta(c, a))
        largo = punto(n, n) ** 0.5
        if largo > 0:
            x, y, z = (k / largo for k in n)
            d = -punto((x, y, z), a)
            plano = [x * x, x * y, x * z, x * d, y * y, y * z, y * d, z * z, z * d, d * d]
            for v in t:
                q[de[v]] = [m + k * largo for m, k in zip(q[de[v]], plano)]
        for v in t:
            en[de[v]].add(i)
    vez = [0] * len(lugar)

    def coste(a, b):
        x, y, z = lugar[b]
        m = [i + j for i, j in zip(q[a], q[b])]
        e = m[0]*x*x + 2*m[1]*x*y + 2*m[2]*x*z + 2*m[3]*x + m[4]*y*y + 2*m[5]*y*z + 2*m[6]*y + m[7]*z*z + 2*m[8]*z + m[9]
        r = resta(lugar[a], lugar[b])
        return max(e, 0) + 1e-7 * punto(r, r)

    cola = []

    def meter(a):
        for o in {de[v] for i in en[a] for v in caras[i]} - {a}:
            heapq.heappush(cola, (coste(a, o), a, o, vez[a], vez[o]))
            heapq.heappush(cola, (coste(o, a), o, a, vez[o], vez[a]))

    for s in range(len(lugar)):
        meter(s)
    meta = len(caras) - sobran
    while len(caras) > meta and cola:
        _, a, b, va, vb = heapq.heappop(cola)
        if vez[a] != va or vez[b] != vb or not en[a]:
            continue
        # Ninguna cara que quede puede darse la vuelta ni aplastarse.
        mal = False
        for i in en[a] - en[b]:
            p = [lugar[de[v]] for v in caras[i]]
            r = [lugar[b] if de[v] == a else lugar[de[v]] for v in caras[i]]
            n, m = cruz(resta(p[1], p[0]), resta(p[2], p[0])), cruz(resta(r[1], r[0]), resta(r[2], r[0]))
            if punto(n, m) < 0.3 * (punto(n, n) * punto(m, m)) ** 0.5 or punto(m, m) == 0:
                mal = True
                break
        if mal:
            continue
        for i in en[a] & en[b]:
            for v in caras.pop(i):
                en[de[v]].discard(i)
        for i in list(en[a]):
            caras[i] = [max(copias[b], key=lambda k: punto(nor[k], nor[v])) if de[v] == a else v for v in caras[i]]
            en[b].add(i)
        en[a] = set()
        q[b] = [i + j for i, j in zip(q[a], q[b])]
        vez[a] += 1
        vez[b] += 1
        meter(b)
    return list(caras.values())


def main():
    ruta, nombres, sobran = sys.argv[1], sys.argv[2].split(','), int(sys.argv[3])
    datos = open(ruta, 'rb').read()
    n = struct.unpack_from('<I', datos, 12)[0]
    doc = json.loads(datos[20:20 + n])
    raw = bytearray(datos[28 + n:])

    def leer(i, letra, k):
        a = doc['accessors'][i]
        v = doc['bufferViews'][a['bufferView']]
        ini, t = v.get('byteOffset', 0) + a.get('byteOffset', 0), struct.calcsize(letra) * k
        paso = v.get('byteStride') or t
        return ini, [struct.unpack_from(f'<{k}{letra}', raw, ini + paso * j) for j in range(a['count'])]

    prims = [p for m in doc['meshes'] for p in m['primitives'] if doc['materials'][p['material']]['name'] in nombres]
    total = sum(doc['accessors'][p['indices']]['count'] // 3 for p in prims)
    for p in prims:
        a = doc['accessors'][p['indices']]
        letra = {5121: 'B', 5123: 'H', 5125: 'I'}[a['componentType']]
        ini, plano = leer(p['indices'], letra, 1)
        idx = [x[0] for x in plano]
        tris = [idx[i:i + 3] for i in range(0, len(idx), 3)]
        _, pos = leer(p['attributes']['POSITION'], 'f', 3)
        _, nor = leer(p['attributes']['NORMAL'], 'f', 3)
        quedan = aligerar(pos, nor, tris, round(sobran * len(tris) / total))
        struct.pack_into(f'<{len(quedan) * 3}{letra}', raw, ini, *[v for t in quedan for v in t])
        a['count'] = len(quedan) * 3
        a.pop('min', None)
        a.pop('max', None)
        print(doc['materials'][p['material']]['name'], len(tris), '->', len(quedan))
    j = json.dumps(doc, separators=(',', ':'), ensure_ascii=False).encode()
    j += b' ' * (-len(j) % 4)
    with open(ruta, 'wb') as f:
        f.write(struct.pack('<4sII', b'glTF', 2, 28 + len(j) + len(raw)) + struct.pack('<I4s', len(j), b'JSON') + j)
        f.write(struct.pack('<I4s', len(raw), b'BIN\0') + raw)


main()
