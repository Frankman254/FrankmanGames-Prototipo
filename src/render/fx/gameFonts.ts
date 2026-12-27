// Letras del juego (`assets/fonts/`, licencia OFL, PROCEDENCIA.md). Van dentro del paquete para que
// los números se vean igual en Windows y en Mac. Hasta que cargan se usa la letra del sistema.
const FILES = import.meta.glob('/assets/fonts/*.ttf', { query: '?url', import: 'default', eager: true }) as Record<
    string,
    string
>;

/** Nombre con el que cada archivo entra en el CSS. */
export const GAME_FONT_FILES = {
    'FG Lilita': 'LilitaOne-Regular',
    'FG Titan': 'TitanOne-Regular',
    'FG Changa': 'ChangaOne-Regular',
    'FG Philosopher': 'Philosopher-Bold',
    'FG Bangers': 'Bangers-Regular',
} as const;

let ready: Promise<void> | null = null;

/** Carga las letras una sola vez. Nunca falla: sin ellas se sigue con las del sistema. */
export function loadGameFonts(): Promise<void> {
    if (ready) return ready;
    if (typeof FontFace === 'undefined' || typeof document === 'undefined') return (ready = Promise.resolve());
    ready = Promise.all(
        Object.entries(GAME_FONT_FILES).map(async ([family, file]) => {
            const url = FILES[`/assets/fonts/${file}.ttf`];
            if (!url) return;
            try {
                document.fonts.add(await new FontFace(family, `url("${url}")`).load());
            } catch (e) {
                console.warn(`[letras] no se pudo cargar ${file}`, e);
            }
        }),
    ).then(() => undefined);
    return ready;
}
