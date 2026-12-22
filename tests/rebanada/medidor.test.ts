// REB-05 · El medidor de la rebanada: determinista, siempre termina y sin nada de desarrollo.
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { ZoneMap } from '../../src/sim/zones';
import { crearMundo, esZonaIsla, medirClase, nivelPesca, type ResultadoClase } from '../../scripts/rebanada/medidor';
import { informe, resumir } from '../../scripts/rebanada/informe';

const LENTO = 180_000;

describe('REB-05 · medidor de la rebanada', () => {
    it(
        'con la misma semilla, dos ejecuciones dan el mismo resultado',
        () => {
            const a = medirClase({ classId: 'mangrove_hunter', seed: 5, capSeconds: 120 }, crearMundo());
            const b = medirClase({ classId: 'mangrove_hunter', seed: 5, capSeconds: 120 }, crearMundo());
            expect(b).toEqual(a);
            // Y en esos dos minutos ha jugado de verdad: la primera misión de Iguanera.
            expect(a.misiones.map((m) => m.id)).toContain('a1_despertar');
            expect(a.xp.monstruos + a.xp.misiones).toBeGreaterThan(0);
        },
        LENTO,
    );

    it(
        'termina siempre en el tope de tiempo simulado',
        () => {
            const r = medirClase({ classId: 'storm_weaver', seed: 2, capSeconds: 20 }, crearMundo());
            expect(r.seconds).toBeLessThanOrEqual(20);
            expect(r.llego).toBe(false);
            expect(r.atascos.at(-1)?.que).toMatch(/^tope de 20 s/);
        },
        LENTO,
    );

    it(
        'empieza como un personaje nuevo: nivel 1, sin XP, en la isla de Iguanera',
        () => {
            const r = medirClase({ classId: 'ember_vanguard', seed: 9, capSeconds: 2 }, crearMundo());
            expect(r.tiempoNivel).toEqual({ 1: 0 });
            expect(r.nivelFinal).toBe(1);
            expect(r.xp).toEqual({ monstruos: 0, misiones: 0, otros: 0 });
            expect(r.zonas[0]?.id).toMatch(/^iguanera/);
        },
        LENTO,
    );

    it('cuenta como isla toda zona de Iguanera, también el faro', () => {
        const zonas = new ZoneMap(crearMundo().data.zones);
        const en = (x: number, y: number): boolean => esZonaIsla(zonas.zoneAt({ x, y })?.id);
        // Los puntos de `c_hilo_suelto` y `c_plumas_arena`, y los dos muelles de la lancha.
        expect(zonas.zoneAt({ x: 878, y: 261 })?.id).toBe('iguanera_faro');
        for (const [x, y] of [
            [724, 319],
            [878, 261],
            [742, 166],
            [874, 258],
            [557.5, 235.4],
        ] as const)
            expect(en(x, y), `${x},${y}`).toBe(true);
        expect(en(525, 14.6)).toBe(false);
        expect(esZonaIsla(null)).toBe(false);
    });

    it('sabe qué nivel de Pescador pide cada objetivo', () => {
        const { rpg } = crearMundo().data;
        const de = (id: string): number[] => rpg.quests[id]!.objectives.map((o) => nivelPesca(rpg, o));
        expect(de('s_igu_anguila')).toEqual([4, 1]);
        // Cualquier captura vale; la perca es de nivel 1 y la carpa, de nivel 2.
        expect(de('a1_cruce')).toEqual([1, 1, 2]);
    });

    it('no usa nada de desarrollo', () => {
        const dir = join(__dirname, '../../scripts/rebanada');
        const prohibido =
            /\bdev[A-Z_]\w*|devOnly|devReactions|dev_buhonero|grantDevMount|grantAllItems|makeSessionAt|invulnerable|import\.meta\.env|placeDevNpc|frankmangames\.dev/;
        for (const f of readdirSync(dir).filter((x) => x.endsWith('.ts'))) {
            const src = readFileSync(join(dir, f), 'utf8');
            expect(src.match(prohibido)?.[0] ?? null, f).toBeNull();
        }
    });

    it('el informe reparte la XP y marca a quien no llega', () => {
        const r: ResultadoClase = {
            classId: 'x',
            seed: 1,
            capSeconds: 3600,
            seconds: 3600,
            nivelFinal: 7,
            llego: false,
            tiempoNivel: { 1: 0, 2: 60 },
            muertes: [{ t: 100, nivel: 2, zona: 'iguanera', x: 1, y: 2 }],
            xp: { monstruos: 600, misiones: 400, otros: 0 },
            xpMision: { a1_despertar: 300, q_igu_ronda: 100 },
            xpOficios: 50,
            misiones: [{ id: 'a1_despertar', t: 50, nivel: 2 }],
            zonas: [{ id: 'iguanera', primeraVez: 0, segundos: 3600 }],
            atascos: [],
            pasosManuales: [],
            monstruosMuertos: 3,
            nivelesVistos: { iguanera: { min: 1, max: 3, n: 4 } },
            capturas: 0,
            lanchas: [],
            pasajes: 0,
            pociones: 0,
            muertesXp: { n: 3, recortadas: 0, xpQuitada: 0, maxParteCruda: 0.1, maxParte: 0.1, maxDe: null },
        };
        const s = resumir(r);
        expect(s.xpTotal).toBe(1000);
        expect(s.partePrincipales).toBe(0.3);
        expect(s.minutosHasta10).toBeNull();
        const md = informe([r], { commit: 'abc', fecha: '2026-12-01' });
        expect(md).toContain('no llega (60.0 min)');
        expect(md).toContain('| x | no llega');
        expect(md).toContain('iguanera 1–3 (4)');
        expect(md).not.toContain('Comejenal mayor');

        // REB-18: con el combate del jefe, el informe dice si gana y qué le pegó.
        const conJefe: ResultadoClase = {
            ...r,
            jefe: {
                ganado: false,
                intentos: 3,
                segundos: 55,
                faseMax: 1,
                vidaMin: 0,
                muertes: 3,
                pociones: 2,
                nivelJefe: 10,
                nivel: 10,
                avisos: { Galería: 2 },
                danoRecibido: { comejen_raso: 618.4 },
                danoAlJefe: 80,
                fasesEn: [0, 20, 45],
                segundosInmune: 12,
                nota: 'intento 3: 300 s sin acabar con él',
            },
        };
        const md2 = informe([conJefe], { commit: 'abc', fecha: '2026-12-01' });
        expect(md2).toContain('## Comejenal mayor (REB-18)');
        expect(md2).toContain(
            '| x | **no gana** (intento 3: 300 s sin acabar con él) | 3 | 55 | 0 · 20 · 45 | 12 | 0 % | 1 | 3 | 2 | Galería ×2 | comejen_raso 618 |',
        );
    });
});
