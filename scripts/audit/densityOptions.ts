export function parseDensityRadius(args: readonly string[], fallback = 6): number {
    const options = args
        .map((arg, index) => ({ arg, index }))
        .filter(({ arg }) => arg === '--radius' || arg.startsWith('--radius='));
    if (options.length === 0) return fallback;
    if (options.length > 1) throw new Error('Indica un solo radio con --radius.');

    const { arg, index } = options[0]!;
    const raw = arg === '--radius' ? args[index + 1] : arg.slice('--radius='.length);
    const radius = Number(raw);
    if (!raw || !Number.isFinite(radius) || radius <= 0)
        throw new Error(`El radio debe ser un número mayor que 0; recibido: ${raw ?? '(vacío)'}.`);
    return radius;
}