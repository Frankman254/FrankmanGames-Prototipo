// Hub de audio reactivo (VIBRIX-VFX-01): una sola FFT por fuente, compartida
// por todos los efectos que la lean. Solo visual: la simulación no lo importa
// (tests/audioReactiveIsolation.test.ts).
//
// Fuentes separadas:
// - `ambiente`: buses de música y ambiente (lo que suena de fondo);
// - `efectos`: bus de efectos (hechizos, golpes, criaturas).
// La interfaz no se analiza.
//
// Se cuelga en paralelo, después de la ganancia de cada bus: con el bus mudo
// la señal es 0 y los efectos vuelven a su forma base (que nunca desaparece).
// Apagado (`setEnabled(false)`) desconecta los analizadores: coste cero.
import { analyzeFrame, copySignals, createAnalysisState, zeroSignals, type AnalysisState, type AudioSignals } from './signals';

export type ReactiveSource = 'ambiente' | 'efectos';
export const REACTIVE_SOURCES: readonly ReactiveSource[] = ['ambiente', 'efectos'];

/** Qué buses de `src/audio/engine.ts` alimentan cada fuente. */
export const SOURCE_BUSES: Readonly<Record<ReactiveSource, readonly ('music' | 'ambience' | 'sfx')[]>> = {
    ambiente: ['music', 'ambience'],
    efectos: ['sfx'],
};

/** Lo mínimo de un `AnalyserNode` que usa el hub (las pruebas lo simulan). */
export interface SpectrumReader {
    readonly binCount: number;
    readonly sampleRate: number;
    readFrequency(out: Uint8Array): void;
    readTime(out: Uint8Array): void;
    connect(): void;
    disconnect(): void;
}

export interface ReactiveAudioOptions {
    /** Lecturas por segundo y fuente (por defecto 30: la mitad de los fotogramas). */
    rateHz?: number;
    /** Reloj en ms para medir el coste (por defecto `performance.now`). */
    now?: () => number;
}

export interface ReactiveAudioStats {
    /** Lecturas de FFT hechas (todas las fuentes). */
    reads: number;
    /** Coste medio por lectura, en ms (lectura + análisis). */
    avgReadMs: number;
    /** Coste acumulado por segundo de juego, en ms (`avgReadMs` × lecturas/s). */
    msPerSecond: number;
}

class SourceTap {
    readonly freq: Uint8Array;
    readonly time: Uint8Array;
    readonly state: AnalysisState;
    readonly signals: AudioSignals = zeroSignals();
    since = Infinity;

    constructor(readonly reader: SpectrumReader) {
        this.freq = new Uint8Array(reader.binCount);
        // Para el RMS basta un tramo corto de la forma de onda.
        this.time = new Uint8Array(Math.min(512, reader.binCount * 2));
        this.state = createAnalysisState(reader.binCount, reader.sampleRate);
    }

    reset(): void {
        this.freq.fill(0);
        copySignals(zeroSignals(), this.signals);
        this.signals.pulses = this.state.pulses;
        this.state.env = 0;
        this.state.pulse = 0;
        this.since = Infinity;
    }
}

const ZERO: Readonly<AudioSignals> = Object.freeze(zeroSignals());
const EMPTY = new Uint8Array(0);

export class ReactiveAudio {
    private readonly taps: Record<ReactiveSource, SourceTap>;
    private readonly interval: number;
    private readonly now: () => number;
    private on = false;
    private reads = 0;
    private readMs = 0;
    private elapsed = 0;

    constructor(readers: Record<ReactiveSource, SpectrumReader>, opts: ReactiveAudioOptions = {}) {
        this.taps = { ambiente: new SourceTap(readers.ambiente), efectos: new SourceTap(readers.efectos) };
        this.interval = 1 / Math.max(1, opts.rateHz ?? 30);
        this.now = opts.now ?? (() => performance.now());
    }

    get enabled(): boolean {
        return this.on;
    }

    setEnabled(on: boolean): void {
        if (on === this.on) return;
        this.on = on;
        for (const src of REACTIVE_SOURCES) {
            const t = this.taps[src];
            if (on) t.reader.connect();
            else {
                t.reader.disconnect();
                t.reset();
            }
        }
    }

    /**
     * Avanza el reloj; lee cada fuente como mucho `rateHz` veces por segundo,
     * con independencia de cuántos efectos la consulten.
     */
    update(dtSec: number): void {
        if (!this.on) return;
        this.elapsed += dtSec;
        for (const src of REACTIVE_SOURCES) {
            const t = this.taps[src];
            t.since += dtSec;
            if (t.since < this.interval) continue;
            const dt = Number.isFinite(t.since) ? t.since : this.interval;
            t.since = 0;
            const t0 = this.now();
            t.reader.readFrequency(t.freq);
            t.reader.readTime(t.time);
            analyzeFrame(t.state, t.freq, t.time, dt, t.signals);
            this.readMs += this.now() - t0;
            this.reads++;
        }
    }

    /** Señales de una fuente; ceros si está apagado. No copiar por fotograma: es el mismo objeto. */
    signals(src: ReactiveSource): Readonly<AudioSignals> {
        return this.on ? this.taps[src].signals : ZERO;
    }

    /** Último espectro leído (bytes 0–255); vacío si está apagado. */
    spectrum(src: ReactiveSource): Uint8Array {
        return this.on ? this.taps[src].freq : EMPTY;
    }

    sampleRate(src: ReactiveSource): number {
        return this.taps[src].reader.sampleRate;
    }

    stats(): ReactiveAudioStats {
        const avg = this.reads ? this.readMs / this.reads : 0;
        return {
            reads: this.reads,
            avgReadMs: avg,
            msPerSecond: this.elapsed > 0 ? this.readMs / this.elapsed : 0,
        };
    }

    resetStats(): void {
        this.reads = 0;
        this.readMs = 0;
        this.elapsed = 0;
    }

    dispose(): void {
        this.setEnabled(false);
    }
}

/** Nodos mínimos que hace falta conocer del motor (sus buses). */
export interface BusSource {
    readonly ctx: BaseAudioContext;
    readonly buses: Readonly<Record<'music' | 'ambience' | 'sfx', AudioNode>>;
}

/**
 * Analizador real: una suma (ganancia 1) de los buses de la fuente → un
 * `AnalyserNode`. No llega a los altavoces: solo se lee.
 */
export function analyserReader(engine: BusSource, src: ReactiveSource, fftSize = 1024): SpectrumReader {
    const sum = engine.ctx.createGain();
    const an = engine.ctx.createAnalyser();
    an.fftSize = fftSize;
    an.smoothingTimeConstant = 0.6;
    an.minDecibels = -100;
    an.maxDecibels = -30;
    sum.connect(an);
    // Sumidero mudo: Chromium solo procesa nodos que acaban en el destino.
    const sink = engine.ctx.createGain();
    sink.gain.value = 0;
    an.connect(sink);
    sink.connect(engine.ctx.destination);
    const buses = SOURCE_BUSES[src].map((b) => engine.buses[b]);
    return {
        binCount: an.frequencyBinCount,
        sampleRate: engine.ctx.sampleRate,
        readFrequency: (out) => an.getByteFrequencyData(out as Uint8Array<ArrayBuffer>),
        readTime: (out) => an.getByteTimeDomainData(out as Uint8Array<ArrayBuffer>),
        connect: () => {
            for (const b of buses) b.connect(sum);
        },
        disconnect: () => {
            for (const b of buses) {
                try {
                    b.disconnect(sum);
                } catch {
                    // Ya estaba desconectado.
                }
            }
        },
    };
}

/** Hub sobre los buses de un `AudioEngine`. Empieza apagado. */
export function reactiveAudioFor(engine: BusSource, opts: ReactiveAudioOptions & { fftSize?: number } = {}): ReactiveAudio {
    return new ReactiveAudio(
        {
            ambiente: analyserReader(engine, 'ambiente', opts.fftSize),
            efectos: analyserReader(engine, 'efectos', opts.fftSize),
        },
        opts,
    );
}
