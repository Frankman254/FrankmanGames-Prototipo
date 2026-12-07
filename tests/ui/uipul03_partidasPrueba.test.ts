// UI-PUL-03 (creador, 2026-12-07): las partidas de prueba usan la disposición por defecto
// calculada con la pantalla actual y no guardan la disposición de ventanas del jugador.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { HudProfileBook } from '../../src/ui/map/hudProfiles';
import { isTestSave, MemoryStore, TEST_SAVE_PREFIX } from '../../src/ui/menus/saveStore';
import { WindowLayout } from '../../src/ui/menus/windows';

describe('UI-PUL-03: partidas de prueba sin disposición guardada', () => {
    it('reconoce una partida de prueba por el nombre de su ranura', () => {
        expect(isTestSave({ label: `${TEST_SAVE_PREFIX}Mapa nivel 30` })).toBe(true);
        expect(isTestSave({ label: 'Mi partida' })).toBe(false);
        expect(isTestSave({})).toBe(false);
        expect(isTestSave(null)).toBe(false);
    });

    it('las partidas de prueba se montan con ese nombre (src/dev/presets.ts)', () => {
        const src = readFileSync('src/dev/presets.ts', 'utf8');
        expect(src).toContain(`label: \`${TEST_SAVE_PREFIX}\${`);
    });

    it('las ventanas: en prueba empiezan vacías y no escriben; al salir vuelve lo del jugador', () => {
        const store = new MemoryStore();
        const w = new WindowLayout(store);
        w.setPositions(['inventory'], { inventory: { x: 0.9, y: 0.1 } });
        const saved = store.getItem('frankmangames.windows');
        expect(saved).toContain('inventory');

        w.useScratch(true);
        expect(w.position('inventory')).toBeUndefined();
        w.setPositions(['inventory'], { inventory: { x: 0.1, y: 0.9 } });
        expect(store.getItem('frankmangames.windows')).toBe(saved);

        w.useScratch(false);
        expect(w.position('inventory')).toEqual({ x: 0.9, y: 0.1 });
    });

    it('los perfiles del HUD: en prueba, perfil vacío que no se guarda', () => {
        const store = new MemoryStore();
        const book = new HudProfileBook(store);
        book.setPosition('minimap', { x: 0.5, y: 0.5 });
        book.setMinimapSize({ w: 400, h: 300 });
        const saved = store.getItem('frankmangames.hudProfiles');

        book.useScratch(true);
        expect(book.isScratch).toBe(true);
        expect(book.active.positions).toEqual({});
        expect(book.active.minimapSize).toBeNull();
        book.setPosition('chat', { x: 0.2, y: 0.2 });
        book.create('Otro');
        expect(store.getItem('frankmangames.hudProfiles')).toBe(saved);

        book.useScratch(false);
        expect(book.active.positions.minimap).toEqual({ x: 0.5, y: 0.5 });
        expect(book.active.positions.chat).toBeUndefined();
        expect(book.list).toHaveLength(1);
    });

    it('el menú carga las de prueba en modo prueba y conserva su nombre en la ranura', () => {
        const src = readFileSync('src/ui/menus/index.ts', 'utf8');
        expect(src).toContain('isTestSave(result.data)');
        expect(src).toMatch(/windows\.useScratch\(test\)/);
        expect(src).toMatch(/hudLayout\.profiles\.useScratch\(test\)/);
        expect(src).toMatch(/setSession\(factory\.load\(data, seed\(\)\), true\)/);
        expect(src).toContain('saves.rename(currentSlot, data.label)');
    });
});
