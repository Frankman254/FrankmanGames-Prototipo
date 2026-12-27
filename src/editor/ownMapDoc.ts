// Documento de un mapa propio (ED-MAPAS): lo que se puede hacer con data/maps/propios/<id>.json.
// Los objetos salen en metros del mundo, con el origen sumado, como en los otros documentos.
import {
    filasDe,
    newOwnMap,
    OWN_MAP_ORIGIN,
    ownMapFile,
    parseOwnMap,
    piezaDe,
    SUELOS,
    SUELO_CELDA,
    sueloDe,
    type OwnMapDef,
    type Suelo,
    type SueloCeldas,
} from '../world/ownMap';
import type { EditorObject, Field } from './doc';
import { History } from './history';
import type { SceneDoc } from './sceneDoc';

const KEY = 'mapa';
const r2 = (v: number): number => Math.round(v * 100) / 100;
const turn = (v: number): number => r2(((v % 360) + 360) % 360);

export interface OwnMapNames {
    enemy(id: string): string;
    npc(id: string): string;
}

export class OwnMapDoc implements SceneDoc {
    readonly kind = 'propio';
    version = 0;
    private def: OwnMapDef;
    private suelo: SueloCeldas;
    private savedText: string;
    private readonly history = new History();
    private pending: { label: string; before: string } | null = null;

    constructor(
        def: OwnMapDef,
        private readonly names: OwnMapNames = { enemy: (id) => id, npc: (id) => id },
        /** Un mapa recién creado aún no tiene archivo: cuenta como cambio sin guardar. */
        isNew = false,
    ) {
        this.def = parseOwnMap(JSON.parse(JSON.stringify(def)));
        this.suelo = sueloDe(this.def);
        this.savedText = isNew ? '' : this.text();
    }

    static create(
        id: string,
        nombre: string,
        ancho: number,
        fondo: number,
        base: Suelo,
        names?: OwnMapNames,
    ): OwnMapDoc {
        return new OwnMapDoc(newOwnMap(id, nombre, ancho, fondo, base), names, true);
    }

    get map(): OwnMapDef {
        return this.def;
    }
    get ground(): SueloCeldas {
        return this.suelo;
    }
    get file(): string {
        return ownMapFile(this.def.id);
    }

    private text(): string {
        return JSON.stringify(this.def);
    }
    private touch(): void {
        this.version++;
    }

    /** Texto del archivo: una pieza por línea, para que los cambios se lean bien en Git. */
    serialize(): string {
        const { piezas, criaturas, personajes, suelo, ...head } = this.def;
        const list = (l: readonly unknown[]): string =>
            l.length === 0 ? '[]' : `[\n${l.map((e) => `        ${JSON.stringify(e)}`).join(',\n')}\n    ]`;
        const lines = Object.entries(head).map(([k, v]) => `    ${JSON.stringify(k)}: ${JSON.stringify(v)}`);
        lines.push(`    "suelo": { "base": ${JSON.stringify(suelo.base)}, "filas": ${list(suelo.filas)} }`);
        lines.push(`    "piezas": ${list(piezas)}`, `    "criaturas": ${list(criaturas)}`);
        lines.push(`    "personajes": ${list(personajes)}`);
        return `{\n${lines.join(',\n')}\n}\n`;
    }
    markSaved(): void {
        this.savedText = this.text();
    }
    dirty(): string[] {
        return this.text() === this.savedText ? [] : [this.file];
    }

    // ---- Historial ----------------------------------------------------------

    begin(label: string): void {
        this.pending ??= { label, before: this.text() };
    }
    commit(): boolean {
        const p = this.pending;
        this.pending = null;
        return p !== null && this.history.record(p.label, { [KEY]: p.before }, { [KEY]: this.text() });
    }
    private restore(text: string | undefined): void {
        if (text === undefined) return;
        this.def = JSON.parse(text) as OwnMapDef;
        this.suelo = sueloDe(this.def);
        this.touch();
    }
    undo(): string | null {
        const c = this.history.undo();
        if (c) this.restore(c.before[KEY]);
        return c?.label ?? null;
    }
    redo(): string | null {
        const c = this.history.redo();
        if (c) this.restore(c.after[KEY]);
        return c?.label ?? null;
    }
    undoLabel(): string | null {
        return this.history.undoLabel;
    }
    redoLabel(): string | null {
        return this.history.redoLabel;
    }

    // ---- Objetos ------------------------------------------------------------

    objects(): EditorObject[] {
        const o = OWN_MAP_ORIGIN;
        const out: EditorObject[] = [
            {
                key: 'inicio',
                category: 'start',
                kind: 'start',
                label: 'Inicio del jugador',
                x: o.x + this.def.inicio.x,
                y: o.y + this.def.inicio.y,
                rotDeg: 0,
                shape: { type: 'circle', r: 0.8 },
            },
            {
                key: 'piedra',
                category: 'stones',
                kind: 'stone',
                label: 'Piedra Pintada',
                x: o.x + this.def.piedra.x,
                y: o.y + this.def.piedra.y,
                rotDeg: 0,
                shape: { type: 'cyl', r: 0.8, h: 2.2 },
            },
        ];
        this.def.piezas.forEach((p, i) => {
            const c = piezaDe(p.pieza);
            out.push({
                key: `pieza:${i}`,
                category: c?.category === 'arboles' ? 'trees' : 'props',
                kind: c?.category ?? 'perdida',
                label: c?.name ?? p.pieza,
                x: o.x + p.x,
                y: o.y + p.y,
                rotDeg: p.rot,
                shape: { type: 'box', w: (c?.w ?? 1) * p.escala, d: (c?.d ?? 1) * p.escala, h: (c?.h ?? 1) * p.escala },
            });
        });
        this.def.criaturas.forEach((c, i) =>
            out.push({
                key: `criatura:${i}`,
                category: 'npcs',
                kind: 'enemy',
                label: `${this.names.enemy(c.tipo)} · nv. ${c.nivel}`,
                x: o.x + c.x,
                y: o.y + c.y,
                rotDeg: 0,
                shape: { type: 'cyl', r: 0.5, h: 1.6 },
            }),
        );
        this.def.personajes.forEach((n, i) =>
            out.push({
                key: `personaje:${i}`,
                category: 'npcs',
                kind: 'npc',
                label: this.names.npc(n.npc),
                x: o.x + n.x,
                y: o.y + n.y,
                rotDeg: 0,
                shape: { type: 'cyl', r: 0.4, h: 1.8 },
            }),
        );
        return out;
    }

    find(key: string): EditorObject | null {
        return this.objects().find((o) => o.key === key) ?? null;
    }

    private at(key: string): { x: number; y: number } | null {
        const [t, i] = key.split(':');
        if (t === 'inicio') return this.def.inicio;
        if (t === 'piedra') return this.def.piedra;
        if (t === 'pieza') return this.def.piezas[Number(i)] ?? null;
        if (t === 'criatura') return this.def.criaturas[Number(i)] ?? null;
        if (t === 'personaje') return this.def.personajes[Number(i)] ?? null;
        return null;
    }
    private pieza(key: string) {
        return key.startsWith('pieza:') ? (this.def.piezas[Number(key.slice(6))] ?? null) : null;
    }

    rotStep(): number {
        return 15;
    }

    fields(key: string): Field[] {
        const p = this.at(key);
        if (!p) return [];
        const out: Field[] = [
            { name: 'x', label: 'X', value: r2(p.x), step: 0.1 },
            { name: 'y', label: 'Z', value: r2(p.y), step: 0.1 },
        ];
        const pieza = this.pieza(key);
        if (pieza)
            out.push(
                { name: 'rotDeg', label: 'Giro (grados)', value: pieza.rot, step: 15 },
                { name: 'scale', label: 'Tamaño', value: pieza.escala, step: 0.05 },
            );
        if (key.startsWith('criatura:'))
            out.push({
                name: 'nivel',
                label: 'Nivel',
                value: this.def.criaturas[Number(key.slice(9))]!.nivel,
                step: 1,
            });
        return out;
    }

    /** x, y en metros del mundo. */
    moveTo(key: string, x: number, y: number): string {
        const p = this.at(key);
        if (!p) return key;
        p.x = r2(Math.min(this.def.ancho, Math.max(0, x - OWN_MAP_ORIGIN.x)));
        p.y = r2(Math.min(this.def.fondo, Math.max(0, y - OWN_MAP_ORIGIN.y)));
        this.touch();
        return key;
    }

    setRot(key: string, deg: number): string {
        const p = this.pieza(key);
        if (p && Number.isFinite(deg)) {
            p.rot = turn(deg);
            this.touch();
        }
        return key;
    }

    private setScale(key: string, value: number): string {
        const p = this.pieza(key);
        if (p && Number.isFinite(value)) {
            p.escala = r2(Math.min(10, Math.max(0.1, value)));
            this.touch();
        }
        return key;
    }
    scale(key: string, factor: number): string {
        return this.setScale(key, (this.pieza(key)?.escala ?? 1) * factor);
    }

    setField(key: string, name: string, value: number): string {
        const p = this.at(key);
        if (!p || !Number.isFinite(value)) return key;
        // Aquí X y Z son las del panel: metros desde la esquina del mapa.
        if (name === 'x') return this.moveTo(key, OWN_MAP_ORIGIN.x + value, OWN_MAP_ORIGIN.y + p.y);
        if (name === 'y') return this.moveTo(key, OWN_MAP_ORIGIN.x + p.x, OWN_MAP_ORIGIN.y + value);
        if (name === 'rotDeg') return this.setRot(key, value);
        if (name === 'scale') return this.setScale(key, value);
        if (name === 'nivel' && key.startsWith('criatura:')) {
            this.def.criaturas[Number(key.slice(9))]!.nivel = Math.min(200, Math.max(1, Math.round(value)));
            this.touch();
        }
        return key;
    }

    duplicate(key: string): string | null {
        const [t, i] = key.split(':');
        const lists = { pieza: this.def.piezas, criatura: this.def.criaturas, personaje: this.def.personajes };
        const list = lists[t as keyof typeof lists] as Array<{ x: number; y: number }> | undefined;
        const from = list?.[Number(i)];
        if (!list || !from) return null;
        list.push({ ...from, x: r2(Math.min(this.def.ancho, from.x + 1)) });
        this.touch();
        return `${t}:${list.length - 1}`;
    }

    canRemove(key: string): boolean {
        return /^(pieza|criatura|personaje):/.test(key);
    }
    remove(key: string): boolean {
        if (!this.canRemove(key) || !this.at(key)) return false;
        const [t, i] = key.split(':');
        const list = t === 'pieza' ? this.def.piezas : t === 'criatura' ? this.def.criaturas : this.def.personajes;
        list.splice(Number(i), 1);
        this.touch();
        return true;
    }

    /** `id`: `pieza:<catálogo>`, `criatura:<tipo>` o `personaje:<npc>`. x, y en metros del mundo. */
    add(id: string, x: number, y: number, opts: { rot?: number; escala?: number; nivel?: number } = {}): string | null {
        const cut = id.indexOf(':');
        const t = id.slice(0, cut);
        const what = id.slice(cut + 1);
        const at = {
            x: r2(Math.min(this.def.ancho, Math.max(0, x - OWN_MAP_ORIGIN.x))),
            y: r2(Math.min(this.def.fondo, Math.max(0, y - OWN_MAP_ORIGIN.y))),
        };
        let n: number;
        if (t === 'pieza' && piezaDe(what))
            n = this.def.piezas.push({ pieza: what, ...at, rot: turn(opts.rot ?? 0), escala: opts.escala ?? 1 });
        else if (t === 'criatura') n = this.def.criaturas.push({ tipo: what, ...at, nivel: opts.nivel ?? 1 });
        else if (t === 'personaje') n = this.def.personajes.push({ npc: what, ...at });
        else return null;
        this.touch();
        return `${t}:${n - 1}`;
    }

    /** Pinta el suelo con un pincel redondo. */
    paint(x: number, y: number, radius: number, mode: string): number {
        const kind = SUELOS.indexOf(mode as Suelo);
        if (kind < 0) return 0;
        const s = this.suelo;
        const lx = (x - OWN_MAP_ORIGIN.x) / SUELO_CELDA;
        const ly = (y - OWN_MAP_ORIGIN.y) / SUELO_CELDA;
        const r = Math.max(0.5, radius / SUELO_CELDA);
        let n = 0;
        for (let cy = Math.max(0, Math.floor(ly - r)); cy <= Math.min(s.rows - 1, Math.floor(ly + r)); cy++)
            for (let cx = Math.max(0, Math.floor(lx - r)); cx <= Math.min(s.cols - 1, Math.floor(lx + r)); cx++) {
                const here = cx === Math.floor(lx) && cy === Math.floor(ly);
                if (!here && Math.hypot(cx + 0.5 - lx, cy + 0.5 - ly) > r) continue;
                const i = cy * s.cols + cx;
                if (s.cells[i] === kind) continue;
                s.cells[i] = kind;
                n++;
            }
        if (n > 0) {
            this.def.suelo.filas = filasDe(s, this.def.suelo.base);
            this.touch();
        }
        return n;
    }

    // ---- Datos del mapa -----------------------------------------------------

    rename(nombre: string): void {
        const n = nombre.trim();
        if (!n || n === this.def.nombre) return;
        this.def.nombre = n;
        this.touch();
    }
    setOpen(abierto: boolean): void {
        this.def.abierto = abierto;
        this.touch();
    }
}
