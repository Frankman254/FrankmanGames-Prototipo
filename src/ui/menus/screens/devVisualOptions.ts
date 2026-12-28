// Opciones › Desarrollo: revelado de la escena (LUZ-01), modo de iluminación y luz del
// personaje (LUZ-02, LUZ-03) y letra de los números de daño
// (UI-05). Se guardan aparte de las opciones de la partida (`render/devVisual`) y se
// aplican al momento; la muestra de abajo dibuja el número como saldrá en el juego.
import {
    AIM_SKINS,
    BANNER_FRAMES,
    CRIT_MARKS,
    CRIT_MOTIONS,
    DAMAGE_FONTS,
    DAMAGE_MOTIONS,
    DAMAGE_STYLES,
    DEV_VISUAL_DEFAULTS,
    DEV_VISUAL_LIMITS,
    ENEMY_SPELL_LOOKS,
    GRADE_STYLES,
    TONEMAPS,
    UI_FINISHES,
    UI_FRAMES,
    UI_HEAD_TEXTURES,
    UI_TEXTURES,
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
const GRADE_NAMES = { intenso: 'Intenso (el de siempre)', limpio: 'Limpio (más claro, colores fieles)' };
const STYLE_NAMES = {
    limpio: 'Limpio (contorno fino)',
    resplandor: 'Resplandor (halo de su elemento)',
    relieve: 'Relieve',
    bloque: 'Bloque 3D',
    plano: 'Plano',
    macizo: '3D · Macizo',
    oro: '3D · Oro con canto de su elemento',
    gema: '3D · Gema tallada',
    caramelo: '3D · Caramelo brillante',
    escalones: '3D · Mola en escalones',
    tallado: '3D · Hundido en placa',
    neon: '3D · Neón con estela',
};
const MOTION_NAMES = { salta: 'Salta a un lado', sube: 'Sube recto', quieto: 'Casi quieto' };
const RELIEF_NAMES = {
    filigrana: 'Filigrana (oro y perlas)',
    huaca: 'Huaca (oro batido y jade)',
    caoba: 'Caoba (madera tallada y latón)',
    forja: 'Forja (balcón de hierro y oro)',
    nacar: 'Nácar (concha y plata)',
    nimbo: 'Nubes labradas (oro y rubí)',
    barro: 'Barro pintado (tinaja y soles)',
    coral: 'Arrecife (coral, concha y estrella)',
    orquidea: 'Orquídeas (flor y bejuco)',
    espejos: 'Diablico (espejos y plumas)',
};
const TEXTURE_NAMES = {
    ninguna: 'Ninguna (color liso)',
    lino: 'Lino tejido',
    petate: 'Petate trenzado',
    mola: 'Mola en laberinto',
    caoba: 'Veta de caoba',
    cuero: 'Cuero repujado',
    barro: 'Barro bruñido',
    martillo: 'Metal martillado',
    encaje: 'Encaje de pollera',
    marmol: 'Mármol con vetas',
    papel: 'Papel artesanal',
    olas: 'Olas',
    hojas: 'Hojas de monte',
};
const HEAD_TEXTURE_NAMES = { ...TEXTURE_NAMES, igual: 'La misma de la ventana' };
const FINISH_NAMES = {
    mola: 'Mola (el de siempre)',
    labrado: 'Labrado (bisel de metal)',
    vidrio: 'Vidrio (brillo suave)',
    piedra: 'Piedra tallada (hundida)',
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
    estrella: '3D · Estrella facetada',
    rayo: '3D · Rayo',
    garra: '3D · Tres zarpazos',
    diablico: '3D · Máscara de diablico',
    cartel: '3D · Cartel «¡CRÍTICO!»',
    ninguno: 'Sin aviso',
};
const ENEMY_SPELL_NAMES = {
    criatura: 'El de cada criatura',
    sello: 'Sello de mola',
    emisor: 'Sale del enemigo',
    suelo: 'Suelo vivo',
    cielo: 'Cae del cielo',
    actual: 'El de antes: aviso rojo',
};
const CRIT_MOTION_NAMES = {
    sello: 'Cae como un sello (el de siempre)',
    moneda: 'Gira como una moneda',
    resorte: 'Rebota como un resorte',
    zarpazo: 'Entra de lado, de golpe',
    latido: 'Late dos veces',
    temblor: 'Cae y tiembla',
};

export function devVisualOptions(): HTMLElement[] {
    const refreshers: (() => void)[] = [];
    const set = (patch: Partial<DevVisual>): void => {
        setDevVisual(patch);
        preview.restart();
        if ('uiFrame' in patch || 'bannerFrame' in patch) banner.restart();
    };
    const pick = <
        K extends 'uiFrame' | 'bannerFrame' | 'uiTexture' | 'uiHeadTexture' | 'uiFinish' | 'tonemap' | 'gradeStyle' | 'damageFont' | 'damageStyle' | 'damageMotion' | 'critMark' | 'critMotion' | 'lightMode' | 'enemySpells' | 'aimSkin',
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
    const lightCheck = (key: 'fairyLight' | 'enemyLight' | 'critWaves' | 'critSparks' | 'damageSway' | 'uiTextureHud'): HTMLInputElement => {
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
    const deg = (v: number): string => `${Math.round(v)}°`;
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
        h('h4', { text: 'Texturas y botones de las ventanas' }),
        pick('Textura de las ventanas', 'uiTexture', UI_TEXTURES, (v) => TEXTURE_NAMES[v]),
        pick('Textura de la cabecera', 'uiHeadTexture', UI_HEAD_TEXTURES, (v) => HEAD_TEXTURE_NAMES[v]),
        slider('Fuerza de la textura', 'uiTextureForce', pct),
        h(
            'label.opt-row.check',
            null,
            h('span', { text: 'También en la barra, el chat y las misiones' }),
            lightCheck('uiTextureHud'),
        ),
        pick('Acabado de los botones', 'uiFinish', UI_FINISHES, (v) => FINISH_NAMES[v]),
        h('p.hint', { text: 'La textura solo aclara y oscurece: el color sigue siendo el del tema.' }),
        h('h4', { text: 'Imagen de la escena' }),
        pick('Curva de tono', 'tonemap', TONEMAPS, (v) => TONEMAP_NAMES[v]),
        pick('Color con estilo pintura', 'gradeStyle', GRADE_STYLES, (v) => GRADE_NAMES[v]),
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
            h('h4', { text: 'Volumen y giro del número' }),
            slider('Fondo de las letras', 'damageDepth', times),
            slider('Hacia dónde cae el fondo', 'damageDepthAngle', deg),
            slider('Inclinación', 'damageTilt', deg),
            slider('Giro en fuga', 'damageTurn', deg),
            slider('Letra tumbada', 'damageLean', deg),
            h(
                'label.opt-row.check',
                null,
                h('span', { text: 'Se inclina hacia el lado por el que salta' }),
                lightCheck('damageSway'),
            ),
            h('h4', { text: 'Aviso de crítico' }),
            pick('Diseño', 'critMark', CRIT_MARKS, (v) => CRIT_NAMES[v]),
            pick('Entrada', 'critMotion', CRIT_MOTIONS, (v) => CRIT_MOTION_NAMES[v]),
            slider('Tamaño del aviso', 'critMarkSize', times),
            slider('Duración del aviso', 'critMarkTime', times),
            h('label.opt-row.check', null, h('span', { text: 'Ondas doradas' }), critWaves),
            h('label.opt-row.check', null, h('span', { text: 'Chispas al caer' }), lightCheck('critSparks')),
            h('p.hint', {
                text: 'La muestra de arriba se mueve igual que en la pelea. El aviso sale solo sobre quien golpea.',
            }),
        ),
        h('h4', { text: 'Hechizos de los enemigos' }),
        pick('Dibujo de sus hechizos', 'enemySpells', ENEMY_SPELL_LOOKS, (v) => ENEMY_SPELL_NAMES[v]),
        h('p.hint', {
            text: 'Cada criatura tiene su estilo. Aquí se puede ver uno solo en todas, o el aviso rojo de antes. El área y los tiempos no cambian.',
        }),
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
