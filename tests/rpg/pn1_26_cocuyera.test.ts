// PN1-26: cadena de la Cocuyera (zona de luciérnagas). Tres misiones de Chelo Pimentel y Doña Cleta:
// echar a los duendes ladrones, ir a la charca de noche y llegar al fondo de la Cueva de los Cocuyos.
// La última da el frasco del hada (PN1-02). Nombres, textos y cifras: PROPUESTA.
import { describe, expect, it } from 'vitest';
import { loadGameData } from '../../src/data';
import { Character } from '../../src/rpg/character';
import type { RpgContent } from '../../src/rpg/content';
import { GameSession } from '../../src/rpg/session';
import { ZoneMap } from '../../src/sim/zones';
import { Rng } from '../../src/core/rng';

const data = loadGameData();
const rpg: RpgContent = data.rpg;
const CHAIN = ['q_coc_luces', 'q_coc_noche', 'q_coc_cerro'];

function hero(level = 4): { s: GameSession; h: Character } {
    const rng = new Rng(26);
    const h = Character.create(rpg, 'storm_weaver', 'Prueba', rng);
    while (h.level < level) h.gainXp(h.xpToNext - h.xp);
    return { s: new GameSession(rpg, h, rng), h };
}

const done = (s: GameSession, id: string): boolean[] => s.questLog.view(id)!.objectives.map((o) => o.done);

describe('PN1-26 · cadena de la Cocuyera', () => {
    it('las tres misiones son de la Cocuyera y sus dos PNJ esperan en la Fonda, encadenadas y desde el nivel 4', () => {
        const zones = new ZoneMap(data.zones);
        for (const id of ['guia_coc_sab', 'cleta_coc_sab'])
            // Provisional (coordinador, 2026-12-19): en la Fonda del camino hasta que exista el campamento seguro.
            expect(zones.zoneAt(rpg.npcs[id]!.position)?.id, id).toBe('fonda_sabanas');
        expect(CHAIN.map((id) => rpg.quests[id]!.requires)).toEqual([[], ['q_coc_luces'], ['q_coc_noche']]);
        for (const id of CHAIN) {
            const q = rpg.quests[id]!;
            expect(q.zone, id).toBe('sabanas_cocuyera');
            expect(q.minLevel, id).toBe(4);
            expect(q.chain, id).toBe('La Cocuyera');
        }
        expect(rpg.quests['q_coc_cerro']!.rewards.items).toEqual([{ itemId: 'fairy_jar', quantity: 1 }]);
    });

    it('un nivel 3 no puede empezarla', () => {
        const { s } = hero(3);
        expect(s.questLog.accept('q_coc_luces').ok).toBe(false);
    });

    it('se juega entera: la charca solo cuenta de noche, la cueva solo en su fondo, y el frasco da el hada', () => {
        const { s, h } = hero(4);
        const log = s.questLog;

        expect(log.accept('q_coc_luces').ok).toBe(true);
        // REB-16: duendes de verdad (ladrones y tirapiedras); un sato no cuenta.
        for (let i = 0; i < 4; i++) log.signal({ type: 'kill', archetype: 'duende_ladron' });
        log.signal({ type: 'kill', archetype: 'duende_tirapiedras' });
        log.signal({ type: 'kill', archetype: 'melee' });
        expect(done(s, 'q_coc_luces')).toEqual([false]);
        log.signal({ type: 'kill', archetype: 'duende_ladron' });
        expect(log.turnIn('q_coc_luces', 'guia_coc_sab').ok).toBe(true);

        expect(log.accept('q_coc_noche').ok).toBe(true);
        log.signal({ type: 'position', x: 241, y: 28, night: false });
        log.signal({ type: 'talk', npcId: 'cleta_coc_sab' });
        expect(done(s, 'q_coc_noche')).toEqual([false, false]);
        log.signal({ type: 'position', x: 241, y: 28, night: true });
        log.signal({ type: 'talk', npcId: 'cleta_coc_sab' });
        expect(done(s, 'q_coc_noche')).toEqual([true, true]);
        expect(log.turnIn('q_coc_noche', 'cleta_coc_sab').ok).toBe(true);

        expect(log.accept('q_coc_cerro').ok).toBe(true);
        s.dungeonFloor('crypt', 9, true);
        s.dungeonFloor('cueva_cocuyos', 0, false);
        s.dungeonFloor('cueva_cocuyos', 1, false);
        expect(done(s, 'q_coc_cerro')).toEqual([false, false]);
        s.dungeonFloor('cueva_cocuyos', 2, true);
        log.signal({ type: 'talk', npcId: 'cleta_coc_sab' });
        expect(done(s, 'q_coc_cerro')).toEqual([true, true]);

        expect(h.inventory.count('fairy_jar')).toBe(0);
        expect(log.turnIn('q_coc_cerro', 'cleta_coc_sab').ok).toBe(true);
        expect(h.inventory.count('fairy_jar')).toBe(1);
        expect(s.fairyUnlocked()).toBe(false);
        const jar = h.inventory.slots.find((i) => i?.itemId === 'fairy_jar')!;
        expect(s.useItem(jar.uid).ok).toBe(true);
        expect(s.fairyUnlocked()).toBe(true);
        expect(h.inventory.count('fairy_jar')).toBe(0);
    });

    it('la sesión le dice al diario si es de noche con lo que sabe el mundo', () => {
        const { s } = hero(4);
        const log = s.questLog;
        log.accept('q_coc_luces');
        for (let i = 0; i < 6; i++) log.signal({ type: 'kill', archetype: 'duende_ladron' });
        log.turnIn('q_coc_luces', 'guia_coc_sab');
        log.accept('q_coc_noche');
        // Sin mundo el personaje no tiene cuerpo: le basta uno con posición, junto a la charca.
        (s.character as unknown as { body: { pos: { x: number; y: number } } }).body = { pos: { x: 241, y: 28 } };
        const world = { night: false } as unknown as Parameters<GameSession['attach']>[0];
        s.attach(world);
        s.tick(1);
        expect(done(s, 'q_coc_noche')[0]).toBe(false);
        (world as { night: boolean }).night = true;
        s.tick(1);
        expect(done(s, 'q_coc_noche')[0]).toBe(true);
    });

    it('un objetivo «de noche» que no es true ni false no carga', async () => {
        const { rpgRawFiles } = await import('../../src/data');
        const { parseRpgContent } = await import('../../src/rpg/content');
        const raw = JSON.parse(JSON.stringify(rpgRawFiles())) as ReturnType<typeof rpgRawFiles>;
        (raw.quests as { quests: Record<string, any> }).quests['q_coc_noche'].objectives[0].night = 'sí';
        expect(() => parseRpgContent(raw, Object.keys(data.enemies.archetypes))).toThrow(/night/);
    });
});
