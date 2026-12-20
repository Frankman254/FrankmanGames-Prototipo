/// <reference types="node" />
// REB-05 · `npm run rebanada:medir -- [--semilla 1] [--tope 7200] [--clases a,b] [--out work/claude-reb05]`
// Un personaje nuevo de cada clase, del nivel 1 en Iguanera hasta el 10 (o el tope), sin pantalla.
// REB-18: al llegar al 10 pelea contra el Comejenal mayor; `--sin-jefe` se lo salta.
import { execSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { clasesJugables, crearMundo, medirClase, type ResultadoClase } from './medidor';
import { informe, resumir } from './informe';

const arg = (name: string, fallback: string): string => {
    const i = process.argv.indexOf(`--${name}`);
    return i >= 0 && process.argv[i + 1] ? process.argv[i + 1]! : fallback;
};
const seed = Number(arg('semilla', '1'));
const cap = Number(arg('tope', '7200'));
const out = arg('out', 'work/claude-reb05');
const clases = arg('clases', clasesJugables().join(',')).split(',').filter(Boolean);
const jefe = !process.argv.includes('--sin-jefe');
let commit = 'desconocido';
try {
    commit = execSync('git rev-parse --short HEAD', { encoding: 'utf8' }).trim();
} catch {
    /* fuera de git */
}

const rs: ResultadoClase[] = [];
for (const classId of clases) {
    const t0 = Date.now();
    const r = medirClase({ classId, seed, capSeconds: cap, jefe }, crearMundo());
    rs.push(r);
    const s = resumir(r);
    console.log(
        `${classId}: nivel ${r.nivelFinal} en ${(r.seconds / 60).toFixed(1)} min simulados, ${s.muertes} muertes, principales ${Math.round(s.partePrincipales * 100)} % de la XP (${((Date.now() - t0) / 1000).toFixed(0)} s reales)`,
    );
    if (r.jefe)
        console.log(
            `  Comejenal mayor: ${r.jefe.ganado ? 'ganado' : 'no ganado'} en ${r.jefe.intentos} intento(s), ${r.jefe.segundos} s, vida mínima ${Math.round(r.jefe.vidaMin * 100)} %, fase ${r.jefe.faseMax}, daño al jefe ${Math.round(r.jefe.danoAlJefe)}/recibido ${JSON.stringify(Object.fromEntries(Object.entries(r.jefe.danoRecibido).map(([k, v]) => [k, Math.round(v)])))}${r.jefe.nota ? ` — ${r.jefe.nota}` : ''}`,
        );
}
mkdirSync(out, { recursive: true });
const fecha = new Date().toISOString().slice(0, 10);
writeFileSync(`${out}/medicion.json`, JSON.stringify({ commit, fecha, seed, cap, resultados: rs }, null, 2) + '\n');
writeFileSync(`${out}/INFORME.md`, informe(rs, { commit, fecha }));
console.log(`→ ${out}/INFORME.md y ${out}/medicion.json`);
