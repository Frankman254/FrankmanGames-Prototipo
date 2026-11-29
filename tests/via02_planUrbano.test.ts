import { describe, expect, it } from 'vitest';
import {
    crearPlanUrbano,
    validarColocacionesUrbano,
    validarPlanUrbano,
    VILLA_RASPADURA,
} from '../src/world/planUrbano';

describe('VIA-02: planificación urbana desde plantilla', () => {
    it('construye los segmentos, cruces, manzanas y nueve lotes de Villa Raspadura', () => {
        const plano = crearPlanUrbano();

        expect(plano.nombre).toBe('Villa Raspadura');
        expect(plano.vias.length).toBeGreaterThan(VILLA_RASPADURA.vias.length);
        expect(plano.cruces.length).toBeGreaterThan(0);
        expect(plano.manzanas).toHaveLength(8);
        expect(plano.lotes).toHaveLength(9);
        expect(plano.puertas).toHaveLength(4);
    });

    it('valida la plantilla aprobada: lotes separados, con calle y conectados a todas las puertas', () => {
        expect(validarPlanUrbano(crearPlanUrbano())).toEqual([]);
    });

    it('no comparte perfiles mutables con la plantilla de entrada', () => {
        const plano = crearPlanUrbano();
        plano.perfiles.calle!.calzada = 99;

        expect(VILLA_RASPADURA.perfiles.calle!.calzada).toBe(6);
    });

    it('detecta lotes solapados y lotes cuya fachada no da a una vía', () => {
        const plano = crearPlanUrbano();
        const [primero, segundo] = plano.lotes;
        segundo!.x0 = primero!.x0;
        segundo!.y0 = primero!.y0;
        segundo!.x1 = primero!.x1;
        segundo!.y1 = primero!.y1;
        segundo!.ancho = primero!.ancho;
        segundo!.fondo = primero!.fondo;

        expect(validarPlanUrbano(plano).some((error) => error.codigo === 'lotes-solapados')).toBe(true);

        const sinCalle = crearPlanUrbano();
        sinCalle.vias = [];
        expect(validarPlanUrbano(sinCalle).some((error) => error.codigo === 'lote-sin-calle')).toBe(true);
    });

    it('detecta una vía desconectada del recorrido desde las puertas', () => {
        const plano = crearPlanUrbano();
        plano.vias.push({
            id: 'via_aislada:0',
            viaId: 'via_aislada',
            clase: 'sendero',
            desde: { x: 1000, y: 1000 },
            hasta: { x: 1010, y: 1000 },
            anchoCalzada: 1.8,
            anchoTotal: 1.8,
        });

        expect(validarPlanUrbano(plano).some((error) => error.codigo === 'plano-desconectado')).toBe(true);
    });

    it('impide árboles y piedras en lotes o calzadas, pero acepta una ubicación verde válida', () => {
        const plano = crearPlanUrbano();
        const errores = validarColocacionesUrbano(plano, {
            arboles: [
                { id: 'arbol_valido', x: 98, y: 102 },
                { id: 'arbol_en_avenida', x: 95, y: 128 },
                {
                    id: 'arbol_en_lote',
                    x: plano.lotes[0]!.x0 + plano.lotes[0]!.ancho / 2,
                    y: plano.lotes[0]!.y0 + plano.lotes[0]!.fondo / 2,
                },
            ],
            piedras: [
                { id: 'piedra_en_lote', x: plano.lotes[0]!.x0 + 1, y: plano.lotes[0]!.y0 + 1 },
                { id: 'piedra_en_calle', x: 95, y: 128 },
            ],
        });

        expect(errores.map((error) => `${error.codigo}:${error.elemento}`)).toContain(
            'arbol-en-calzada:arbol_en_avenida',
        );
        expect(errores.map((error) => `${error.codigo}:${error.elemento}`)).toContain('arbol-en-lote:arbol_en_lote');
        expect(errores.map((error) => `${error.codigo}:${error.elemento}`)).toContain('piedra-en-lote:piedra_en_lote');
        expect(errores.map((error) => `${error.codigo}:${error.elemento}`)).toContain(
            'piedra-en-calle:piedra_en_calle',
        );
        expect(errores.some((error) => error.elemento === 'arbol_valido')).toBe(false);
    });

    it('permite árboles en la franja verde de una avenida, fuera de la calzada y los lotes', () => {
        const errores = validarColocacionesUrbano(crearPlanUrbano(), {
            arboles: [{ id: 'arbol_grama', x: 95, y: 132.5 }],
        });

        expect(errores).toEqual([]);
    });
});
