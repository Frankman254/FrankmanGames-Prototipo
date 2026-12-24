// SACO-01 (creador, 2026-12-24): el saco de práctica no muere ni ataca, y el templo reparte los sacos.
import { describe, expect, it } from 'vitest';
import { loadGameData } from '../../src/data';
import { buildCompendium } from '../../src/rpg/compendium';
import { World } from '../../src/sim/world';
import { TRAINING_RESET_SECONDS } from '../../src/sim/enemies';
import { withOverworldGameData } from '../fixtures/overworld';
import { BAG_ARCHETYPE, MAX_BAGS, PRACTICA, bagSpots, practicaSolids } from '../../src/world/practica';
import { FIELD_CENTER, openField } from '../../scripts/balance/data';
import { DT, makeSessionAt } from '../../scripts/balance/scenarios';

const data = loadGameData();
const run = (w: World, s: number): void => {
    for (let i = 0; i < Math.round(s / DT); i++) w.tick(DT);
};

function patio(level = 50) {
    const d = openField(data);
    const s = makeSessionAt(d, 'mangrove_hunter', level, 11);
    const w = new World(d, { encounter: false, character: s.character, seed: 5 });
    s.attach(w);
    w.player.pos = { ...FIELD_CENTER };
    w.player.prevPos = { ...FIELD_CENTER };
    const bag = w.spawnEnemy(BAG_ARCHETYPE, { x: FIELD_CENTER.x + 5, y: FIELD_CENTER.y }, level);
    return { w, s, bag };
}

describe('SACO-01: saco de práctica', () => {
    it('recibe el daño, no muere al vaciarse y no da experiencia', () => {
        const { w, bag } = patio();
        const xp = w.character.xp;
        const actor = w.enemyActor(bag);
        const full = bag.def.maxHealth;
        w.enemies.damage(bag, 100, () => undefined);
        expect(bag.health).toBe(full - 100);
        w.enemies.damage(bag, full * 3, () => undefined);
        expect(bag.health).toBe(full);
        run(w, 1);
        expect(actor.alive).toBe(true);
        expect(bag.state).toBe('idle');
        expect(w.character.xp).toBe(xp);
    });

    it('no ataca, no cuenta como combate y recupera la vida tras la pausa', () => {
        const { w, bag } = patio();
        const health = w.character.health;
        w.enemies.damage(bag, 100, () => undefined);
        run(w, TRAINING_RESET_SECONDS - 0.5);
        expect(bag.health).toBeLessThan(bag.def.maxHealth);
        expect(w.inCombat).toBe(false);
        run(w, 1);
        expect(bag.health).toBe(bag.def.maxHealth);
        expect(w.character.health).toBeGreaterThanOrEqual(health);
    });

    it('si lo empujan se queda donde cae y vuelve solo a su sitio después', () => {
        const { w, bag } = patio();
        run(w, 6);
        const home = { ...bag.home };
        bag.pos = { x: home.x + 3, y: home.y };
        run(w, 2);
        expect(bag.pos.x).toBeCloseTo(home.x + 3, 5);
        run(w, 8);
        expect(Math.hypot(bag.pos.x - home.x, bag.pos.y - home.y)).toBeLessThan(0.01);
        expect(bag.returning).toBe(false);
    });

    it('no sale en el compendio de criaturas', () => {
        const c = buildCompendium({ content: data.rpg, archetypes: data.enemies.archetypes, zones: data.zones.zones });
        expect(c.creatures.some((x) => x.id === BAG_ARCHETYPE)).toBe(false);
    });
});

describe('SACO-01: templo', () => {
    it('cada reparto pone los sacos pedidos, separados y en suelo libre', () => {
        const r = data.enemies.archetypes[BAG_ARCHETYPE]!.radius;
        for (let n = 0; n <= MAX_BAGS; n++) {
            const spots = bagSpots(n);
            expect(spots).toHaveLength(n);
            spots.forEach((a, i) => {
                for (const b of spots.slice(i + 1)) expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeGreaterThan(2 * r);
                for (const s of practicaSolids())
                    expect(Math.abs(a.x - s.x) > s.w / 2 + r || Math.abs(a.y - s.z) > s.d / 2 + r).toBe(true);
                expect(a.y).toBeGreaterThan(PRACTICA.inicio.y);
            });
        }
    });

    it('con tres y con cinco sacos, hasta el salto más corto de los hechizos alcanza al siguiente', () => {
        const radios = Object.values(data.rpg.spells).flatMap((sp) => sp.effects.flatMap((e) => (e.type === 'chain' ? [e.radius] : [])));
        const corto = Math.min(...radios);
        for (const n of [3, 5]) {
            const spots = bagSpots(n);
            for (const a of spots)
                expect(spots.some((b) => b !== a && Math.hypot(a.x - b.x, a.y - b.y) <= corto)).toBe(true);
        }
    });

    it('Chelo lleva al patio y Tomasa pone uno, tres, cinco, ocho o ningún saco y devuelve al pueblo', () => {
        const { s } = patio();
        const seen: unknown[] = [];
        s.on((e) => {
            if (e.type === 'practice') seen.push(e.order);
        });
        const pick = (npc: string, text: string): void => {
            const v = s.talk(npc)!;
            s.chooseDialogue(v.options.findIndex((o) => o.text === text));
        };
        pick('practice_guide', 'Llévame al patio.');
        for (const t of ['Con uno.', 'Con tres, bien juntos.', 'Con cinco.', 'Con ocho, en corro.', 'Quítalos todos.', 'Quiero volver al pueblo.'])
            pick('practice_master', t);
        expect(seen).toEqual(['enter', { bags: 1 }, { bags: 3 }, { bags: 5 }, { bags: 8 }, { bags: 0 }, 'leave']);
    });

    it('la maestra no aparece en el mundo abierto', () => {
        const w = new World(withOverworldGameData(), { seed: 1, encounter: false });
        expect(w.npcs.some((n) => n.npcId === 'practice_guide')).toBe(true);
        expect(w.npcs.some((n) => n.npcId === 'practice_master')).toBe(false);
    });
});
