import { describe, expect, it } from 'vitest';
import { DEFAULT_OPTIONS, loadOptions, MemoryStore, saveOptions } from '../../src/ui/menus/saveStore';

describe('JL-464: persistencia del volumen de ambiente', () => {
    it('conserva el cero al guardar y volver a cargar las opciones', () => {
        const store = new MemoryStore();
        saveOptions(store, { ...DEFAULT_OPTIONS, ambienceVolume: 0 });

        expect(JSON.parse(store.getItem('frankmangames.options') ?? '{}').ambienceVolume).toBe(0);
        expect(loadOptions(store).ambienceVolume).toBe(0);
    });
});