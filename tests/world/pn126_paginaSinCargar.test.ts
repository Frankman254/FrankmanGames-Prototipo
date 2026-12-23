// Recorrido PN1-26 (2026-12-23): al recargar dentro de una mazmorra y salir, la página del mapa de
// la boca aún no está cargada; el jugador y el guardián acababan en el borde de la página vecina.
import { describe, expect, it } from 'vitest';
import { World } from '../../src/sim/world';
import { withOverworldGameData } from '../fixtures/overworld';

const big = withOverworldGameData();
const exit = { x: 272, y: 41.4 };

/** El mismo mundo, con la página de la boca sin cargar y todo lo pisable en su borde oeste. */
function worldWithMissingPage(): World {
    const real = big.zone.shared!.grid;
    const grid = Object.create(real) as typeof real;
    grid.walkable = (p) => p.x < 256 && real.walkable(p);
    grid.nearestWalkable = () => real.nearestWalkable({ x: 255.5, y: 41 });
    const shared = { grid, isActive: (x: number, y: number) => x < 256 && big.zone.shared!.isActive(x, y) };
    return new World({ ...big, zone: { ...big.zone, shared } }, { zones: true, seed: 3 });
}

describe('sitios en una página sin cargar', () => {
    it('la salida deja al jugador en el sitio pedido, no en el borde de la página vecina', () => {
        const w = worldWithMissingPage();
        w.placePlayer(exit);
        expect(w.player.pos).toEqual(exit);
    });

    it('el guardián de la cueva se queda en su sitio de los datos', () => {
        const w = worldWithMissingPage();
        expect(w.npcs.find((n) => n.npcId === 'cueva_warden')!.pos).toEqual(big.rpg.npcs['cueva_warden']!.position);
    });
});
