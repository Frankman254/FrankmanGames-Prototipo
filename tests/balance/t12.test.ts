import { describe, expect, it } from 'vitest';
import { runT12Audit } from '../../scripts/balance/t12';

describe('T12: progresión por cercanía de nivel', () => {
    it('es reproducible, ordena las bandas y conserva progresión lenta', () => {
        const audit = runT12Audit();
        expect(audit.seeds).toBe(32);
        expect(audit.gates).toEqual({
            orderedBands: true,
            superiorBelowDouble: true,
            noEquivalentLevelSkip: true,
            slowFromLevel10: true,
            reproducible: true,
        });
    });

    it('hace visible que los oficios aún no tienen contenido cercano hasta nivel 20', () => {
        const audit = runT12Audit();
        // PN1-21 (2026-12-16): Forjatodo y Confeccionatodo tienen recetas hasta nivel 10; de 11 a 20 sigue sin haber.
        expect(audit.contentCeilings).toEqual({ gathering: 5, crafting: 10 });
        expect(audit.professions.find((row) => row.level === 20)!.contentLevel).toBe(10);
        expect(audit.professions.find((row) => row.level === 19)!.actionsToNext).toBeGreaterThan(
            audit.professions.find((row) => row.level === 10)!.actionsToNext,
        );
    });
});
