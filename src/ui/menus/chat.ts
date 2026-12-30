// Chat fijo por canales con burbuja que sigue al personaje. Intro abre la línea
// para escribir; Intro la envía y Esc la cierra. Sin red todavía: lo escrito se ve
// sólo en esta partida.
// CHAT-02 (creador, 2026-12-27): cada línea es de un solo canal. La fila de arriba elige qué canal
// se lee; el embudo elige qué canales salen en «Todo».
import { resizeWatch } from '../resizeWatch';
import {
    bubbleSeconds,
    ChatLog,
    chatLineVisible,
    parseChatInput,
    type ChatCategory,
    type ChatChannel,
    type ChatDef,
    type ChatLine,
    type ChatPart,
    type EmoteDef,
} from '../chatLog';
import { tr } from '../../i18n';
import { button, clear, h } from './dom';
import { systemIcon, type SystemIconId } from './systemIcons';
import { nextSpeakChannel, parseHidden } from './chatLogic';
import { popOutside } from './windowDrag';

const CHAT_SIZE_KEY = 'frankmangames.chatSize';
const CHAT_FILTERS_KEY = 'frankmangames.chatFilters';
const clampChat = (v: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, Math.round(v)));

const ALL = 'all';
/** Dibujo de cada canal; las misiones llevan el pergamino del diario. */
const channelIcon = (id: string): SystemIconId => (id === 'quests' ? 'journal' : (`chat_${id}` as SystemIconId));
const EMOTE_IMAGES = import.meta.glob<string>('/assets/emotes/*.png', {
    query: '?url',
    import: 'default',
    eager: true,
});

/** El emoji permanece disponible si falta el archivo o falla su carga. */
function emoteImage(em: EmoteDef, size: number): HTMLElement {
    const wrap = h('span');
    const fallback = h('span', { text: em.icon });
    wrap.appendChild(fallback);
    const url = EMOTE_IMAGES[`/assets/emotes/${em.id}.png`];
    if (!url) return wrap;
    const img = document.createElement('img');
    img.alt = '';
    img.draggable = false;
    img.hidden = true;
    img.style.cssText = `width:${size}px;height:${size}px;object-fit:contain;vertical-align:middle`;
    img.addEventListener('load', () => {
        fallback.hidden = true;
        img.hidden = false;
    });
    img.addEventListener('error', () => {
        fallback.hidden = false;
        img.hidden = true;
    });
    wrap.appendChild(img);
    img.src = url;
    return wrap;
}

export class ChatBox {
    readonly el = h('div.chat');
    private readonly log: ChatLog;
    private readonly tabs = h('div.chat-tabs');
    private readonly lines = h('div.chat-log');
    private readonly input = h('input.chat-input', {
        type: 'text',
        placeholder: 'Intro para escribir',
        title: 'Intro para escribir · /ayuda',
    }) as HTMLInputElement;
    private readonly emotes = h('div.chat-emotes');
    private readonly emoteWindow = h('div.emote-window');
    private readonly filterWindow = h('div.emote-window.emote-pop.chat-filter-window');
    private readonly speak: HTMLButtonElement;
    private readonly newLines: HTMLButtonElement;
    private readonly bubble = h('div.chat-bubble');
    /** Canales con líneas que no se han visto en la pestaña abierta. */
    private readonly unread = new Set<string>();
    /** El registro sigue a lo último mientras no se haya subido a leer. */
    private stick = true;
    private tab = ALL;
    private speakIn: string;
    private bubbleLeft = 0;
    /** Canales que no salen en «Todo». */
    private readonly hidden: Set<string>;

    constructor(
        private readonly def: ChatDef,
        private readonly author: () => string,
        bubbleParent: HTMLElement,
        /** Cuando el jugador envía un emote, notifica el id para que el render lo reproduzca. */
        private readonly onEmote?: (emoteId: string) => void,
    ) {
        this.log = new ChatLog(def.maxLines);
        this.hidden = this.loadHidden();
        this.speakIn = def.channels.find((c) => !c.readOnly)?.id ?? '';
        this.input.maxLength = def.maxLength;
        this.input.addEventListener('keydown', (e) => {
            // Escribir no debe disparar atajos de juego.
            e.stopPropagation();
            if (e.key === 'Enter') this.submit();
            else if (e.key === 'Escape') this.input.blur();
        });
        this.input.addEventListener('focus', () => this.el.classList.add('active'));
        this.input.addEventListener('blur', () => this.el.classList.remove('active'));
        // Los clics en el chat no deben mover al personaje.
        this.el.addEventListener('pointerdown', (e) => e.stopPropagation());
        for (const em of def.emotes) {
            // En la fila del chat el emote se escribe en el campo: se envía con Intro o Enviar.
            const b = button(em.icon, () => this.insert(`/${em.command}`), 'small chat-emote', em.action);
            b.replaceChildren(emoteImage(em, 24));
            b.setAttribute('aria-label', em.command);
            this.emotes.appendChild(b);
            // En su ventana se representa sobre el personaje, sin burbuja.
            const big = button(em.icon, () => this.emote(em.command), 'emote-play', em.action);
            big.replaceChildren(emoteImage(em, 40));
            big.setAttribute('aria-label', em.command);
            this.emoteWindow.appendChild(big);
        }
        this.emoteWindow.hidden = true;
        // CHAT-01 (creador, 2026-12-07): los gestos no van dentro del chat. La ventana de gestos
        // se abre fuera, encima de la ventana del chat (debajo o a un lado si no cabe), sin tapar
        // los mensajes; lleva también la fila que escribe el comando en el campo.
        this.emoteWindow.classList.add('emote-pop');
        this.emoteWindow.appendChild(
            h('div.emote-pop-write', null, h('span.emote-pop-label', { text: 'Escribir en el chat' }), this.emotes),
        );
        this.emoteWindow.addEventListener('pointerdown', (e) => e.stopPropagation());
        const openEmotes = button('Gestos', () => this.toggleEmotes(openEmotes), 'small chat-emotes-open', 'Gestos');
        openEmotes.innerHTML = systemIcon('emotes');
        openEmotes.setAttribute('aria-label', tr('Gestos'));
        openEmotes.setAttribute('aria-expanded', 'false');
        const send = button('Enviar', () => this.submit(), 'small', 'Enviar');
        this.speak = button(
            '',
            () => {
                this.speakIn = nextSpeakChannel(this.def.channels, this.speakIn);
                this.renderSpeak();
                this.input.focus();
            },
            'small chat-speak',
            'Canal en el que hablas: clic para cambiar',
        );
        const row = h('div.chat-row', null, openEmotes, this.speak, this.input, send);
        this.newLines = button('↓ Nuevos', () => this.toEnd(), 'small chat-new', 'Ir a lo último');
        this.newLines.hidden = true;
        this.lines.addEventListener('scroll', () => {
            this.stick = this.lines.scrollHeight - this.lines.scrollTop - this.lines.clientHeight < 14;
            if (this.stick) this.newLines.hidden = true;
        });
        this.filterWindow.hidden = true;
        this.filterWindow.addEventListener('pointerdown', (e) => e.stopPropagation());
        // Clic fuera: la ventana del filtro se cierra sola.
        document.addEventListener(
            'pointerdown',
            (e) => {
                if (!(e.target instanceof Element) || !e.target.closest('.chat-filter-window, .chat-funnel'))
                    this.closeFilter();
            },
            true,
        );
        // PN1-28: el chat ya no trae su propio botón de mover; se mueve como todo (Alt + arrastrar o
        // «Editar interfaz»), con el asa que le pone `HudLayout.attach`.
        this.el.append(this.tabs, this.lines, this.newLines, row);
        document.body.append(this.emoteWindow, this.filterWindow);
        this.bubble.hidden = true;
        bubbleParent.appendChild(this.bubble);
        this.renderTabs();
        this.renderSpeak();
        this.keepSize();
    }

    /**
     * El chat cambia de ancho y alto arrastrando su esquina (sin entrar en «Editar interfaz»);
     * el tamaño se guarda en este equipo.
     */
    private keepSize(): void {
        try {
            const saved = JSON.parse(localStorage.getItem(CHAT_SIZE_KEY) ?? 'null') as {
                w?: unknown;
                h?: unknown;
            } | null;
            if (saved && typeof saved.w === 'number' && typeof saved.h === 'number') {
                this.el.style.width = `${clampChat(saved.w, 240, 900)}px`;
                this.el.style.height = `${clampChat(saved.h, 120, 700)}px`;
            }
        } catch {
            /* sin almacenamiento: tamaño de siempre */
        }
        if (typeof ResizeObserver === 'undefined') return;
        let timer = 0;
        resizeWatch(() => {
            // Al cambiar de tamaño (o al volver a verse) sigue abajo si estaba abajo.
            if (this.stick) this.lines.scrollTop = this.lines.scrollHeight;
            if (!this.el.style.width && !this.el.style.height) return;
            window.clearTimeout(timer);
            timer = window.setTimeout(() => {
                try {
                    localStorage.setItem(
                        CHAT_SIZE_KEY,
                        JSON.stringify({ w: this.el.offsetWidth, h: this.el.offsetHeight }),
                    );
                } catch {
                    /* sin almacenamiento */
                }
            }, 300);
        }).observe(this.el);
    }

    focus(): void {
        this.input.focus();
    }

    private toggleEmotes(anchor: HTMLElement): void {
        const w = this.emoteWindow;
        w.hidden = !w.hidden;
        anchor.setAttribute('aria-expanded', String(!w.hidden));
        if (w.hidden) return;
        this.closeFilter();
        this.placeOutside(w, anchor);
    }

    private placeOutside(w: HTMLElement, anchor: HTMLElement): void {
        // CHAT-01: se ancla a la ventana del chat entera, no al botón, para no tapar los mensajes.
        const chat = this.el.offsetParent !== null ? this.el.getBoundingClientRect() : anchor.getBoundingClientRect();
        const box = w.getBoundingClientRect();
        const p = popOutside(chat, box.width, box.height, window.innerWidth, window.innerHeight);
        w.style.left = `${p.x}px`;
        w.style.top = `${p.y}px`;
    }

    /** Aviso de la sesión. */
    system(text: string): void {
        this.add({ channel: 'system', author: null, text });
    }

    /** U01: una línea en trozos de color (combate, zonas, objetos…) en su canal. */
    feed(channel: ChatCategory, parts: ChatPart[]): void {
        this.add({ channel, author: null, text: parts.map((p) => p.text).join(''), parts });
    }

    /** Cada fotograma: cuenta atrás de la burbuja. */
    frame(dt: number): void {
        if (this.bubbleLeft <= 0) return;
        this.bubbleLeft -= dt;
        if (this.bubbleLeft <= 0) this.bubble.hidden = true;
    }

    /** Coloca la burbuja sobre la cabeza del personaje (coordenadas de pantalla). */
    anchorBubble(x: number, y: number): void {
        if (this.bubble.hidden) return;
        // La capa de la interfaz lleva zoom; sin descontarlo la burbuja se aleja del personaje.
        const zoom = (this.bubble as unknown as { currentCSSZoom?: number }).currentCSSZoom ?? 1;
        this.bubble.style.left = `${x / zoom}px`;
        this.bubble.style.top = `${y / zoom}px`;
    }

    get bubbleText(): string | null {
        return this.bubble.hidden ? null : this.bubble.textContent;
    }

    /** Escribe en el punto del cursor, sin enviar. */
    private insert(text: string): void {
        const i = this.input;
        const at = i.selectionStart ?? i.value.length;
        const end = i.selectionEnd ?? at;
        if (i.value.length - (end - at) + text.length > this.def.maxLength) return;
        i.value = i.value.slice(0, at) + text + i.value.slice(end);
        i.focus();
        i.setSelectionRange(at + text.length, at + text.length);
    }

    private emote(command: string): void {
        this.run(`/${command}`);
    }

    private submit(): void {
        if (this.input.value.trim() !== '') this.run(this.input.value);
        this.input.value = '';
        this.input.blur();
    }

    private run(line: string): void {
        const cmd = parseChatInput(this.def, line, this.speakIn);
        if (cmd.kind === 'say') {
            this.speakIn = cmd.channel;
            this.renderSpeak();
            this.reveal(cmd.channel);
            this.add({ channel: cmd.channel, author: this.author(), text: cmd.text });
            this.showBubble(cmd.text, bubbleSeconds(this.def, cmd.text));
        } else if (cmd.kind === 'emote') {
            this.reveal(this.speakIn);
            this.add({
                channel: this.speakIn,
                author: null,
                text: `${this.author()} ${tr(cmd.emote.action)}`,
            });
            this.showBubble(cmd.emote.icon, this.def.bubble.emoteSeconds, cmd.emote);
            // F27-INT: notificar al render para que reproduzca el clip del emote.
            this.onEmote?.(cmd.emote.id);
        } else if (cmd.kind === 'help') {
            this.reveal('system');
            const talk = this.def.channels
                .filter((c) => c.prefix)
                .map((c) => `/${c.prefix} ${c.label}`)
                .join(' · ');
            this.system(
                `Canales: ${talk}. Emotes: ${this.def.emotes.map((e) => `/${e.command}`).join(' ')}. Aún no hay red: sólo lo ves tú.`,
            );
        } else if (cmd.kind === 'unknown') {
            this.reveal('system');
            this.system(`No conozco /${cmd.command}. Prueba /ayuda`);
        }
    }

    private showBubble(text: string, seconds: number, emote?: EmoteDef): void {
        this.bubble.classList.toggle('emote-only', !!emote);
        this.bubble.textContent = text;
        if (emote) {
            this.bubble.replaceChildren(emoteImage(emote, 48));
            this.bubble.setAttribute('aria-label', text);
        } else this.bubble.removeAttribute('aria-label');
        this.bubble.hidden = false;
        this.bubbleLeft = seconds;
    }

    private channel(id: string): ChatChannel | undefined {
        return this.def.channels.find((c) => c.id === id);
    }

    private get shown(): string | null {
        return this.tab === ALL ? null : this.tab;
    }

    /** Lo que uno escribe siempre se ve: si la pestaña abierta no enseña ese canal, se abre la suya. */
    private reveal(channel: string): void {
        if (!chatLineVisible(this.shown, { channel, author: null, text: '' }, this.hidden)) this.openTab(channel);
        this.stick = true;
    }

    private add(line: ChatLine): void {
        line.at = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
        const { line: kept, merged } = this.log.add(line);
        if (!chatLineVisible(this.shown, kept, this.hidden)) {
            if (!this.unread.has(kept.channel)) {
                this.unread.add(kept.channel);
                this.renderTabs();
            }
            return;
        }
        // La repetida ya está pintada: es la última de la lista.
        if (merged) this.lines.lastElementChild?.remove();
        this.appendLine(kept);
    }

    private appendLine(line: ChatLine): void {
        const channel = this.channel(line.channel);
        const row = h('div.chat-line');
        row.style.color = channel?.color ?? '';
        if (line.at) row.title = `${line.at} · ${tr(channel?.label ?? '')}`;
        // En «Todo», el dibujo del canal delante dice de dónde sale cada línea.
        if (this.tab === ALL) {
            const mark = h('span.chat-mark');
            mark.innerHTML = systemIcon(channelIcon(line.channel));
            row.appendChild(mark);
        }
        if (line.parts) {
            // Cada trozo con su color; el texto de enlace, en el del canal.
            for (const p of line.parts)
                row.appendChild(
                    p.kind ? h(`span.cp.cp-${p.kind}` as 'span', { text: p.text }) : h('span', { text: p.text }),
                );
        } else if (line.author) {
            // Lo que escribe una persona no se traduce: va tal cual.
            row.append(h('span.cp.cp-player', { text: line.author }), `: ${line.text}`);
        } else row.append(tr(line.text));
        if (line.count) row.appendChild(h('span.chat-count', { text: `×${line.count}` }));
        this.lines.appendChild(row);
        while (this.lines.childElementCount > this.def.maxLines) this.lines.firstElementChild?.remove();
        if (this.stick) this.lines.scrollTop = this.lines.scrollHeight;
        else this.newLines.hidden = false;
    }

    private toEnd(): void {
        this.stick = true;
        this.newLines.hidden = true;
        this.lines.scrollTop = this.lines.scrollHeight;
    }

    private openTab(id: string): void {
        this.tab = id;
        const ch = this.channel(id);
        if (ch && !ch.readOnly) this.speakIn = ch.id;
        this.renderSpeak();
        this.refreshLines();
        this.renderTabs();
    }

    /** Una sola fila: «Todo», un botón por canal (el abierto enseña su nombre) y el embudo. */
    private renderTabs(): void {
        clear(this.tabs);
        for (const [id, label] of [[ALL, 'Todo'], ...this.def.channels.map((c) => [c.id, c.label])] as const) {
            const on = this.tab === id;
            const b = button('', () => this.openTab(id), 'small chip chat-tab', label);
            b.innerHTML = systemIcon(channelIcon(id));
            if (on) b.appendChild(h('span', { text: label }));
            b.style.setProperty('--canal', this.channel(id)?.color ?? 'var(--gold-hi)');
            b.setAttribute('aria-label', tr(label));
            b.setAttribute('aria-pressed', String(on));
            b.classList.toggle('on', on);
            b.classList.toggle('muted', this.hidden.has(id));
            b.classList.toggle('unread', this.unread.has(id));
            this.tabs.appendChild(b);
        }
        const funnel = button('', () => this.toggleFilter(funnel), 'small chip chat-funnel', 'Qué sale en «Todo»');
        funnel.innerHTML = systemIcon('filter');
        funnel.setAttribute('aria-label', tr('Qué sale en «Todo»'));
        funnel.setAttribute('aria-expanded', String(!this.filterWindow.hidden));
        funnel.classList.toggle('on', this.hidden.size > 0);
        this.tabs.appendChild(funnel);
    }

    /** El canal en el que se habla, a la izquierda del campo. */
    private renderSpeak(): void {
        const ch = this.channel(this.speakIn);
        this.speak.replaceChildren(h('span', { text: ch?.label ?? '' }));
        this.speak.style.setProperty('--canal', ch?.color ?? '');
    }

    private closeFilter(): void {
        if (this.filterWindow.hidden) return;
        this.filterWindow.hidden = true;
        this.renderTabs();
    }

    private toggleFilter(anchor: HTMLElement): void {
        if (!this.filterWindow.hidden) {
            this.closeFilter();
            return;
        }
        this.emoteWindow.hidden = true;
        this.el.querySelector('.chat-emotes-open')?.setAttribute('aria-expanded', 'false');
        this.renderFilter();
        this.filterWindow.hidden = false;
        anchor.setAttribute('aria-expanded', 'true');
        this.placeOutside(this.filterWindow, anchor);
    }

    /** Un interruptor por canal: lo apagado no sale en «Todo», pero sigue en su botón. */
    private renderFilter(): void {
        const set = (hide: (c: ChatChannel) => boolean): void => {
            const ids = this.def.channels.filter(hide).map((c) => c.id);
            this.hidden.clear();
            for (const id of ids) this.hidden.add(id);
            this.filterChanged();
        };
        this.filterWindow.replaceChildren(
            h('div.chat-filter-title', { text: 'Qué sale en «Todo»' }),
            ...this.def.channels.map((c) => {
                const on = !this.hidden.has(c.id);
                const b = button('', () => set((o) => (o.id === c.id ? on : this.hidden.has(o.id))), 'chat-switch');
                b.innerHTML = systemIcon(channelIcon(c.id));
                b.append(h('span', { text: c.label }), h('i.chat-knob'));
                b.style.setProperty('--canal', c.color);
                b.setAttribute('role', 'switch');
                b.setAttribute('aria-checked', String(on));
                return b;
            }),
            h(
                'div.chat-filter-quick',
                null,
                button('Todo', () => set(() => false), 'small'),
                button('Solo hablar', () => set((c) => c.readOnly), 'small'),
            ),
        );
    }

    private filterChanged(): void {
        try {
            localStorage.setItem(CHAT_FILTERS_KEY, JSON.stringify({ hidden: [...this.hidden] }));
        } catch {
            /* sin almacenamiento */
        }
        this.renderFilter();
        this.refreshLines();
        this.renderTabs();
    }

    private loadHidden(): Set<string> {
        const ids = this.def.channels.map((c) => c.id);
        try {
            return parseHidden(JSON.parse(localStorage.getItem(CHAT_FILTERS_KEY) ?? 'null'), ids);
        } catch {
            return new Set();
        }
    }

    /** Repinta las líneas de la pestaña abierta y la da por leída. */
    private refreshLines(): void {
        clear(this.lines);
        this.stick = true;
        this.newLines.hidden = true;
        for (const c of this.def.channels)
            if (chatLineVisible(this.shown, { channel: c.id, author: null, text: '' }, this.hidden))
                this.unread.delete(c.id);
        for (const l of this.log.view(this.shown, this.hidden)) this.appendLine(l);
    }
}
