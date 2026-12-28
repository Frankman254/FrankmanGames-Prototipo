import { describe, expect, it } from 'vitest';
import { loadGameData } from '../../src/data';
import { ELEMENTS } from '../../src/rpg/contracts';
import { previewHit } from '../../src/sim/damage';
import { buildAcquisitionIndex } from '../../scripts/balance/v3/acquisition';
import { buildProfile, coverageBands, generateProfiles } from '../../scripts/balance/v3/profiles';

const data = loadGameData();

describe('balance productivo v2', () => {
    it('las tres clases disponen de daño de los cinco elementos al nivel 20', () => {
        for (const cls of Object.values(data.rpg.classes)) {
            const elements = new Set(
                Object.values(data.rpg.spells)
                    .filter((spell) => spell.classId === cls.id && (spell.unlockLevel ?? 1) <= 20)
                    .flatMap((spell) =>
                        spell.effects.filter((effect) => effect.type === 'damage').map((effect) => effect.element),
                    ),
            );
            const v2Elements = ELEMENTS.filter((e) => e !== 'air');
            expect([...elements].filter((e) => e !== 'air').sort(), cls.id).toEqual([...v2Elements].sort());
        }
    });

    it('un ataque que usa la primaria de cada clase queda en una banda común al nivel 20', () => {
        const averages: number[] = [];
        const zone = data.zones.zones.find((z) => z.id === 'azuero')!;
        for (const cls of Object.values(data.rpg.classes)) {
            const profile = {
                id: `v2:${cls.id}`,
                seed: 20,
                classId: cls.id,
                level: 20,
                build: 'offense' as const,
                equipmentTier: 'none' as const,
                band: { id: 'v2', label: 'v2', level: 20, zone, territory: 'playable' as const },
            };
            const ch = buildProfile(data, profile).session.character;
            const spell = Object.values(data.rpg.spells).find(
                (s) =>
                    s.classId === cls.id &&
                    (s.unlockLevel ?? 1) <= 20 &&
                    s.effects.some(
                        (e) => e.type === 'damage' && data.rpg.rules.elementStat[e.element] === cls.mainStat,
                    ),
            )!;
            const effect = spell.effects.find((e) => e.type === 'damage')!;
            const result = previewHit(
                {
                    min: effect.min,
                    max: effect.max,
                    element: effect.element,
                    scaling: effect.scaling ?? 0,
                    critChance: spell.critChance,
                    critBonus: spell.critBonus,
                },
                ch,
                null,
                { elementStat: data.rpg.rules.elementStat, resistCap: data.rpg.progression.resistCap },
            );
            averages.push((result.min + result.max) / 2);
        }
        expect(Math.max(...averages) / Math.min(...averages)).toBeLessThanOrEqual(1.25);
    });

    it('los objetos cubren capacidad, acción, movilidad y las cinco primarias', () => {
        const stats = new Set(
            Object.values(data.rpg.items).flatMap((item) => [
                ...item.implicit.map((m) => m.stat),
                ...item.rolls.map((m) => m.stat),
            ]),
        );
        for (const stat of [
            'strength',
            'agility',
            'intellect',
            'vitality',
            'spirit',
            'carryCapacity',
            'maxResource',
            'resourceRegen',
            'cooldownReduction',
            'moveSpeed',
        ]) {
            expect(stats.has(stat as never), stat).toBe(true);
        }
        const capacityLevels = Object.values(data.rpg.items)
            .filter((item) => [...item.implicit, ...item.rolls].some((m) => m.stat === 'carryCapacity'))
            .map((item) => item.level);
        expect(Math.min(...capacityLevels)).toBeLessThanOrEqual(3);
        expect(Math.max(...capacityLevels)).toBeGreaterThanOrEqual(80);
    });

    it('crea una partida jugable por clase para cada franja de nivel', () => {
        const bands = coverageBands(data);
        const profiles = generateProfiles(data).filter(
            (profile) => profile.build === 'balanced' && profile.equipmentTier === 'optimized-obtainable',
        );
        expect(profiles).toHaveLength(bands.length * Object.keys(data.rpg.classes).length);
        expect(new Set(profiles.map((profile) => profile.band.id))).toEqual(new Set(bands.map((band) => band.id)));

        const acquisition = buildAcquisitionIndex(data);
        for (const profile of profiles) {
            const built = buildProfile(data, profile, acquisition);
            const save = built.session.save();
            expect(save.version, profile.id).toBe(3);
            expect(save.level, profile.id).toBe(profile.level);
            expect(save.classId, profile.id).toBe(profile.classId);
            expect(built.equipment.length, profile.id).toBeGreaterThan(0);
        }
    });

    it('mantiene enemigos tardíos en una curva lineal verificable', () => {
        const lateSheets = Object.values(data.rpg.enemies).filter((enemy) => enemy.level >= 20);
        expect(lateSheets.length).toBeGreaterThanOrEqual(45);
        expect(data.zones.scaling.maxHealth.compound).toBe(0);
        expect(data.zones.scaling.damage.compound).toBe(0);
        // ISLA-NAV-01 (creador, 2026-12-28): la isla de Navidad pide jefes hasta nivel 200. El tope absoluto
        // sigue para el resto; a todos se les exige además la misma vida por nivel, que es la curva lineal.
        const health = (id: string): number => data.enemies.archetypes[id]!.maxHealth;
        const island = new Set(['gran_pino_prendido', 'espeja_nochebuena', 'nav_espejita', 'nav_montuno', 'papa_nico']);
        const others = lateSheets.filter((enemy) => !island.has(enemy.id));
        expect(others.length).toBeGreaterThanOrEqual(45);
        expect(Math.max(...others.map((enemy) => health(enemy.id)))).toBeLessThanOrEqual(5_600);
        for (const enemy of lateSheets) expect(health(enemy.id) / enemy.level, enemy.id).toBeLessThanOrEqual(75);
        for (const enemy of lateSheets) {
            expect(enemy.stats.power ?? 0, `${enemy.id}: potencia`).toBeLessThanOrEqual(35);
            expect(enemy.stats.critChance ?? 0, `${enemy.id}: crítico`).toBeLessThanOrEqual(0.15);
            expect(enemy.stats.critBonus ?? 0, `${enemy.id}: daño crítico`).toBeLessThanOrEqual(0.7);
            const resists = Object.entries(enemy.stats)
                .filter(([stat]) => stat.startsWith('resist.'))
                .map(([, value]) => value);
            expect(Math.max(0, ...resists), `${enemy.id}: resistencia`).toBeLessThanOrEqual(40);
        }
    });

    it('el equipo tardío mejora sin romper los límites de estadísticas', () => {
        const band = coverageBands(data).find((candidate) => candidate.level === 95)!;
        for (const classId of Object.keys(data.rpg.classes)) {
            const common = { classId, level: band.level, build: 'balanced' as const, band };
            const naked = buildProfile(data, {
                ...common,
                id: `limits:${classId}:none`,
                seed: 95,
                equipmentTier: 'none',
            }).session.character;
            const equipped = buildProfile(data, {
                ...common,
                id: `limits:${classId}:optimized`,
                seed: 95,
                equipmentTier: 'optimized-obtainable',
            }).session.character;
            const main = data.rpg.classes[classId]!.mainStat ?? 'strength';

            expect(equipped.maxHealth, `${classId}: vida útil`).toBeGreaterThan(naked.maxHealth);
            expect(equipped.maxHealth / naked.maxHealth, `${classId}: vida excesiva`).toBeLessThanOrEqual(1.75);
            expect(equipped.stats.get(main), `${classId}: primaria útil`).toBeGreaterThanOrEqual(naked.stats.get(main));
            // V3: al no crecer las clases solas, el peso del equipo en la primaria
            // sube por diseño. EQ-07 (creador, 2026-11-18) fija la primaria de una pieza
            // de nivel 200 en 50–70 / 80–120: en el nivel 95 el equipo ya da ×2,1–2,4
            // (medido en work/claude-items1118/). Tope 2,5; antes 2,0.
            const nakedCrit = naked.stats.get('critChance');
            const equippedCrit = equipped.stats.get('critChance');
            expect(equippedCrit, `${classId}: crítico válido`).toBeLessThanOrEqual(1);
            expect(equippedCrit - nakedCrit, `${classId}: crítico excesivo del equipo`).toBeLessThanOrEqual(0.4);
            // El tope mide el equipo, no la montura: las Falcopama dan un bono fijo de primaria
            // (+200) que el creador mantiene aparte (2026-11-21: «las mascotas dan eso fijo y
            // dejalo asi»). El tope se revisa en el balance de lanzamiento (Q28b).
            if (equipped.equipment.get('mount')) equipped.unequip('mount');
            expect(
                equipped.stats.get(main) / naked.stats.get(main),
                `${classId}: primaria excesiva (sin montura)`,
            ).toBeLessThanOrEqual(2.5);
        }
    });
});
