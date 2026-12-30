export const LOADING_TIPS = [
    'Las Piedras Pintadas recuerdan dónde despiertas al caer.',
    'Mantén pulsado el botón de andar y el personaje sigue al cursor.',
    'Los monstruos cerca de tu nivel dan más experiencia; los muy débiles, casi nada.',
    'Con lluvia el fuego pega menos; con sol fuerte, más.',
    'En Características puedes escribir cuántos puntos gasta cada «+», o gastarlos todos con «Todo».',
    'Cuanto más hondo bajas en la cripta, mejores son sus cofres.',
    'En forma espectral no se puede viajar: busca un Alzador.',
    'Las puertas cerradas de la cripta se abren con un clic al llegar a ellas.',
    'Los objetos que no caben en la mochila pueden esperar en el banco de El Cruce.',
];

export function loadingProgressPercent(progress: number): number {
    return Math.round(Math.max(0, Math.min(1, progress)) * 100);
}

export function nextLoadingTipIndex(index: number): number {
    return (index + 1) % LOADING_TIPS.length;
}

/** Consejos que hablan de la Cripta: solo se ven al cargar la Cripta, no en otras mazmorras ni viajes. */
export const CRYPT_ONLY_TIPS: ReadonlySet<string> = new Set(LOADING_TIPS.filter((t) => /\bcripta\b/i.test(t)));

/** Siguiente consejo que encaja con el destino (`zone`, `crypt` para la Cripta). */
export function nextLoadingTipIndexFor(index: number, zone?: string): number {
    let i = index;
    for (let k = 0; k < LOADING_TIPS.length; k++) {
        i = nextLoadingTipIndex(i);
        if (zone === 'crypt' || !CRYPT_ONLY_TIPS.has(LOADING_TIPS[i]!)) return i;
    }
    return nextLoadingTipIndex(index);
}

export function selectLoadingBackground(images: readonly string[], randomValue: number): string | null {
    if (images.length === 0) return null;
    const bounded = Number.isFinite(randomValue) ? Math.max(0, Math.min(1 - Number.EPSILON, randomValue)) : 0;
    return images[Math.floor(bounded * images.length)] ?? images[0] ?? null;
}

/** Las seis pantallas de Codex que el creador aprobó (2026-12-30). */
export const STAGE_STYLES = ['bitacora', 'horizonte', 'umbral', 'piedra', 'carta', 'faro'] as const;
export type StageStyle = (typeof STAGE_STYLES)[number];
/** `variada` reparte las seis; las tres últimas son las tarjetas anteriores. */
export const LOADING_STYLES = ['variada', ...STAGE_STYLES, 'clasico', 'postal', 'panoramico'] as const;
export type LoadingStyle = (typeof LOADING_STYLES)[number];
/** Dibujo que se mueve junto a la barra en Bitácora, Horizonte y Umbral. `propia`: el de cada una. */
export const LOADING_MOTIONS = ['propia', 'aguja', 'marea', 'pulso'] as const;
export type LoadingMotion = (typeof LOADING_MOTIONS)[number];

/** Escena que toca ahora; null = tarjeta de las anteriores. Con `variada` nunca repite la última. */
export function resolveStage(style: string | undefined, random: number, last?: StageStyle | null): StageStyle | null {
    if ((STAGE_STYLES as readonly string[]).includes(style ?? '')) return style as StageStyle;
    if (style !== 'variada') return null;
    const free = STAGE_STYLES.filter((s) => s !== last);
    return free[Math.min(free.length - 1, Math.floor(Math.max(0, random) * free.length))]!;
}

/** Diseño guardado. Las opciones de antes de estas pantallas llevaban «clásico» sin elegirlo: pasan a `variada`. */
export function savedLoadingStyle(raw: { loadingStyle?: unknown; loadingMotion?: unknown }): LoadingStyle {
    const s = raw.loadingStyle;
    if (!(LOADING_STYLES as readonly unknown[]).includes(s)) return 'variada';
    return s === 'clasico' && raw.loadingMotion === undefined ? 'variada' : (s as LoadingStyle);
}

/** El número y la escena persiguen el avance real; en el remate llegan enseguida. */
export function stageStep(shown: number, target: number, dt: number, arriving: boolean): number {
    return target <= shown ? shown : shown + (target - shown) * (1 - Math.exp(-dt * (arriving ? 14 : 5)));
}
