import { describe, expect, it } from 'vitest';
import { TITLE_BACKGROUND_PATH, titleBackgroundUrl } from '../../src/ui/menus/screens/titleLogic';

describe('titleBackgroundUrl', () => {
    it('elige portada.jpg cuando Vite encontró el archivo', () => {
        const imageUrl = '/assets/art/portada/portada.abc123.jpg';
        expect(titleBackgroundUrl({ [TITLE_BACKGROUND_PATH]: imageUrl })).toBe(imageUrl);
    });

    it('deja el fondo CSS actual si la portada no existe', () => {
        expect(titleBackgroundUrl({})).toBeNull();
        expect(titleBackgroundUrl({ '/assets/art/portada/otra.jpg': '/otra.jpg' })).toBeNull();
    });
});