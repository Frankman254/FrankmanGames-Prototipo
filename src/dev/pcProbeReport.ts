// Texto del medidor «qué frena este PC» (WIN-03). Puro: se prueba sin navegador.

/** Lo lanza el botón de Opciones › Gráficos. */
export const PC_PROBE_EVENT = 'fg:medir-pc';

export interface ProbeRow {
    name: string;
    /** Milisegundos entre fotogramas (mediana). */
    frame: number;
    /** Milisegundos del procesador dentro del dibujo de la escena (mediana). */
    render: number;
    /** Milisegundos de la tarjeta gráfica (mediana), o null si no se dejan medir. */
    gpu: number | null;
}

export function median(values: readonly number[]): number {
    if (!values.length) return 0;
    const s = [...values].sort((a, b) => a - b);
    const m = s.length >> 1;
    return s.length % 2 ? s[m]! : (s[m - 1]! + s[m]!) / 2;
}

/** Qué manda en el fotograma: la tarjeta, el procesador (o su espera) o el tope de la pantalla. */
export function probeVerdict(base: ProbeRow): string {
    const work = Math.max(base.render, base.gpu ?? 0);
    if (work < base.frame * 0.6) return 'Sobra tiempo: el tope lo pone la pantalla o algo ajeno al dibujo.';
    if (base.gpu !== null && base.gpu >= base.render) return 'Limita la tarjeta gráfica.';
    return 'Limita el procesador, o el procesador esperando a la tarjeta.';
}

const ms = (v: number): string => v.toFixed(1).padStart(6);

/** La primera y la última fila son la medida normal; las demás apagan una cosa. */
export function probeReport(rows: readonly ProbeRow[], info: string): string {
    const normal = [rows[0]!, rows[rows.length - 1]!];
    const mean = (f: (r: ProbeRow) => number): number => (f(normal[0]!) + f(normal[1]!)) / 2;
    const base: ProbeRow = {
        name: 'normal',
        frame: mean((r) => r.frame),
        render: mean((r) => r.render),
        gpu: normal.some((r) => r.gpu === null) ? null : mean((r) => r.gpu!),
    };
    const width = Math.max(...rows.map((r) => r.name.length));
    const lines = rows.map((r, i) => {
        const saved = base.frame - r.frame;
        const tail = i === 0 || i === rows.length - 1 ? '' : `  ahorra ${ms(saved)}`;
        return `${r.name.padEnd(width)}  ${ms(r.frame)} ${ms(r.render)} ${r.gpu === null ? '     –' : ms(r.gpu)}${tail}`;
    });
    return [info, probeVerdict(base), '', `${'milisegundos'.padEnd(width)}  fotog. dibujo tarjeta`, ...lines].join(
        '\n',
    );
}
