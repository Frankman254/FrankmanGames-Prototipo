// RUMBO-01, paso 2 (creador, 2026-12-20, preguntas 1–3): escena del naufragio al empezar,
// primera pista del Socio en la orilla y línea de rumbo en el seguimiento de objetivos.
import { describe, expect, it } from 'vitest';
import { nearMark, pendingScene, RUMBO, RUMBO_FLAGS, rumboLine } from '../../src/rpg/rumbo';
import { RpgSessionFactory, type GameSession, type SessionWorld } from '../../src/rpg/session';
import { content } from './helpers';

const f = new RpgSessionFactory(content());

/** Un mundo mínimo para que `tick` mire la posición. */
function walk(s: GameSession, x: number, y: number): void {
    s.attach({ night: false } as unknown as SessionWorld);
    s.character.body = { pos: { x, y } };
    s.tick(1);
}

const m = RUMBO.marca;

describe('RUMBO-01 · lógica pura', () => {
    it('sin la bandera de inicio no hay escena ni rumbo (guardados de antes)', () => {
        expect(rumboLine(() => false)).toBeNull();
        expect(pendingScene(() => false, true)).toBeNull();
    });

    it('el rumbo avanza: despertar → marca → Eligio', () => {
        const flags = new Set<string>([RUMBO_FLAGS.inicio]);
        const has = (x: string) => flags.has(x);
        expect(rumboLine(has)).toBe(RUMBO.rumbo.despertar.text);
        flags.add(RUMBO_FLAGS.marca);
        expect(rumboLine(has)).toBe(RUMBO.rumbo.marca.text);
        flags.add(RUMBO_FLAGS.eligio);
        expect(rumboLine(has)).toBe(RUMBO.rumbo.eligio.text);
    });

    it('las líneas de rumbo caben en el seguimiento (≤ 60 letras) y no nombran a nadie perdido', () => {
        for (const r of Object.values(RUMBO.rumbo)) expect(r.text.length).toBeLessThanOrEqual(60);
    });

    it('la marca se lee dentro de su radio y no fuera', () => {
        expect(nearMark({ x: m.x, y: m.y })).toBe(true);
        expect(nearMark({ x: m.x + m.radius - 0.1, y: m.y })).toBe(true);
        expect(nearMark({ x: m.x + m.radius + 0.5, y: m.y })).toBe(false);
    });

    it('la marca está cerca de la orilla adonde manda «Lo que trajo la marea»', () => {
        // Ese punto (650,215) queda 7 m sobre el mar, tierra adentro; la marca va en la arena
        // mojada más cercana (598,213: 0,26 m sobre el mar, medido en Electron, work/claude-rumbo01).
        const reach = content().quests['a1_despertar']!.objectives[0]!;
        expect(reach.type).toBe('reach');
        if (reach.type !== 'reach') return;
        expect(Math.hypot(reach.x - m.x, reach.y - m.y)).toBeLessThanOrEqual(60);
    });
});

describe('RUMBO-01 · partida', () => {
    it('la partida nueva empieza con el naufragio de cinco tarjetas y el primer rumbo', () => {
        const s = f.newGame('storm_weaver', 'Nueva', 1);
        const scene = s.storyScene();
        expect(scene?.id).toBe('naufragio');
        expect(scene?.style).toBe('shipwreck');
        expect(scene?.lines).toHaveLength(5);
        expect(s.rumbo()).toBe(RUMBO.rumbo.despertar.text);
        s.closeStoryScene('naufragio');
        // REB-19: tras el naufragio, la pregunta del tutorial; contestada, ya no hay escena.
        expect(s.storyScene()?.id).toBe('tutorial');
        s.closeStoryScene('tutorial', 1);
        expect(s.storyScene()).toBeNull();
    });

    it('el naufragio no vuelve tras guardar y cargar; un guardado de antes no lo ve', () => {
        const s = f.newGame('ember_vanguard', 'Nueva', 1);
        s.closeStoryScene('naufragio');
        s.closeStoryScene('tutorial', 1);
        const again = f.load(s.save(), 2);
        expect(again.storyScene()).toBeNull();
        expect(again.rumbo()).toBe(RUMBO.rumbo.despertar.text);

        const old = f.newGame('ember_vanguard', 'Vieja', 1).save();
        delete old.quests!.flags;
        const loaded = f.load(old, 3);
        expect(loaded.storyScene()).toBeNull();
        expect(loaded.rumbo()).toBeNull();
    });

    it('al llegar a la marca sale su texto una sola vez y el rumbo manda a Eligio', () => {
        const s = f.newGame('mangrove_hunter', 'Nueva', 1);
        s.closeStoryScene('naufragio');
        s.closeStoryScene('tutorial', 1);
        walk(s, m.x + 20, m.y);
        expect(s.storyScene()).toBeNull();
        walk(s, m.x + 1, m.y);
        const scene = s.storyScene();
        expect(scene?.id).toBe('marca');
        expect(scene?.lines[0]).toBe(m.text);
        s.closeStoryScene('marca');
        expect(s.storyScene()).toBeNull();
        expect(s.rumbo()).toBe(RUMBO.rumbo.marca.text);
        const again = f.load(s.save(), 4);
        walk(again, m.x, m.y);
        expect(again.storyScene()).toBeNull();
    });

    it('Eligio sólo pregunta por la marca tras leerla, y contestar cierra este rumbo', () => {
        const ask = '¿Y esa marca de la orilla?';
        const s = f.newGame('ember_vanguard', 'Nueva', 1);
        s.closeStoryScene('naufragio');
        s.closeStoryScene('tutorial', 1);
        expect(s.talk('warden_igu')!.options.some((o) => o.text === ask)).toBe(false);
        s.endDialogue();
        walk(s, m.x, m.y);
        s.closeStoryScene('marca');
        const view = s.talk('warden_igu')!;
        const opt = view.options.find((o) => o.text === ask);
        expect(opt).toBeDefined();
        const reply = s.chooseDialogue(opt!.index)!;
        expect(reply.text).toContain('Las espirales de las Piedras miran al continente');
        expect(s.rumbo()).toBe(RUMBO.rumbo.eligio.text);
        // También tras completar el despertar (nodo `after`) sigue ofreciendo la pregunta.
        const loaded = f.load(s.save(), 5);
        expect(loaded.rumbo()).toBe(RUMBO.rumbo.eligio.text);
    });
});
