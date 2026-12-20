import { describe, expect, it } from 'vitest';
import { stackTops } from '../../src/ui/menus/topStack';

describe('Q04: una sola cola arriba en el centro', () => {
    it('cada visible empieza debajo del anterior, sin solapes', () => {
        const items = [
            { visible: true, pinned: false, height: 26 },
            { visible: true, pinned: false, height: 52 },
            { visible: true, pinned: false, height: 30 },
        ];
        const tops = stackTops(items, 10, 6) as number[];
        expect(tops).toEqual([10, 42, 100]);
        for (let i = 1; i < tops.length; i++)
            expect(tops[i]!).toBeGreaterThanOrEqual(tops[i - 1]! + items[i - 1]!.height);
    });

    it('los ocultos y los movidos a mano no ocupan sitio ni se recolocan', () => {
        const tops = stackTops(
            [
                { visible: true, pinned: false, height: 20 },
                { visible: false, pinned: false, height: 400 },
                { visible: true, pinned: true, height: 400 },
                { visible: true, pinned: false, height: 10 },
            ],
            10,
            6,
        );
        expect(tops).toEqual([10, null, null, 36]);
    });

    it('MAPA-RUTA-02: lo que coloca la cola se aparta de la barra de zona fijada por el perfil', () => {
        const barra = { visible: true, pinned: true, height: 21, box: { left: 689, right: 1232, top: 6 } };
        const aviso = { visible: true, pinned: false, height: 94, box: { left: 732, right: 1188, top: 10 } };
        const toast = { visible: true, pinned: false, height: 28, box: { left: 900, right: 1020, top: 10 } };
        expect(stackTops([barra, aviso, toast], 10, 6)).toEqual([null, 33, 133]);
        // Con la barra de combate justo debajo, pasa también de ella.
        const combate = { visible: true, pinned: true, height: 40, box: { left: 800, right: 1100, top: 34 } };
        expect(stackTops([barra, combate, aviso], 10, 6)).toEqual([null, null, 80]);
        // Las medidas de pantalla llegan como `DOMRect`: son del prototipo y copiarlas con `...` las pierde.
        const rect = Object.create({ left: 689, right: 1232, top: 6 }) as { left: number; right: number; top: number };
        expect(stackTops([{ ...barra, box: rect }, aviso], 10, 6)).toEqual([null, 33]);
        // Movida a un lado o abajo, no aparta a nadie.
        expect(stackTops([{ ...barra, box: { left: 0, right: 543, top: 6 } }, aviso], 10, 6)).toEqual([null, 10]);
        expect(stackTops([{ ...barra, box: { ...barra.box, top: 900 } }, aviso], 10, 6)).toEqual([null, 10]);
    });
});
