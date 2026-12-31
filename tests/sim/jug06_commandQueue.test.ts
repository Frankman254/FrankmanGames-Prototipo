// JUG-06 y CLA-COLA: cola de hechizos. Creador (2026-12-31): «debes meter el enfriamiento global de 0.1 seg o
// inclusive poner en cola los hechizos lanzados ya que algunos tineen animaciones». Lo pulsado mientras otro se
// prepara, o durante el enfriamiento global, sale después y en orden (antes se guardaba uno solo y solo al final).
import { describe, it, expect } from 'vitest';
import { loadGameData } from '../../src/data';
import { Character } from '../../src/rpg/character';
import { Rng } from '../../src/core/rng';
import { World } from '../../src/sim/world';
import { buildPresetSave, loadBestPresets, type PresetWorld } from '../../src/dev/presets';
import type { GameEvent } from '../../src/sim/events';

const DT = 1 / 60;
const places = { zones: { get: () => undefined }, stones: ['raspadura'], home: 'raspadura', dungeons: {}, width: 0, depth: 0 } as unknown as PresetWorld;
const aim = (x: number, y: number, targetId: number | null = null) => ({ point: { x, y }, targetId });

function run(w: World, seconds: number): GameEvent[] {
    for (let i = 0; i < Math.round(seconds / DT); i++) w.tick(DT);
    return w.drainEvents();
}

function arena(): World {
    const data = loadGameData();
    const character = Character.create(data.rpg, 'storm_weaver', 'Prueba', new Rng(1));
    const w = new World(data, { encounter: false, character });
    w.player.pos = { x: 10, y: 10 };
    w.player.prevPos = { x: 10, y: 10 };
    return w;
}

const casts = (ev: GameEvent[]): string[] =>
    ev.filter((x): x is Extract<GameEvent, { type: 'cast' }> => x.type === 'cast').map((x) => x.ability);

/** Arena con un hechizo de preparación larga en marcha y todos los demás aprendidos. */
function preparing() {
    const data = loadGameData();
    const [preset] = loadBestPresets().presets.filter((p) => p.classId === 'storm_weaver' && p.level === 200);
    const character = Character.fromSave(data.rpg, buildPresetSave(data.rpg, preset!, places), new Rng(1));
    const w = new World(data, { encounter: false, character });
    w.player.pos = { x: 10, y: 10 };
    w.player.prevPos = { x: 10, y: 10 };
    const e = w.spawnEnemy('melee', { x: 15, y: 10 }, 200);
    e.health = 1e9;
    e.state = 'stagger';
    e.stateTime = -1e9;
    for (const id of ['light_bandage', 'glacial_lance', 'frost_nova', 'voltaic_arc', 'clay_spire'])
        if (w.character.spellbook.rank(id) === 0) expect(w.character.learnSpell(id).ok, id).toBe(true);
    w.player.resource = w.player.maxResource;
    const press = (id: string, x = 15) => w.commandCast(id, aim(x, 10, e.id));
    expect(press('light_bandage')).toBeNull();
    expect(w.player.casting?.ability).toBe('light_bandage');
    w.drainEvents();
    return { w, e, press };
}

describe('JUG-06 / CLA-COLA: cola de hechizos', () => {
    it('lo pulsado mientras otro se prepara se guarda y sale después, en el orden pulsado', () => {
        const { w, press } = preparing();
        expect([press('voltaic_arc'), press('spark'), press('clay_spire')]).toEqual(['queued', 'queued', 'queued']);
        expect(casts(run(w, 5))).toEqual(['light_bandage', 'voltaic_arc', 'spark', 'clay_spire']);
    });

    it('durante el enfriamiento global también se guarda, desde el primer momento', () => {
        const { w, press } = preparing();
        w.player.casting = null;
        expect(press('spark')).toBeNull();
        expect(w.player.gcd).toBeCloseTo(0.1);
        expect(press('voltaic_arc')).toBe('queued');
        expect(casts(run(w, 0.8))).toEqual(['spark', 'voltaic_arc']);
    });

    it('caben tres: con la cola llena, la última pulsación sustituye a la última guardada', () => {
        const { w, press } = preparing();
        expect(w.data.player.commandQueueSize).toBe(3);
        for (const id of ['spark', 'voltaic_arc', 'clay_spire', 'frost_nova']) expect(press(id), id).toBe('queued');
        expect(casts(run(w, 5))).toEqual(['light_bandage', 'spark', 'voltaic_arc', 'frost_nova']);
    });

    it('volver a pulsar uno guardado no lo repite: solo cambia adónde va', () => {
        const { w, press } = preparing();
        press('spark');
        press('voltaic_arc');
        press('spark', 17);
        const slot = (w as any).slots[0];
        expect(slot.castQueue.map((q: { spellId: string }) => q.spellId)).toEqual(['spark', 'voltaic_arc']);
        expect(slot.castQueue[0].aim.point.x).toBe(17);
        expect(casts(run(w, 5)).filter((id) => id === 'spark')).toHaveLength(1);
    });

    it('el que está en enfriamiento largo, o no se puede pagar, no se guarda', () => {
        const { w, press } = preparing();
        w.player.cooldowns['frost_nova'] = 30;
        expect(press('frost_nova')).toBe('cooldown');
        w.player.resource = 0;
        expect(press('spark')).toBe('resource');
    });

    it('la barra señala los guardados', () => {
        const { w, press } = preparing();
        w.character.spellbook.hotbar[0] = 'spark';
        w.character.spellbook.hotbar[1] = 'voltaic_arc';
        press('spark');
        expect(w.hotbarState().slice(0, 2).map((s) => s.queued)).toEqual([true, false]);
        run(w, 5);
        expect(w.hotbarState()[0]!.queued).toBe(false);
    });

    it('con la cola se puede apuntar el siguiente mientras se prepara otro', () => {
        const { w } = preparing();
        expect(w.precheckCast(w.spell('spark'))).toBeNull();
    });

    it('un aturdimiento vacía la cola: no salen hechizos viejos al recuperarse', () => {
        const { w, press } = preparing();
        press('voltaic_arc');
        w.character.statuses.apply(w.data.rpg.statuses['stunned']!, { source: 'x' });
        expect(casts(run(w, 6))).toEqual([]);
    });

    it('no encola si el bloqueo es otro', () => {
        const w = arena();
        const e = w.spawnEnemy('melee', { x: 15, y: 10 });
        w.player.resource = 0;
        expect(w.commandCast('spark', aim(15, 10, e.id))).toBe('resource');
    });

    it('emite castBlocked con reason queued al encolar', () => {
        const { w, press } = preparing();
        press('spark');
        const blocked = w
            .drainEvents()
            .filter((x): x is Extract<GameEvent, { type: 'castBlocked' }> => x.type === 'castBlocked' && x.reason === 'queued');
        expect(blocked.map((b) => b.ability)).toEqual(['spark']);
    });

    it('con ventana en 0, no encola nada', () => {
        const { w, press } = preparing();
        w.data.player.commandQueueWindow = 0;
        expect(press('spark')).toBe('busy');
    });

    it('machacar la tecla no pierde lanzamientos: sale uno por cada espera', () => {
        const w = arena();
        const e = w.spawnEnemy('melee', { x: 15, y: 10 });
        e.health = 1e6;
        const spark = w.spell('spark');
        let lanzados = 0;
        const segundos = 6;
        const paso = 0.1;
        for (let t = 0; t < segundos; t += paso) {
            w.player.resource = w.player.maxResource;
            w.commandCast('spark', aim(15, 10, e.id));
            lanzados += casts(run(w, paso)).length;
        }
        // Uno por cada enfriamiento de Chispa, con una tolerancia de un tick por lanzamiento.
        expect(lanzados).toBeGreaterThanOrEqual(Math.floor(segundos / (spark.cooldown + DT)) - 1);
        // Y el enfriamiento global de 0,1 s no la convierte en una ametralladora.
        expect(lanzados).toBeLessThanOrEqual(Math.ceil(segundos / (spark.cooldown * 0.9)));
    });
});
