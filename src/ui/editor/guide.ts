// Guía de uso dentro del editor (F1). La versión larga está en docs/GUIA_DESARROLLO.md.
import { h } from './dom';

const KEYS: Array<[string, Array<[string, string]>]> = [
    [
        'Orientar una pieza',
        [
            ['G', 'Mover: la pieza sigue al ratón'],
            ['R', 'Girar'],
            ['S', 'Cambiar de tamaño'],
            ['X  o  Z', 'Con G puesto: mover sólo a lo ancho o sólo a lo hondo'],
            ['0–9', 'Escribir la medida: G X 2 = dos metros; R 45 = 45 grados; S 1.5 = una vez y media'],
            ['Mayús', 'Movimiento fino'],
            ['Ctrl', 'Saltos exactos (medio metro, 15 grados)'],
            ['Clic  o  Intro', 'Dejarla así'],
            ['Esc  o  clic derecho', 'Dejarla como estaba'],
        ],
    ],
    [
        'Piezas',
        [
            ['Clic', 'Elegir'],
            ['Mayús + D', 'Duplicar y mover la copia'],
            ['Supr  o  X', 'Borrar'],
            ['F', 'Llevar la cámara a la pieza'],
            ['R al colocar', 'Girar 15 grados antes de soltarla'],
            ['Esc', 'Soltar lo que tengas en la mano'],
        ],
    ],
    [
        'Cámara',
        [
            ['Botón derecho', 'Girar la vista'],
            ['Botón del medio', 'Desplazar'],
            ['Rueda', 'Acercar y alejar'],
            ['Flechas  o  W A S D', 'Pasear (con una pieza elegida, sólo las flechas)'],
        ],
    ],
    [
        'Trabajo',
        [
            ['Ctrl + Z / Ctrl + Y', 'Deshacer y rehacer'],
            ['Ctrl + S', 'Guardar'],
            ['B', 'Pincel de suelo'],
            ['P', 'Probar el mapa jugando; Esc vuelve al editor'],
            ['F1', 'Esta guía'],
        ],
    ],
];

const STEPS: Array<[string, string]> = [
    [
        'Crea el mapa',
        'Pulsa el nombre del sitio, arriba a la izquierda, y elige «Mapa nuevo». Ponle nombre, tamaño y suelo.',
    ],
    [
        'Pinta el suelo',
        'Con el pincel (B) dibuja caminos de tierra, losas, arena o agua. El pasto sale solo, en matas de verdad. Por el agua no se camina.',
    ],
    [
        'Pon las piezas',
        'Escoge una tarjeta de la izquierda y haz clic en el suelo. Puedes seguir poniendo copias; Esc para soltarla.',
    ],
    ['Oriéntalas', 'Haz clic en una pieza y usa G, R y S como en Blender.'],
    [
        'Dale vida',
        'En «Criaturas» y «Personajes» están los del juego. El nivel de cada criatura se cambia a la derecha.',
    ],
    ['Sitúa la llegada', 'Mueve el «Inicio del jugador» y la «Piedra Pintada»: por ella se entra y se sale.'],
    ['Pruébalo', 'Pulsa «Probar» (P) y camínalo con tu personaje. Esc te devuelve al editor.'],
    [
        'Ábrelo',
        'Guarda (Ctrl + S) y activa «Abierto a los jugadores»: aparece en la Piedra Pintada de Villa Raspadura.',
    ],
];

export function guideBody(): HTMLElement {
    return h(
        'div',
        { class: 'ed-guide' },
        h(
            'section',
            {},
            h('h3', {}, 'Tu primer mapa, paso a paso'),
            h(
                'ol',
                {},
                STEPS.map(([t, d]) => h('li', {}, h('b', {}, t), h('span', {}, d))),
            ),
        ),
        h(
            'section',
            { class: 'ed-guide-keys' },
            KEYS.map(([title, rows]) =>
                h(
                    'div',
                    {},
                    h('h3', {}, title),
                    rows.map(([k, d]) => h('p', {}, h('kbd', {}, k), h('span', {}, d))),
                ),
            ),
        ),
        h(
            'p',
            { class: 'ed-guide-note' },
            'En el mundo exterior y en las mazmorras funciona igual, con dos diferencias: las casas y la utilería del mundo giran de 90 en 90 grados, y el pincel marca por dónde se puede caminar en vez de pintar el suelo.',
        ),
    );
}
