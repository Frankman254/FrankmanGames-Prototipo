// Editor del aspecto (cuerpo, cara, pelo y ropa) con muestras, deslizadores y color libre.
// Lo usan la creación de personaje (todo) y las pócimas de cambio (sólo colores o sólo cuerpo).
import type { CharacterSex } from '../../../rpg/contracts';
import { CHARACTER_SEXES } from '../../../rpg/contracts';
import {
    APPEARANCE_FACES,
    BROW_LABEL,
    BROW_STYLES,
    CLOTH_COLORS,
    defaultAppearance,
    EYE_COLORS,
    HAIR_COLORS,
    HAIR_CUT_LABEL,
    HAIR_CUTS,
    MODEL_SUPPORT,
    SKIN_TONES,
    parseHexColor,
    type Appearance,
    type BrowStyle,
    type HairCut,
} from '../../../rpg/appearance';
import { mergeAppearance } from '../../../rpg/makeover';
import { tr, trf } from '../../../i18n';
import type { Preview3d } from '../context';
import { button, clear, h } from '../dom';

// ─── Iconos propios (SVG en línea, dibujados para este juego) ─────────────────────────────

/** Busto de frente para elegir sexo. */
function sexIcon(sex: CharacterSex): string {
    const body =
        sex === 'masculino'
            ? // Hombros anchos, pelo corto, mandíbula marcada.
              `<path d="M8 46c1-9 7-13 16-13s15 4 16 13z"/>
               <path d="M17 19c0-6 3-10 7-10s7 4 7 10c0 6-3 11-7 11s-7-5-7-11z"/>
               <path d="M16.5 17c0-6 3.5-9.5 7.5-9.5S31.5 11 31.5 17c-2-3-5-4-7.5-4s-5.5 1-7.5 4z" class="hair"/>`
            : // Hombros estrechos, melena por los hombros.
              `<path d="M11 46c1-8 6-12 13-12s12 4 13 12z"/>
               <path d="M14.5 33c-1-4 0-9 1-14 1-7 4-11 8.5-11s7.5 4 8.5 11c1 5 2 10 1 14-2-1-4-2-5-4h-9c-1 2-3 3-5 4z" class="hair"/>
               <path d="M18 19c0-5 2.5-8.5 6-8.5s6 3.5 6 8.5c0 5.5-2.5 10-6 10s-6-4.5-6-10z"/>`;
    return `<svg viewBox="0 0 48 48" aria-hidden="true" class="cr-sex-svg">${body}</svg>`;
}

/** Cabeza con el peinado (piel y pelo con los colores elegidos). */
function hairIcon(cut: HairCut, skin: string, hair: string): string {
    const head = `<ellipse cx="20" cy="22" rx="8.5" ry="10" fill="#${skin}"/>`;
    const neck = `<path d="M15 30h10v6H15z" fill="#${skin}"/>`;
    const shapes: Record<HairCut, string> = {
        short: `<path d="M11 21c0-8 4-12 9-12s9 4 9 12c-2-4-5-6-9-6s-7 2-9 6z"/>`,
        long: `<path d="M10.5 34c-1-7-1-14 0-19 1.5-5 5-7 9.5-7s8 2 9.5 7c1 5 1 12 0 19-2-2-3-5-3-9v-7c-2-2-4-3-6.5-3s-4.5 1-6.5 3v7c0 4-1 7-3 9z"/>`,
        bun: `<circle cx="20" cy="6.5" r="4.2"/><path d="M11 21c0-8 4-11.5 9-11.5s9 3.5 9 11.5c-2-4-5-6.5-9-6.5s-7 2.5-9 6.5z"/>`,
        bald: `<path d="M12.5 18c1.5-4 4-6 7.5-6s6 2 7.5 6c-2-1.5-4.5-2.5-7.5-2.5s-5.5 1-7.5 2.5z" opacity="0.35"/>`,
    };
    return `<svg viewBox="0 0 40 40" aria-hidden="true">${neck}${head}<g fill="#${hair}" stroke="rgba(0,0,0,0.45)" stroke-width="0.6">${shapes[cut]}</g></svg>`;
}

/** Vista mínima de las marcas faciales ya configurables. */
function faceIcon(face: number, skin: string, hair: string, eyes: string): string {
    const marks = [
        '',
        '<g fill="#a46540"><circle cx="12" cy="23" r=".65"/><circle cx="15" cy="24" r=".65"/><circle cx="25" cy="24" r=".65"/><circle cx="28" cy="23" r=".65"/></g>',
        '<path d="M26 12 23 18 27 25" fill="none" stroke="#a05c4b" stroke-width="1.4"/>',
        '<g fill="#674230"><path d="M9 23 16 21 15 24 10 26Z"/><path d="M31 23 24 21 25 24 30 26Z"/></g>',
    ];
    return `<svg viewBox="0 0 40 44" aria-hidden="true"><path d="M12 35 12 28 28 28 28 35 34 39H6Z" fill="#${skin}"/><path d="M9 13Q9 5 20 5T31 13L30 25Q29 31 20 34Q11 31 10 25Z" fill="#${skin}" stroke="#6b4e37" stroke-width=".7"/><path d="M9 13Q9 5 20 5T31 13L27 11 24 7 18 13 13 10Z" fill="#${hair}"/><g fill="#${eyes}"><ellipse cx="15" cy="19" rx="2.4" ry="2.1"/><ellipse cx="25" cy="19" rx="2.4" ry="2.1"/></g><path d="M12 16l5-.6m6 0 5 .6M17 27q3 2 6 0" stroke="#${hair}" stroke-width=".9" fill="none" stroke-linecap="round"/>${marks[face] ?? ''}</svg>`;
}

/** Ojos con la forma de ceja elegida. */
function browIcon(style: BrowStyle, hair: string, thickness: number): string {
    const d: Record<BrowStyle, { path: string; w: number }> = {
        natural: { path: 'M5 13c3-2.5 7-3 11-1.5', w: 2.2 },
        thick: { path: 'M4.5 13.5c3.5-3 8-3.4 12-1.5', w: 3.6 },
        thin: { path: 'M5.5 12.5c3-1.8 7-2.2 10.5-1', w: 1.2 },
        arched: { path: 'M5 14c2-4.5 7-5.5 11-2', w: 2 },
        straight: { path: 'M4.5 12h12', w: 2.2 },
        angled: { path: 'M4.5 11.5 8 8.8 16.5 14', w: 2.4 },
        round: { path: 'M5 14c1.5-5.5 9.5-5.5 11 0', w: 2.2 },
        sad: { path: 'M4.5 15.5c3-1 8-3.5 12-6', w: 2.2 },
        short: { path: 'M9 12.5c2-1 4.5-1.4 7.5-.8', w: 3.2 },
    };
    const b = d[style];
    const eye = (x: number): string =>
        `<ellipse cx="${x}" cy="20" rx="4.2" ry="2.6" fill="#f3ece2"/><circle cx="${x}" cy="20" r="1.8" fill="#2a1d14"/>`;
    const brow = (tx: number, flip: boolean): string =>
        `<path d="${b.path}" transform="translate(${tx} 0)${flip ? ' scale(-1 1) translate(-21 0)' : ''}" stroke="#${hair}" stroke-width="${(b.w * (1 + thickness * (thickness > 0 ? 0.9 : 0.45))).toFixed(2)}" fill="none" stroke-linecap="round"/>`;
    return `<svg viewBox="0 0 42 28" aria-hidden="true">${brow(0, false)}${brow(21, true)}${eye(10.5)}${eye(31.5)}</svg>`;
}

/** Silueta teñida con los colores elegidos (cuando no hay vista 3D). */
export function figureSvg(a: Appearance, sex: CharacterSex): string {
    const fem = sex === 'femenino';
    const sy = 1 + a.height * 0.06;
    const sx = 1 + a.build * 0.1;
    const hairLong =
        a.hair === 'long' ? `<path d="M41 30c-3 8-3 18-1 26h20c2-8 2-18-1-26z" fill="#${a.hairColor}"/>` : '';
    const hairTop =
        a.hair === 'bald'
            ? ''
            : `<path d="M39 28c0-9 5-14 11-14s11 5 11 14c-3-4-6-6-11-6s-8 2-11 6z" fill="#${a.hairColor}"/>` +
              (a.hair === 'bun' ? `<circle cx="50" cy="12" r="5" fill="#${a.hairColor}"/>` : '');
    return `<svg viewBox="0 0 100 200" class="cr-figure" aria-hidden="true">
      <g transform="translate(50 196) scale(${sx} ${sy}) translate(-50 -196)">
        ${hairLong}
        <rect x="${fem ? 36 : 33}" y="44" width="${fem ? 28 : 34}" height="52" rx="10" fill="#${a.cloth}"/>
        <rect x="${fem ? 38 : 35}" y="88" width="${fem ? 24 : 30}" height="8" fill="#${a.trim}"/>
        <rect x="${fem ? 26 : 22}" y="48" width="9" height="46" rx="4.5" fill="#${a.cloth}"/>
        <rect x="${fem ? 65 : 69}" y="48" width="9" height="46" rx="4.5" fill="#${a.cloth}"/>
        <circle cx="${fem ? 30.5 : 26.5}" cy="98" r="4.5" fill="#${a.skin}"/>
        <circle cx="${fem ? 69.5 : 73.5}" cy="98" r="4.5" fill="#${a.skin}"/>
        <rect x="38" y="96" width="11" height="90" rx="5" fill="#${a.trim}"/>
        <rect x="51" y="96" width="11" height="90" rx="5" fill="#${a.trim}"/>
        <rect x="45" y="38" width="10" height="9" fill="#${a.skin}"/>
        <ellipse cx="50" cy="28" rx="11" ry="13" fill="#${a.skin}"/>
        ${hairTop}
      </g>
    </svg>`;
}

type Tab = 'cuerpo' | 'cara' | 'pelo' | 'ropa';
const TABS: readonly { id: Tab; label: string }[] = [
    { id: 'cuerpo', label: 'Cuerpo' },
    { id: 'cara', label: 'Cara' },
    { id: 'pelo', label: 'Pelo' },
    { id: 'ropa', label: 'Ropa' },
];
const SEX_LABEL: Record<CharacterSex, string> = { masculino: 'Masculino', femenino: 'Femenino' };

/** Colores del aspecto que admiten color libre. */
type ColorKey = 'skin' | 'hairColor' | 'cloth' | 'trim' | 'eyes';

export interface LookEditorOptions {
    /** `all`: la creación. `colors` y `body`: lo que cambia cada pócima. */
    part: 'all' | 'colors' | 'body';
    classId(): string;
    sex: CharacterSex;
    look: Appearance;
    /** Vista 3D a la que se le pide el encuadre de cada pestaña. */
    preview?: Preview3d | null;
    /** El aspecto cambió: repintar la vista. */
    refresh(): void;
    /** Cambió el sexo. */
    onSex?(): void;
}

export interface LookEditor {
    look(): Appearance;
    sex(): CharacterSex;
    /** Botones de sexo (la creación los pone bajo la vista 3D). */
    sexRow: HTMLElement;
    tabsRow: HTMLElement;
    pane: HTMLElement;
    randomize(): void;
    reset(): void;
    /** Cambió la clase: si el jugador no ha tocado nada, su aspecto por defecto. */
    classChanged(): void;
}

export function lookEditor(o: LookEditorOptions): LookEditor {
    const { part, refresh } = o;
    const preview = o.preview ?? null;
    let sex = o.sex;
    let look: Appearance = { ...o.look };
    /** Si el jugador ya tocó el aspecto, cambiar de clase o sexo no se lo deshace. */
    let touched = false;
    let tab: Tab = 'cuerpo';

    // Sexo con iconos.
    const sexRow = h('div.cr-sex', { role: 'radiogroup', 'aria-label': 'Sexo' });
    const renderSex = (): void => {
        clear(sexRow);
        for (const s of CHARACTER_SEXES) {
            const b = h(
                'button.cr-sex-btn',
                {
                    type: 'button',
                    role: 'radio',
                    'aria-checked': String(s === sex),
                    'data-sex': s,
                    title: SEX_LABEL[s],
                },
                h('span.cr-sex-ic', { html: sexIcon(s) }),
                h('span.cr-sex-name', { text: SEX_LABEL[s] }),
            );
            if (s === sex) b.classList.add('on');
            b.addEventListener('click', () => {
                if (sex === s) return;
                sex = s;
                if (!touched && part === 'all') look = defaultAppearance(o.classId(), sex);
                renderSex();
                o.onSex?.();
                renderLook();
            });
            sexRow.append(b);
        }
    };

    const tabsRow = h('div.cr-tabs', { role: 'tablist' });
    const pane = h('div.cr-pane', { role: 'tabpanel' });
    const set = (patch: Partial<Appearance>): void => {
        look = { ...look, ...patch };
        touched = true;
        renderLook();
    };
    const section = (label: string, pending: boolean, ...body: HTMLElement[]): HTMLElement =>
        h(
            'div.cr-opt',
            null,
            h(
                'div.cr-opt-head',
                null,
                h('span', { text: label }),
                pending
                    ? h('span.cr-pending', {
                          text: 'Pendiente del modelo',
                          title: 'Se guarda en tu personaje; el modelo 3D aún no lo enseña',
                      })
                    : null,
            ),
            ...body,
        );
    /**
     * Muestras más color libre (REB-12): selector del sistema y campo HEX. Mientras se arrastra
     * el selector o se escribe, sólo se tiñe la vista 3D y se ponen al día estas casillas; el
     * panel entero se rehace al soltar (iconos de peinado y cejas, muestra de la ropa).
     */
    const colorPicker = (key: ColorKey, colors: readonly string[], label: string): HTMLElement => {
        const sw = colors.map((c) => {
            const b = h('button.swatch', { type: 'button', title: `#${c}`, style: `--sw:#${c}` });
            b.addEventListener('click', () => apply(c, true));
            return b;
        });
        const picker = h('input.cr-color', {
            type: 'color',
            'aria-label': trf('{label}: color libre', { label: tr(label) }),
        });
        const field = h('input.cr-hex', {
            type: 'text',
            maxlength: 7,
            spellcheck: 'false',
            autocomplete: 'off',
            placeholder: '#rrggbb',
            'aria-label': trf('{label} en hexadecimal', { label: tr(label) }),
        });
        const sync = (): void => {
            const v = look[key];
            sw.forEach((b, i) => {
                const on = colors[i] === v;
                b.classList.toggle('on', on);
                b.setAttribute('aria-pressed', String(on));
            });
            picker.value = `#${v}`;
            picker.classList.toggle('on', !colors.includes(v));
            if (document.activeElement !== field) field.value = `#${v}`;
            field.classList.remove('bad');
            const sample = pane.querySelector<HTMLElement>('.cr-cloth-sample');
            sample?.style.setProperty('--a', `#${look.cloth}`);
            sample?.style.setProperty('--b', `#${look.trim}`);
        };
        const apply = (c: string, commit: boolean): void => {
            if (look[key] !== c) {
                look = { ...look, [key]: c };
                touched = true;
                refresh();
            }
            if (commit) renderLook();
            else sync();
        };
        picker.addEventListener('input', () => {
            const c = parseHexColor(picker.value);
            if (c) apply(c, false);
        });
        picker.addEventListener('change', () => renderLook());
        field.addEventListener('input', () => {
            const c = parseHexColor(field.value);
            if (c) apply(c, false);
            else field.classList.add('bad');
        });
        field.addEventListener('change', () => {
            field.value = `#${look[key]}`;
            renderLook();
        });
        field.addEventListener('keydown', (e) => {
            if (e.key === 'Enter') field.blur();
        });
        sync();
        return h(
            'div.cr-colors',
            null,
            h('div.cr-swatches', null, ...sw),
            h('label.cr-free', { title: 'Color libre' }, picker, field),
        );
    };
    const tiles = <T>(
        items: readonly T[],
        current: T,
        label: (v: T) => string,
        pick: (v: T) => void,
        icon?: (v: T) => string,
    ): HTMLElement =>
        h(
            `div.cr-tiles${icon ? '.with-ic' : ''}` as 'div',
            null,
            ...items.map((v) => {
                const b = h(
                    'button.cr-tile',
                    { type: 'button', 'aria-pressed': String(v === current) },
                    icon ? h('span.cr-tile-ic', { html: icon(v) }) : null,
                    h('span.cr-tile-name', { text: label(v) }),
                );
                if (v === current) b.classList.add('on');
                b.addEventListener('click', () => pick(v));
                return b;
            }),
        );
    type SliderKey = 'height' | 'build' | 'browThickness' | 'blush' | 'freckles';
    const slider = (
        label: string,
        key: SliderKey,
        ends: [string, string],
        range: { min: number; zero: string } = { min: -100, zero: 'Media' },
        onChange?: () => void,
    ): HTMLElement => {
        const out = h('b.cr-slider-val');
        const showVal = (v: number): void => {
            input.style.setProperty('--fill', `${((v * 100 - range.min) / (100 - range.min)) * 100}%`);
            out.textContent =
                v === 0
                    ? tr(range.zero)
                    : range.min === 0
                      ? `${Math.round(v * 100)} %`
                      : `${v > 0 ? '+' : ''}${Math.round(v * 100)}`;
        };
        const input = h('input.cr-slider', {
            type: 'range',
            min: range.min,
            max: 100,
            step: 5,
            value: Math.round(look[key] * 100),
            'aria-label': label,
        });
        showVal(look[key]);
        input.addEventListener('input', () => {
            const v = Number(input.value) / 100;
            look = { ...look, [key]: v };
            touched = true;
            showVal(v);
            refresh();
            onChange?.();
        });
        input.addEventListener('dblclick', () => {
            input.value = '0';
            input.dispatchEvent(new Event('input'));
        });
        return section(
            label,
            key === 'height' || key === 'build' ? !MODEL_SUPPORT[key] : false,
            h(
                'div.cr-slider-row',
                null,
                h('span.cr-slider-end', { text: ends[0] }),
                input,
                h('span.cr-slider-end', { text: ends[1] }),
                out,
            ),
        );
    };
    const browSection = (...a: Parameters<typeof section>): HTMLElement => {
        const el = section(...a);
        el.classList.add('cr-brows');
        return el;
    };
    const renderTabs = (): void => {
        clear(tabsRow);
        tabsRow.hidden = part === 'colors';
        for (const t of TABS) {
            if (part === 'body' && t.id === 'ropa') continue;
            const b = h('button.cr-tab', {
                type: 'button',
                role: 'tab',
                'aria-selected': String(t.id === tab),
                'data-tab': t.id,
                text: t.label,
            });
            if (t.id === tab) b.classList.add('on');
            b.addEventListener('click', () => {
                tab = t.id;
                // Cara y pelo se ven mejor de cerca.
                preview?.focus?.(tab === 'cara' ? 'face' : tab === 'pelo' ? 'hair' : 'body');
                renderTabs();
                renderLook();
            });
            tabsRow.append(b);
        }
    };
    const renderLook = (): void => {
        clear(pane);
        const colors = part !== 'body';
        if (part === 'colors') {
            pane.append(
                section('Tono de piel', false, colorPicker('skin', SKIN_TONES, 'Tono de piel')),
                section('Color de pelo', false, colorPicker('hairColor', HAIR_COLORS, 'Color de pelo')),
                section('Color de ojos', !MODEL_SUPPORT.eyes, colorPicker('eyes', EYE_COLORS, 'Color de ojos')),
                section('Color principal', false, colorPicker('cloth', CLOTH_COLORS, 'Color principal')),
                section('Color secundario', false, colorPicker('trim', CLOTH_COLORS, 'Color secundario')),
            );
        } else if (tab === 'cuerpo') {
            pane.append(
                ...(colors
                    ? [section('Tono de piel', false, colorPicker('skin', SKIN_TONES, 'Tono de piel'))]
                    : [section('Sexo', false, sexRow)]),
                slider('Altura', 'height', ['Baja', 'Alta']),
                slider('Complexión', 'build', ['Delgada', 'Robusta']),
            );
        } else if (tab === 'cara') {
            pane.append(
                section(
                    'Rostro',
                    !MODEL_SUPPORT.face,
                    tiles(
                        APPEARANCE_FACES.map((_, i) => i),
                        look.face,
                        (i) => APPEARANCE_FACES[i]!,
                        (i) => set({ face: i }),
                        (i) => faceIcon(i, look.skin, look.hairColor, look.eyes),
                    ),
                ),
                browSection(
                    'Cejas',
                    !MODEL_SUPPORT.brows,
                    tiles(
                        BROW_STYLES,
                        look.brows,
                        (b) => BROW_LABEL[b],
                        (b) => set({ brows: b }),
                        (b) => browIcon(b, look.hairColor, look.browThickness),
                    ),
                ),
                slider('Grosor de las cejas', 'browThickness', ['Finas', 'Gruesas'], undefined, () => {
                    // Los dibujos de las formas enseñan el grosor elegido.
                    pane.querySelectorAll('.cr-brows .cr-tile-ic').forEach((ic, i) => {
                        ic.innerHTML = browIcon(BROW_STYLES[i]!, look.hairColor, look.browThickness);
                    });
                }),
                slider('Rubor', 'blush', ['Nada', 'Intenso'], { min: 0, zero: 'Nada' }),
                slider('Pecas', 'freckles', ['Nada', 'Intensas'], { min: 0, zero: 'Nada' }),
                ...(colors
                    ? [section('Color de ojos', !MODEL_SUPPORT.eyes, colorPicker('eyes', EYE_COLORS, 'Color de ojos'))]
                    : []),
            );
        } else if (tab === 'pelo') {
            pane.append(
                section(
                    'Peinado',
                    !MODEL_SUPPORT.hair,
                    tiles(
                        HAIR_CUTS,
                        look.hair,
                        (c) => HAIR_CUT_LABEL[c],
                        (c) => {
                            set({ hair: c });
                            // El largo y el moño se ven por detrás: se gira un momento y vuelve solo.
                            preview?.showBack?.();
                        },
                        (c) => hairIcon(c, look.skin, look.hairColor),
                    ),
                ),
                ...(colors
                    ? [section('Color de pelo', false, colorPicker('hairColor', HAIR_COLORS, 'Color de pelo'))]
                    : []),
            );
        } else {
            pane.append(
                section('Color principal', false, colorPicker('cloth', CLOTH_COLORS, 'Color principal')),
                section('Color secundario', false, colorPicker('trim', CLOTH_COLORS, 'Color secundario')),
                h(
                    'div.cr-cloth-sample',
                    { style: `--a:#${look.cloth};--b:#${look.trim}` },
                    h('i'),
                    h('span', { text: 'Ribetes y pantalón con el secundario' }),
                ),
            );
        }
        refresh();
    };
    const pickOne = <T>(xs: readonly T[]): T => xs[Math.floor(Math.random() * xs.length)]!;
    const randomize = (): void => {
        const step = (): number => Math.round((Math.random() * 2 - 1) * 20) / 20;
        const next: Appearance = {
            face: Math.floor(Math.random() * APPEARANCE_FACES.length),
            hair: pickOne(HAIR_CUTS),
            skin: pickOne(SKIN_TONES),
            hairColor: pickOne(HAIR_COLORS),
            cloth: pickOne(CLOTH_COLORS),
            trim: pickOne(CLOTH_COLORS),
            brows: pickOne(BROW_STYLES),
            browThickness: Math.round((Math.random() * 1.2 - 0.4) * 20) / 20,
            // La mayoría sin rubor ni pecas: así, cuando salen, se notan.
            blush: Math.random() < 0.5 ? 0 : Math.round(Math.random() * 12) / 20,
            freckles: Math.random() < 0.7 ? 0 : Math.round((0.3 + Math.random() * 0.7) * 20) / 20,
            eyes: pickOne(EYE_COLORS),
            height: step(),
            build: step(),
        };
        look = part === 'all' ? next : mergeAppearance(part, look, next);
        touched = true;
        renderLook();
    };
    const resetLook = (): void => {
        if (part === 'all') look = defaultAppearance(o.classId(), sex);
        else {
            look = { ...o.look };
            sex = o.sex;
            renderSex();
            o.onSex?.();
        }
        touched = false;
        renderLook();
    };

    renderSex();
    renderTabs();
    return {
        look: () => look,
        sex: () => sex,
        sexRow,
        tabsRow,
        pane,
        randomize,
        reset: resetLook,
        classChanged: () => {
            if (!touched && part === 'all') look = defaultAppearance(o.classId(), sex);
            renderLook();
        },
    };
}
