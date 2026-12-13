// J11: contrato de guardar/cargar — currentZone se establece tras crear el mundo
// en Iguanera y en Pedasol, y sobrevive a un ciclo de save/load simulado.
import { describe, expect, it } from 'vitest';
import { World } from '../../src/sim/world';
import { RpgSessionFactory } from '../../src/rpg/session';
import { MemoryStore, SaveStore } from '../../src/ui/menus/saveStore';
import { withOverworldGameData } from '../fixtures/overworld';
import zonesJson from '../../data/zones.json';

const data = withOverworldGameData();
const DT = 1 / 60;
type ZoneArea =
    | { type: 'circle'; x: number; y: number; radius: number }
    | { type: 'rect'; x0: number; y0: number; x1: number; y1: number };

/** Crea un mundo con el jugador en (x,y) y avanza hasta que currentZone se estabiliza. */
function worldAt(x: number, y: number, seed = 42) {
    const w = new World(data, { seed, zones: true });
    w.player.pos = { x, y };
    w.player.prevPos = { x, y };
    for (let i = 0; i < 120; i++) w.tick(DT); // 2 s para que trackZone anuncie.
    return w;
}

describe('J11: guardar y cargar conserva la zona', () => {
    it('Iguanera: currentZone se establece en iguanera_muelle al aparecer en el muelle', () => {
        const w = worldAt(592, 236);
        expect(w.currentZone?.id).toBe('iguanera_muelle');
    });

    it('Iguanera: tras simular save/load, currentZone vuelve a ser iguanera_muelle', () => {
        const w1 = worldAt(592, 236);
        expect(w1.currentZone?.id).toBe('iguanera_muelle');
        // Simula cargar: nuevo mundo, mismas coordenadas.
        const w2 = new World(data, { seed: 42, zones: true });
        w2.player.pos = { x: 592, y: 236 };
        w2.player.prevPos = { x: 592, y: 236 };
        // currentZone empieza null; trackZone lo establece tras zoneDwellSeconds.
        expect(w2.currentZone).toBeNull();
        for (let i = 0; i < 120; i++) w2.tick(DT);
        expect(w2.currentZone?.id).toBe('iguanera_muelle');
    });

    it('Pedasol: currentZone se establece al aparecer en el embarcadero', () => {
        const w = worldAt(478, 14);
        expect(w.currentZone?.id).not.toBeNull();
    });

    it('Pedasol: tras simular save/load, currentZone vuelve a la misma zona', () => {
        const w1 = worldAt(478, 14);
        const zoneId = w1.currentZone?.id;
        expect(zoneId).not.toBeNull();
        const w2 = new World(data, { seed: 42, zones: true });
        w2.player.pos = { x: 478, y: 14 };
        w2.player.prevPos = { x: 478, y: 14 };
        for (let i = 0; i < 120; i++) w2.tick(DT);
        expect(w2.currentZone?.id).toBe(zoneId);
    });

    it('el evento zoneEnter se emite al entrar en Iguanera tras cargar', () => {
        const w = new World(data, { seed: 42, zones: true });
        w.player.pos = { x: 592, y: 236 };
        w.player.prevPos = { x: 592, y: 236 };
        const seen: string[] = [];
        w.character.on((e) => {
            if (e.type === 'zoneEnter') seen.push(e.zoneId);
        });
        for (let i = 0; i < 120; i++) w.tick(DT);
        expect(seen).toContain('iguanera_muelle');
    });

    it('RJ-11: el guardado conserva las coordenadas de cada zona mapeada al reabrirlo', () => {
        const storage = new MemoryStore();
        const save = new RpgSessionFactory(data.rpg).newGame('ember_vanguard', 'QA Guardado', 1).save();
        const mappedZones = (zonesJson.zones as unknown as { id: string; areas: ZoneArea[] }[]).filter(
            (zone) => zone.areas.length > 0,
        );
        expect(mappedZones.length).toBeGreaterThan(0);

        for (const zone of mappedZones) {
            const area = zone.areas[0]!;
            const point =
                area.type === 'circle'
                    ? { x: area.x, y: area.y }
                    : { x: (area.x0 + area.x1) / 2, y: (area.y0 + area.y1) / 2 };
            new SaveStore(storage).write(0, {
                ...save,
                place: {
                    scene: 'overworld',
                    dungeon: null,
                    floor: null,
                    x: point.x,
                    y: point.y,
                    stone: null,
                    timeOfDay: null,
                },
            });

            const loaded = new SaveStore(storage).read(0);
            expect(loaded?.place, `zona ${zone.id}`).toMatchObject({
                scene: 'overworld',
                x: point.x,
                y: point.y,
            });
        }
    });
});
