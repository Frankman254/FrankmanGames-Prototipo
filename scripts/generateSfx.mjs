// Genera los efectos de sonido de src/audio/sfx/generated_original/ por síntesis
// en código: osciladores, ruido de un generador pseudoaleatorio con semilla fija
// y filtros biquad. No lee ningún archivo de audio ni usa muestras de terceros;
// ejecutarlo dos veces produce exactamente los mismos bytes.
//
//   node scripts/generateSfx.mjs
//
// Cada WAV lleva un bloque LIST/INFO con su origen (ISFT = este script) para que
// la procedencia se pueda comprobar abriendo el archivo. Registro: PROCEDENCIA.md.
import { mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

// 44,1 kHz evita el borde apagado/áspero de las primeras muestras a 22,05 kHz,
// sobre todo en metal, aire y escarcha. Seguimos en mono porque el motor coloca
// cada voz en el espacio y una imagen estéreo horneada pelearía con ese paneo.
const RATE = 44100;
const OUT = join(dirname(fileURLToPath(import.meta.url)), '..', 'src', 'audio', 'sfx', 'generated_original');
export const SOFTWARE = 'FrankmanGames scripts/generateSfx.mjs';
const COMMENT = 'Sintetizado por codigo (osciladores, ruido con semilla y filtros). Licencia: propia del proyecto.';

// ─── Utilidades ────────────────────────────────────────────────────────────

function rng(seed) {
    let a = seed >>> 0;
    return () => {
        a = (a + 0x6d2b79f5) >>> 0;
        let t = a;
        t = Math.imul(t ^ (t >>> 15), t | 1);
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}

const buf = (sec) => new Float32Array(Math.round(sec * RATE));

/** Envolvente: ataque lineal y caída exponencial hasta ~-60 dB al final. */
function env(i, n, attack, curve = 6) {
    const t = i / RATE;
    const a = Math.max(1e-4, attack);
    const up = Math.min(1, t / a);
    const rest = Math.max(0, (i - a * RATE) / Math.max(1, n - a * RATE));
    return up * Math.exp(-curve * rest);
}

/** Filtro biquad (RBJ). type: lowpass | highpass | bandpass. freq puede ser función del índice. */
function biquad(x, type, freq, q = 0.707) {
    const y = new Float32Array(x.length);
    let x1 = 0,
        x2 = 0,
        y1 = 0,
        y2 = 0;
    for (let i = 0; i < x.length; i++) {
        const f = Math.min(RATE * 0.45, Math.max(20, typeof freq === 'function' ? freq(i) : freq));
        const w = (2 * Math.PI * f) / RATE;
        const cs = Math.cos(w),
            al = Math.sin(w) / (2 * q);
        let b0, b1, b2;
        if (type === 'lowpass') [b0, b1, b2] = [(1 - cs) / 2, 1 - cs, (1 - cs) / 2];
        else if (type === 'highpass') [b0, b1, b2] = [(1 + cs) / 2, -(1 + cs), (1 + cs) / 2];
        else [b0, b1, b2] = [al, 0, -al];
        const a0 = 1 + al,
            a1 = -2 * cs,
            a2 = 1 - al;
        const v = (b0 * x[i] + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2) / a0;
        x2 = x1;
        x1 = x[i];
        y2 = y1;
        y1 = v;
        y[i] = v;
    }
    return y;
}

function noise(sec, seed) {
    const r = rng(seed);
    const b = buf(sec);
    for (let i = 0; i < b.length; i++) b[i] = r() * 2 - 1;
    return b;
}

/** Oscilador con barrido exponencial de f0 a f1. wave: sine | tri | saw | square. */
function osc(sec, f0, f1, wave = 'sine') {
    const b = buf(sec);
    let ph = 0;
    for (let i = 0; i < b.length; i++) {
        const f = f0 * Math.pow(f1 / f0, i / b.length);
        ph += f / RATE;
        const p = ph % 1;
        b[i] =
            wave === 'sine'
                ? Math.sin(2 * Math.PI * p)
                : wave === 'tri'
                  ? 4 * Math.abs(p - 0.5) - 1
                  : wave === 'saw'
                    ? 2 * p - 1
                    : p < 0.5
                      ? 1
                      : -1;
    }
    return b;
}

function shape(x, attack, curve) {
    for (let i = 0; i < x.length; i++) x[i] *= env(i, x.length, attack, curve);
    return x;
}

/** Suma capas (con retraso en segundos) en un búfer de `sec` segundos. */
function mix(sec, layers) {
    const out = buf(sec);
    for (const [x, gain = 1, delay = 0] of layers) {
        const d = Math.round(delay * RATE);
        for (let i = 0; i < x.length && i + d < out.length; i++) out[i + d] += x[i] * gain;
    }
    return out;
}

/** Sonoridad de destino (LUFS aproximados, ponderación K): todos suenan parejos; el volumen relativo lo da `gain` en sfx.json. */
export const TARGET_LUFS = -13;

/** Biquad con coeficientes dados (forma directa I). */
function biquadRaw(x, b0, b1, b2, a1, a2) {
    const y = new Float32Array(x.length);
    let x1 = 0,
        x2 = 0,
        y1 = 0,
        y2 = 0;
    for (let i = 0; i < x.length; i++) {
        const v = b0 * x[i] + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2;
        x2 = x1;
        x1 = x[i];
        y2 = y1;
        y1 = v;
        y[i] = v;
    }
    return y;
}

/**
 * Sonoridad aproximada (BS.1770): ponderación K (estante +4 dB por encima de ~1,7 kHz y
 * paso alto a ~38 Hz), media cuadrática por bloques de 100 ms y puerta relativa de -10 LU.
 */
export function loudness(x) {
    const w1 = (2 * Math.PI * 1681.97) / RATE;
    const A = Math.pow(10, 4 / 40);
    const al = Math.sin(w1) / (2 * 0.7072);
    const c1 = Math.cos(w1);
    const sq = 2 * Math.sqrt(A) * al;
    let a0 = A + 1 - (A - 1) * c1 + sq;
    let y = biquadRaw(
        x,
        (A * (A + 1 + (A - 1) * c1 + sq)) / a0,
        (-2 * A * (A - 1 + (A + 1) * c1)) / a0,
        (A * (A + 1 + (A - 1) * c1 - sq)) / a0,
        (2 * (A - 1 - (A + 1) * c1)) / a0,
        (A + 1 - (A - 1) * c1 - sq) / a0,
    );
    const w2 = (2 * Math.PI * 38.13) / RATE;
    const al2 = Math.sin(w2) / (2 * 0.5003);
    const c2 = Math.cos(w2);
    a0 = 1 + al2;
    y = biquadRaw(y, (1 + c2) / 2 / a0, -(1 + c2) / a0, (1 + c2) / 2 / a0, (-2 * c2) / a0, (1 - al2) / a0);
    const block = Math.round(0.1 * RATE);
    const ms = [];
    for (let i = 0; i < y.length; i += block) {
        let s = 0;
        const e = Math.min(y.length, i + block);
        for (let j = i; j < e; j++) s += y[j] * y[j];
        ms.push(s / Math.max(1, e - i));
    }
    const lk = (v) => -0.691 + 10 * Math.log10(Math.max(1e-12, v));
    const abs = ms.filter((v) => lk(v) > -70);
    if (abs.length === 0) return -70;
    const mean = (a) => a.reduce((p, v) => p + v, 0) / a.length;
    const rel = lk(mean(abs)) - 10;
    const gated = abs.filter((v) => lk(v) > rel);
    return lk(mean(gated.length ? gated : abs));
}

function normalize(x, peak = 0.89) {
    // Quita el pequeño desplazamiento DC que pueden dejar el ruido filtrado y las
    // ondas asimétricas.
    let mean = 0;
    for (const v of x) mean += v;
    mean /= Math.max(1, x.length);
    for (let i = 0; i < x.length; i++) x[i] -= mean;
    // AUD-PUL-01: sonoridad pareja. Antes cada archivo se llevaba a su pico y la
    // sonoridad variaba ~10 LU de uno a otro; ahora se iguala la sonoridad y el
    // pico se redondea con una saturación suave hasta `peak`.
    const k = Math.pow(10, (TARGET_LUFS - loudness(x)) / 20);
    for (let i = 0; i < x.length; i++) x[i] = peak * Math.tanh((x[i] * k) / peak);
    // Fundido final de 5 ms para no acabar en un clic.
    const fade = Math.round(0.005 * RATE);
    for (let i = 0; i < x.length; i++) x[i] *= Math.min(1, (x.length - 1 - i) / fade);
    return x;
}

// ─── Capas (AUD-PUL-01) ────────────────────────────────────────────────────

/** Frecuencia que va de `a` a `b` (a mitad) y acaba en `c`: el aire que pasa junto al oído. */
function sweep(sec, a, b, c) {
    const n = Math.max(1, Math.round(sec * RATE));
    return (i) => {
        const u = Math.min(1, i / n);
        return u < 0.5 ? a * Math.pow(b / a, u * 2) : b * Math.pow(c / b, (u - 0.5) * 2);
    };
}

/** Envolvente en campana: sube hasta `peakAt` (fracción) y cae; `curve` afila los lados. */
function bell(x, peakAt = 0.4, curve = 2) {
    const n = x.length;
    for (let i = 0; i < n; i++) {
        const u = i / n;
        const v = u < peakAt ? u / peakAt : 1 - (u - peakAt) / (1 - peakAt);
        x[i] *= Math.pow(Math.max(0, v), curve);
    }
    return x;
}

/** Suma de senos (parciales) con un leve trémolo a `trem` Hz (0 = sin trémolo). */
function partials(sec, freqs, gains, trem = 0) {
    const b = buf(sec);
    for (let k = 0; k < freqs.length; k++) {
        const w = (2 * Math.PI * freqs[k]) / RATE;
        for (let i = 0; i < b.length; i++) {
            const am = trem ? 0.85 + 0.15 * Math.sin((2 * Math.PI * trem * i) / RATE + k) : 1;
            b[i] += Math.sin(w * i + k * 1.7) * gains[k] * am;
        }
    }
    return b;
}

/** Parciales de una campanilla y de una tabla de marimba respecto a su nota. */
const BELL = [[1, 1], [2.76, 0.42], [5.4, 0.16]];
const BAR = [[1, 1], [3.93, 0.3], [9.2, 0.07]];

/** Golpe afinado: los parciales agudos se apagan antes. */
function strike(sec, f, ratios, curve) {
    const x = mix(
        sec,
        ratios.map(([r, g]) => [shape(osc(sec, f * r, f * r), 0.0015, curve * Math.sqrt(r)), g]),
    );
    const fade = 0.03 * RATE; // la cola acaba en cero: sin chasquido
    for (let i = 0; i < x.length; i++) x[i] *= Math.min(1, (x.length - 1 - i) / fade);
    return x;
}

/** Lengüeta de acordeón: dos sierras apenas desafinadas (batido) por un paso bajo. */
function reed(sec, f) {
    const x = mix(sec, [
        [osc(sec, f * 0.996, f * 0.996, 'saw'), 0.5],
        [osc(sec, f * 1.005, f * 1.005, 'saw'), 0.5],
        [osc(sec, f / 2, f / 2, 'saw'), 0.25],
    ]);
    const y = biquad(x, 'lowpass', 4200, 0.8);
    const n = y.length;
    for (let i = 0; i < n; i++) y[i] *= Math.min(1, i / (0.006 * RATE)) * Math.min(1, (n - i) / (0.014 * RATE));
    return y;
}

/**
 * Voz cantada por formantes: «tri-ni-nín». Un pulso de garganta pasa por las resonancias de la «i»;
 * la «n» las cierra (queda el zumbido nasal) y la «tr» es ruido y un trino de lengua.
 */
function voice() {
    // [inicio, fin de la consonante, fin, nota]
    const syl = [[0.02, 0.09, 0.19, 392], [0.19, 0.225, 0.32, 523], [0.32, 0.36, 0.74, 698]];
    const src = buf(0.86);
    const open = buf(0.86);
    let ph = 0;
    let o = 0;
    for (let i = 0; i < src.length; i++) {
        const t = i / RATE;
        const k = t < syl[1][0] ? 0 : t < syl[2][0] ? 1 : 2;
        const [, c, e, f] = syl[k];
        const slide = 1 + 0.03 * Math.exp(-(t - syl[k][0]) * 40) * -1;
        const vib = k === 2 && t > 0.46 ? 1 + 0.014 * Math.sin(2 * Math.PI * 6.2 * t) : 1;
        ph += (f * slide * vib) / RATE;
        const p = ph % 1;
        const glottis = p < 0.6 ? Math.sin((Math.PI * p) / 0.6) ** 2 : 0;
        const trill = k === 0 && t < c ? (Math.sin(2 * Math.PI * 30 * t) > -0.2 ? 0.8 : 0.1) : 1;
        const amp = t < syl[0][0] ? 0 : t < e ? 1 : 0;
        const target = t < c || t > 0.7 ? 0.12 : 1;
        o += (target - o) * 0.0016;
        const env2 = k === 2 ? Math.min(1, Math.max(0, (0.76 - t) / 0.16)) : 1;
        src[i] = (glottis - 0.3) * trill * (amp || Math.max(0, 1 - (t - e) / 0.02)) * env2;
        open[i] = o;
    }
    const vowel = mix(0.86, [
        [biquad(src, 'bandpass', 420, 2.2), 0.9],
        [biquad(src, 'bandpass', 2450, 7), 3],
        [biquad(src, 'bandpass', 3250, 8), 2],
    ]);
    const nasal = biquad(src, 'lowpass', 420, 1.2);
    const out = buf(0.86);
    for (let i = 0; i < out.length; i++) out[i] = vowel[i] * open[i] + nasal[i] * 0.35 * (1 - open[i] * 0.6);
    return mix(0.86, [
        [out, 1],
        [click(0.022, 161, 3400), 0.35],
    ]);
}

/** Arranque: chasquido de ruido muy corto por encima de `hp` Hz. */
function click(sec, seed, hp) {
    return shape(biquad(noise(sec, seed), 'highpass', hp, 0.8), 0.0002, 9);
}

/** Crujido: ruido a saltos (muestreo y retención), saturado y filtrado en torno a `f` Hz. */
function crunch(sec, seed, f) {
    const r = rng(seed);
    const x = buf(sec);
    let v = 0;
    for (let i = 0; i < x.length; i++) {
        if (i % 6 === 0) v = r() * 2 - 1;
        x[i] = Math.tanh(v * 3);
    }
    return shape(biquad(x, 'bandpass', f, 1.1), 0.0008, 7);
}

/** Aleteo: modulación de amplitud a `rate` Hz (tela que bate). */
function flutter(x, rate) {
    for (let i = 0; i < x.length; i++) x[i] *= 0.45 + 0.55 * Math.abs(Math.sin((Math.PI * rate * i) / RATE));
    return x;
}

/**
 * Sala propia: cuatro peines con amortiguación y dos pasatodo (estructura de Schroeder),
 * sin respuestas al impulso de nadie. `size` escala retardos y cola; `wet`, cuánto se oye.
 * Alarga el sonido lo justo para que la cola no se corte.
 */
function room(x, { size = 0.6, wet = 0.12 } = {}) {
    const tail = Math.round(0.28 * size * RATE);
    const n = x.length + tail;
    const dry = new Float32Array(n);
    dry.set(x);
    const pre = Math.round(0.007 * RATE);
    const rt = 0.35 * size; // segundos hasta -60 dB
    const wetBuf = new Float32Array(n);
    for (const ms of [29.7, 37.1, 41.1, 43.7]) {
        const d = Math.max(1, Math.round((ms * (0.6 + 0.4 * size) * RATE) / 1000));
        const g = Math.pow(10, (-3 * d) / (rt * RATE));
        const line = new Float32Array(d);
        let lp = 0;
        for (let i = 0; i < n; i++) {
            const k = i % d;
            const out = line[k];
            lp = out * 0.55 + lp * 0.45; // las altas mueren antes
            const input = i >= pre ? dry[i - pre] : 0;
            line[k] = input + lp * g;
            wetBuf[i] += out * 0.25;
        }
    }
    let y = wetBuf;
    for (const [ms, g] of [
        [5.0, 0.7],
        [1.7, 0.7],
    ]) {
        const d = Math.max(1, Math.round((ms * RATE) / 1000));
        const line = new Float32Array(d);
        const out = new Float32Array(n);
        for (let i = 0; i < n; i++) {
            const k = i % d;
            const b = line[k];
            const v = y[i] + b * g;
            line[k] = v;
            out[i] = b - v * g;
        }
        y = out;
    }
    for (let i = 0; i < n; i++) dry[i] += y[i] * wet;
    return dry;
}

// ─── Recetas (todas originales) ────────────────────────────────────────────

export const RECIPES = {
    // AUD-PUL-01: los diez más oídos, rehechos por capas (arranque, cuerpo, aire, cola de sala).
    // Barrido de hoja: el aire sube y baja como al pasar junto al oído, con un brillo de filo.
    swing_blade_01: () =>
        room(
            mix(0.36, [
                [bell(biquad(noise(0.36, 1), 'bandpass', sweep(0.36, 1700, 5600, 2600), 0.9), 0.42, 2.2), 1],
                [bell(biquad(noise(0.3, 101), 'highpass', 6500), 0.38, 3), 0.28, 0.02],
                [bell(partials(0.3, [3150, 4720, 6930], [1, 0.6, 0.35], 18), 0.45, 3), 0.06, 0.03],
            ]),
            { size: 0.5, wet: 0.12 },
        ),
    // Barrido pesado: masa que corta el aire despacio, con un sub que empuja.
    swing_heavy_01: () =>
        room(
            mix(0.56, [
                [bell(biquad(noise(0.56, 2), 'bandpass', sweep(0.56, 420, 1600, 520), 0.75), 0.48, 1.8), 1],
                [bell(osc(0.5, 78, 46, 'sine'), 0.5, 1.6), 0.55, 0.02],
                [bell(biquad(noise(0.5, 102), 'bandpass', sweep(0.5, 2200, 3800, 1800), 1.2), 0.5, 2.6), 0.3, 0.03],
            ]),
            { size: 0.7, wet: 0.14 },
        ),
    // Barrido contundente: más grave y más corto que la hoja, sin brillo metálico.
    swing_blunt_01: () =>
        room(
            mix(0.42, [
                [bell(biquad(noise(0.42, 3), 'bandpass', sweep(0.42, 800, 2600, 900), 0.8), 0.45, 2), 1],
                [bell(osc(0.36, 140, 75, 'tri'), 0.48, 2), 0.25, 0.015],
            ]),
            { size: 0.55, wet: 0.12 },
        ),
    // Golpe ligero: chasquido, palmada de carne, cuerpo grave y un tañido corto del filo.
    hit_blade_light_01: () =>
        room(
            mix(0.34, [
                [click(0.006, 111, 4200), 0.9],
                [shape(biquad(noise(0.08, 11), 'bandpass', 1100, 0.9), 0.001, 9), 0.75, 0.002],
                [shape(osc(0.16, 190, 72, 'sine'), 0.001, 7), 0.7],
                [shape(partials(0.12, [2240, 3410, 5130], [1, 0.7, 0.4], 0), 0.001, 9), 0.12, 0.003],
                [crunch(0.05, 112, 2400), 0.3, 0.004],
            ]),
            { size: 0.45, wet: 0.14 },
        ),
    // Golpe pesado: lo mismo con más masa, crujido y un sub que se siente.
    hit_blade_heavy_01: () =>
        room(
            mix(0.52, [
                [click(0.008, 121, 3600), 1],
                [shape(biquad(noise(0.14, 12), 'bandpass', sweep(0.14, 1800, 700, 700), 1.1), 0.001, 7), 0.8, 0.002],
                [shape(osc(0.34, 150, 42, 'sine'), 0.001, 5), 0.95],
                [crunch(0.09, 122, 1900), 0.45, 0.003],
                [shape(partials(0.2, [1880, 2960, 4410], [1, 0.6, 0.3], 0), 0.001, 8), 0.1, 0.004],
            ]),
            { size: 0.65, wet: 0.16 },
        ),
    // Golpe contundente: sordo, con crujido de madera y sin filo.
    hit_blunt_01: () =>
        room(
            mix(0.42, [
                [click(0.007, 131, 2200), 0.6],
                [shape(osc(0.3, 125, 44, 'sine'), 0.001, 5), 1],
                [shape(biquad(noise(0.2, 13), 'lowpass', sweep(0.2, 1400, 1400, 300)), 0.001, 7), 0.85],
                [crunch(0.07, 132, 1300), 0.4, 0.002],
            ]),
            { size: 0.6, wet: 0.14 },
        ),
    // Crítico: el golpe pesado con un acento brillante y una campana que queda en la sala.
    hit_critical_01: () =>
        room(
            mix(0.78, [
                [click(0.01, 141, 3000), 1],
                [shape(osc(0.42, 140, 38, 'sine'), 0.001, 5), 1],
                [crunch(0.12, 142, 2100), 0.5, 0.002],
                [shape(biquad(noise(0.2, 14), 'highpass', 2600), 0.001, 9), 0.55],
                [shape(partials(0.7, [1318, 1977, 2793, 3951], [1, 0.55, 0.35, 0.2], 0), 0.002, 5), 0.26, 0.012],
            ]),
            { size: 0.9, wet: 0.2 },
        ),
    // CRIT-SON-01, «¡trininín!»: redoble corto, dos notas de subida y la última más alta y larga.
    // Cuatro timbres para que el creador elija (Opciones › Sonido).
    crit_trinin_campanas_01: () =>
        room(
            mix(1.05, [
                ...[0, 0.026, 0.052].map((d, k) => [strike(0.12, 1568, BELL, 7), 0.3 + k * 0.08, d]),
                [strike(0.3, 1568, BELL, 6), 0.6, 0.078],
                [strike(0.3, 2093, BELL, 6), 0.7, 0.165],
                [strike(0.78, 2637, BELL, 4.5), 1, 0.252],
                [strike(0.7, 3136, BELL, 5), 0.4, 0.262],
            ]),
            { size: 0.9, wet: 0.2 },
        ),
    crit_trinin_marimba_01: () =>
        room(
            mix(0.8, [
                ...[0, 0.03, 0.06].map((d, k) => [strike(0.1, 784, BAR, 6), 0.4 + k * 0.1, d]),
                [strike(0.26, 784, BAR, 7), 0.8, 0.09],
                [strike(0.26, 1047, BAR, 7), 0.85, 0.18],
                [strike(0.5, 1319, BAR, 5), 1, 0.27],
                [strike(0.5, 1568, BAR, 5), 0.6, 0.275],
                [click(0.006, 151, 2500), 0.2, 0.27],
            ]),
            { size: 0.7, wet: 0.16 },
        ),
    crit_trinin_acordeon_01: () =>
        room(
            mix(0.85, [
                ...[0, 0.034, 0.068].map((d) => [reed(0.03, 784), 0.6, d]),
                [reed(0.075, 784), 0.75, 0.102],
                [reed(0.075, 1047), 0.8, 0.19],
                [reed(0.42, 1319), 1, 0.28],
                [reed(0.42, 1568), 0.6, 0.28],
                [reed(0.42, 1047), 0.45, 0.28],
            ]),
            { size: 0.7, wet: 0.14 },
        ),
    crit_trinin_voz_01: () => room(voice(), { size: 0.8, wet: 0.16 }),
    // DANO-02: seis timbres más para el crítico.
    crit_cascabel_01: () =>
        room(
            mix(0.75, [
                ...[0, 0.05, 0.1, 0.17, 0.26].flatMap((d, k) => [
                    [strike(0.22, 3520 + k * 210, BELL, 9), 0.5, d],
                    [strike(0.2, 4310 - k * 160, BELL, 10), 0.42, d + 0.008],
                    [click(0.012, 401 + k, 6000), 0.3, d],
                ]),
                [strike(0.45, 2349, BELL, 6), 0.6, 0.26],
            ]),
            { size: 0.6, wet: 0.14 },
        ),
    crit_tambor_01: () =>
        room(
            mix(0.8, [
                [shape(osc(0.12, 210, 150, 'sine'), 0.002, 8), 0.5, 0],
                [shape(osc(0.12, 230, 160, 'sine'), 0.002, 8), 0.6, 0.075],
                [shape(osc(0.55, 170, 62, 'sine'), 0.002, 6), 1, 0.16],
                [shape(biquad(noise(0.14, 411), 'bandpass', 900, 1.1), 0.001, 9), 0.5, 0.16],
                [click(0.008, 412, 2500), 0.35, 0.16],
                [strike(0.5, 1568, BELL, 7), 0.22, 0.17],
            ]),
            { size: 0.9, wet: 0.2 },
        ),
    crit_vidrio_01: () =>
        room(
            mix(0.85, [
                [shape(biquad(noise(0.16, 421), 'highpass', 3200, 0.8), 0.0005, 8), 0.8, 0],
                ...Array.from({ length: 11 }, (_, k) => [
                    strike(0.26, 2400 + ((k * 977) % 3700), BELL, 11),
                    0.42 - k * 0.022,
                    0.012 + k * 0.034 + (k % 3) * 0.009,
                ]),
                [shape(osc(0.12, 240, 90, 'sine'), 0.001, 8), 0.5, 0],
            ]),
            { size: 0.7, wet: 0.18 },
        ),
    crit_machete_01: () =>
        room(
            mix(0.7, [
                [bell(biquad(noise(0.16, 431), 'bandpass', sweep(0.16, 1400, 5200, 6400), 1.2), 0.7, 2), 0.7, 0],
                [strike(0.5, 1870, [[1, 1], [1.51, 0.7], [2.63, 0.5], [4.1, 0.3]], 7), 0.75, 0.13],
                [shape(biquad(noise(0.08, 432), 'highpass', 4200, 0.8), 0.0004, 9), 0.7, 0.13],
                [shape(osc(0.16, 190, 70, 'sine'), 0.001, 8), 0.7, 0.13],
            ]),
            { size: 0.5, wet: 0.12 },
        ),
    crit_trueno_01: () =>
        room(
            mix(1, [
                [shape(biquad(noise(0.1, 441), 'highpass', 2200, 0.8), 0.0004, 8), 0.9, 0],
                [shape(biquad(noise(0.07, 442), 'highpass', 3000, 0.8), 0.0004, 9), 0.6, 0.055],
                [shape(biquad(noise(0.9, 443), 'lowpass', 340, 0.8), 0.004, 5), 1, 0.05],
                [shape(osc(0.5, 110, 38, 'sine'), 0.002, 5), 0.9, 0.03],
                [strike(0.5, 2093, BELL, 7), 0.16, 0.06],
            ]),
            { size: 1.2, wet: 0.24 },
        ),
    crit_monedas_01: () =>
        room(
            mix(0.9, [
                ...[0, 0.06, 0.11, 0.19, 0.25, 0.34, 0.45].map((d, k) => [
                    strike(0.3, [2637, 3136, 2794, 3520, 3136, 3951, 4186][k], [[1, 1], [1.48, 0.6], [2.2, 0.3]], 8),
                    0.75 - k * 0.05,
                    d,
                ]),
            ]),
            { size: 0.6, wet: 0.16 },
        ),
    // Esquiva: soplo rápido, tela que aletea y un roce de pie.
    evade_whoosh_01: () =>
        room(
            mix(0.48, [
                [bell(biquad(noise(0.4, 9), 'bandpass', sweep(0.4, 600, 2400, 1100), 0.7), 0.4, 2), 1],
                [bell(flutter(biquad(noise(0.34, 10), 'bandpass', 1500, 0.8), 24), 0.35, 2.4), 0.35, 0.03],
                [shape(biquad(noise(0.1, 91), 'bandpass', 2600, 0.9), 0.006, 8), 0.22, 0.3],
            ]),
            { size: 0.5, wet: 0.1 },
        ),
    // Impulso físico: el aire se recoge (sube) y se suelta, sobre un empuje grave.
    cast_physical_01: () =>
        room(
            mix(0.6, [
                [bell(biquad(noise(0.5, 7), 'bandpass', sweep(0.5, 300, 900, 1400), 0.7), 0.7, 2), 0.9],
                [bell(osc(0.5, 66, 88, 'tri'), 0.7, 2), 0.5],
                [shape(biquad(noise(0.18, 8), 'bandpass', 2200, 1), 0.004, 8), 0.3, 0.34],
                [shape(osc(0.2, 120, 60, 'sine'), 0.002, 6), 0.4, 0.34],
            ]),
            { size: 0.6, wet: 0.14 },
        ),
    // Curación: arpegio suave, brillo que flota y una sala amplia (como bajo una bóveda).
    spell_heal_01: () =>
        room(
            mix(1.3, [
                ...[523.25, 659.25, 783.99, 1046.5].map((f, k) => [
                    shape(partials(0.9, [f, f * 2, f * 3.01], [1, 0.25, 0.08], 4), 0.025, 4),
                    0.3,
                    k * 0.085,
                ]),
                [bell(biquad(noise(1.1, 151), 'bandpass', 5200, 2.5), 0.4, 1.4), 0.08, 0.05],
                [bell(partials(1.1, [1568, 2093, 2637], [0.6, 0.4, 0.3], 6), 0.35, 1.5), 0.08, 0.1],
            ]),
            { size: 1.4, wet: 0.3 },
        ),
    swing_staff_01: () =>
        mix(0.42, [
            [
                shape(
                    biquad(noise(0.42, 4), 'bandpass', (i) => 3300 - i * 0.07, 1.1),
                    0.028,
                    7,
                ),
                1,
            ],
            [shape(osc(0.28, 430, 610, 'sine'), 0.02, 7), 0.12, 0.025],
        ]),
    swing_wand_01: () =>
        mix(0.38, [
            [shape(biquad(noise(0.28, 5), 'highpass', 3600), 0.01, 9), 0.65],
            [shape(osc(0.34, 760, 1520, 'sine'), 0.018, 7), 0.38],
            [shape(osc(0.3, 1140, 2280, 'sine'), 0.02, 8), 0.17, 0.02],
        ]),
    swing_orb_01: () =>
        mix(0.48, [
            [shape(osc(0.46, 310, 780, 'sine'), 0.035, 5), 0.7],
            [shape(osc(0.42, 466, 1170, 'sine'), 0.04, 6), 0.3, 0.025],
            [shape(biquad(noise(0.4, 6), 'bandpass', 2600, 1.4), 0.05, 7), 0.25],
        ]),
    // Bloqueo: anillo metálico con parciales inarmónicos.
    block_metal_01: () =>
        mix(0.8, [
            [shape(biquad(noise(0.08, 15), 'highpass', 3000), 0.001, 8), 0.7],
            ...[1, 2.76, 5.4, 8.93].map((r, k) => [
                shape(osc(0.8, 520 * r, 520 * r * 0.995, 'sine'), 0.001, 4 + k * 2),
                0.5 / (k + 1),
            ]),
        ]),
    // Fuego, lanzamiento: soplo que sube + crepitar.
    spell_fire_cast_01: () => {
        const crackle = noise(0.6, 21);
        const r = rng(22);
        for (let i = 0; i < crackle.length; i++) crackle[i] *= r() > 0.985 ? 1 : 0.05;
        return mix(0.6, [
            [
                shape(
                    biquad(noise(0.6, 20), 'bandpass', (i) => 400 + i * 0.12, 0.9),
                    0.12,
                    4,
                ),
                1,
            ],
            [shape(biquad(crackle, 'highpass', 2000), 0.05, 3), 0.6],
        ]);
    },
    // Fuego, impacto: estallido grave con cola de llamas.
    spell_fire_impact_01: () =>
        mix(0.75, [
            [
                shape(
                    biquad(noise(0.75, 23), 'lowpass', (i) => 3000 - i * 0.16),
                    0.003,
                    5,
                ),
                1,
            ],
            [shape(osc(0.4, 90, 40, 'sine'), 0.002, 5), 0.8],
        ]),
    // Escarcha, impacto: fractura seca, pequeños cristales y una cola corta.
    spell_frost_impact_01: () =>
        mix(0.72, [
            [shape(biquad(noise(0.16, 31), 'highpass', 2800), 0.001, 10), 0.85],
            [
                shape(
                    biquad(noise(0.5, 32), 'bandpass', (i) => 5400 - i * 0.08, 1.4),
                    0.004,
                    7,
                ),
                0.5,
                0.025,
            ],
            [shape(osc(0.55, 2350, 1880, 'sine'), 0.002, 7), 0.24, 0.015],
            [shape(osc(0.52, 3320, 2710, 'sine'), 0.002, 8), 0.16, 0.045],
        ]),
    // Escarcha, lanzamiento: brillo agudo que tintinea y aire frío.
    spell_frost_cast_01: () =>
        mix(0.8, [
            [shape(biquad(noise(0.8, 30), 'highpass', 5000), 0.08, 4), 0.5],
            [shape(osc(0.6, 2093, 2093, 'sine'), 0.005, 5), 0.3, 0.0],
            [shape(osc(0.6, 2637, 2637, 'sine'), 0.005, 5), 0.25, 0.07],
            [shape(osc(0.6, 3136, 3136, 'sine'), 0.005, 5), 0.2, 0.14],
        ]),
    // Aire, lanzamiento: ráfaga de ruido filtrado con barrido ascendente.
    cast_air_01: () =>
        mix(0.55, [
            [
                shape(
                    biquad(noise(0.55, 60), 'bandpass', (i) => 1200 + i * 0.05, 1.8),
                    0.04,
                    5,
                ),
                1,
            ],
            [shape(osc(0.4, 1200, 2400, 'sine'), 0.02, 6), 0.2, 0.02],
        ]),
    // Aire, impacto: soplido cortante que se desvanece.
    impact_air_01: () =>
        mix(0.4, [
            [
                shape(
                    biquad(noise(0.4, 61), 'bandpass', (i) => 3000 - i * 0.06, 1.5),
                    0.005,
                    7,
                ),
                1,
            ],
            [shape(osc(0.25, 800, 1600, 'sine'), 0.003, 7), 0.25],
        ]),
    // Agua, lanzamiento: burbuja y chapoteo (ruido en paso banda + seno descendente).
    cast_water_01: () =>
        mix(0.6, [
            [
                shape(
                    biquad(noise(0.6, 62), 'bandpass', (i) => 1500 - i * 0.02, 1.2),
                    0.05,
                    5,
                ),
                1,
            ],
            [shape(osc(0.45, 400, 200, 'sine'), 0.03, 5), 0.4],
        ]),
    // Agua, impacto: chapoteo húmedo con cola de burbujas.
    impact_water_01: () =>
        mix(0.5, [
            [
                shape(
                    biquad(noise(0.5, 63), 'bandpass', (i) => 1200 - i * 0.015, 1.0),
                    0.005,
                    6,
                ),
                1,
            ],
            [shape(osc(0.35, 300, 150, 'sine'), 0.003, 5), 0.45],
        ]),
    // Rayo, lanzamiento: zumbido eléctrico con saltos de tono (cast_lightning).
    cast_lightning_01: () => {
        const r = rng(40);
        const x = buf(0.55);
        let f = 180,
            ph = 0;
        for (let i = 0; i < x.length; i++) {
            if (i % 220 === 0) f = 120 + r() * 260;
            ph += f / RATE;
            x[i] = 2 * (ph % 1) - 1;
        }
        return mix(0.55, [
            [shape(biquad(x, 'bandpass', 1400, 0.8), 0.01, 4), 1],
            [shape(biquad(noise(0.55, 41), 'highpass', 4000), 0.01, 6), 0.3],
        ]);
    },
    // Rayo, impacto: chasquido seco del rayo y retumbo (impact_lightning).
    impact_lightning_01: () =>
        mix(0.8, [
            [shape(biquad(noise(0.1, 42), 'highpass', 1500), 0.0005, 6), 1],
            [shape(biquad(noise(0.8, 43), 'lowpass', 300), 0.03, 4), 0.9, 0.04],
        ]),
    // Tormenta, lanzamiento: zumbido eléctrico con saltos de tono.
    spell_storm_cast_01: () => {
        const r = rng(40);
        const x = buf(0.55);
        let f = 180,
            ph = 0;
        for (let i = 0; i < x.length; i++) {
            if (i % 220 === 0) f = 120 + r() * 260;
            ph += f / RATE;
            x[i] = 2 * (ph % 1) - 1;
        }
        return mix(0.55, [
            [shape(biquad(x, 'bandpass', 1400, 0.8), 0.01, 4), 1],
            [shape(biquad(noise(0.55, 41), 'highpass', 4000), 0.01, 6), 0.3],
        ]);
    },
    // Tormenta, impacto: chasquido seco del rayo y retumbo.
    spell_storm_impact_01: () =>
        mix(0.8, [
            [shape(biquad(noise(0.1, 42), 'highpass', 1500), 0.0005, 6), 1],
            [shape(biquad(noise(0.8, 43), 'lowpass', 300), 0.03, 4), 0.9, 0.04],
        ]),
    // Tierra, lanzamiento: retumbo grave y grava.
    spell_earth_cast_01: () =>
        mix(0.6, [
            [shape(osc(0.6, 70, 50, 'tri'), 0.04, 4), 1],
            [shape(biquad(noise(0.6, 50), 'lowpass', 600), 0.03, 4), 0.8],
        ]),
};

// ─── WAV PCM 16 bits mono con LIST/INFO ─────────────────────────────────────

function infoChunk(fields) {
    const parts = Object.entries(fields).map(([id, text]) => {
        const data = Buffer.from(`${text}\0`, 'latin1');
        const pad = data.length % 2 ? Buffer.alloc(1) : Buffer.alloc(0);
        const head = Buffer.alloc(8);
        head.write(id, 0, 'ascii');
        head.writeUInt32LE(data.length, 4);
        return Buffer.concat([head, data, pad]);
    });
    const body = Buffer.concat([Buffer.from('INFO', 'ascii'), ...parts]);
    const head = Buffer.alloc(8);
    head.write('LIST', 0, 'ascii');
    head.writeUInt32LE(body.length, 4);
    return Buffer.concat([head, body]);
}

export function encodeWav(samples, name) {
    const data = Buffer.alloc(samples.length * 2);
    for (let i = 0; i < samples.length; i++)
        data.writeInt16LE(Math.round(Math.max(-1, Math.min(1, samples[i])) * 32767), i * 2);
    const fmt = Buffer.alloc(24);
    fmt.write('fmt ', 0, 'ascii');
    fmt.writeUInt32LE(16, 4);
    fmt.writeUInt16LE(1, 8); // PCM
    fmt.writeUInt16LE(1, 10); // mono
    fmt.writeUInt32LE(RATE, 12);
    fmt.writeUInt32LE(RATE * 2, 16);
    fmt.writeUInt16LE(2, 20);
    fmt.writeUInt16LE(16, 22);
    const info = infoChunk({ INAM: name, ISFT: SOFTWARE, ICMT: COMMENT, ICOP: 'FrankmanGames (propio)' });
    const dataHead = Buffer.alloc(8);
    dataHead.write('data', 0, 'ascii');
    dataHead.writeUInt32LE(data.length, 4);
    const body = Buffer.concat([Buffer.from('WAVE', 'ascii'), fmt, info, dataHead, data]);
    const riff = Buffer.alloc(8);
    riff.write('RIFF', 0, 'ascii');
    riff.writeUInt32LE(body.length, 4);
    return Buffer.concat([riff, body]);
}

/** Los que no se rehicieron por capas llevan igualmente la sala propia, más discreta. */
const LAYERED = new Set([
    'swing_blade_01',
    'swing_heavy_01',
    'swing_blunt_01',
    'hit_blade_light_01',
    'hit_blade_heavy_01',
    'hit_blunt_01',
    'hit_critical_01',
    'crit_trinin_campanas_01',
    'crit_trinin_marimba_01',
    'crit_trinin_acordeon_01',
    'crit_trinin_voz_01',
    'crit_cascabel_01',
    'crit_tambor_01',
    'crit_vidrio_01',
    'crit_machete_01',
    'crit_trueno_01',
    'crit_monedas_01',
    'evade_whoosh_01',
    'cast_physical_01',
    'spell_heal_01',
]);

export function render(name) {
    const x = RECIPES[name]();
    return normalize(LAYERED.has(name) ? x : room(x, { size: 0.55, wet: 0.1 }));
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
    // `--out DIR`: escribir en otra carpeta (comparativas en work/) sin tocar las del juego.
    const at = process.argv.indexOf('--out');
    const out = at > 0 ? process.argv[at + 1] : OUT;
    mkdirSync(out, { recursive: true });
    // Sólo quedan los que genera este script (en la carpeta del juego).
    if (out === OUT)
        for (const f of readdirSync(out))
            if (f.endsWith('.wav') && !(f.replace(/\.wav$/, '') in RECIPES)) rmSync(join(out, f));
    for (const name of Object.keys(RECIPES)) {
        const wav = encodeWav(render(name), name);
        writeFileSync(join(out, `${name}.wav`), wav);
        console.log(`${name}.wav  ${(wav.length / 1024).toFixed(1)} KB`);
    }
}
