// MARCOS-01 (creador, 2026-12-27): dibujos de los marcos de aviso que no se hacen solo con CSS.
// Todo sale de fórmulas de aquí: ni imágenes ni piezas ajenas. El movimiento está en
// `styles/rotulos.css`.

const f1 = (n: number): string => n.toFixed(1);

/**
 * Voluta de nube: entra por la punta de fuera y se enrolla hacia el centro. `dir` 1 = a la derecha.
 * `from` es el ángulo (en vueltas) donde empieza el enrollado.
 */
export function curlPath(cx: number, cy: number, r: number, turns: number, dir: 1 | -1, from: number): string {
    const steps = Math.ceil(turns * 14);
    const pts: string[] = [];
    for (let i = 0; i <= steps; i++) {
        const t = i / steps;
        const a = (from + dir * turns * t) * Math.PI * 2;
        // Se cierra más deprisa al final, como el rizo de una nube y no como un muelle.
        const rr = r * (1 - 0.86 * Math.pow(t, 0.8));
        pts.push(`${f1(cx + Math.cos(a) * rr)} ${f1(cy + Math.sin(a) * rr)}`);
    }
    return `M${pts.join('L')}`;
}

interface Stroke {
    d: string;
    /** Orden de salida (0 = primero) y grosor. */
    order: number;
    width: number;
}

/** Racimo de volutas de un costado: una cola que viene del texto y tres rizos de distinto tamaño. */
function cloudSide(): Stroke[] {
    return [
        { d: curlPath(74, 62, 34, 2.1, 1, 0.5).replace(/^M/, 'M188 104C140 112 44 108 40 62L'), order: 0, width: 5 },
        { d: curlPath(118, 34, 21, 1.8, 1, 0.5).replace(/^M/, 'M184 60C158 66 100 62 97 34L'), order: 1.6, width: 4 },
        { d: curlPath(30, 30, 15, 1.6, 1, 0.25).replace(/^M/, 'M66 22C56 40 42 47 30 45L'), order: 2.6, width: 3.2 },
        {
            d: curlPath(128, 100, 14, 1.5, -1, 0.5).replace(/^M/, 'M192 84C170 78 116 80 114 100L'),
            order: 2.1,
            width: 3.2,
        },
        { d: 'M4 96C22 116 60 120 104 118', order: 3, width: 2.4 },
    ];
}

/** Rizo doble que cierra el marco por abajo, en el centro. */
function cloudFoot(): Stroke[] {
    return [
        { d: curlPath(66, 13, 9, 1.5, -1, 0.25).replace(/^M/, 'M8 14C24 26 48 24 66 22L'), order: 2.4, width: 2.6 },
        { d: curlPath(94, 13, 9, 1.5, 1, 0.25).replace(/^M/, 'M152 14C136 26 112 24 94 22L'), order: 2.4, width: 2.6 },
    ];
}

const strokes = (list: Stroke[]): string =>
    list
        .map((s) => {
            const at = `pathLength="1" style="--o:${s.order}"`;
            return `<path class="nb-ink" ${at} stroke-width="${s.width + 4}" d="${s.d}"/><path class="nb-gold" ${at} stroke-width="${s.width}" d="${s.d}"/>`;
        })
        .join('');

/** Bruma que se junta detrás del texto. */
export function mistArt(): string {
    const puffs = [
        [50, 50, 62, 78],
        [22, 58, 34, 64],
        [78, 58, 34, 64],
        [36, 34, 30, 52],
        [64, 34, 30, 52],
        [50, 76, 44, 46],
    ]
        .map(
            ([x, y, w, hh], i) =>
                `<i style="left:${x! - w! / 2}%;top:${y! - hh! / 2}%;width:${w}%;height:${hh}%;--o:${i};--dx:${(x! - 50) * 1.6}px"></i>`,
        )
        .join('');
    return `<div class="nb-mist">${puffs}</div>`;
}

/** Nubes: la bruma, un racimo a cada lado y el rizo de abajo. */
export function cloudArt(): string {
    const side = strokes(cloudSide());
    return (
        mistArt() +
        `<svg class="nb-side left" viewBox="0 0 196 124" aria-hidden="true">${side}</svg>` +
        `<svg class="nb-side right" viewBox="0 0 196 124" aria-hidden="true">${side}</svg>` +
        `<svg class="nb-foot" viewBox="0 0 160 30" aria-hidden="true">${strokes(cloudFoot())}</svg>`
    );
}

/** Flor de tembleque: cuentas alrededor de un centro, sobre un alambre que tiembla. */
function beadFlower(x: number, y: number, r: number, petals: number, tone: string, order: number): string {
    const beads = Array.from({ length: petals }, (_, i) => {
        const a = (i / petals) * Math.PI * 2 - Math.PI / 2;
        return `<circle cx="${f1(x + Math.cos(a) * r)}" cy="${f1(y + Math.sin(a) * r)}" r="${f1(r * 0.48)}"/>`;
    }).join('');
    return (
        `<g class="tb-flor" style="--o:${order};transform-origin:${x}px ${y + r * 2}px"><g class="tb-${tone}">${beads}</g>` +
        `<circle class="tb-centro" cx="${x}" cy="${y}" r="${f1(r * 0.55)}"/></g>`
    );
}

export function beadArt(): string {
    const side =
        '<path class="tb-hilo" pathLength="1" d="M176 60C130 66 96 58 66 44M150 62C120 76 86 80 52 78M110 62C92 48 84 34 82 22"/>' +
        beadFlower(56, 40, 11, 8, 'nacar', 0) +
        beadFlower(82, 18, 8, 7, 'oro', 1) +
        beadFlower(44, 78, 8, 7, 'oro', 1.6) +
        beadFlower(100, 56, 7, 6, 'zona', 2) +
        beadFlower(22, 58, 6, 6, 'zona', 2.6);
    return (
        `<svg class="tb-side left" viewBox="0 0 180 100" aria-hidden="true">${side}</svg>` +
        `<svg class="tb-side right" viewBox="0 0 180 100" aria-hidden="true">${side}</svg>`
    );
}

/** MARCOS-02: marcos con relieve. Las piezas son imágenes (`assets/art/marcos/`) que pone `styles/rotulos.css`. */
export const reliefArt = (): string => `${mistArt()}<div class="rv-copete"></div>`;
