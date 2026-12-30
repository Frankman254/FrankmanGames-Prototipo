// Iconos de «Mis conjuntos» (creador, 2026-12-29). Dibujos provisionales propios, trazados a mano aquí;
// los definitivos los hace Codex (CDX-ICO-16) y entrarán con el mismo id.
import type { LoadoutIcon } from '../../rpg/loadouts';

/** Nombre, color y trazo (lienzo de 24). */
const ART: Record<LoadoutIcon, { name: string; color: string; body: string }> = {
    fuego: { name: 'Fuego', color: '#ff7a33', body: '<path d="M12 2c1 4 6 6 6 12a6 6 0 0 1-12 0c0-3 2-4 2-7 2 1 3 2 3 4 2-2 2-5 1-9z"/>' },
    agua: { name: 'Agua', color: '#4aa8ff', body: '<path d="M12 2c4 6 7 9 7 13a7 7 0 0 1-14 0c0-4 3-7 7-13z"/>' },
    aire: { name: 'Aire', color: '#9fe6c8', body: '<path d="M2 9h11a3 3 0 1 0-3-4M2 13h16a3 3 0 1 1-3 4M2 17h8a2 2 0 1 1-2 3" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/>' },
    tierra: { name: 'Tierra', color: '#c49a5a', body: '<path d="M1 21 9 5l5 9 2-4 7 11z"/>' },
    escarcha: { name: 'Escarcha', color: '#a9e4ff', body: '<path d="M12 2v20M3.3 7l17.4 10M20.7 7 3.3 17M9 3.5l3 3 3-3M9 20.5l3-3 3 3" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/>' },
    rayo: { name: 'Rayo', color: '#ffe04a', body: '<path d="M14 1 4 14h6l-2 9 11-14h-7z"/>' },
    dano: { name: 'Daño', color: '#ff5a4a', body: '<path d="M21 2 9 13l2 2L22 4zM7 12l5 5-1.5 1.5-1.8-1.8L4 21.5 2.5 20l4.8-4.7L5.5 13.5z"/>' },
    critico: { name: 'Crítico', color: '#ffb52e', body: '<path d="m12 1 2.6 7L22 6l-4.5 6 4.5 6-7.4-2L12 23l-2.6-7L2 18l4.5-6L2 6l7.4 2z"/>' },
    vida: { name: 'Vida', color: '#f0485c', body: '<path d="M12 21C5 16 2 12 2 8a5 5 0 0 1 10-2 5 5 0 0 1 10 2c0 4-3 8-10 13z"/>' },
    defensa: { name: 'Defensa', color: '#8fb0d8', body: '<path d="M12 2l9 3v7c0 5-4 8-9 10-5-2-9-5-9-10V5z"/>' },
    curacion: { name: 'Curación', color: '#7fe08a', body: '<path d="M9 3h6v6h6v6h-6v6H9v-6H3V9h6z"/>' },
    velocidad: { name: 'Velocidad', color: '#7ff0e0', body: '<path d="M3 4l9 8-9 8zM12 4l9 8-9 8z"/>' },
    recurso: { name: 'Recurso', color: '#b48cff', body: '<path d="M12 1l7 8-7 14L5 9zM12 5 8.5 9h7z" fill-rule="evenodd"/>' },
    botin: { name: 'Botín', color: '#ffcf4a', body: '<path d="M3 10a5 5 0 0 1 5-6h8a5 5 0 0 1 5 6zM3 12h7v3h4v-3h7v8H3z"/>' },
    experiencia: { name: 'Experiencia', color: '#c9a0ff', body: '<path d="m12 1.5 3 7 7.5.6-5.7 5 1.8 7.4L12 17.5 5.4 21.5l1.8-7.4-5.7-5L9 8.5z"/>' },
    carga: { name: 'Carga', color: '#d8925a', body: '<path d="M8 6a4 4 0 0 1 8 0h1a3 3 0 0 1 3 3v10a3 3 0 0 1-3 3H7a3 3 0 0 1-3-3V9a3 3 0 0 1 3-3zm2 0h4a2 2 0 0 0-4 0zM7 13v5h10v-5z" fill-rule="evenodd"/>' },
    oficio: { name: 'Oficio', color: '#d0b48a', body: '<path d="M3 3h11l5 5h-6v3h-3V8H3zM10 12h3v10h-3z"/>' },
    jefe: { name: 'Jefes', color: '#ff8f6a', body: '<path d="M2 6l5 4 5-7 5 7 5-4-2 12H4zM4 20h16v2H4z"/>' },
};

export const loadoutIconName = (id: LoadoutIcon): string => ART[id].name;
export const loadoutIconSvg = (id: LoadoutIcon): string =>
    `<svg viewBox="0 0 24 24" fill="currentColor" style="color:${ART[id].color}" aria-hidden="true">${ART[id].body}</svg>`;
