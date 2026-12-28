// NAV-VIDA-01: minimapa de la isla de Navidad (como el de la barriada): nieve, plaza, senderos, casitas,
// pinos y el claro de cada familia con su color, desde los datos puros de navidad.ts.
import { NAVIDAD, navidadArboles, navidadOrilla } from '../../world/navidad';

const NAV_COLORS = {
    fuera: '#3f7f95',
    playa: '#d8c79c',
    nieve: '#dfe7ec',
    pino: '#3f6b4c',
    tierra: '#b08a5c',
    plaza: '#a89f93',
    casa: '#a5452f',
    arbol: '#1f7a43',
};

const rgb = (c: readonly number[]): string => `rgb(${c.map((v) => Math.round(v * 255)).join(',')})`;
let orilla: ReturnType<typeof navidadOrilla> | null = null;
let pinos: ReturnType<typeof navidadArboles> | null = null;

/** Mismos parámetros que `drawBarriadaMinimap`: lienzo, jugador, píxeles por metro y giro de la cámara. */
export function drawNavidadMinimap(
    ctx: CanvasRenderingContext2D,
    px: number,
    py: number,
    player: { x: number; y: number },
    ppm: number,
    yaw: number,
): void {
    const def = NAVIDAD;
    const o = def.origen;
    ctx.fillStyle = NAV_COLORS.fuera;
    ctx.fillRect(0, 0, px, py);
    ctx.save();
    ctx.translate(px / 2, py / 2);
    ctx.rotate(-yaw);
    ctx.scale(ppm, -ppm);
    ctx.translate(-player.x, -player.y);
    ctx.fillStyle = NAV_COLORS.nieve;
    ctx.beginPath();
    for (const p of (orilla ??= navidadOrilla(def))) ctx.lineTo(p.x, p.y);
    ctx.closePath();
    ctx.fill();
    // La arena va por dentro de la orilla.
    ctx.save();
    ctx.clip();
    ctx.strokeStyle = NAV_COLORS.playa;
    ctx.lineWidth = 2 * def.costa.playa;
    ctx.stroke();
    ctx.restore();
    // Las zonas grandes, solo un tinte del suelo.
    for (const r of def.rincones) {
        if (!r.campo) continue;
        ctx.globalAlpha = 0.45;
        ctx.fillStyle = rgb(r.suelo);
        ctx.beginPath();
        ctx.arc(o.x + r.x, o.y + r.y, r.radio, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;
    }

    const disco = (x: number, y: number, r: number, color: string): void => {
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fill();
    };
    ctx.lineCap = 'round';
    ctx.strokeStyle = NAV_COLORS.tierra;
    const paseo = { de: [def.paseo.x, def.paseo.y0], a: [def.paseo.x, def.paseo.y1], ancho: def.paseo.ancho };
    for (const s of [...def.senderos, paseo]) {
        ctx.lineWidth = s.ancho;
        ctx.beginPath();
        ctx.moveTo(o.x + s.de[0]!, o.y + s.de[1]!);
        ctx.lineTo(o.x + s.a[0]!, o.y + s.a[1]!);
        ctx.stroke();
    }
    for (const r of def.rincones) if (!r.campo) disco(o.x + r.x, o.y + r.y, r.radio, rgb(r.suelo));
    disco(o.x + def.plaza.x, o.y + def.plaza.y, def.plaza.radio, NAV_COLORS.plaza);
    const lejos = Math.hypot(px, py) / 2 / ppm + 2;
    for (const p of (pinos ??= navidadArboles(def)))
        if (Math.hypot(p.x - player.x, p.y - player.y) < lejos) disco(p.x, p.y, 1.3, NAV_COLORS.pino);
    ctx.fillStyle = NAV_COLORS.casa;
    for (const c of def.casitas) {
        ctx.save();
        ctx.translate(o.x + c.x, o.y + c.y);
        ctx.rotate((c.rotDeg * Math.PI) / 180);
        ctx.fillRect(-3.6, -2.8, 7.2, 5.6);
        ctx.restore();
    }
    disco(o.x + def.arbol.x, o.y + def.arbol.y, 3.4, NAV_COLORS.arbol);
    ctx.restore();
}
