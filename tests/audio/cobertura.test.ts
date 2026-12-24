// AUD-00: cobertura de sonidos — qué pide el código y qué existe en sfx.json.
// Las ausencias conocidas (aire y agua) están en PENDIENTE_AUD01; AUD-01 las resuelve.
import { describe, expect, it } from 'vitest';
import { loadAudioData } from '../../src/audio/data';
import { ELEMENTS } from '../../src/rpg/contracts';
import { readdirSync } from 'node:fs';

const data = loadAudioData();

/**
 * Sonidos que cuesForEvent y cuesForSession pueden pedir.
 * Se construyen dinámicamente a partir de ELEMENTS y weaponKinds,
 * más los ids fijos que el código usa directamente.
 */

// sfxElement() en cues.ts ya no traduce: cada elemento usa su nombre canónico.
function sfxElement(el: string): string {
    return el;
}

// Tipos de golpe que weaponKindOf puede devolver.
const WEAPON_KINDS = ['blade', 'heavy', 'blunt', 'staff', 'wand', 'orb', 'unarmed'] as const;

// Todos los ids dinámicos que cuesForEvent puede construir.
function dynamicSoundIds(): string[] {
    const ids: string[] = [];
    // cast / impact por elemento (con sfxElement).
    for (const el of ELEMENTS) {
        const sfx = sfxElement(el);
        ids.push(`cast_${sfx}`);
        ids.push(`impact_${sfx}`);
    }
    ids.push('impact_physical'); // damage toPlayer con basic attack, counter.
    ids.push('cast_physical');   // no usado directamente, pero existe.
    // swing_ por tipo de arma.
    for (const wk of WEAPON_KINDS) {
        ids.push(`swing_${wk}`);
    }
    return ids;
}

// Todos los ids fijos que el código usa directamente (cues.ts, director.ts).
const FIXED_IDS = [
    // Combate.
    'crit',
    'crit_ring',
    'crit_taken',
    'hurt',
    'evade',
    'summon',
    'heal',
    'telegraph',
    'telegraph_spell',
    'alerted',
    'enemy_death',
    'player_death',
    // Botín.
    'loot_drop',
    'loot_rare',
    'pickup',
    'coins',
    // Progreso.
    'level_up',
    // Pesca.
    'fish_cast',
    'fish_plop',
    'fish_nibble',
    'fish_bite',
    'fish_catch',
    'fish_escape',
    // Viaje y misiones.
    'stone_activate',
    'stone_travel',
    'boat_depart',
    'quest_accept',
    'quest_complete',
    // UI.
    'ui_click',
    'ui_open',
    'ui_close',
    'shop_buy',
    'shop_sell',
    // Desplazamiento.
    'footstep_path',
    'footstep_grass',
    // IDs fijos usados en cues.ts (reflect, teleport, rewind, trapTriggered, reveal).
    'cast_lightning',
    'cast_frost',
    'impact_earth',
    'cast_earth',
] as const;

// AUD-01 resolvió las ausencias: aire, agua y lightning canónico.
const PENDIENTE_AUD01: readonly string[] = [];

describe('audio: cobertura de sonidos', () => {
    it('cada id que cuesForEvent puede pedir existe en sfx.json (salvo PENDIENTE_AUD01)', () => {
        const pending = new Set<string>(PENDIENTE_AUD01);
        const dynamic = dynamicSoundIds();
        const allIds = [...new Set([...dynamic, ...FIXED_IDS])];
        const missing: string[] = [];
        for (const id of allIds) {
            if (pending.has(id)) continue;
            if (!data.sfx.sounds[id]) {
                missing.push(id);
            }
        }
        expect(missing, `ids faltantes en sfx.json: ${missing.join(', ')}`).toEqual([]);
    });

    it('PENDIENTE_AUD01 está vacía (AUD-01 resolvió las ausencias)', () => {
        expect(PENDIENTE_AUD01).toHaveLength(0);
    });

    it('todos los ids dinámicos y fijos existen en sfx.json', () => {
        const dynamic = dynamicSoundIds();
        const allIds = [...new Set([...dynamic, ...FIXED_IDS])];
        for (const id of allIds) {
            expect(data.sfx.sounds[id], `${id} debe existir en sfx.json`).toBeDefined();
        }
    });

    it('cada muestra de samples apunta a un archivo WAV que existe en generated_original/ o avisos/', () => {
        const files = ['src/audio/sfx/generated_original', 'src/audio/sfx/avisos'].flatMap((dir) =>
            readdirSync(dir).filter((f) => f.endsWith('.wav')),
        );
        const missing: string[] = [];
        for (const [id, sample] of Object.entries(data.sfx.samples)) {
            if (!files.includes(sample.file)) {
                missing.push(`${id} → ${sample.file}`);
            }
        }
        expect(missing, `muestras con archivo faltante: ${missing.join(', ')}`).toEqual([]);
    });

    it('cada muestra de samples tiene una receta de respaldo en sounds', () => {
        const missing: string[] = [];
        for (const id of Object.keys(data.sfx.samples)) {
            if (!data.sfx.sounds[id]) {
                missing.push(id);
            }
        }
        expect(missing, `samples sin receta de respaldo: ${missing.join(', ')}`).toEqual([]);
    });

    it('ELEMENTS tiene 6 elementos y cada uno tiene su cast e impact', () => {
        expect(ELEMENTS).toHaveLength(6);
        expect(ELEMENTS).toContain('air');
        expect(ELEMENTS).toContain('water');
        // lightning usa sus ids canónicos (cast_lightning, impact_lightning).
        // storm queda como respaldo backward-compatible.
        expect(data.sfx.sounds['cast_lightning']).toBeDefined();
        expect(data.sfx.sounds['impact_lightning']).toBeDefined();
        expect(data.sfx.sounds['cast_air']).toBeDefined();
        expect(data.sfx.sounds['impact_air']).toBeDefined();
        expect(data.sfx.sounds['cast_water']).toBeDefined();
        expect(data.sfx.sounds['impact_water']).toBeDefined();
    });

    it('los 7 tipos de swing_ existen (blade, heavy, blunt, staff, wand, orb, unarmed)', () => {
        for (const wk of WEAPON_KINDS) {
            expect(data.sfx.sounds[`swing_${wk}`], `swing_${wk}`).toBeDefined();
        }
    });
});

