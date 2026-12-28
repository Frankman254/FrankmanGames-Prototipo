// Cuentas de color de los números de daño (sin Babylon).
import type { Rgb } from '../../world/dayNight';

export const css = (c: Rgb, k = 1, a = 1): string => {
    const v = c.map((x) => Math.round(Math.min(1, x * k) * 255)).join(',');
    return a === 1 ? `rgb(${v})` : `rgba(${v},${a})`;
};
export const scaled = (c: Rgb, k: number): Rgb => [c[0] * k, c[1] * k, c[2] * k];
export const blend = (a: Rgb, b: Rgb, k: number): Rgb => [
    a[0] + (b[0] - a[0]) * k,
    a[1] + (b[1] - a[1]) * k,
    a[2] + (b[2] - a[2]) * k,
];
export const lighten = (c: Rgb, k: number): Rgb => blend(c, [1, 1, 1], k);
