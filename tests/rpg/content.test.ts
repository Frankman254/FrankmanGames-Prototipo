import { describe, expect, it } from 'vitest';
import { loadGameData, rpgRawFiles } from '../../src/data';
import { parseRpgContent } from '../../src/rpg/content';
import { DataError } from '../../src/data/validate';
import { content } from './helpers';

const clone = <T>(v: T): T => JSON.parse(JSON.stringify(v)) as T;
const archetypes = () => Object.keys(loadGameData().enemies.archetypes);

describe('contenido RPG', () => {
    const newArchetypes = [
        'gallote_pelon',
        'talingo_carterista',
        'tijereta_ladrona',
        'gallote_rey',
        'comejen_raso',
        'comejen_soldado',
        'comejen_nido',
        'comejenal_mayor',
        'duende_tirapiedras',
        'duende_escondedor',
        'duende_ladron',
    ];
    it('cumple el mínimo del alcance', () => {
        const c = content();
        const classes = Object.values(c.classes);
        expect(classes).toHaveLength(3);
        for (const cl of classes)
            expect(Object.values(c.spells).filter((s) => s.classId === cl.id).length).toBeGreaterThanOrEqual(6);
        expect(Object.values(c.spells).filter((s) => s.classId === null).length).toBeGreaterThanOrEqual(4);
        expect(Object.values(c.items).filter((i) => i.category === 'scroll').length).toBeGreaterThanOrEqual(4);
        expect(Object.keys(c.statuses).length).toBeGreaterThanOrEqual(8);
        expect(Object.keys(c.items).length).toBeGreaterThanOrEqual(30);
        expect(Object.keys(c.sets).length).toBeGreaterThanOrEqual(8); // 2 del Slice 03 + 6 de `equipo-objetos`
        expect(
            Object.values(c.pets).filter((p) =>
                Object.values(c.items).some((i) => i.use?.kind === 'summonPet' && i.use.petId === p.id),
            ),
        ).toHaveLength(3);
        expect(Object.keys(c.enemies).length).toBeGreaterThanOrEqual(6);
        // SACO-01: el saco de práctica no suelta nada.
        for (const [id, e] of Object.entries(c.enemies))
            if (id !== 'saco_practica') expect(e.lootTable, id).not.toBeNull();
    });

    it('mantiene las 103 fichas actuales cuando no tienen familia', () => {
        const enemies = content().enemies;
        const existing = Object.fromEntries(Object.entries(enemies).filter(([id]) => !newArchetypes.includes(id)));

        // PN1-14 añade sato_grande; SACO-01, saco_practica; Navidad, 12; ISLA-NAV-01, 17.
        expect(Object.keys(existing)).toHaveLength(103);
        expect(Object.values(existing).every((enemy) => Reflect.get(enemy, 'family') === undefined)).toBe(true);
    });

    it.each(['duendes', 'comejenes', 'gallotes'] as const)('conserva family=%s al parsear', (family) => {
        const baseline = content().enemies;
        const raw = clone(rpgRawFiles()) as Record<string, any>;
        raw['enemies'].enemies.ranged.family = family;

        const parsed = parseRpgContent(raw as never, archetypes());
        expect(Reflect.get(parsed.enemies.ranged!, 'family')).toBe(family);

        const { ranged, ...otherEnemies } = parsed.enemies;
        const rangedWithoutFamily = { ...ranged } as typeof ranged & { family?: string };
        delete rangedWithoutFamily.family;
        expect(rangedWithoutFamily).toEqual(baseline.ranged);
        expect(otherEnemies).toEqual(Object.fromEntries(Object.entries(baseline).filter(([id]) => id !== 'ranged')));
    });

    it('rechaza familias que no pertenecen a la rebanada', () => {
        const raw = clone(rpgRawFiles()) as Record<string, any>;
        raw['enemies'].enemies.ranged.family = 'otra';

        expect(() => parseRpgContent(raw as never, archetypes())).toThrow(/enemies\.ranged\.family/);
    });

    it('combate v2: cada clase trae desplazamientos propios y hay defensas (clase o pergamino universal)', () => {
        const c = content();
        const MOVES = ['blink', 'swap', 'pull', 'recoil', 'knockback', 'dash', 'teleport'];
        const statusOf = (id: string) =>
            c.spells[id]!.effects.flatMap((e) => (e.type === 'status' ? [c.statuses[e.statusId]!] : []));
        for (const cl of Object.values(c.classes)) {
            const kit = Object.values(c.spells).filter((spell) => spell.classId === cl.id);
            const moves = new Set(kit.flatMap((s) => s.effects.map((e) => e.type)).filter((t) => MOVES.includes(t)));
            expect(moves.size, cl.id).toBeGreaterThanOrEqual(2);
            const def = kit
                .flatMap((spell) => statusOf(spell.id))
                .filter((st) => st.immune || st.reflect || st.counter || st.rewind);
            expect(def.length, cl.id).toBeGreaterThanOrEqual(1);
            expect(cl.startingSpells).toHaveLength(cl.id === 'ember_vanguard' ? 3 : cl.startingSpells.length);
            expect(cl.startingSpells.every((id) => (c.spells[id]!.unlockLevel ?? 1) === 1)).toBe(true);
        }
        const scrolls = Object.values(c.items)
            .filter((i) => i.use?.kind === 'learnSpell')
            .map((i) => (i.use as { spellId: string }).spellId);
        const universal = scrolls.flatMap(statusOf);
        expect(universal.some((st) => st.rewind)).toBe(true);
        expect(universal.some((st) => st.immune)).toBe(true);
    });

    it('combate v2: ninguna estadística de datos es armadura', () => {
        const c = content();
        const all = [
            ...Object.values(c.items).flatMap((i) => [...i.implicit, ...i.rolls]),
            ...Object.values(c.statuses).flatMap((s) => s.modifiers),
            ...Object.values(c.pets).flatMap((p) => p.ownerBonus),
        ].map((m) => m.stat as string);
        expect(all).not.toContain('armor');
        for (const cl of Object.values(c.classes)) expect(Object.keys(cl.baseStats)).not.toContain('armor');
    });

    it('las variantes de enemigos heredan del arquetipo base', () => {
        const e = loadGameData().enemies.archetypes;
        expect(e['alpha_wolf']!.attack.range).toBe(e['melee']!.attack.range);
        expect(e['alpha_wolf']!.look.mesh).toBe('box');
        expect(e['alpha_wolf']!.maxHealth).toBeGreaterThan(e['melee']!.maxHealth);
    });

    it('rechaza referencias rotas con la ruta del campo', () => {
        const raw = clone(rpgRawFiles()) as Record<string, any>;
        raw['spells'].spells.spark.effects.push({ type: 'status', statusId: 'nope' });
        expect(() => parseRpgContent(raw as never, archetypes())).toThrow(/spells\.spark\.effects\[\d+\]\.statusId/);

        const raw2 = clone(rpgRawFiles()) as Record<string, any>;
        raw2['loot'].tables.bone_imp.entries.push({ itemId: 'nada', weight: 1 });
        expect(() => parseRpgContent(raw2 as never, archetypes())).toThrow(DataError);

        expect(() => parseRpgContent(rpgRawFiles(), [...archetypes(), 'fantasma'])).toThrow(/fantasma/);
    });

    it('JL-305: cada nodo de diálogo tiene salida y todos sus destinos existen', () => {
        const npcs = rpgRawFiles().npcs as { npcs: Record<string, any> };
        for (const [npcId, npc] of Object.entries(npcs.npcs)) {
            const dialogue = npc.dialogue;
            const nodes = dialogue.nodes as Record<string, { options: { next: string | null }[] }>;

            expect(dialogue.entry.length, `${npcId}: tiene al menos una entrada`).toBeGreaterThan(0);
            for (const [index, entry] of dialogue.entry.entries())
                expect(nodes[entry.node], `${npcId}: entry[${index}] → ${entry.node}`).toBeDefined();

            for (const [nodeId, node] of Object.entries(nodes)) {
                expect(node.options.length, `${npcId}.${nodeId}: tiene opciones de salida`).toBeGreaterThan(0);
                for (const [index, option] of node.options.entries()) {
                    if (option.next !== null)
                        expect(
                            nodes[option.next],
                            `${npcId}.${nodeId}.options[${index}] → ${option.next}`,
                        ).toBeDefined();
                }
            }
        }
    });

    it('rechaza nodos de diálogo sin opciones de salida', () => {
        const raw = clone(rpgRawFiles()) as Record<string, any>;
        raw['npcs'].npcs.fisher.dialogue.nodes.hello.options = [];

        expect(() => parseRpgContent(raw as never, archetypes())).toThrow(
            /npcs\.fisher\.dialogue\.nodes\.hello\.options/,
        );
    });

    it('JL-365: sólo permite leaveDungeon en PNJ de la cripta', () => {
        const c = content();
        const guideAction = c.npcs.crypt_guide?.dialogue.nodes.hello?.options[0]?.actions[0];
        expect(c.npcs.crypt_guide?.crypt).toBe(true);
        expect(guideAction).toEqual({ type: 'leaveDungeon' });

        const raw = clone(rpgRawFiles()) as Record<string, any>;
        raw['npcs'].npcs.fisher.dialogue.nodes.hello.options[0].actions = [{ type: 'leaveDungeon' }];

        expect(() => parseRpgContent(raw as never, archetypes())).toThrow(
            '[data/rpg/npcs.json] npcs.fisher.dialogue.nodes.hello.options[0].actions[0].type: ' +
                'leaveDungeon sólo se permite en PNJ con crypt: true',
        );
    });

    it('rechaza números y valores fuera de rango', () => {
        const raw = clone(rpgRawFiles()) as Record<string, any>;
        raw['items'].items.fang.maxStack = 0;
        expect(() => parseRpgContent(raw as never, archetypes())).toThrow(/items\.fang\.maxStack/);
        const raw2 = clone(rpgRawFiles()) as Record<string, any>;
        raw2['items'].items.short_sword.rolls[0].stat = 'suerte';
        expect(() => parseRpgContent(raw2 as never, archetypes())).toThrow(/stat/);
        const raw3 = clone(rpgRawFiles()) as Record<string, any>;
        raw3['items'].items.woodcutter_axe.maxStack = 5;
        expect(() => parseRpgContent(raw3 as never, archetypes())).toThrow(/tiradas no se apila/);
    });
});
