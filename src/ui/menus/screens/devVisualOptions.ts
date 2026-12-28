// Opciones › Desarrollo: revelado de la escena (LUZ-01), modo de iluminación y luz del
// personaje (LUZ-02, LUZ-03) y letra de los números de daño
// (UI-05). Se guardan aparte de las opciones de la partida (`render/devVisual`) y se
// aplican al momento; la muestra de abajo dibuja el número como saldrá en el juego.
import {
    AIM_SKINS,
    BANNER_FRAMES,
    CRIT_MARKS,
    DAMAGE_FONTS,
    DAMAGE_MOTIONS,
    DAMAGE_STYLES,
    DEV_VISUAL_DEFAULTS,
    DEV_VISUAL_LIMITS,
    TONEMAPS,
    UI_FRAMES,
    devVisual,
    setDevVisual,
    type DamageFont,
    type DevVisual,
} from '../../../render/devVisual';
import { LIGHT_MODE_DEFS, LIGHT_MODES } from '../../../render/lightModes';
import { button, h } from '../dom';
import { bannerPreview } from './bannerPreview';
import { damagePreview } from './damagePreview';
import { devVisualOptionPatch } from './devVisualOptionsLogic';

const TONEMAP_NAMES = { aces: 'ACES (filmica, viva)', neutra: 'Neutra (Khronos)', ninguna: 'Ninguna (como antes)' };
const STYLE_NAMES = {
    limpio: 'Limpio (contorno fino)',
    resplandor: 'Resplandor (halo de su elemento)',
    relieve: 'Relieve',
    bloque: 'Bloque 3D',
    plano: 'Plano',
};
const MOTION_NAMES = { salta: 'Salta a un lado', sube: 'Sube recto', quieto: 'Casi quieto' };
const RELIEF_NAMES = {
    filigrana: 'Filigrana (oro y perlas)',
    huaca: 'Huaca (oro batido y jade)',
    caoba: 'Caoba (madera tallada y latón)',
    forja: 'Forja (balcón de hierro y oro)',
    nacar: 'Nácar (concha y plata)',
    nimbo: 'Nubes labradas (oro y rubí)',
};
const UI_FRAME_NAMES = {
    ...RELIEF_NAMES,
    nubes: 'Nubes (volutas doradas)',
    oro: 'Filo de oro',
    mola: 'Mola (triángulos y capas)',
    pollera: 'Pollera (encaje)',
    tembleque: 'Tembleque (flores de cuentas)',
    sobria: 'Sobria (una línea)',
    lisa: 'Lisa (sin adornos)',
};
const BANNER_NAMES = {
    ...RELIEF_NAMES,
    interfaz: 'El de la interfaz',
    placa: 'Placa de oro',
    nubes: 'Nubes en espiral (animado)',
    cinta: 'Cinta de tela',
    mola: 'Mola en capas',
    tembleque: 'Tembleque (flores que tiemblan)',
    lineas: 'Dos hilos',
};
const CRIT_NAMES = {
    filo: 'Filo dorado',
    sol: 'Sol de mola',
    sello: 'Sello en rombo',
    letrero: 'Letrero «¡CRÍTICO!»',
    clasico: 'El de antes',
    ninguno: 'Sin aviso',
};

export function devVisualOptions(): HTMLElement[] {
    const refreshers: (() => void)[] = [];
    const set = (patch: Partial<DevVisual>): void => {
        setDevVisual(patch);
        preview.restart();
        if ('uiFrame' in patch || 'bannerFrame' in patch) banner.restart();
    };
    const pick = <
        K extends 'uiFrame' | 'bannerFrame' | 'tonemap' | 'damageFont' | 'damageStyle' | 'damageMotion' | 'critMark' | 'lightMode' | 'aimSkin',
    >(
        label: string,
        key: K,
        list: readonly DevVisual[K][],
        name: (v: DevVisual[K]) => string,
    ): HTMLElement => {
        const sel = h('select', { 'data-opt': `dev.${key}` });
        for (const v of list) sel.appendChild(h('option', { value: v, text: name(v) }));
        sel.value = devVisual()[key];
        sel.addEventListener('change', () => set(devVisualOptionPatch(key, sel.value)));
        refreshers.push(() => (sel.value = devVisual()[key]));
        return h('label.opt-row.pick', null, h('span', { text: label }), sel);
    };
    const slider = (label: string, key: keyof typeof DEV_VISUAL_LIMITS, fmt: (v: number) => string): HTMLElement => {
        const L = DEV_VISUAL_LIMITS[key];
        const out = h('output', { text: fmt(devVisual()[key]) });
        const inp = h('input', { type: 'range', min: L.min, max: L.max, step: L.step, value: devVisual()[key] });
        inp.addEventListener('input', () => {
            set(devVisualOptionPatch(key, inp.value));
            out.textContent = fmt(devVisual()[key]);
        });
        refreshers.push(() => {
            inp.value = String(devVisual()[key]);
            out.textContent = fmt(devVisual()[key]);
        });
        return h('label.opt-row', null, h('span', { text: label }), inp, out);
    };
    const bloom = h('input', { type: 'checkbox', 'data-opt': 'dev.bloom' });
    bloom.checked = devVisual().bloom;
    bloom.addEventListener('change', () => set(devVisualOptionPatch('bloom', bloom.checked)));
    refreshers.push(() => (bloom.checked = devVisual().bloom));
    const hero = h('input', { type: 'checkbox', 'data-opt': 'dev.heroLight' });
    hero.checked = devVisual().heroLight;
    hero.addEventListener('change', () => set(devVisualOptionPatch('heroLight', hero.checked)));
    refreshers.push(() => (hero.checked = devVisual().heroLight));
    const lightCheck = (key: 'fairyLight' | 'enemyLight' | 'critWaves'): HTMLInputElement => {
        const c = h('input', { type: 'checkbox', 'data-opt': `dev.${key}` }) as HTMLInputElement;
        c.checked = devVisual()[key];
        c.addEventListener('change', () => set(devVisualOptionPatch(key, c.checked)));
        refreshers.push(() => (c.checked = devVisual()[key]));
        return c;
    };
    const fairyLight = lightCheck('fairyLight');
    const enemyLight = lightCheck('enemyLight');

    const critWaves = lightCheck('critWaves');
    const preview = damagePreview();
    const banner = bannerPreview();

    const pct = (v: number): string => `${Math.round(v * 100)} %`;
    const times = (v: number): string => `× ${v.toFixed(2).replace('.', ',')}`;
    const dec = (v: number): string => v.toFixed(2).replace('.', ',');
    const fonts = Object.keys(DAMAGE_FONTS) as DamageFont[];
    return [
        h('h4', { text: 'Marcos de la interfaz' }),
        h(
            'div.dmg-options',
            null,
            banner.el,
            pick('Estilo de toda la interfaz', 'uiFrame', UI_FRAMES, (v) => UI_FRAME_NAMES[v]),
            pick('Marco de los avisos', 'bannerFrame', BANNER_FRAMES, (v) => BANNER_NAMES[v]),
            h('p.hint', {
                text: 'El estilo cambia a la vez ventanas, barra, minimapa, chat, misiones y tarjetas. El marco de los avisos va con él, o se elige aparte.',
            }),
        ),
        h('h4', { text: 'Imagen de la escena' }),
        pick('Curva de tono', 'tonemap', TONEMAPS, (v) => TONEMAP_NAMES[v]),
        slider('Exposición', 'exposure', dec),
        slider('Contraste', 'contrast', dec),
        slider('Viveza del color', 'vibrance', (v) => String(v)),
        slider('Viñeta', 'vignette', pct),
        h('label.opt-row.check', null, h('span', { text: 'Resplandor (bloom, pase extra)' }), bloom),
        h('p.hint', {
            text: 'Revelado tipo HDR en un solo pase de pantalla (la escena en media precisión si la GPU lo permite): curva de tono, contraste, curvas de color y viñeta. El resplandor es otro pase y cuesta más. Es de esta máquina, no de la partida.',
        }),
        h('h4', { text: 'Iluminación' }),
        pick('Modo', 'lightMode', LIGHT_MODES, (v) => LIGHT_MODE_DEFS[v].name),
        h('label.opt-row.check', null, h('span', { text: 'Luz propia del personaje' }), hero),
        h('label.opt-row.check', null, h('span', { text: 'Luz del hada guía' }), fairyLight),
        h('label.opt-row.check', null, h('span', { text: 'Luz sobre los enemigos cercanos' }), enemyLight),
        h('p.hint', {
            text: 'Fuentes de luz de prueba: una, dos o las tres a la vez. Intensidad y alcance en data/fairy.json.',
        }),
        h('p.hint', {
            text: 'El modo sube la luz ambiente, hace que el suelo devuelva luz a los costados y bajos, y aclara las sombras. Original es la luz de antes. La luz del personaje va entera de noche y en la cripta, y tenue de día.',
        }),
        h('h4', { text: 'Números de daño' }),
        h(
            'div.dmg-options',
            null,
            preview.el,
            pick('Letra', 'damageFont', fonts, (v) => DAMAGE_FONTS[v].name),
            pick('Acabado', 'damageStyle', DAMAGE_STYLES, (v) => STYLE_NAMES[v]),
            pick('Movimiento', 'damageMotion', DAMAGE_MOTIONS, (v) => MOTION_NAMES[v]),
            slider('Tamaño', 'damageSize', times),
            slider('Duración', 'damageTime', times),
            slider('Grosor del contorno', 'damageOutline', times),
            slider('Tamaño del número crítico', 'critNumber', times),
            h('h4', { text: 'Aviso de crítico' }),
            pick('Diseño', 'critMark', CRIT_MARKS, (v) => CRIT_NAMES[v]),
            slider('Tamaño del aviso', 'critMarkSize', times),
            slider('Duración del aviso', 'critMarkTime', times),
            h('label.opt-row.check', null, h('span', { text: 'Ondas doradas' }), critWaves),
            h('p.hint', {
                text: 'La muestra de arriba se mueve igual que en la pelea. El aviso sale solo sobre quien golpea.',
            }),
        ),
        h('h4', { text: 'Indicador de apuntado' }),
        (() => {
            const sel = h('select', { 'data-opt': 'dev.aimSkin' });
            for (const s of AIM_SKINS) sel.appendChild(h('option', { value: s.id, text: s.name }));
            sel.value = devVisual().aimSkin;
            sel.addEventListener('change', () => set(devVisualOptionPatch('aimSkin', sel.value)));
            refreshers.push(() => (sel.value = devVisual().aimSkin));
            return h('label.opt-row.pick', null, h('span', { text: 'Skin' }), sel);
        })(),
        h('p.hint', {
            text: 'Cambia el aspecto del marcador del objetivo, la línea de trayectoria y el aro de aterrizaje mientras se apunta un hechizo. Las skins actuales usan geometría simple; las futuras pueden cargar modelos y texturas de Blender.',
        }),
        h(
            'div.opt-row.check',
            null,
            h('span', { text: 'Volver a lo propuesto' }),
            button('Restablecer', () => {
                set({ ...DEV_VISUAL_DEFAULTS });
                for (const r of refreshers) r();
            }),
        ),
    ];
}
