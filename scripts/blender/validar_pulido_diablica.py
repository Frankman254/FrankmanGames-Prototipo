"""Valida el pulido, la careta opcional y las medidas de la Diablica Espeja."""

import argparse
import json

from validar_ajuste_diablica_espeja import KEYS, gear, names, verify
from validar_muelle_iguanera import ROOT, read
from validar_personajes_pulidos import rows

OUT = ROOT/'work/codex-cdxpj11'
PREFIX = 'obj_diablica_espeja_'


def validate(path):
    motion = json.loads((path/'movimiento.json').read_text())
    fits = json.loads((path/'ajuste.json').read_text())
    for key in KEYS:
        verify(path,key)
        female = key.endswith('_f')
        before_dir = ROOT/'assets/models/heroes_m' if female else ROOT/'work/codex-cdxpj10/heroes_h'
        before, _ = read(before_dir/f'{key}.glb')
        body, _ = read(path/('heroes_m' if female else 'heroes_h')/f'{key}.glb')
        pieces, payload = read(path/f'{key}-piezas.glb')
        masked, mask_payload = read(path/'con-careta'/f'{key}-piezas.glb')
        assert names(before) == names(body) and names(body) <= names(pieces), key
        assert names(masked) == names(pieces) and gear(masked) == gear(pieces), key
        assert before['animations'] == body['animations'], f'{key}: clips del cuerpo'
        skin = next(mat for mat in body['materials'] if mat['name'].endswith('_skin:skin'))
        assert list(fits[key]['piel_lineal']) == skin['pbrMetallicRoughness']['baseColorFactor'], key
        if female:
            assert fits[key]['hombros']['holgura_max_mm'] <= 10, key
        node = next(n for n in pieces['nodes'] if n['name']==PREFIX+'waist')
        joint_names = [pieces['nodes'][idx]['name'] for idx in pieces['skins'][node['skin']]['joints']]
        for primitive in pieces['meshes'][node['mesh']]['primitives']:
            attrs = primitive['attributes']
            for joints, weights in zip(rows(pieces,payload,attrs['JOINTS_0']),
                                       rows(pieces,payload,attrs['WEIGHTS_0'])):
                assert all(joint_names[j] == 'hips' or joint_names[j].startswith(('de_alza_','de_falda_'))
                           for j, w in zip(joints,weights) if w > .0001), key
        mask = next(n for n in masked['nodes'] if n['name']==PREFIX+'head__careta')
        mask_bones = [masked['nodes'][idx]['name'] for idx in masked['skins'][mask['skin']]['joints']]
        for primitive in masked['meshes'][mask['mesh']]['primitives']:
            attrs = primitive['attributes']
            for joints, weights in zip(rows(masked,mask_payload,attrs['JOINTS_0']),
                                       rows(masked,mask_payload,attrs['WEIGHTS_0'])):
                assert all(mask_bones[j] == 'head' for j, w in zip(joints,weights) if w > .0001), key
        span = motion['diametro_reposo'][key]
        assert all(.90 <= width <= 1.00 for width in span), (key,span)
        for clip, poses in motion['poses'][key].items():
            assert len(poses) == 25, (key,clip)
            assert max(pose['diferencia'] for pose in poses) < .04, (key,clip)
        worst = max(pose['diferencia'] for clip in motion['poses'][key].values() for pose in clip)
        print(f'{key}: bajo {min(span):.3f}–{max(span):.3f} m; mayor diferencia {worst*100:.2f} %')


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--destino',type=type(OUT),default=OUT)
    validate(parser.parse_args().destino)
