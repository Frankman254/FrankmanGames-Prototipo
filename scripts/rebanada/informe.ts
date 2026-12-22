// REB-05 · Informe del medidor: tablas en Markdown a partir de los resultados. Puro.
import type { ResultadoClase } from './medidor';

/** Objetivo del creador (PROPUESTA): del 1 al 10 en una hora; las principales, cerca del 40 % de la XP. */
export const OBJETIVO = { minutos: 60, nivel: 10, principales: 0.4 } as const;

const min = (s: number | undefined): string => (s === undefined ? '—' : (s / 60).toFixed(1));
const pct = (a: number, b: number): string => (b > 0 ? `${Math.round((a / b) * 100)} %` : '—');

export interface Resumen {
    classId: string;
    minutosHasta10: number | null;
    nivelFinal: number;
    muertes: number;
    xpTotal: number;
    partePrincipales: number;
}

export function xpPrincipales(r: ResultadoClase): number {
    return Object.entries(r.xpMision)
        .filter(([id]) => id.startsWith('a1_'))
        .reduce((a, [, v]) => a + v, 0);
}

export function resumir(r: ResultadoClase): Resumen {
    const total = r.xp.monstruos + r.xp.misiones + r.xp.otros;
    const t10 = r.tiempoNivel[OBJETIVO.nivel];
    return {
        classId: r.classId,
        minutosHasta10: t10 === undefined ? null : Math.round((t10 / 60) * 10) / 10,
        nivelFinal: r.nivelFinal,
        muertes: r.muertes.length,
        xpTotal: total,
        partePrincipales: total > 0 ? Math.round((xpPrincipales(r) / total) * 1000) / 1000 : 0,
    };
}

export function informe(rs: readonly ResultadoClase[], meta: { commit: string; fecha: string }): string {
    const L: string[] = [];
    const niveles = Array.from({ length: OBJETIVO.nivel }, (_, i) => i + 1);
    L.push('# REB-05 · Medidor de la rebanada 1–10');
    L.push('');
    L.push(
        `Generado con \`npm run rebanada:medir\` el ${meta.fecha} sobre \`${meta.commit}\`. Semilla ${rs[0]?.seed ?? '—'}, tope ${rs[0]?.capSeconds ?? '—'} s simulados por clase. Solo mide: no cambia cifras ni datos.`,
    );
    L.push('');
    L.push(
        `Objetivo del creador (\`PROPUESTA\`): del nivel 1 al ${OBJETIVO.nivel} en ${OBJETIVO.minutos} minutos; las misiones principales dan cerca del ${OBJETIVO.principales * 100} % de la XP.`,
    );
    L.push('');
    L.push('## Resumen');
    L.push('');
    L.push(
        '| Clase | Min. hasta nivel 10 | Nivel final | Muertes | XP total | Monstruos | Misiones | — de ellas principales | Oficio (aparte) |',
    );
    L.push('|---|---|---|---|---|---|---|---|---|');
    for (const r of rs) {
        const s = resumir(r);
        L.push(
            `| ${r.classId} | ${s.minutosHasta10 ?? `no llega (${min(r.seconds)} min)`} | ${r.nivelFinal} | ${s.muertes} | ${s.xpTotal} | ${pct(r.xp.monstruos, s.xpTotal)} | ${pct(r.xp.misiones, s.xpTotal)} | ${pct(xpPrincipales(r), s.xpTotal)} | ${r.xpOficios} |`,
        );
    }
    L.push('');
    const conJefe = rs.filter((r) => r.jefe);
    if (conJefe.length > 0) {
        L.push('## Comejenal mayor (REB-18)');
        L.push('');
        L.push(
            'Al llegar al nivel 10 el personaje va andando al claro del Comejenal y pelea contra el jefe a nivel 10. Fase 0 = «tres bocas»; 3 = «sin bocas».',
        );
        L.push('');
        L.push(
            '| Clase | Resultado | Intentos | Seg. de combate | Entra en fase (s) | Nido cerrado (s) | Vida mínima | Fase alcanzada | Muertes | Pociones | Avisos del jefe | Daño recibido |',
        );
        L.push('|---|---|---|---|---|---|---|---|---|---|---|---|');
        for (const r of conJefe) {
            const j = r.jefe!;
            const av =
                Object.entries(j.avisos)
                    .map(([n, c]) => `${n} ×${c}`)
                    .join(', ') || '—';
            const dr =
                Object.entries(j.danoRecibido ?? {})
                    .map(([n, v]) => `${n} ${Math.round(v)}`)
                    .join(', ') || '—';
            L.push(
                `| ${r.classId} | ${j.ganado ? 'gana' : `**no gana**${j.nota ? ` (${j.nota})` : ''}`} | ${j.intentos} | ${j.segundos} | ${(j.fasesEn ?? []).join(' · ') || '—'} | ${j.segundosInmune ?? '—'} | ${Math.round(j.vidaMin * 100)} % | ${j.faseMax} | ${j.muertes} | ${j.pociones} | ${av} | ${dr} |`,
            );
        }
        L.push('');
    }
    L.push('## Minutos simulados hasta cada nivel');
    L.push('');
    L.push(`| Clase | ${niveles.map((n) => `N${n}`).join(' | ')} |`);
    L.push(`|---|${niveles.map(() => '---').join('|')}|`);
    for (const r of rs) L.push(`| ${r.classId} | ${niveles.map((n) => min(r.tiempoNivel[n])).join(' | ')} |`);
    L.push('');
    for (const r of rs) {
        L.push(`## ${r.classId}`);
        L.push('');
        L.push(
            `- Monstruos muertos: ${r.monstruosMuertos}. Capturas de pesca: ${r.capturas}. Pociones bebidas: ${r.pociones}. Lanchas: ${r.lanchas.map((l) => `${l.id} (${min(l.t)} min)`).join(', ') || 'ninguna'} (pasajes: ${r.pasajes} monedas).`,
            `- XP por muerte: la mayor dio ${pct(r.muertesXp.maxParteCruda, 1)} de un nivel${r.muertesXp.maxDe ? ` (${r.muertesXp.maxDe.id} de nivel ${r.muertesXp.maxDe.nivel} con el personaje a nivel ${r.muertesXp.maxDe.nivelJugador})` : ''}; con el tope, ${pct(r.muertesXp.maxParte, 1)}. Recortadas ${r.muertesXp.recortadas} de ${r.muertesXp.n} (${Math.round(r.muertesXp.xpQuitada)} XP).`,
        );
        L.push(
            `- Zonas (primera vez, min; tiempo dentro, min): ${r.zonas.map((z) => `${z.id} (${min(z.primeraVez)}; ${min(z.segundos)})`).join(', ')}.`,
        );
        L.push(
            `- Niveles de monstruo vistos por zona: ${
                Object.entries(r.nivelesVistos)
                    .map(([z, v]) => `${z} ${v.min}–${v.max} (${v.n})`)
                    .join(', ') || '—'
            }.`,
        );
        L.push(`- Misiones (min · nivel al entregar · XP):`);
        for (const m of r.misiones) L.push(`  - ${m.id}: ${min(m.t)} · N${m.nivel} · ${r.xpMision[m.id] ?? 0}`);
        L.push(
            `- Muertes: ${r.muertes.map((d) => `${min(d.t)} min, N${d.nivel}, ${d.zona ?? '—'} (${d.x}, ${d.y})`).join('; ') || 'ninguna'}.`,
        );
        L.push(
            `- Dónde se atasca: ${r.atascos.map((a) => `${min(a.t)} min, N${a.nivel}, ${a.zona ?? '—'} (${a.x}, ${a.y}): ${a.que}`).join('; ') || 'en ningún sitio'}.`,
        );
        L.push(`- Pasos manuales: ${r.pasosManuales.join('; ') || 'ninguno'}.`);
        L.push('');
    }
    return L.join('\n') + '\n';
}
