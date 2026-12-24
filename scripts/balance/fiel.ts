// BAL-P0-FIEL: batería de combate fiel al juego, a igualdad de nivel. Solo mide: no cambia cifras.
//
// Responde a la auditoría externa del 2026-11-26 (balM3.ts, auditCombat.ts y auditBuilds.ts no
// reproducen el juego). Aquí todo sale del producto:
// - el personaje es un `Character` real subido de nivel con su XP (`makeSessionAt`);
// - el enemigo es el arquetipo real a su nivel base (`World.spawnEnemy` → `EnemySystem.archetypeAt`
//   y `EnemyActor`), con sus ataques, avisos, hechizos e IA;
// - el combate corre en un `World` a 60 Hz con el bot de `bot.ts`, GCD, recurso, enfriamientos,
//   pociones y mascota incluidos.
//
// Perfiles del personaje:
// - `sin_puntos`: el nivel y los hechizos de clase, sin gastar puntos ni equipo. Solo diagnóstico.
// - `preparado`: puntos gastados y lo mejor de CADA objeto de nivel ≤ N, sin mirar si se puede
//   conseguir. Es un techo, no el equipo «razonable».
// - `razonable`: puntos gastados y equipo de nivel ≤ N con fuente en el botín de la franja o en una
//   tienda normal del pueblo; no incluye los vendedores de pruebas ni de la cripta.
//
//   npm run balance:fiel -- [--seeds 10] [--skill medio] [--jugadores 1,2,3,4] [--limit 120] [--out work/balance/FIEL]
import { mkdirSync, writeFileSync } from 'node:fs';
import type { GameData } from '../../src/data';
import type { ItemDef } from '../../src/rpg/contracts';
import { slotsFor } from '../../src/rpg/items';
import { xpToNext } from '../../src/rpg/progression';
import { GameSession } from '../../src/rpg/session';
import { Character } from '../../src/rpg/character';
import { Rng } from '../../src/core/rng';
import { World } from '../../src/sim/world';
import { PlayerBot } from './bot';
import { buildData, FIELD_CENTER, openField, rawData } from './data';
import { equipUpgrades, spendPoints, summonPet } from './gear';
import { assertFiniteSimulationLimit } from './limits';
import { Recorder } from './metrics';
import { DT, makeSessionAt, placeGroup, SKILLS, type SkillId } from './scenarios';

type Role = 'normal' | 'distancia' | 'bruto';
interface Foe {
    id: string;
    role: Role;
}
/** Un arquetipo por papel en cada franja; el jugador va siempre al nivel base del enemigo. */
export const BANDS: Foe[][] = [
    [
        { id: 'melee', role: 'normal' },
        { id: 'ranged', role: 'distancia' },
        { id: 'alpha_wolf', role: 'bruto' },
    ],
    [
        { id: 'chame_crab', role: 'normal' },
        { id: 'chame_heron', role: 'distancia' },
        { id: 'chame_grandcrab', role: 'bruto' },
    ],
    [
        { id: 'boquete_quetzal', role: 'distancia' },
        { id: 'boquete_picker', role: 'bruto' },
        { id: 'boquete_foreman', role: 'bruto' },
    ],
    [
        { id: 'cerropunta_peccary', role: 'normal' },
        { id: 'cerropunta_farmer', role: 'distancia' },
        { id: 'cerropunta_boar', role: 'bruto' },
    ],
    [
        { id: 'baru_jaguar', role: 'normal' },
        { id: 'baru_lookout', role: 'distancia' },
        { id: 'baru_elder', role: 'bruto' },
    ],
    [
        { id: 'darien_neque', role: 'normal' },
        { id: 'darien_blowgun', role: 'distancia' },
        { id: 'darien_harpy', role: 'bruto' },
    ],
    [
        { id: 'bocas_frog', role: 'normal' },
        { id: 'bocas_pirate', role: 'distancia' },
        { id: 'bocas_captain', role: 'bruto' },
    ],
    [
        { id: 'perlas_oyster', role: 'normal' },
        { id: 'perlas_fisher', role: 'distancia' },
        { id: 'perlas_shark', role: 'bruto' },
    ],
    [
        { id: 'fortuna_archer', role: 'distancia' },
        { id: 'fortuna_gale', role: 'bruto' },
        { id: 'fortuna_coyote', role: 'bruto' },
    ],
    [
        { id: 'ancon_titi', role: 'normal' },
        { id: 'ancon_pavo', role: 'distancia' },
        { id: 'ancon_bus', role: 'bruto' },
    ],
];

export type Profile = 'sin_puntos' | 'preparado' | 'razonable';

export interface FielSpec {
    classId: string;
    foe: Foe;
    count: number;
    players?: number;
    profile: Profile;
    skill: SkillId;
    seed: number;
    limit: number;
}

export interface FielRun {
    classId: string;
    classIds: string[];
    playerLevels: number[];
    players: number;
    enemy: string;
    role: Role;
    level: number;
    count: number;
    profile: Profile;
    seed: number;
    win: boolean;
    died: boolean;
    /** Segundos hasta acabar con el grupo, caer o el límite. */
    seconds: number;
    playerMaxHealth: number;
    enemyMaxHealth: number;
    healthLeft: number;
    potions: number;
    dealt: number;
    petDealt: number;
    healthLost: number;
    starved: number;
}

/** Nivel `level` sin gastar puntos ni equiparse: solo los hechizos que la clase aprende sola. */
function bareSession(data: GameData, classId: string, level: number, seed: number): GameSession {
    const rng = new Rng(seed);
    const s = new GameSession(data.rpg, Character.create(data.rpg, classId, 'Bot', rng), rng);
    let xp = 0;
    for (let l = 1; l < level; l++) xp += xpToNext(data.rpg.progression, l);
    s.character.gainXp(xp);
    s.character.restore();
    summonPet(s);
    return s;
}

function zoneForEnemy(data: GameData, foeId: string) {
    const zone = data.zones.zones.find((candidate) => candidate.spawns.some((spawn) => spawn.archetype === foeId));
    if (!zone) throw new Error(`No hay una franja de zona para ${foeId}`);
    return zone;
}

/** Fuentes reales para los objetos de equipo que puede alcanzar un personaje de ese nivel. */
export function equipmentSources(data: GameData, foeId: string, level: number): Map<string, string[]> {
    const zone = zoneForEnemy(data, foeId);
    const sources = new Map<string, Set<string>>();
    const add = (itemId: string, source: string) => {
        if (!data.rpg.items[itemId]) return;
        const found = sources.get(itemId) ?? new Set<string>();
        found.add(source);
        sources.set(itemId, found);
    };

    for (const spawn of zone.spawns) {
        const enemy = data.rpg.enemies[spawn.archetype];
        if (!enemy || enemy.level > level || !enemy.lootTable) continue;
        const table = data.rpg.lootTables[enemy.lootTable];
        if (!table || table.chance <= 0 || table.rolls <= 0) continue;
        for (const entry of table.entries) {
            if (entry.weight > 0 && (data.rpg.items[entry.itemId]?.dropWeight ?? 0) > 0)
                add(entry.itemId, `botín:${spawn.archetype}/${table.id}`);
        }
    }

    for (const merchant of Object.values(data.rpg.merchants)) {
        if (merchant.devOnly || merchant.crypt) continue;
        for (const offer of merchant.stock) {
            if (offer.quantity !== 0) add(offer.itemId, `tienda:${merchant.id}`);
        }
    }

    return new Map([...sources].map(([itemId, found]) => [itemId, [...found].sort()]));
}

/** Equipo con nivel requerido cumplido y al menos una fuente de botín o tienda. */
export function obtainableEquipment(data: GameData, foeId: string, level: number): ItemDef[] {
    const sources = equipmentSources(data, foeId, level);
    return Object.values(data.rpg.items).filter(
        (item) => slotsFor(item).length > 0 && item.level <= level && sources.has(item.id),
    );
}

function reasonableSession(data: GameData, classId: string, foeId: string, level: number, seed: number): GameSession {
    const s = bareSession(data, classId, level, seed);
    const ch = s.character;
    spendPoints(s);
    const before = new Set(ch.inventory.slots.filter((item) => item).map((item) => item!.uid));
    const maxWeight = ch.inventory.maxWeight;
    ch.inventory.setMaxWeight(Number.POSITIVE_INFINITY);
    for (const item of obtainableEquipment(data, foeId, level)) {
        for (let copy = 0; copy < (item.slot === 'ring' ? 2 : 1); copy++) ch.give(item.id, 1);
    }
    equipUpgrades(s);
    for (const item of [...ch.inventory.slots]) {
        if (item && !before.has(item.uid) && data.rpg.items[item.itemId]!.slot)
            ch.inventory.remove(item.uid, item.quantity);
    }
    ch.inventory.setMaxWeight(maxWeight);
    ch.restore();
    return s;
}

export function enemyLevel(data: GameData, id: string): number {
    return data.rpg.enemies[id]?.level ?? 1;
}

export function parsePlayerCounts(value: string): number[] {
    const counts = value.split(',').map((part) => Number(part.trim()));
    if (counts.some((count) => !Number.isInteger(count) || count < 1 || count > 4))
        throw new Error('--jugadores debe contener cantidades enteras de 1 a 4');
    if (new Set(counts).size !== counts.length) throw new Error('--jugadores no admite valores repetidos');
    return counts;
}

export function classRoster(classes: readonly string[], primary: string, players: number): string[] {
    if (!Number.isInteger(players) || players < 1 || players > 4) throw new Error('classRoster: de 1 a 4 jugadores');
    const start = classes.indexOf(primary);
    if (classes.length === 0 || start < 0) throw new Error(`classRoster: clase desconocida ${primary}`);
    return Array.from({ length: players }, (_, i) => classes[(start + i) % classes.length]!);
}

function dropSummons(session: GameSession): void {
    const book = session.character.spellbook;
    book.hotbar.forEach((id, i) => {
        if (id && session.content.spells[id]?.effects.some((effect) => effect.type === 'summon')) book.hotbar[i] = null;
    });
}

export function runFiel(field: GameData, spec: FielSpec): FielRun {
    assertFiniteSimulationLimit(spec.limit);
    const level = enemyLevel(field, spec.foe.id);
    const classIds = classRoster(Object.keys(field.rpg.classes), spec.classId, spec.players ?? 1);
    const sessions = classIds.map((classId, i) => {
        const seed = spec.seed * 7919 + 17 + i * 101;
        return spec.profile === 'preparado'
            ? makeSessionAt(field, classId, level, seed, true)
            : spec.profile === 'razonable'
              ? reasonableSession(field, classId, spec.foe.id, level, seed)
              : bareSession(field, classId, level, seed);
    });
    const playerLevels = sessions.map((session) => session.character.level);
    const w = new World(field, {
        encounter: false,
        character: sessions[0]!.character,
        seed: spec.seed,
        ...(sessions.length > 1 ? { lab: { companions: true } } : {}),
    });
    sessions[0]!.attach(w);
    w.player.pos = { ...FIELD_CENTER };
    w.player.prevPos = { ...FIELD_CENTER };
    const ids = [w.player.id];
    for (let i = 1; i < sessions.length; i++) {
        const angle = (i / sessions.length) * Math.PI * 2;
        const id = w.addCompanion(sessions[i]!.character, {
            x: FIELD_CENTER.x + Math.cos(angle) * 1.5,
            y: FIELD_CENTER.y + Math.sin(angle) * 1.5,
        });
        sessions[i]!.attach(w);
        dropSummons(sessions[i]!);
        ids.push(id);
    }
    placeGroup(w, [{ archetype: spec.foe.id, count: spec.count }], new Rng(spec.seed ^ 0x9e3779b9));
    const enemyMaxHealth = w.enemies.list.reduce((total, enemy) => total + enemy.def.maxHealth, 0);
    const bots = sessions.map(
        (session, i) => new PlayerBot(w, session, { dodge: SKILLS[spec.skill], seed: spec.seed * 31 + 7 + i * 101 }),
    );
    const rec = new Recorder(w);
    while (w.outcome === 'playing' && w.time < spec.limit) {
        bots.forEach((bot, i) => w.as(ids[i]!, () => bot.think()));
        w.tick(DT);
        rec.step(
            DT,
            bots.some((bot) => bot.inCombat()),
        );
    }
    const totalMaxHealth = sessions.reduce((total, session) => total + session.character.maxHealth, 0);
    const remainingHealth = ids.reduce((total, id) => {
        const participant = w.participant(id);
        return total + (participant?.player.alive && participant.character.alive ? participant.character.health : 0);
    }, 0);
    const decisions = bots.reduce((total, bot) => total + bot.counters.decisions, 0);
    return {
        classId: spec.classId,
        classIds,
        playerLevels,
        players: sessions.length,
        enemy: spec.foe.id,
        role: spec.foe.role,
        level,
        count: spec.count,
        profile: spec.profile,
        seed: spec.seed,
        win: w.outcome === 'victory',
        died: w.outcome === 'defeat',
        seconds: w.endTime ?? w.time,
        playerMaxHealth: totalMaxHealth,
        enemyMaxHealth,
        healthLeft: totalMaxHealth > 0 ? remainingHealth / totalMaxHealth : 0,
        potions: bots.reduce((total, bot) => total + bot.counters.potions, 0),
        dealt: rec.tally.dealt,
        petDealt: rec.tally.petDealt,
        healthLost: rec.tally.healthLost,
        starved: decisions > 0 ? bots.reduce((total, bot) => total + bot.counters.starved, 0) / decisions : 0,
    };
}

export function quantile(xs: readonly number[], q: number): number {
    if (xs.length === 0) return NaN;
    const a = [...xs].sort((x, y) => x - y);
    const i = (a.length - 1) * q;
    const lo = Math.floor(i);
    const hi = Math.ceil(i);
    return a[lo]! + (a[hi]! - a[lo]!) * (i - lo);
}

interface Row {
    key: string;
    runs: FielRun[];
}

function summarize(rows: Row[], limit: number): string {
    const f = (n: number, d = 0) => (Number.isFinite(n) ? n.toFixed(d) : '—');
    const lines = [
        '| Clases del grupo | Jugadores | Perfil | Nv | Enemigo (papel) | × | Vida grupo | Vida enemigos | Victorias | Muertes | TTK P10 / mediana / P90 (s) | Vida restante (mediana) | Pociones (mediana) |',
        '|---|---:|---|---:|---|---:|---:|---:|---:|---:|---|---:|---:|',
    ];
    for (const r of rows) {
        const x = r.runs[0]!;
        const wins = r.runs.filter((q) => q.win);
        const t = wins.map((q) => q.seconds);
        lines.push(
            `| ${x.classIds.join(' + ')} | ${x.players} | ${x.profile} | ${x.level} | ${x.enemy} (${x.role}) | ${x.count} | ${x.playerMaxHealth} | ${x.enemyMaxHealth} | ${wins.length}/${r.runs.length} | ${r.runs.filter((q) => q.died).length} | ${
                t.length
                    ? `${f(quantile(t, 0.1), 1)} / ${f(quantile(t, 0.5), 1)} / ${f(quantile(t, 0.9), 1)}`
                    : `— (límite ${limit} s)`
            } | ${f(
                quantile(
                    r.runs.map((q) => q.healthLeft * 100),
                    0.5,
                ),
            )} % | ${f(
                quantile(
                    r.runs.map((q) => q.potions),
                    0.5,
                ),
            )} |`,
        );
    }
    return lines.join('\n');
}

function sourceReport(data: GameData, bands: Foe[][]): string {
    const lines = [
        '## Fuentes del perfil `razonable`',
        '',
        'Se admiten objetos equipables (`data/rpg/items.json`) de nivel ≤ personaje si aparecen en botín con probabilidad positiva (`data/zones.json` → apariciones, `data/rpg/enemies.json` → tabla, `data/rpg/loot.json` → entradas) o en existencias de una tienda ordinaria (`data/rpg/merchants.json`). Para el botín, el enemigo de origen no puede superar el nivel del personaje. Se excluyen mercaderes `devOnly` y de cripta.',
        '',
    ];
    const stores = Object.values(data.rpg.merchants)
        .filter((merchant) => !merchant.devOnly && !merchant.crypt)
        .map((merchant) => merchant.id)
        .sort();
    for (const band of bands) {
        const zone = zoneForEnemy(data, band[0]!.id);
        const enemies = zone.spawns.map((spawn) => {
            const table = data.rpg.enemies[spawn.archetype]?.lootTable;
            return table ? `${spawn.archetype} (${table})` : `${spawn.archetype} (sin tabla)`;
        });
        lines.push(`- **${zone.name}** (\`${zone.id}\`): ${enemies.join(', ')}; tiendas: ${stores.join(', ')}.`);
    }
    return lines.join('\n');
}

export function main(): void {
    const args = process.argv.slice(2);
    const opt = (name: string, def: string) => {
        const i = args.indexOf(name);
        return i >= 0 && args[i + 1] ? args[i + 1]! : def;
    };
    const seeds = Number(opt('--seeds', '10'));
    const skill = opt('--skill', 'medio') as SkillId;
    const limit = Number(opt('--limit', '120'));
    const out = opt('--out', 'work/balance/FIEL');
    const only = opt('--clases', '');
    const playerCounts = parsePlayerCounts(opt('--jugadores', '1'));
    const bandsArg = opt('--franjas', '');
    const data = buildData(rawData());
    const field = openField(data);
    const classes = only ? only.split(',') : Object.keys(data.rpg.classes);
    const bands = bandsArg ? bandsArg.split(',').map((b) => BANDS[Number(b)]!) : BANDS;
    const rows: Row[] = [];
    const t0 = Date.now();
    for (const band of bands)
        for (const foe of band)
            for (const count of foe.role === 'bruto' ? [1] : [1, 2, 3])
                for (const players of playerCounts)
                    for (const classId of classes)
                        for (const profile of ['sin_puntos', 'preparado', 'razonable'] as Profile[]) {
                            const runs: FielRun[] = [];
                            for (let seed = 1; seed <= seeds; seed++)
                                runs.push(
                                    runFiel(field, { classId, foe, count, players, profile, skill, seed, limit }),
                                );
                            rows.push({ key: `${classId}/${players}j/${profile}/${foe.id}x${count}`, runs });
                            process.stdout.write('.');
                        }
    const secs = ((Date.now() - t0) / 1000).toFixed(0);
    mkdirSync(out.replace(/\/[^/]*$/, '') || '.', { recursive: true });
    mkdirSync(out, { recursive: true });
    writeFileSync(
        `${out}/runs.json`,
        JSON.stringify(
            rows.flatMap((r) => r.runs),
            null,
            1,
        ),
    );
    writeFileSync(
        `${out}/FIEL.md`,
        [
            '# BAL-P0-FIEL — combate a igualdad de nivel (medición, no balance aprobado)',
            '',
            `${seeds} semillas por fila, bot «${skill}», jugadores ${playerCounts.join(',')}, límite ${limit} s, campo abierto. Generado en ${secs} s con \`npm run balance:fiel\`.`,
            '`preparado` = puntos gastados + lo mejor de cada objeto de nivel ≤ N sin mirar si se consigue (techo). `sin_puntos` = diagnóstico.',
            '`razonable` = puntos gastados + equipo equipable de nivel ≤ N con fuente en la franja o en una tienda ordinaria.',
            'Los grupos rotan clases; hasta tres participantes son de clases distintas, y el cuarto repite la clase inicial. Todos los personajes y enemigos están al nivel base del enemigo. `×` indica cantidad de enemigos; los bots usan `placeGroup` para colocar los enemigos.',
            'TTK solo de las victorias. Las cifras de `data/` siguen siendo PROPUESTA: esto no las cambia.',
            '',
            sourceReport(field, bands),
            '',
            summarize(rows, limit),
            '',
        ].join('\n'),
    );
    console.log(`\n${rows.length} filas en ${secs} s → ${out}/FIEL.md`);
}
