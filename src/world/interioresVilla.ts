// INTERIORES-01: iglesia y castillo de Villa Raspadura por dentro. Aquí va lo que bloquea el paso, con
// las mismas medidas que dibuja `scripts/blender/interiores_villa.py`. Puro: sin DOM ni render.
import type { Platform } from './steps';

export interface RoomSolid {
    x: number;
    z: number;
    w: number;
    d: number;
    round?: boolean;
}

export interface VillaRoom {
    ancho: number;
    fondo: number;
    solids: readonly RoomSolid[];
    platforms: readonly Platform[];
}

/** El mismo mueble repetido a los dos lados del pasillo. */
const pair = (ancho: number, s: RoomSolid): RoomSolid[] => [s, { ...s, x: ancho - s.x }];

export const IGLESIA: VillaRoom = {
    ancho: 16,
    fondo: 25,
    solids: [
        // Bancos: cada bloque se rodea por el pasillo o por la nave lateral. La caja es más estrecha que
        // el banco porque la rejilla ya aparta al personaje medio metro: con la medida justa, el pasillo
        // del centro quedaba cerrado.
        ...pair(16, { x: 5.35, z: 9.4, w: 2.4, d: 9 }),
        ...[4.2, 8.6, 13, 17.4].flatMap((z) => pair(16, { x: 3.2, z, w: 0.62, d: 0.62 })),
        // Comulgatorio, altar y retablo.
        ...pair(16, { x: 3.65, z: 18.95, w: 5.3, d: 0.3 }),
        { x: 8, z: 21.6, w: 3.5, d: 1.2 },
        { x: 8, z: 24.2, w: 8.8, d: 0.9 },
        ...pair(16, { x: 4.6, z: 20.4, w: 0.5, d: 0.5, round: true }),
        ...pair(16, { x: 1.35, z: 23.4, w: 0.7, d: 0.7, round: true }),
        // Pila, púlpito con su escalera, confesionario, velas de ofrenda y mesa de la sacristana.
        { x: 2, z: 3, w: 0.8, d: 0.8, round: true },
        { x: 2.1, z: 16, w: 1.9, d: 2.8 },
        { x: 14.8, z: 8.6, w: 1.5, d: 2.9 },
        { x: 14.7, z: 14.4, w: 0.9, d: 1.9 },
        { x: 1.3, z: 12, w: 1, d: 1.9 },
        ...pair(16, { x: 5.7, z: 17.7, w: 0.5, d: 0.5, round: true }),
    ],
    platforms: [{ x: 8, z: 21.7, w: 15, d: 6, height: 0.36, run: 0.5, steps: 2 }],
};

/** Muro interior del castillo con sus dos pasos de 2,4 m. */
const wall = (x: number): RoomSolid[] => [
    { x, z: 2.4, w: 0.5, d: 4.8 },
    { x, z: 11.75, w: 0.5, d: 9.1 },
    { x, z: 21.35, w: 0.5, d: 5.3 },
];
/** Tabique entre las dos piezas de un ala. */
const divider = (x: number): RoomSolid[] => [
    { x: x + 2.35, z: 11.8, w: 4.7, d: 0.4 },
    { x: x + 9.65, z: 11.8, w: 4.7, d: 0.4 },
];

export const CASTILLO: VillaRoom = {
    ancho: 44,
    fondo: 24,
    solids: [
        ...wall(12),
        ...wall(32),
        ...divider(0),
        ...divider(32),
        // Salón: columnas, braseros, mesas del banquete, armaduras, macetas y trono.
        ...[15.2, 28.8].flatMap((x) => [5.5, 10.5, 15.5].map((z) => ({ x, z, w: 1.3, d: 1.3 }))),
        ...[13.1, 30.9].flatMap((x) => [3.2, 8, 13].map((z) => ({ x, z, w: 0.7, d: 0.7, round: true }))),
        { x: 17.9, z: 9, w: 2.7, d: 6.6 },
        { x: 26.2, z: 9, w: 2.7, d: 6.6 },
        ...[13.3, 30.7].map((x) => ({ x, z: 10.6, w: 0.7, d: 0.7, round: true })),
        ...[16, 28].map((x) => ({ x, z: 17.6, w: 0.7, d: 0.7, round: true })),
        ...[18.4, 25.6].map((x) => ({ x, z: 18.1, w: 0.5, d: 0.5, round: true })),
        { x: 22, z: 22.6, w: 6.4, d: 1.2 },
        // Cocina.
        { x: 1.6, z: 9.9, w: 2.4, d: 2.8 },
        { x: 5.6, z: 6.2, w: 1.5, d: 3.2 },
        { x: 0.75, z: 4.6, w: 0.6, d: 4.2 },
        { x: 10.4, z: 1.9, w: 2.2, d: 2 },
        { x: 9.5, z: 10.8, w: 2.4, d: 0.8 },
        { x: 3, z: 1.6, w: 1.2, d: 0.9 },
        // Cuartel.
        ...[1.7, 4.3, 6.9].map((x) => ({ x, z: 21.4, w: 1.3, d: 3.8 })),
        { x: 10.6, z: 23.1, w: 2.2, d: 0.5 },
        ...[17.6, 15.8].map((z) => ({ x: 1.4, z, w: 0.7, d: 0.7, round: true })),
        { x: 9.3, z: 14, w: 1.1, d: 0.6 },
        { x: 5.6, z: 15.6, w: 2.8, d: 2.8, round: true },
        // Biblioteca.
        { x: 38, z: 23.2, w: 10.6, d: 0.7 },
        { x: 43.2, z: 17, w: 0.7, d: 8.2 },
        { x: 37.8, z: 17.4, w: 2.6, d: 1.3 },
        { x: 37.8, z: 18.7, w: 0.5, d: 0.5 },
        { x: 34.2, z: 14.4, w: 0.9, d: 0.9, round: true },
        // Sala del consejo.
        { x: 37.8, z: 5.6, w: 6.3, d: 4.5 },
        { x: 42.9, z: 5.6, w: 1, d: 2.8 },
        ...[33.4, 42.8].map((x) => ({ x, z: 1.5, w: 0.6, d: 0.6, round: true })),
        ...[33.2, 42.8].map((x) => ({ x, z: 10.7, w: 0.5, d: 0.5, round: true })),
    ],
    platforms: [{ x: 22, z: 21.65, w: 8, d: 3.7, height: 0.72, run: 1.5, steps: 3 }],
};
