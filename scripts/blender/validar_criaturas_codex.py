"""Valida las criaturas rehechas por Codex (CDX-VIEJO-07…12, CDX-NAV-03, CDX-ENE-02, CDX-JEFE-01 y CDX-ARENA-01). Uso: python3 scripts/blender/validar_criaturas_codex.py

Comprueba lo que el juego da por hecho: los clips que nombra `data/assets.json`, pesos normalizados,
menos de 10.000 triángulos, texturas de 1024 px como mucho y, en las mascotas, seis aspectos por malla.
"""
import json
import struct
import sys
from pathlib import Path

RAIZ = Path(__file__).resolve().parents[2]
PLANTILLAS = [
    'sato_cimarron', 'sato_aullador', 'sato_jefe', 'trampero', 'curandero', 'diablico_sucio', 'gallote_pelon',
    'gallote_rey', 'talingo', 'maton_tulivieja', 'sacristan', 'zorro_skins', 'lobo_skins', 'cripta_rata',
    'cripta_rata_cueva', 'cripta_rata_huaca', 'cripta_guardian', 'cripta_guardian_cueva', 'cripta_guardian_huaca',
    'cripta_bruto', 'cripta_bruto_cueva', 'cripta_bruto_huaca',
    'juguete_ovejita', 'juguete_soldadito', 'juguete_sapito', 'juguete_rey',
    'pascua_ratero', 'pascua_tamborero', 'pascua_vejiga', 'pascua_mayor',
    'frio_zorro', 'frio_tigrillo', 'frio_soplon', 'frio_guardian',
    # CDX-ENE-02 (las versiones de validar_cangrejo, _fauna_perlas, _fauna_baru y _espantos_ancon son las viejas).
    'cangrejo', 'calamar', 'ostra', 'mono_titi', 'jaguar_anciano',
    # CDX-JEFE-01.
    'perlas_shark', 'fortuna_titan', 'bocas_captain', 'boquete_foreman', 'ancon_driver',
]
# Bocas de mazmorra de la isla de Navidad (CDX-NAV-03): piezas quietas, sin huesos.
PORTALES = ['portal_nacimiento', 'portal_pascua', 'portal_hielo']
# Piezas de las salas de jefe (CDX-ARENA-01): quietas; el agua es una lámina con textura.
ARENAS = ['arena_costillar_perlas', 'arena_compuerta_fortuna', 'arena_proa_bocas', 'arena_beneficio_boquete',
          'arena_frente_diablo_rojo', 'arena_agua_perlas',
          'arena_roca_chame', 'arena_retablo_espeja', 'arena_altar_baru', 'arena_nido_darien']


def leer(doc, raw, i):
    a = doc['accessors'][i]
    v = doc['bufferViews'][a['bufferView']]
    letra, ancho, tope = {5121: ('B', 1, 255), 5123: ('H', 2, 65535), 5126: ('f', 4, 1)}[a['componentType']]
    n = {'VEC3': 3, 'VEC4': 4}[a['type']]
    ini = v.get('byteOffset', 0) + a.get('byteOffset', 0)
    paso = v.get('byteStride') or ancho * n
    return [[x / tope for x in struct.unpack_from(f'<{n}{letra}', raw, ini + paso * k)] for k in range(a['count'])]


def lado(png):
    if png[:8] == b'\x89PNG\r\n\x1a\n':
        return max(struct.unpack_from('>II', png, 16))
    i = 2
    while i < len(png):
        marca, largo = png[i + 1], struct.unpack_from('>H', png, i + 2)[0]
        if 0xC0 <= marca <= 0xCF and marca not in (0xC4, 0xC8, 0xCC):
            return max(struct.unpack_from('>HH', png, i + 5))
        i += 2 + largo
    return 0


def validar(plantilla):
    datos = (RAIZ / plantilla['file']).read_bytes()
    largo = struct.unpack_from('<I', datos, 12)[0]
    doc = json.loads(datos[20:20 + largo])
    raw = datos[28 + largo:]
    fallos = []
    clips = {a['name'] for a in doc['animations']}
    faltan = set(plantilla['clips'].values()) - clips
    if faltan:
        fallos.append(f'faltan clips {sorted(faltan)}')
    prims = [p for m in doc['meshes'] for p in m['primitives']]
    tri = sum(doc['accessors'][p['indices']]['count'] // 3 for p in prims)
    if tri >= 10000:
        fallos.append(f'{tri} triángulos')
    for p in prims:
        if any(abs(sum(w) - 1) > 0.01 for w in leer(doc, raw, p['attributes']['WEIGHTS_0'])):
            fallos.append('pesos sin normalizar')
            break
    for im in doc.get('images', []):
        v = doc['bufferViews'][im['bufferView']]
        ini = v.get('byteOffset', 0)
        if lado(raw[ini:ini + v['byteLength']]) > 1024:
            fallos.append('textura mayor de 1024')
    if plantilla['file'].endswith('_skins.glb'):
        n = len(doc['extensions']['KHR_materials_variants']['variants'])
        if n != 6 or any(len(p['extensions']['KHR_materials_variants']['mappings']) != 6 for p in prims):
            fallos.append('se esperaban seis aspectos en cada malla')
    return tri, fallos


def main():
    plantillas = json.loads((RAIZ / 'data' / 'assets.json').read_text())['templates']
    mal = 0
    for nombre in PLANTILLAS:
        tri, fallos = validar(plantillas[nombre])
        mal += bool(fallos)
        print(f'{nombre}: {tri} triángulos', '; '.join(fallos) or 'bien')
    for nombre in PORTALES:
        datos = (RAIZ / 'assets/models' / f'{nombre}.glb').read_bytes()
        doc = json.loads(datos[20:20 + struct.unpack_from('<I', datos, 12)[0]])
        tri = sum(doc['accessors'][p['indices']]['count'] // 3 for m in doc['meshes'] for p in m['primitives'])
        alto = max(doc['accessors'][p['attributes']['POSITION']]['max'][1] for m in doc['meshes'] for p in m['primitives'])
        fallo = tri >= 10000 or not 4 < alto < 6 or bool(doc.get('images'))
        mal += fallo
        print(f'{nombre}: {tri} triángulos, {alto:.2f} m', 'mal' if fallo else 'bien')
    zonas = json.loads((RAIZ / 'data/dungeon.json').read_text())['deep']['tiers']
    huella = {p['model']: p.get('size') for z in zonas for p in z.get('arena', {}).get('scenery', [])}
    for nombre in ARENAS:
        datos = (RAIZ / 'assets/models' / f'{nombre}.glb').read_bytes()
        doc = json.loads(datos[20:20 + struct.unpack_from('<I', datos, 12)[0]])
        prims = [p for m in doc['meshes'] for p in m['primitives']]
        tri = sum(doc['accessors'][p['indices']]['count'] // 3 for p in prims)
        cajas = [doc['accessors'][p['attributes']['POSITION']] for p in prims]
        ancho, fondo = (max(c['max'][k] for c in cajas) - min(c['min'][k] for c in cajas) for k in (0, 2))
        talla = huella.get(nombre)
        fallo = nombre not in huella or tri >= 10000 or bool(talla and (abs(ancho - talla[0]) > 0.1 or abs(fondo - talla[1]) > 0.1))
        mal += fallo
        print(f'{nombre}: {tri} triángulos, {ancho:.2f}x{fondo:.2f} m', 'mal' if fallo else 'bien')
    sys.exit(1 if mal else 0)


main()
