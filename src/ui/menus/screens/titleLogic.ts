export const TITLE_BACKGROUND_PATH = '/assets/art/portada/portada.jpg';

export function titleBackgroundUrl(backgrounds: Record<string, string>): string | null {
    return backgrounds[TITLE_BACKGROUND_PATH] ?? null;
}