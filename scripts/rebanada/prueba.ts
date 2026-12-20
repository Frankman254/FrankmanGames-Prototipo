import { medirClase } from './medidor';
const t0 = Date.now();
const r = medirClase({ classId: process.argv[2] ?? 'ember_vanguard', seed: 1, capSeconds: Number(process.argv[3] ?? 600) });
console.log(JSON.stringify(r, null, 1));
console.log('ms reales', Date.now() - t0);
