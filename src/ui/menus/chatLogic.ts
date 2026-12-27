// CHAT-02: qué canales salen en «Todo». Puro: sin DOM ni almacenamiento.

/**
 * Canales ocultos en «Todo», desde lo guardado en este equipo. Entiende los tres filtros de antes
 * (`{combat, loot, system}`): el apagado pasa a ser ese canal oculto, y «Sistema» incluía las misiones.
 */
export function parseHidden(raw: unknown, channels: readonly string[]): Set<string> {
    const o = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
    let ids: unknown[] = [];
    if (Array.isArray(o['hidden'])) ids = o['hidden'];
    else {
        if (o['combat'] === false) ids.push('combat');
        if (o['loot'] === false) ids.push('loot');
        if (o['system'] === false) ids.push('system', 'quests');
    }
    return new Set(channels.filter((c) => ids.includes(c)));
}

/** El canal siguiente entre los que dejan escribir (vuelve al primero). */
export function nextSpeakChannel(channels: readonly { id: string; readOnly: boolean }[], current: string): string {
    const open = channels.filter((c) => !c.readOnly);
    return open[(open.findIndex((c) => c.id === current) + 1) % open.length]?.id ?? current;
}
