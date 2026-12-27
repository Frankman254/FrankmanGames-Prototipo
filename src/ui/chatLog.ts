// Chat local: canales, órdenes con barra y burbuja. Puro: sin DOM. Todavía no hay
// red, así que lo que se escribe sólo se ve aquí; cuando exista, esto es lo que
// se enviará. El texto nunca se interpreta como HTML (la vista usa textContent).
import { Reader } from '../data/validate';

export interface ChatChannel {
    id: string;
    label: string;
    /** Lo que va tras la barra para hablar por él (`/g hola`). null = sin orden. */
    prefix: string | null;
    color: string;
    readOnly: boolean;
}

export interface EmoteDef {
    id: string;
    command: string;
    icon: string;
    action: string;
}

export interface ChatDef {
    maxLines: number;
    maxLength: number;
    bubble: { minSeconds: number; maxSeconds: number; secondsPerChar: number; emoteSeconds: number };
    channels: ChatChannel[];
    emotes: EmoteDef[];
}

export function parseChatDef(raw: unknown): ChatDef {
    const r = new Reader('ui/chat.json');
    const o = r.obj(raw);
    const br = r.child('bubble');
    const bo = br.obj(o['bubble']);
    const minSeconds = br.num(bo, 'minSeconds', { min: 0.5 });
    const list = (key: string): unknown[] =>
        Array.isArray(o[key]) ? (o[key] as unknown[]) : r.fail(key, 'debe ser una lista');
    return {
        maxLines: r.num(o, 'maxLines', { int: true, min: 1 }),
        maxLength: r.num(o, 'maxLength', { int: true, min: 1 }),
        bubble: {
            minSeconds,
            maxSeconds: br.num(bo, 'maxSeconds', { min: minSeconds }),
            secondsPerChar: br.num(bo, 'secondsPerChar', { min: 0 }),
            emoteSeconds: br.num(bo, 'emoteSeconds', { min: 0.5 }),
        },
        channels: list('channels').map((c, i) => {
            const cr = r.child(`channels[${i}]`);
            const co = cr.obj(c);
            return {
                id: cr.str(co, 'id'),
                label: cr.str(co, 'label'),
                prefix: co['prefix'] === null ? null : cr.str(co, 'prefix'),
                color: cr.str(co, 'color'),
                readOnly: co['readOnly'] === true,
            };
        }),
        emotes: list('emotes').map((e, i) => {
            const er = r.child(`emotes[${i}]`);
            const eo = er.obj(e);
            return {
                id: er.str(eo, 'id'),
                command: er.str(eo, 'command'),
                icon: er.str(eo, 'icon'),
                action: er.str(eo, 'action'),
            };
        }),
    };
}

export type ChatCommand =
    | { kind: 'none' }
    | { kind: 'say'; channel: string; text: string }
    | { kind: 'emote'; emote: EmoteDef }
    | { kind: 'help' }
    | { kind: 'unknown'; command: string };

/** Lo que significa una línea escrita, hablando en `current` si no dice otra cosa. */
export function parseChatInput(def: ChatDef, input: string, current: string): ChatCommand {
    const line = input.trim().slice(0, def.maxLength);
    if (!line) return { kind: 'none' };
    if (!line.startsWith('/')) return { kind: 'say', channel: current, text: line };
    const space = line.search(/\s/);
    const command = (space < 0 ? line.slice(1) : line.slice(1, space)).toLowerCase();
    const rest = space < 0 ? '' : line.slice(space).trim();
    if (command === 'ayuda') return { kind: 'help' };
    const byCommand = (c: string): EmoteDef | undefined => def.emotes.find((e) => e.command === c);
    if (command === 'e') {
        const emote = byCommand(rest.toLowerCase());
        return emote ? { kind: 'emote', emote } : { kind: 'unknown', command: `e ${rest}`.trim() };
    }
    const emote = byCommand(command);
    if (emote) return { kind: 'emote', emote };
    const channel = def.channels.find((c) => c.prefix === command);
    if (channel) return rest ? { kind: 'say', channel: channel.id, text: rest } : { kind: 'none' };
    return { kind: 'unknown', command };
}

/** Segundos que dura una burbuja: más texto, más tiempo, con tope. */
export function bubbleSeconds(def: ChatDef, text: string): number {
    const b = def.bubble;
    return Math.min(b.maxSeconds, Math.max(b.minSeconds, text.length * b.secondsPerChar));
}

/**
 * U01: tipo de cada trozo de una línea, para pintarlo con su color: lugares, enemigos, objetos,
 * personajes, nivel, hechizo, experiencia, curación y el daño de cada elemento.
 */
export type ChatPartKind =
    | 'place'
    | 'enemy'
    | 'item'
    | 'player'
    | 'npc'
    /** PN1-10: nombres de misión y de sus fases. */
    | 'quest'
    | 'level'
    | 'spell'
    | 'xp'
    | 'heal'
    | 'system'
    | 'dmg-earth'
    | 'dmg-fire'
    | 'dmg-air'
    | 'dmg-water'
    | 'dmg-frost'
    | 'dmg-lightning'
    /** Suma de varios elementos: morado. */
    | 'dmg-multi'
    | 'crit';

export interface ChatPart {
    text: string;
    kind?: ChatPartKind;
}

/** De qué va una línea del juego: es el canal donde se escribe (CHAT-02). */
export type ChatCategory = 'combat' | 'loot' | 'quests' | 'system';

export interface ChatLine {
    channel: string;
    author: string | null;
    text: string;
    /** Trozos con su tipo (si no, todo el texto en el color del canal). */
    parts?: ChatPart[];
    /** Hora en que se escribió («14:05»). */
    at?: string;
    /** Veces seguidas que ha salido la misma línea (sin valor = una). */
    count?: number;
}

export class ChatLog {
    readonly lines: ChatLine[] = [];

    constructor(private readonly maxLines: number) {}

    /**
     * Guarda la línea. CHAT-02: un aviso del juego idéntico al último de la lista no se repite: suma
     * uno a su cuenta («×3»). Devuelve la línea guardada; `merged` si ya estaba.
     */
    add(line: ChatLine): { line: ChatLine; merged: boolean } {
        const last = this.lines.at(-1);
        if (
            last &&
            line.author === null &&
            last.author === null &&
            last.channel === line.channel &&
            last.text === line.text
        ) {
            last.count = (last.count ?? 1) + 1;
            last.at = line.at;
            return { line: last, merged: true };
        }
        this.lines.push(line);
        if (this.lines.length > this.maxLines) this.lines.splice(0, this.lines.length - this.maxLines);
        return { line, merged: false };
    }

    /** Líneas de un canal; `null` = «Todo», menos los canales de `hidden`. */
    view(channel: string | null, hidden: ReadonlySet<string> = new Set()): ChatLine[] {
        return this.lines.filter((l) => chatLineVisible(channel, l, hidden));
    }
}

/** ¿Se ve la línea en esta pestaña? En la de un canal manda el canal; en «Todo», lo que no esté oculto. */
export function chatLineVisible(channel: string | null, line: ChatLine, hidden: ReadonlySet<string>): boolean {
    return channel === null ? !hidden.has(line.channel) : line.channel === channel;
}
