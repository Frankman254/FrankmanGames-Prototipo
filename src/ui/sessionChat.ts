// PN1-10 (creador, 2026-12-15): el chat como registro. Lo que antes salía sólo en avisos
// flotantes (misión nueva, fase cumplida, «Misión cumplida», objetos recibidos y entregados,
// monedas, hechizos) también queda escrito en el chat, en trozos con su color. Puro: sin DOM.
import { tr, trf } from '../i18n';
import type { ContentDb, SessionEvent } from '../rpg/contracts';
import type { ChatCategory, ChatPart } from './chatLog';

export interface SessionChatLine {
    parts: ChatPart[];
    category: ChatCategory;
}

type Names = Pick<ContentDb, 'quests' | 'npcs' | 'items' | 'spells'>;

/** Líneas de chat de un suceso de la sesión (vacío = no se escribe nada). */
export function sessionChatLines(e: SessionEvent, c: Names): SessionChatLine[] {
    const sys = (...parts: ChatPart[]): SessionChatLine[] => [{ parts, category: 'system' }];
    const mission = (...parts: ChatPart[]): SessionChatLine[] => [{ parts, category: 'quests' }];
    const loot = (...parts: ChatPart[]): SessionChatLine[] => [{ parts, category: 'loot' }];
    const quest = (id: string): ChatPart => ({ text: c.quests?.[id]?.name ?? id, kind: 'quest' });
    const items = (id: string, n: number): ChatPart[] => [
        { text: c.items[id]?.name ?? id, kind: 'item' },
        ...(n > 1 ? [{ text: ` ×${n}` }] : []),
    ];
    const spell = (id: string): ChatPart => ({ text: c.spells[id]?.name ?? id, kind: 'spell' });
    switch (e.type) {
        case 'questAccepted':
            return mission({ text: tr('Nueva misión: ') }, quest(e.questId));
        case 'questProgress':
            // Sólo las fases cumplidas: las cuentas (1/3, 2/3) siguen en el aviso flotante.
            if (e.current < e.required) return [];
            return mission({ text: tr('Fase cumplida: ') }, { text: e.text, kind: 'quest' }, { text: ' · ' }, quest(e.questId));
        case 'questReady': {
            const q = c.quests?.[e.questId];
            const to = q ? c.npcs?.[q.turnIn]?.name : undefined;
            return to
                ? mission(quest(e.questId), { text: tr(': vuelve con ') }, { text: to, kind: 'npc' })
                : mission(quest(e.questId), { text: tr(': lista para entregar') });
        }
        case 'questCompleted':
            return mission({ text: tr('Misión cumplida: ') }, quest(e.questId));
        case 'questAbandoned':
            return mission({ text: tr('Misión abandonada: ') }, quest(e.questId));
        case 'questItemsTaken':
            return loot({ text: tr('Entregas: ') }, ...items(e.itemId, e.quantity), { text: ' · ' }, quest(e.questId));
        case 'loot':
            return loot({ text: tr('Recibes: ') }, ...items(e.itemId, e.quantity));
        case 'gold':
            return loot({ text: trf('+{amount} monedas', { amount: e.amount }), kind: 'item' });
        case 'learned':
            return sys({ text: tr('Hechizo aprendido: ') }, spell(e.spellId));
        case 'rankUp':
            return sys(spell(e.spellId), { text: trf(' sube a rango {rank}', { rank: e.rank }) });
        case 'rankUpBatch':
            return e.items.flatMap((it) => sys(spell(it.spellId), { text: trf(' sube a rango {rank}', { rank: it.rank }) }));
        default:
            return [];
    }
}
