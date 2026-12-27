// ROTULOS-01 (creador, 2026-12-27): qué marco lleva cada aviso y de qué color es su gema.
import { describe, expect, it } from 'vitest';
import { bannerAccent, placeKind } from '../../src/ui/menus/bannerFrame';

describe('ROTULOS-01: avisos con marco', () => {
    it('distingue zona, zona segura y mazmorra', () => {
        expect(placeKind({ safe: false })).toBe('zona');
        expect(placeKind({ safe: true })).toBe('segura');
        expect(placeKind({ safe: false, dungeon: true })).toBe('mazmorra');
    });

    it('la gema toma un color de la zona que no se confunde con el oro del marco', () => {
        const golds = ['#e8b64c', '#c99a35', '#f0d67a', '#d9b84a', '#f0c14b'];
        for (const zone of ['raspadura', 'azuero', 'boquete', 'perlas', 'ancon', 'sabanas', 'fortuna'])
            expect(golds, zone).not.toContain(bannerAccent('zona', zone));
        expect(bannerAccent('zona', 'boquete')).not.toBe(bannerAccent('zona', 'raspadura'));
    });

    it('una mazmorra o un lugar sin paleta usan el color de su tipo', () => {
        expect(bannerAccent('mazmorra', 'raspadura')).toBe(bannerAccent('mazmorra'));
        expect(bannerAccent('zona', 'no-existe')).toBe(bannerAccent('zona'));
    });
});
