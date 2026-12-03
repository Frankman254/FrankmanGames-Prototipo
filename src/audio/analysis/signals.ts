// Señales de audio para efectos visuales (VIBRIX-VFX-01). Solo visual: nada de
// `src/sim/` ni de `src/rpg/` puede importar este módulo (lo vigila
// tests/audioReactiveIsolation.test.ts).
//
// Aritmética pura sobre los buffers de un `AnalyserNode` (bytes 0–255): sin
// DOM, sin Web Audio y sin asignar memoria por fotograma.
//
// Procedencia de las ideas (reescritas desde cero; Vibrix es del creador, sin
// licencia pública, repo `LiveWallpaperAnimeGlitch` en el commit 3af06354):
// - bandas por Hz y transitorio de graves: `src/lib/audio/audioChannels.ts`;
// - envolvente con pico y suelo adaptativos: `src/utils/audioEnvelope.ts`;
// - compuerta, expansión y slew asimétrico: `src/features/stageFx/motionAudioResponse.ts`;
// - muestreo logarítmico de bins: `src/lib/audio/spectrumBinSampling.ts`.

/** Lo que leen los efectos. Todo en 0–1 salvo `pulses`. */
export interface AudioSignals {
    /** Media del espectro (sonoridad percibida, rápida). */
    amplitude: number;
    /** Raíz cuadrática media de la forma de onda. */
    rms: number;
    /** Graves (30–250 Hz). */
    low: number;
    /** Medios (250–2000 Hz). */
    mid: number;
    /** Agudos (2–12 kHz). */
    high: number;
    /** Impulso: salta a 1 en cada golpe de graves y cae en ~0,15 s. */
    pulse: number;
    /** Golpes detectados desde el inicio (para disparar ondas sin perder ninguno). */
    pulses: number;
    /** Envolvente normalizada contra la propia pista, con compuerta: 0 en silencio. */
    envelope: number;
}

export function zeroSignals(): AudioSignals {
    return { amplitude: 0, rms: 0, low: 0, mid: 0, high: 0, pulse: 0, pulses: 0, envelope: 0 };
}

/** Copia sin asignar. */
export function copySignals(from: Readonly<AudioSignals>, to: AudioSignals): void {
    to.amplitude = from.amplitude;
    to.rms = from.rms;
    to.low = from.low;
    to.mid = from.mid;
    to.high = from.high;
    to.pulse = from.pulse;
    to.pulses = from.pulses;
    to.envelope = from.envelope;
}

/** Bandas por defecto en Hz. */
export const BANDS = { low: [30, 250], mid: [250, 2000], high: [2000, 12000] } as const;

/** Constantes de forma. Propias, no copiadas de Vibrix. */
const PULSE_DECAY_PER_SEC = 7;
/** Tiempo mínimo entre dos golpes. */
const PULSE_REFRACTORY_SEC = 0.12;
/** El flujo de graves debe superar esto y `PULSE_RATIO` × su media. */
const PULSE_MIN_FLUX = 0.04;
const PULSE_RATIO = 2.2;
const FLUX_AVG_PER_SEC = 2.5;
const PEAK_RELEASE_PER_SEC = 0.25;
const FLOOR_RISE_PER_SEC = 0.4;
/** Rango mínimo pico−suelo: relativo al pico (vale para temas bajos) con un mínimo absoluto. */
const MIN_RANGE_REL = 0.35;
const MIN_RANGE_ABS = 0.01;
const GATE = 0.15;
const EXPANSION = 1.6;
const ATTACK_PER_SEC = 18;
const RELEASE_PER_SEC = 6;
/** Por debajo de esto la fuente está en silencio (o muda). */
const SILENCE = 0.004;

export interface AnalysisState {
    readonly binCount: number;
    readonly sampleRate: number;
    readonly lowRange: readonly [number, number];
    readonly midRange: readonly [number, number];
    readonly highRange: readonly [number, number];
    prevLow: number;
    fluxAvg: number;
    sincePulse: number;
    peak: number;
    floor: number;
    env: number;
    pulse: number;
    pulses: number;
}

/** Bin de una frecuencia. `binCount` = fftSize / 2; Nyquist = sampleRate / 2. */
export function hzToBin(hz: number, binCount: number, sampleRate: number): number {
    const nyquist = sampleRate / 2;
    const i = Math.floor((hz / nyquist) * binCount);
    return Math.max(0, Math.min(binCount - 1, i));
}

function range(lo: number, hi: number, binCount: number, sampleRate: number): [number, number] {
    const a = hzToBin(lo, binCount, sampleRate);
    return [a, Math.max(a, hzToBin(hi, binCount, sampleRate))];
}

export function createAnalysisState(binCount: number, sampleRate: number): AnalysisState {
    return {
        binCount,
        sampleRate,
        lowRange: range(BANDS.low[0], BANDS.low[1], binCount, sampleRate),
        midRange: range(BANDS.mid[0], BANDS.mid[1], binCount, sampleRate),
        highRange: range(BANDS.high[0], BANDS.high[1], binCount, sampleRate),
        prevLow: 0,
        fluxAvg: 0,
        sincePulse: Infinity,
        peak: 0,
        floor: 0,
        env: 0,
        pulse: 0,
        pulses: 0,
    };
}

function mean(bins: Uint8Array, r: readonly [number, number]): number {
    let s = 0;
    const end = Math.min(r[1], bins.length - 1);
    for (let i = r[0]; i <= end; i++) s += bins[i]!;
    const n = end - r[0] + 1;
    return n > 0 ? s / n / 255 : 0;
}

function clamp01(v: number): number {
    return v <= 0 || !Number.isFinite(v) ? 0 : v >= 1 ? 1 : v;
}

/** Paso exponencial independiente del dt: 1 − e^(−k·dt). */
function step(perSec: number, dt: number): number {
    return 1 - Math.exp(-perSec * dt);
}

/**
 * Avanza el análisis con una lectura de la FFT (`freq`) y de la forma de onda
 * (`time`, centrada en 128). Escribe en `out`; no asigna memoria.
 */
export function analyzeFrame(
    s: AnalysisState,
    freq: Uint8Array,
    time: Uint8Array,
    dtSec: number,
    out: AudioSignals,
): void {
    const dt = Number.isFinite(dtSec) ? Math.max(0, Math.min(0.25, dtSec)) : 0;

    let sum = 0;
    for (let i = 0; i < freq.length; i++) sum += freq[i]!;
    const amplitude = freq.length ? sum / freq.length / 255 : 0;

    let sq = 0;
    for (let i = 0; i < time.length; i++) {
        const v = (time[i]! - 128) / 128;
        sq += v * v;
    }
    const rms = time.length ? Math.sqrt(sq / time.length) : 0;

    const low = mean(freq, s.lowRange);
    const mid = mean(freq, s.midRange);
    const high = mean(freq, s.highRange);

    // Golpe: subida de graves respecto a la lectura anterior (flujo espectral),
    // con umbral relativo al flujo medio (adaptativo: vale para tambor fuerte y
    // para tamborito suave). Un nivel constante no dispara.
    const flux = Math.max(0, low - s.prevLow);
    s.prevLow = low;
    s.sincePulse += dt;
    const threshold = Math.max(PULSE_MIN_FLUX, s.fluxAvg * PULSE_RATIO);
    if (flux > threshold && s.sincePulse >= PULSE_REFRACTORY_SEC) {
        s.pulse = 1;
        s.pulses++;
        s.sincePulse = 0;
    } else {
        s.pulse *= Math.exp(-PULSE_DECAY_PER_SEC * dt);
        if (s.pulse < 0.001) s.pulse = 0;
    }
    s.fluxAvg += (flux - s.fluxAvg) * step(FLUX_AVG_PER_SEC, dt);

    // Envolvente: nivel normalizado contra la propia fuente (pico y suelo
    // lentos), compuerta re-mapeada, expansión y slew asimétrico.
    const level = Math.max(amplitude, rms);
    // Pico y suelo relativos (exponenciales): igual de lentos para un tema
    // fuerte que para uno bajo.
    s.peak = Math.max(level, s.peak * Math.exp(-PEAK_RELEASE_PER_SEC * dt));
    s.floor = Math.min(level, s.floor + (level - s.floor) * step(FLOOR_RISE_PER_SEC, dt));
    let target = 0;
    if (level > SILENCE) {
        const norm = clamp01((level - s.floor) / Math.max(MIN_RANGE_ABS, s.peak * MIN_RANGE_REL, s.peak - s.floor));
        target = norm <= GATE ? 0 : Math.pow((norm - GATE) / (1 - GATE), EXPANSION);
    }
    s.env += (target - s.env) * step(target > s.env ? ATTACK_PER_SEC : RELEASE_PER_SEC, dt);
    if (target === 0 && s.env < 0.005) s.env = 0;

    out.amplitude = amplitude;
    out.rms = rms;
    out.low = low;
    out.mid = mid;
    out.high = high;
    out.pulse = s.pulse;
    out.pulses = s.pulses;
    out.envelope = clamp01(s.env);
}

/**
 * Espectro en `out.length` barras con reparto logarítmico entre `minHz` y
 * `maxHz` (más resolución en graves, como el oído). Toma el máximo de cada
 * tramo. No asigna memoria.
 */
export function sampleLogSpectrum(
    freq: Uint8Array,
    sampleRate: number,
    minHz: number,
    maxHz: number,
    out: Float32Array,
): void {
    const n = out.length;
    if (!freq.length || !n) {
        out.fill(0);
        return;
    }
    const lo = Math.log(Math.max(1, minHz));
    const span = Math.log(Math.max(minHz + 1, maxHz)) - lo;
    let prev = hzToBin(minHz, freq.length, sampleRate);
    for (let i = 0; i < n; i++) {
        const hz = Math.exp(lo + (span * (i + 1)) / n);
        const end = Math.max(prev, hzToBin(hz, freq.length, sampleRate));
        let m = 0;
        for (let b = prev; b <= end; b++) m = Math.max(m, freq[b]!);
        out[i] = m / 255;
        prev = Math.min(freq.length - 1, end + 1);
    }
}
