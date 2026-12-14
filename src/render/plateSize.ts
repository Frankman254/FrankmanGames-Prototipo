// J15 / ARQ-05: tamaño de la placa de nombre de un enemigo, sin canvas.
// `measure(text, fontSize)` devuelve el ancho en píxeles del texto con esa fuente;
// enemyView.ts le pasa el canvas real y las pruebas una medida fija.

export const PLATE_W_MIN = 256;
export const PLATE_W_MAX = 2048;
export const FONT_SIZE_MIN = 20;
export const FONT_SIZE_DEFAULT = 40;
export const PLANE_WIDTH_DEFAULT = 2.4;
export const PLANE_WIDTH_MAX = 8;
/** Margen para el trazo (lineWidth/2 a cada lado) + padding visual: 7 + 7. */
export const PLATE_MARGIN = 14;

export interface PlateSize {
    width: number;
    fontSize: number;
    planeWidth: number;
}

/** Textura, fuente y plano que contienen el texto completo. */
export function plateSize(text: string, measure: (text: string, fontSize: number) => number): PlateSize {
    let fontSize = FONT_SIZE_DEFAULT;
    const textWidth = measure(text, fontSize) + PLATE_MARGIN * 2;
    if (textWidth <= PLATE_W_MIN) return { width: PLATE_W_MIN, fontSize, planeWidth: PLANE_WIDTH_DEFAULT };

    // Ampliar la textura para que quepa con la fuente por defecto (múltiplo de 64 para GPU).
    let width = Math.min(PLATE_W_MAX, Math.ceil(textWidth / 64) * 64);
    if (width >= textWidth) return { width, fontSize, planeWidth: planeFor(width) };

    // Ya en el máximo de textura: reducir la fuente hasta que quepa.
    width = PLATE_W_MAX;
    while (fontSize > FONT_SIZE_MIN) {
        fontSize--;
        if (measure(text, fontSize) + PLATE_MARGIN * 2 <= width)
            return { width, fontSize, planeWidth: planeFor(width) };
    }
    // Último recurso: fuente mínima, textura máxima.
    return { width: PLATE_W_MAX, fontSize: FONT_SIZE_MIN, planeWidth: PLANE_WIDTH_MAX };
}

function planeFor(width: number): number {
    return Math.min(PLANE_WIDTH_MAX, PLANE_WIDTH_DEFAULT * (width / PLATE_W_MIN));
}
