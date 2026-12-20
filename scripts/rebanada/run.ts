/// <reference types="node" />
// REB-05 · `npm run rebanada:medir -- [--semilla 1] [--tope 7200] [--clases a,b] [--out work/claude-reb05]`
// Un personaje nuevo de cada clase, del nivel 1 en Iguanera hasta el 10 (o el tope), sin pantalla.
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
let commit = 'desconocido';
try {
    commit = execSync('git rev-parse --short HEAD', { encoding: 'utf8' }).trim();
} catch {
    /* fuera de git */
}

const rs: ResultadoClase[] = [];
for (const classId of clases) {
    const t0 = Date.now();
    const r = medirClase({ classId, seed, capSeconds: cap }, crearMundo());
    rs.push(r);
    const s = resumir(r);
    console.log(
        `${classId}: nivel ${r.nivelFinal} en ${(r.seconds / 60).toFixed(1)} min simulados, ${s.muertes} muertes, principales ${Math.round(s.partePrincipales * 100)} % de la XP (${((Date.now() - t0) / 1000).toFixed(0)} s reales)`,
    );
}
mkdirSync(out, { recursive: true });
const fecha = new Date().toISOString().slice(0, 10);
writeFileSync(`${out}/medicion.json`, JSON.stringify({ commit, fecha, seed, cap, resultados: rs }, null, 2) + '\n');
writeFileSync(`${out}/INFORME.md`, informe(rs, { commit, fecha }));
console.log(`→ ${out}/INFORME.md y ${out}/medicion.json`);
