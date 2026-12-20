// ARQ-06: esqueleto del fotograma. main.ts declaraba todo dentro de un único
// `runRenderLoop` de ~300 líneas; aquí queda sólo el orden de las fases, el límite de FPS,
// el tope del paso y las mediciones. Cada fase la sigue escribiendo main.ts con sus vistas.
// Sin Babylon ni DOM: se prueba con un reloj falso.

/** Tope del paso de un fotograma: tras una pausa larga (pestaña oculta, depurador) no se salta medio mundo. */
export const MAX_FRAME_SECONDS = 0.25;

/** Fases de un fotograma, en el orden en que se llaman. */
export interface FramePhases {
    /** Límite de FPS de las opciones; 0 = sin límite. */
    fpsCap(): number;
    /** Teclado, cámara y pulsación mantenida. Devuelve si la simulación está en pausa. */
    controls(frameSeconds: number): boolean;
    /** Pasos fijos de la simulación y escenas interiores. */
    simulate(frameSeconds: number, paused: boolean): { steps: number; alpha: number };
    /** Eventos de la simulación hacia la interfaz, el audio y la telemetría. */
    events(frameSeconds: number, steps: number, paused: boolean): void;
    /** Vistas interpoladas y dibujo de la escena. */
    present(frameSeconds: number, alpha: number, paused: boolean): void;
    /** Tras dibujar: latencia del clic. */
    afterRender(steps: number, renderedAt: number): void;
    /** Cierre del fotograma de la entrada (teclas pulsadas una vez). */
    endFrame(): void;
    /**
     * Si la tarjeta gráfica perdió el contexto. El navegador avisa un fotograma tarde y, mientras
     * tanto, crear un búfer lanza: ese fotograma se descarta en vez de matar el bucle.
     */
    contextLost?(): boolean;
}

/** Dónde se apuntan los tiempos (el panel de medición). */
export interface FramePerf {
    frame(ms: number): void;
    sim(ms: number): void;
    render(ms: number): void;
    paint(now: number): void;
}

/** Devuelve la función que se llama en cada fotograma del motor. */
export function createFrameLoop(phases: FramePhases, perf: FramePerf, now: () => number): () => void {
    let last = now();
    return () => {
        const t = now();
        const cap = phases.fpsCap();
        // Límite de FPS: se salta el fotograma si aún no toca (1 ms de margen por el redondeo del vsync).
        if (cap > 0 && t - last < 1000 / cap - 1) return;
        const frameSeconds = Math.min(MAX_FRAME_SECONDS, (t - last) / 1000);
        perf.frame(t - last);
        last = t;

        const paused = phases.controls(frameSeconds);
        const t0 = now();
        const { steps, alpha } = phases.simulate(frameSeconds, paused);
        const t1 = now();
        phases.events(frameSeconds, steps, paused);
        try {
            phases.present(frameSeconds, alpha, paused);
        } catch (e) {
            // Babylon deja de pedir fotogramas si uno lanza: solo se perdona con el contexto perdido.
            if (!phases.contextLost?.()) throw e;
            phases.endFrame();
            return;
        }
        const t2 = now();
        phases.afterRender(steps, t2);

        perf.sim(t1 - t0);
        perf.render(t2 - t1);
        perf.paint(t);
        phases.endFrame();
    };
}
