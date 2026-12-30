// Emblemas de «Mis conjuntos» (creador, 2026-12-29), modelados por Codex (CDX-ICO-16).
import type { LoadoutIcon } from '../../rpg/loadouts';
import { artIcon } from './artIcons';

const NAMES: Record<LoadoutIcon, string> = {
    fuego: 'Fuego',
    agua: 'Agua',
    aire: 'Aire',
    tierra: 'Tierra',
    escarcha: 'Escarcha',
    rayo: 'Rayo',
    dano: 'Daño',
    critico: 'Crítico',
    vida: 'Vida',
    defensa: 'Defensa',
    curacion: 'Curación',
    velocidad: 'Velocidad',
    recurso: 'Recurso',
    botin: 'Botín',
    experiencia: 'Experiencia',
    carga: 'Carga',
    oficio: 'Oficio',
    jefe: 'Jefes',
};

export const loadoutIconName = (id: LoadoutIcon): string => NAMES[id];
export const loadoutIconHtml = (id: LoadoutIcon): string => artIcon('conjuntos', id) ?? '';
/** Lo que enseña un conjunto en un hueco: su emblema o, sin él, su número. */
export const loadoutMark = (icon: LoadoutIcon | undefined, index: number): string =>
    icon ? loadoutIconHtml(icon) : `<b class="loadout-num">${index + 1}</b>`;
