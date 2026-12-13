// VIBRIX-VFX-01: señales de audio para efectos visuales (bandas, RMS, golpes,
// envolvente), hub con una FFT por fuente a frecuencia reducida y lógica pura de
// los efectos (forma base, LOD, pool de ondas).
import { describe, expect, it } from 'vitest';
import {
    analyzeFrame,
    createAnalysisState,
    hzToBin,
    sampleLogSpectrum,
    zeroSignals,
} from '../../src/audio/analysis/signals';
import { ReactiveAudio, type SpectrumReader } from '../../src/audio/analysis/reactiveAudio';
import { lodFor, lodWeight, modulate, RingPool, ringShape } from '../../src/render/fx/reactive/reactiveLogic';

const SR = 48000;
const BINS = 512;

/** Espectro con energía solo en una banda de Hz. */
function tone(hzLo: number, hzHi: number, level: number): Uint8Array {
    const f = new Uint8Array(BINS);
    for (let i = hzToBin(hzLo, BINS, SR); i <= hzToBin(hzHi, BINS, SR); i++) f[i] = level;
    return f;
}
const flat = new Uint8Array(512).fill(128);

describe('señales', () => {
    it('hzToBin usa el sampleRate real (a 48 kHz, Nyquist = 24 kHz)', () => {
        expect(hzToBin(12000, BINS, SR)).toBe(256);
        expect(hzToBin(99999, BINS, SR)).toBe(BINS - 1);
    });

    it('separa graves, medios y agudos', () => {
        const s = createAnalysisState(BINS, SR);
        const out = zeroSignals();
        analyzeFrame(s, tone(40, 200, 255), flat, 1 / 30, out);
        expect(out.low).toBeGreaterThan(0.8);
        expect(out.mid).toBe(0);
        expect(out.high).toBe(0);
        analyzeFrame(s, tone(2000, 12000, 255), flat, 1 / 30, out);
        expect(out.high).toBeGreaterThan(0.8);
        expect(out.low).toBe(0);
    });

    it('RMS de la forma de onda: 0 en silencio, ~0,5 con una cuadrada de media escala', () => {
        const s = createAnalysisState(BINS, SR);
        const out = zeroSignals();
        analyzeFrame(s, new Uint8Array(BINS), flat, 1 / 30, out);
        expect(out.rms).toBe(0);
        const sq = new Uint8Array(512).map((_, i) => (i % 2 ? 192 : 64));
        analyzeFrame(s, new Uint8Array(BINS), sq, 1 / 30, out);
        expect(out.rms).toBeCloseTo(0.5, 2);
    });

    it('detecta golpes de graves a 120 bpm y no dispara con un nivel constante', () => {
        const s = createAnalysisState(BINS, SR);
        const out = zeroSignals();
        const hit = tone(40, 200, 230);
        const rest = tone(40, 200, 40);
        // 4 s a 30 Hz; golpe cada 15 lecturas (0,5 s).
        for (let i = 0; i < 120; i++) analyzeFrame(s, i % 15 === 0 ? hit : rest, flat, 1 / 30, out);
        expect(out.pulses).toBe(8);

        const c = createAnalysisState(BINS, SR);
        const o2 = zeroSignals();
        for (let i = 0; i < 120; i++) analyzeFrame(c, hit, flat, 1 / 30, o2);
        expect(o2.pulses).toBeLessThanOrEqual(1); // solo la entrada desde silencio
    });

    it('el impulso cae a casi 0 en medio segundo', () => {
        const s = createAnalysisState(BINS, SR);
        const out = zeroSignals();
        analyzeFrame(s, tone(40, 200, 255), flat, 1 / 30, out);
        expect(out.pulse).toBe(1);
        for (let i = 0; i < 15; i++) analyzeFrame(s, tone(40, 200, 255), flat, 1 / 30, out);
        expect(out.pulse).toBeLessThan(0.05);
    });

    it('envolvente: normaliza contra la propia fuente (un tema bajo usa todo el rango) y es 0 en silencio', () => {
        for (const scale of [1, 0.25, 0.05]) {
            const s = createAnalysisState(BINS, SR);
            const out = zeroSignals();
            let max = 0;
            for (let i = 0; i < 300; i++) {
                const loud = Math.floor(i / 15) % 2 === 0;
                const f = new Uint8Array(BINS).fill(Math.round((loud ? 200 : 30) * scale));
                analyzeFrame(s, f, flat, 1 / 30, out);
                if (i > 60) max = Math.max(max, out.envelope);
            }
            expect(max).toBeGreaterThan(0.85);
            for (let i = 0; i < 30; i++) analyzeFrame(s, new Uint8Array(BINS), flat, 1 / 30, out);
            expect(out.envelope).toBe(0);
        }
    });

    it('no se rompe con dt raro (0, NaN, enorme)', () => {
        const s = createAnalysisState(BINS, SR);
        const out = zeroSignals();
        for (const dt of [0, Number.NaN, 1e9, -1]) analyzeFrame(s, tone(40, 200, 255), flat, dt, out);
        for (const v of Object.values(out)) expect(Number.isFinite(v)).toBe(true);
    });

    it('espectro logarítmico: N barras sin asignar, graves a la izquierda', () => {
        const out = new Float32Array(32);
        sampleLogSpectrum(tone(40, 120, 255), SR, 30, 12000, out);
        expect(out[0]).toBeGreaterThan(0.9);
        expect(out[31]).toBe(0);
        sampleLogSpectrum(new Uint8Array(0), SR, 30, 12000, out);
        expect([...out].every((v) => v === 0)).toBe(true);
    });
});

/** Lector falso: cuenta lecturas y entrega un espectro fijo. */
function fakeReader(level: number): SpectrumReader & { reads: number; connected: boolean } {
    const r = {
        binCount: BINS,
        sampleRate: SR,
        reads: 0,
        connected: false,
        readFrequency(out: Uint8Array) {
            r.reads++;
            out.fill(level);
        },
        readTime(out: Uint8Array) {
            out.fill(128);
        },
        connect() {
            r.connected = true;
        },
        disconnect() {
            r.connected = false;
        },
    };
    return r;
}

describe('hub', () => {
    it('una sola lectura de FFT por fuente y tick, a 30 Hz, aunque la consulten muchos efectos', () => {
        const amb = fakeReader(120);
        const fx = fakeReader(60);
        const hub = new ReactiveAudio({ ambiente: amb, efectos: fx }, { rateHz: 30, now: () => 0 });
        hub.setEnabled(true);
        for (let f = 0; f < 60; f++) {
            hub.update(1 / 60);
            for (let k = 0; k < 50; k++) hub.signals('ambiente'); // 50 consumidores
        }
        expect(amb.reads).toBe(30);
        expect(fx.reads).toBe(30);
    });

    it('separa ambiente de efectos', () => {
        const hub = new ReactiveAudio({ ambiente: fakeReader(200), efectos: fakeReader(0) }, { now: () => 0 });
        hub.setEnabled(true);
        hub.update(0.1);
        expect(hub.signals('ambiente').amplitude).toBeGreaterThan(0.7);
        expect(hub.signals('efectos').amplitude).toBe(0);
    });

    it('apagado: desconecta los analizadores, no lee y devuelve ceros', () => {
        const amb = fakeReader(200);
        const fx = fakeReader(200);
        const hub = new ReactiveAudio({ ambiente: amb, efectos: fx }, { now: () => 0 });
        hub.setEnabled(true);
        hub.update(0.1);
        hub.setEnabled(false);
        expect(amb.connected).toBe(false);
        const before = amb.reads;
        for (let i = 0; i < 100; i++) hub.update(1 / 60);
        expect(amb.reads).toBe(before);
        expect(hub.signals('ambiente').envelope).toBe(0);
        expect(hub.signals('ambiente').amplitude).toBe(0);
        expect(hub.spectrum('ambiente').length).toBe(0);
    });

    it('mide el coste de las lecturas', () => {
        let t = 0;
        const hub = new ReactiveAudio(
            { ambiente: fakeReader(1), efectos: fakeReader(1) },
            { now: () => (t += 0.05) },
        );
        hub.setEnabled(true);
        for (let i = 0; i < 60; i++) hub.update(1 / 60);
        const st = hub.stats();
        expect(st.reads).toBe(60);
        expect(st.avgReadMs).toBeCloseTo(0.05, 5);
        expect(st.msPerSecond).toBeCloseTo(3, 1);
    });
});

describe('lógica de efectos', () => {
    it('modulate: apagado o en silencio devuelve la base exacta (el indicador no desaparece)', () => {
        expect(modulate(0.4, 1, 0.5, false)).toBe(0.4);
        expect(modulate(0.4, 0, 0.5, true)).toBe(0.4);
        expect(modulate(0.4, Number.NaN, 0.5, true)).toBe(0.4);
        expect(modulate(0.4, 5, 0.5, true)).toBe(0.9);
    });

    it('LOD por distancia', () => {
        expect(lodFor(5)).toBe('full');
        expect(lodFor(40)).toBe('reduced');
        expect(lodFor(80)).toBe('off');
        expect(lodFor(Number.NaN)).toBe('off');
        expect(lodWeight('off')).toBe(0);
    });

    it('pool de ondas: dispara con cada golpe nuevo, respeta el enfriamiento y no crece', () => {
        const pool = new RingPool(4, 1, 0.2);
        let pulses = 0;
        let alive = 0;
        for (let i = 0; i < 120; i++) {
            if (i % 3 === 0) pulses++; // golpe cada 0,05 s: más rápido que el enfriamiento
            alive = pool.update(1 / 60, pulses, 1, true);
        }
        expect(pool.rings).toHaveLength(4);
        expect(alive).toBeLessThanOrEqual(4);
        expect(alive).toBeGreaterThan(0);
        const off = new RingPool(4, 1, 0.2);
        for (let i = 0; i < 60; i++) off.update(1 / 60, i, 1, false);
        expect(off.rings.every((r) => r.age < 0)).toBe(true);
    });

    it('forma de la onda', () => {
        expect(ringShape(0, 1).alpha).toBe(0);
        expect(ringShape(0.1, 1).alpha).toBeCloseTo(1);
        expect(ringShape(1, 1).alpha).toBe(0);
    });
});

describe('envolvente con música real baja', () => {
    it('un tema muy bajo con dinámica (nivel 0,026–0,041) da envolvente > 0', () => {
        const s = createAnalysisState(BINS, SR);
        const out = zeroSignals();
        let max = 0;
        for (let i = 0; i < 300; i++) {
            const v = 7 + Math.round(3.5 * (1 + Math.sin(i / 4)));
            analyzeFrame(s, new Uint8Array(BINS).fill(v), flat, 1 / 30, out);
            if (i > 60) max = Math.max(max, out.envelope);
        }
        expect(max).toBeGreaterThan(0.5);
    });
});
