// La sesión de juego que usa la interfaz (`GameSessionApi`) y su fábrica.
// Envuelve al `Character`; si hay un mundo enlazado, los consumibles usan su
// contexto de efectos y lo que se tira cae al suelo.
import {
    LOADOUT_COUNT,
    LOADOUT_PIN_SLOTS,
    applyLoadout,
    captureLoadout,
    cleanLoadoutName,
    isLoadoutIcon,
    loadoutView,
    pinLoadout,
    type LoadoutPins,
    type LoadoutView,
} from './loadouts';
import { appearanceKey, defaultAppearance, type Appearance } from './appearance';
import { mergeAppearance, validateName, type MakeoverChange } from './makeover';
import { Rng } from '../core/rng';
import { normalizeFairyLookSave, type CharacterSex, type FairyLookSave } from './contracts';
import { Actor } from './actor';
import { Character, fail, OK } from './character';
import { mountLookAllowed } from './mountColor';
import { petSkinAllowed, petSkinOf, skinnedPetOf } from './petSkins';
import type {
    DungeonSaveState,
    SavePlace,
    CommandResult,
    DialogueView,
    EquipmentView,
    HotbarSlotState,
    EquipSlot,
    InventorySortKey,
    GameSessionApi,
    GameSessionFactory,
    InventoryView,
    ItemInstance,
    MerchantView,
    NpcMarker,
    PetDef,
    PetView,
    PlayerView,
    PrimaryStat,
    QuestView,
    StoryGateView,
    QuickUseKind,
    SaveData,
    SessionEvent,
    SpellbookView,
    SpoilsView,
    StatDelta,
    StrokeView,
    StatusDef,
} from './contracts';
import type { RpgContent } from './content';
import { createEffect, type Effect, type EffectContext, type TrapSpec, type ZoneSpec } from './effects';
import { Energy, ENERGY_SOURCE, type EnergyDeathReport } from './energy';
import { rollQuality } from './items';
import { Conversation, QuestLog } from './quests';
import { Shop } from './shop';
import { applyCraftQuality, professionRewardXp, type ProfessionView } from './professions';
import { fishCatalog, type FishCatalogEntry } from './fishCatalog';
import { CAST_BLOCK_TEXT, type CastBlock } from '../sim/combat';
import type { HitSpec } from '../sim/damage';
import { statusFigures, type StatusFigures } from '../sim/figures';
import type { Vec2 } from '../core/vec2';
import { contentForSave } from './progressionConfig';
import { equipHint, type EquipHint } from './equipHint';
import { tallyFoes } from './spoils';
import { SPELL_FLAG, spellHint, type SpellHint } from './spellHint';
import { flagForScene, nearMark, pendingScene, rumboLine, RUMBO_FLAGS, type StoryScene } from './rumbo';
import { needsChoice, stepFlag, stepsDone, TUTORIAL, TUTORIAL_FLAGS, tutorialLine } from './tutorial';

/** Lo que la sesión pide al mundo cuando hay uno en marcha. */
export interface SessionWorld {
    /** CONJ-01: en combate no se cambia de conjunto. Falta = fuera de combate. */
    readonly inCombat?: boolean;
    /** Piso de mazmorra (ver `WorldOptions.interior`). */
    readonly interior?: boolean;
    /** Contexto de efectos con el personaje como lanzador (consumibles). */
    effectContext(tag: string): EffectContext;
    /** Deja un objeto en el suelo junto al jugador. */
    dropToGround(inst: ItemInstance): void;
    /** Vida actual de la mascota activa, si está en el mundo. */
    petHealth(): { health: number; maxHealth: number } | null;
    /** ¿Hay un taller de estos al alcance del jugador? */
    nearStation?(stationId: string): boolean;
    /** Tecla 1–6 con el apuntado actual; null si se lanzó. */
    castSlot(index: number): CastBlock | null;
    /** Enfriamiento y coste de cada hueco de la barra. */
    hotbarState(): HotbarSlotState[];
    /** Slice 06: pone enemigos de una misión alrededor de un punto. */
    spawnQuestEnemies?(archetype: string, count: number, at: Vec2, radius: number, levelMax?: number): void;
    /** CIFRAS-01: cifras completas de los efectos del jugador. */
    statusFigures?(): StatusFigures[];
    /** PN1-26: ¿es de noche? (objetivos de «llegar de noche»). */
    readonly night?: boolean;
}

/** Cada cuánto (s) se mira la posición del jugador para los objetivos de «llegar a». */
const REACH_CHECK_SECONDS = 0.25;

export class GameSession implements GameSessionApi {
    private bankAccess = false;

    /** Sólo la interacción local con el empleado/cofre habilita transferencias. */
    setBankAccess(active: boolean): void {
        this.bankAccess = active;
    }

    bank(): ItemInstance[] {
        return this.character.bank.view();
    }

    professions(): ProfessionView[] {
        return this.character.professions.view();
    }

    fishCatalog(): FishCatalogEntry[] {
        return fishCatalog(this.content, this.content.fishing.spots);
    }

    nearStation(stationId: string): boolean {
        return this.world?.nearStation?.(stationId) ?? false;
    }

    /** Receta + materiales + taller + nivel. Nada se gasta hasta que todo se cumple. */
    craft(recipeId: string, quality = 0): CommandResult {
        const c = this.character;
        const def = this.content.professions;
        const r = def.recipes[recipeId];
        if (!r) return fail('Receta desconocida');
        if (!c.alive || c.spectral.active) return fail('No puedes fabricar ahora');
        const job = def.professions[r.profession]!;
        if (c.professions.level(r.profession) < r.level) return fail(`Necesitas ${job.name} ${r.level}`);
        if (!this.nearStation(r.station)) return fail(`Ve a: ${def.stations[r.station]!.name}`);
        for (const i of r.inputs) {
            if (c.inventory.count(i.itemId) < i.quantity) return fail(`Te falta ${this.content.items[i.itemId]!.name}`);
        }
        for (const i of r.inputs) c.inventory.consume(i.itemId, i.quantity);
        const inst = c.items.create(r.output);
        applyCraftQuality(this.content.items[r.output]!, inst, quality, def.rules.minigame.maxRollShift);
        const left = c.pickUp(inst);
        if (left > 0) this.world?.dropToGround(inst);
        const professionLevel = c.professions.level(r.profession);
        c.gainProfessionXp(
            r.profession,
            professionRewardXp(def.rules, this.content.progression.rewardProximity, r.xp, professionLevel, r.level),
        );
        return this.done(OK);
    }

    bankDeposit(uids: readonly string[]): CommandResult {
        const c = this.character;
        if (!this.bankAccess || !c.alive || c.spectral.active) return fail('Habla con el empleado del banco');
        const moved = c.bank.deposit(c.inventory, uids);
        c.checkPetCharm();
        c.emit({ type: 'changed' });
        return moved > 0 ? OK : fail('No hay objetos de la mochila seleccionados');
    }

    bankWithdraw(uids: readonly string[]): CommandResult {
        const c = this.character;
        if (!this.bankAccess || !c.alive || c.spectral.active) return fail('Habla con el empleado del banco');
        const result = c.bank.withdraw(c.inventory, uids);
        c.emit({ type: 'changed' });
        return result.blocked
            ? fail('Retirado lo posible; el resto supera el peso máximo')
            : result.moved > 0
              ? OK
              : fail('No hay objetos seleccionados');
    }
    private world: SessionWorld | null = null;
    private readonly useEffects = new Map<string, Effect[]>();
    /** Mercaderes de esta partida (existencias y recompra), creados al primer uso. */
    private readonly shops = new Map<string, Shop>();
    /** Slice 06: misiones de esta partida. */
    readonly questLog: QuestLog;
    private conversation: Conversation | null = null;
    private reachTimer = 0;
    /** `muerte-botin`: energía («Pulso») de esta partida. */
    energy: Energy;
    /** Botín de fin de combate sin recoger. */
    private pendingSpoils: SpoilsView | null = null;
    private spoilsSerial = 0;
    private wasSpectral = false;
    /** MUE-01: ya se emitió el aviso de Pulso bajo (≤20). Se resetea al subir de 20. */
    private pulseLowWarned = false;
    /** `guardado-presets`: lugar del guardado cargado (null en partida nueva); `main` pone ahí al jugador. */
    startPlace: SavePlace | null = null;
    /** `guardado-presets`: lugar actual del jugador para `save()` (lo da `main`, que conoce el mundo y la mazmorra). */
    placeProvider: (() => SavePlace | null) | null = null;
    /** DUN-02: `main` inyecta aquí el estado de la mazmorra y el piso más hondo antes de guardar. */
    saveDecorator: ((save: SaveData) => SaveData) | null = null;
    /** DUN-02: estado de la mazmorra del guardado cargado, para que `main` lo restaure en CryptScene. */
    loadedDungeonState: DungeonSaveState | null = null;
    /** RUMBO-01: el jugador pisó el radio de la marca de la orilla (no se guarda; la bandera sí). */
    private markReached = false;

    constructor(
        readonly content: RpgContent,
        readonly character: Character,
        readonly rng: Rng,
    ) {
        this.energy = new Energy(content.energy);
        this.questLog = new QuestLog(content, character, {
            // Pasa los mismos argumentos que recibe: el tope de nivel solo va si la misión lo pone.
            spawn: (...args) => this.world?.spawnQuestEnemies?.(...args),
            drop: (inst) => this.world?.dropToGround(inst),
        });
        // Se suscribe antes que la interfaz: cuando ésta abre el diálogo de un
        // PNJ, el objetivo de «hablar con» ya está contado.
        character.on((e) => this.onCharacterEvent(e));
    }

    /** Enlaza (o desenlaza con null) el mundo en marcha. */
    attach(world: SessionWorld | null): void {
        this.bankAccess = false;
        this.world = world;
        this.conversation = null;
        // Mundo nuevo: vuelven a aparecer los enemigos que piden las misiones en curso.
        if (world) this.questLog.respawnTargets();
    }

    /** Jefe recién vencido que dio trazos: sus retos suman al acabar el combate. */
    private strokeBoss: string | null = null;

    private onCharacterEvent(e: SessionEvent): void {
        switch (e.type) {
            case 'enemyKilled':
                this.questLog.signal({ type: 'kill', archetype: e.archetype });
                // REB-19: la primera pelea del tutorial cuenta sólo con el tutorial en marcha.
                if (this.questLog.hasFlag(TUTORIAL_FLAGS.si)) this.questLog.setFlag(TUTORIAL_FLAGS.pelea);
                break;
            case 'spellCast':
                // HECHIZO-AVISO: la tarjeta se va y el paso del tutorial cuenta.
                if (!this.questLog.hasFlag(SPELL_FLAG)) {
                    this.questLog.setFlag(SPELL_FLAG);
                    this.character.emit({ type: 'changed' });
                }
                break;
            case 'fished':
                this.questLog.signal({ type: 'fish', itemId: e.itemId });
                break;
            case 'talkNpc':
                this.questLog.signal({ type: 'talk', npcId: e.npcId });
                break;
            case 'changed':
            case 'loot':
                this.questLog.refresh();
                break;
            case 'guardianDefeated': {
                const gain = this.character.strokes.boss(e.archetype, e.level, this.character.level);
                this.strokeBoss = gain ? e.archetype : null;
                this.strokesChanged(gain ? 'boss' : 'low', gain?.sure ?? 0, gain?.fresh ?? 0);
                break;
            }
            case 'spoils':
                // Los retos llegan al acabar el combate, después de caer el jefe.
                if (this.strokeBoss && e.spoils.foes?.some((f) => f.archetype === this.strokeBoss)) {
                    const met = (e.spoils.challenges ?? []).filter((c) => c.won).length;
                    const extra = this.character.strokes.challenges(met);
                    if (extra > 0) this.strokesChanged('challenge', 0, extra);
                }
                this.strokeBoss = null;
                this.addSpoils(e.spoils);
                break;
            default:
                break;
        }
    }

    /** Lo llama la interfaz cada fotograma sin ventanas modales: objetivos de «llegar a». */
    tick(dt: number): void {
        if (!this.world) return;
        // 0 es estar muerto: al revivir, el Pulso vuelve a `reviveAt` y sigue subiendo con el tiempo.
        const spectral = this.character.spectral.active;
        if (this.wasSpectral && !spectral) this.energyChanged(this.energy.gain(this.energy.def.reviveAt));
        this.wasSpectral = spectral;
        if (this.character.alive && !this.character.spectral.active) this.energyChanged(this.energy.tick(dt));
        if (this.character.spectral.active) return;
        this.reachTimer -= dt;
        if (this.reachTimer > 0) return;
        this.reachTimer = REACH_CHECK_SECONDS;
        const p = this.character.pos;
        this.questLog.signal({ type: 'position', x: p.x, y: p.y, night: this.world.night === true });
        if (!this.markReached && nearMark(p)) this.markReached = true;
        this.tutorialTick();
    }

    /** REB-19: da por hechos los pasos del tutorial que ya se cumplen, en orden, con su recompensa. */
    private tutorialTick(): void {
        const has = (f: string): boolean => this.questLog.hasFlag(f);
        if (!has(TUTORIAL_FLAGS.si)) return;
        const slots = this.character.equipment.slots;
        const done = stepsDone(has, {
            weapon: slots.weapon != null,
            garment: (['head', 'chest', 'hands', 'feet', 'back', 'waist'] as const).some((s) => slots[s] != null),
            questTaken: (id) => {
                const st = this.questLog.state(id);
                return st === 'active' || st === 'ready' || st === 'completed';
            },
            craft: Object.values(this.character.professions.toSave()).some((s) => s.level > 1 || s.xp > 0),
        });
        for (const s of done) {
            this.questLog.setFlag(stepFlag(s));
            if (s.reward) this.character.give(s.reward.itemId, s.reward.quantity);
            this.character.emit({ type: 'message', text: 'Paso del tutorial hecho' });
        }
        if (done.length > 0) {
            if (done[done.length - 1] === TUTORIAL.steps[TUTORIAL.steps.length - 1])
                this.character.emit({ type: 'message', text: 'Tutorial terminado: el resto de la isla es tuyo' });
            this.character.emit({ type: 'changed' });
        }
    }

    /**
     * PN1-26: el mundo avisa al entrar en el piso `floor` (0-indexado) de una mazmorra;
     * `last` = es su fondo. Cuenta para los objetivos `dungeon`.
     */
    dungeonFloor(dungeonId: string, floor: number, last: boolean): void {
        this.questLog.signal({ type: 'dungeon', dungeonId, floor, last });
        this.character.emit({ type: 'changed' });
    }

    private done(r: CommandResult): CommandResult {
        if (r.ok) this.character.emit({ type: 'changed' });
        return r;
    }

    // ─── Vistas ──────────────────────────────────────────────────────────────

    player(): PlayerView {
        return {
            ...this.character.view(),
            sex: this.character.sex,
            energy: this.energy.view(),
            spectral: this.character.spectral.toSave(),
        };
    }

    inventory(): InventoryView {
        const inv = this.character.inventory;
        return {
            size: inv.size,
            weight: inv.bagWeight,
            maxWeight: inv.maxWeight,
            weightUnit: this.content.progression.weightUnit ?? 'briznas',
            slots: inv.slots.map((s) => (s ? { ...s, rolled: s.rolled.map((m) => ({ ...m })) } : null)),
        };
    }

    equipment(): EquipmentView {
        return this.character.equipment.all();
    }

    spellbook(): SpellbookView {
        return this.character.spellbook.view();
    }

    pet(): PetView | null {
        if (this.character.spectral.active) return null;
        const c = this.character;
        const petId = c.activePetId();
        if (!petId || !c.activePetItemUid) return null;
        const live = this.world?.petHealth();
        const max = this.content.pets[petId]!.maxHealth ?? 50;
        return { petId, itemUid: c.activePetItemUid, health: live?.health ?? max, maxHealth: live?.maxHealth ?? max };
    }

    // ─── Órdenes ─────────────────────────────────────────────────────────────

    equip(uid: string, slot?: EquipSlot): CommandResult {
        if (this.character.spectral.active) return fail('Recupera tu forma viva para cambiar de equipo');
        return this.done(this.character.equip(uid, slot));
    }

    /** EQUIPO-AVISO: arma o prenda de la mochila que va a un hueco vacío (null = nada). */
    equipHint(): EquipHint | null {
        return equipHint(this.character);
    }

    /** HECHIZO-AVISO: primer hechizo de la barra por lanzar (null = nada). */
    spellHint(): SpellHint | null {
        return spellHint(this.character, (f) => this.questLog.hasFlag(f), equipHint(this.character) !== null);
    }

    /** RUMBO-01: línea de rumbo del seguimiento de objetivos. */
    rumbo(): string | null {
        return rumboLine((f) => this.questLog.hasFlag(f));
    }

    /** RUMBO-01: escena pendiente (el naufragio al empezar; la marca al llegar a ella). */
    storyScene(): StoryScene | null {
        const has = (f: string): boolean => this.questLog.hasFlag(f);
        const s = pendingScene(has, this.markReached);
        if (s?.id === 'naufragio') return s;
        // REB-19: la pregunta del tutorial, justo al terminar el naufragio.
        if (needsChoice(has))
            return {
                id: 'tutorial',
                style: 'choice',
                lines: [TUTORIAL.prompt],
                choices: [TUTORIAL.yes.label, TUTORIAL.skip.label],
            };
        return s;
    }

    closeStoryScene(id: StoryScene['id'], choice = 0): void {
        if (id === 'tutorial') this.questLog.setFlag(choice === 0 ? TUTORIAL_FLAGS.si : TUTORIAL_FLAGS.no);
        else this.questLog.setFlag(flagForScene(id));
        this.character.emit({ type: 'changed' });
    }

    /** REB-19: paso en curso del tutorial opcional. */
    tutorial(): { text: string; step: number; total: number } | null {
        return tutorialLine((f) => this.questLog.hasFlag(f));
    }

    unequip(slot: EquipSlot): CommandResult {
        if (this.character.spectral.active) return fail('Recupera tu forma viva para cambiar de equipo');
        return this.done(this.character.unequip(slot));
    }

    setItemLook(uid: string, look: string): CommandResult {
        const c = this.character;
        const inst = c.inventory.find(uid) ?? Object.values(c.equipment.slots).find((i) => i?.uid === uid) ?? null;
        if (!inst) return fail('No tienes ese objeto');
        // MASC-SKINS: el amuleto de una mascota con aspectos guarda el elegido; el de por defecto no se guarda.
        const pet = skinnedPetOf(this.content, this.content.items[inst.itemId]);
        if (pet) {
            if (!petSkinAllowed(pet, look)) return fail('Esa apariencia no está disponible');
            if (petSkinOf(pet, inst.look) === look) return OK;
            if (look === pet.skins!.default) delete inst.look;
            else inst.look = look;
            return this.done(OK);
        }
        const mount = this.content.items[inst.itemId]?.mount;
        if (!mount || !mountLookAllowed(mount.variants, look)) return fail('Esa apariencia no está disponible');
        if ((inst.look ?? mount.variant) === look) return OK;
        if (look === mount.variant) delete inst.look;
        else inst.look = look;
        return this.done(OK);
    }

    fairyLook(): FairyLookSave | null {
        return this.character.fairy ? { ...this.character.fairy } : null;
    }

    statusFigures(): StatusFigures[] {
        if (this.world?.statusFigures) return this.world.statusFigures();
        const { rules, progression } = this.content;
        return statusFigures(this.character, { elementStat: rules.elementStat, resistCap: progression.resistCap });
    }

    reactionsOn(): boolean {
        return this.character.testReactions;
    }

    fairyUnlocked(): boolean {
        return this.character.fairyUnlocked;
    }

    setFairyLook(look: FairyLookSave): CommandResult {
        const next = normalizeFairyLookSave(look);
        if (!next) return fail('Ese aspecto del hada no vale');
        const cur = this.character.fairy;
        if (cur && cur.skin === next.skin && cur.color === next.color) return OK;
        this.character.fairy = next;
        return this.done(OK);
    }

    useItem(uid: string): CommandResult {
        if (this.character.spectral.active) return fail('Busca un Alzador para recuperar tu forma viva');
        const c = this.character;
        const inst = c.inventory.find(uid);
        if (!inst) return fail('No está en el inventario');
        const def = this.content.items[inst.itemId]!;
        const use = def.use;
        const energy = this.energy.itemAmount(def.id);
        if (energy > 0) {
            if (this.energy.value >= this.energy.def.max)
                return fail(`Ya tienes el ${this.energy.def.name.toLowerCase()} lleno`);
            c.inventory.remove(uid, 1);
            this.energyChanged(this.energy.gain(energy));
            return this.done(OK);
        }
        if (!use) return def.slot ? this.equip(uid) : fail('No se puede usar');
        if (!c.alive) return fail('Sin vida');
        switch (use.kind) {
            case 'effects': {
                if ((c.itemCooldowns[def.id] ?? 0) > 0) return fail('En enfriamiento');
                let effects = this.useEffects.get(def.id);
                if (!effects) {
                    effects = use.effects.map((e) => createEffect(e, this.content));
                    this.useEffects.set(def.id, effects);
                }
                const ctx =
                    this.world?.effectContext(`item:${def.id}`) ??
                    new OfflineContext(this.content, c, this.rng, `item:${def.id}`);
                for (const e of effects) e.apply(ctx, c, 1);
                c.inventory.remove(uid, 1);
                if (use.cooldown > 0) c.itemCooldowns[def.id] = use.cooldown;
                return this.done(OK);
            }
            case 'learnSpell': {
                const spellId = use.spellId;
                const def = this.content.spells[spellId];
                const currentRank = c.spellbook.rank(spellId);
                // Si ya está al máximo, no verificar pergaminos.
                if (def && currentRank >= def.maxRank) {
                    return fail('Ya está al rango máximo');
                }
                const targetRank = currentRank + 1;
                // D-01b: subir al rango N cuesta N pergaminos del hechizo.
                // Primer aprendizaje (rango 1) cuesta 1.
                const cost = targetRank;
                // Contar todos los pergaminos de este hechizo en el inventario.
                let scrollCount = 0;
                for (const slot of c.inventory.slots) {
                    if (!slot) continue;
                    const it = this.content.items[slot.itemId];
                    if (it?.use?.kind === 'learnSpell' && it.use.spellId === spellId) {
                        scrollCount += slot.quantity;
                    }
                }
                if (scrollCount < cost) {
                    const missing = cost - scrollCount;
                    return fail(
                        `Necesitas ${cost} pergaminos para subir al rango ${targetRank} (te faltan ${missing})`,
                    );
                }
                const r = c.learnSpell(spellId);
                if (r.ok) {
                    // Consumir `cost` pergaminos (no solo 1).
                    // Primero quitar el pergamino usado (uid).
                    c.inventory.remove(uid, 1);
                    // Luego quitar los restantes del mismo itemId.
                    if (cost > 1) {
                        c.inventory.consume(inst.itemId, cost - 1);
                    }
                }
                return this.done(r);
            }
            case 'recall':
                if ((c.itemCooldowns[def.id] ?? 0) > 0) return fail('En enfriamiento');
                c.inventory.remove(uid, 1);
                if (use.cooldown > 0) c.itemCooldowns[def.id] = use.cooldown;
                c.emit({ type: 'recall' });
                return this.done(OK);
            case 'dungeonReturn':
                if ((c.itemCooldowns[def.id] ?? 0) > 0) return fail('En enfriamiento');
                // Solo funciona en un piso de mazmorra; fuera se gastaba sin hacer nada.
                if (!this.world?.interior) return fail('Solo sirve dentro de una mazmorra');
                c.inventory.remove(uid, 1);
                if (use.cooldown > 0) c.itemCooldowns[def.id] = use.cooldown;
                c.emit({ type: 'dungeonReturn' });
                return this.done(OK);
            case 'summonPet':
                c.setActivePet(c.activePetItemUid === uid ? null : uid);
                return this.done(OK);
            case 'makeover':
                // Se gasta al confirmar la ventana, no al abrirla.
                c.emit({ type: 'openMakeover', uid, part: use.part });
                return OK;
            case 'unlockFairy':
                // PN1-02: el hada se gana una vez; el objeto se gasta al soltarla.
                if (c.fairyUnlocked) return fail('El hada ya te acompaña');
                c.inventory.remove(uid, 1);
                c.fairyUnlocked = true;
                c.emit({ type: 'message', text: 'Un hada guía te acompaña desde ahora.' });
                return this.done(OK);
        }
    }

    applyMakeover(uid: string, change: MakeoverChange): CommandResult {
        const c = this.character;
        const inst = c.inventory.find(uid);
        const use = inst ? this.content.items[inst.itemId]?.use : undefined;
        if (use?.kind !== 'makeover') return fail('No está en el inventario');
        if (c.spectral.active) return fail('Busca un Alzador para recuperar tu forma viva');
        if (!c.alive) return fail('Sin vida');
        if (use.part === 'name') {
            const err = validateName(change.name ?? '');
            if (err) return fail(err);
            const name = change.name!.trim().replace(/\s+/g, ' ');
            if (name === c.name) return fail('Ya te llamas así');
            c.name = name;
        } else {
            const current = c.appearance ?? defaultAppearance(c.classDef.id, c.sex);
            const next = mergeAppearance(use.part, current, change.appearance);
            const sex = use.part === 'body' ? (change.sex ?? c.sex) : c.sex;
            if (sex === c.sex && appearanceKey(next) === appearanceKey(current)) return fail('No has cambiado nada');
            c.sex = sex;
            c.appearance = next;
        }
        c.inventory.remove(uid, 1);
        return this.done(OK);
    }

    dropItem(uid: string, quantity: number): CommandResult {
        if (this.character.spectral.active) return fail('No puedes tirar objetos en forma espectral');
        const c = this.character;
        if (!c.inventory.find(uid)) return fail('No está en el inventario');
        if (!(quantity >= 1)) return fail('Cantidad no válida');
        const removed = c.inventory.remove(uid, Math.floor(quantity));
        if (!removed) return fail('Cantidad no válida');
        c.checkPetCharm();
        this.world?.dropToGround(removed);
        return this.done(OK);
    }

    moveItem(fromIndex: number, toIndex: number): CommandResult {
        return this.done(this.character.inventory.move(fromIndex, toIndex) ? OK : fail('Movimiento no válido'));
    }

    sortInventory(by?: InventorySortKey): CommandResult {
        this.character.inventory.sort(by);
        return this.done(OK);
    }

    assignHotbar(index: number, spellId: string | null): CommandResult {
        const err = this.character.spellbook.assign(index, spellId);
        return this.done(err ? fail(err) : OK);
    }

    fillHotbar(): { placed: number; left: number } {
        const r = this.character.spellbook.fillMissing();
        this.done(OK);
        return r;
    }

    // ─── CONJ-01: conjuntos de equipo y barra ────────────────────────────────

    loadouts(): (LoadoutView | null)[] {
        return this.character.loadouts.map((l) => (l ? loadoutView(this.character, l) : null));
    }

    saveLoadout(index: number, name = ''): CommandResult {
        if (index < 0 || index >= LOADOUT_COUNT) return fail('Ese conjunto no existe');
        const icon = this.character.loadouts[index]?.icon;
        this.character.loadouts[index] = {
            ...captureLoadout(this.character, cleanLoadoutName(name, index)),
            ...(icon ? { icon } : {}),
        };
        return this.done(OK);
    }

    useLoadout(index: number): CommandResult {
        const c = this.character;
        const l = c.loadouts[index];
        if (!l) return fail('Ese conjunto está vacío');
        if (c.spectral.active) return fail('Recupera tu forma viva para cambiar de equipo');
        if (this.world?.inCombat) return fail('No puedes cambiar de conjunto en combate');
        const r = applyLoadout(c, l);
        c.emit({
            type: 'message',
            text:
                r.missingPieces + r.missingSpells > 0
                    ? `${l.name}: faltan ${r.missingPieces} piezas y ${r.missingSpells} hechizos`
                    : `Te pones ${l.name}`,
        });
        return this.done(OK);
    }

    renameLoadout(index: number, name: string): CommandResult {
        const l = this.character.loadouts[index];
        if (!l) return fail('Ese conjunto está vacío');
        l.name = cleanLoadoutName(name, index);
        return this.done(OK);
    }

    /** Icono del conjunto, de la lista fija; null = vuelve a enseñar su número. */
    setLoadoutIcon(index: number, icon: string | null): CommandResult {
        const l = this.character.loadouts[index];
        if (!l) return fail('Ese conjunto está vacío');
        if (icon === null) delete l.icon;
        else if (isLoadoutIcon(icon)) l.icon = icon;
        else return fail('Ese icono no existe');
        return OK;
    }

    clearLoadout(index: number): CommandResult {
        if (!this.character.loadouts[index]) return fail('Ese conjunto está vacío');
        this.character.loadouts[index] = null;
        const pin = this.character.loadoutPins.indexOf(index);
        if (pin >= 0) this.character.loadoutPins[pin] = null;
        return this.done(OK);
    }

    loadoutPins(): Readonly<LoadoutPins> {
        return this.character.loadoutPins;
    }

    pinLoadout(slot: number, index: number | null): CommandResult {
        if (!Number.isInteger(slot) || slot < 0 || slot >= LOADOUT_PIN_SLOTS) return fail('Ese hueco no existe');
        if (index !== null && !this.character.loadouts[index]) return fail('Ese conjunto está vacío');
        pinLoadout(this.character.loadoutPins, slot, index);
        return this.done(OK);
    }

    spendStatPoint(stat: PrimaryStat): CommandResult {
        return this.done(this.character.spendStatPoint(stat));
    }

    /** Coste del siguiente punto de `stat` (catálogo), para la interfaz. */
    statPointCost(stat: PrimaryStat): number {
        return this.character.costOfNextStatPoint(stat);
    }

    /** Capital que devolvería un reinicio ahora. */
    allocatedStatCapital(): number {
        return this.character.allocatedCapital;
    }

    spendStatPoints(stat: PrimaryStat, budget: number): CommandResult {
        return this.done(this.character.spendStatPoints(stat, budget));
    }

    strokes(): StrokeView {
        const b = this.character.strokes;
        return { sure: b.sure, fresh: b.fresh, next: b.nextFresh(), cap: b.rules.cap, drawn: { ...b.drawn } };
    }

    drawStrokes(stat: PrimaryStat, n: number): CommandResult {
        return this.done(this.character.drawStrokes(stat, n));
    }

    eraseStrokes(): CommandResult {
        return this.done(this.character.eraseStrokes());
    }

    /** Llegó junto a una Piedra Pintada: lo fresco se fija (lo llama `main.ts` al estar cerca). */
    fixStrokes(): void {
        const n = this.character.strokes.fix();
        if (n > 0) this.strokesChanged('fixed', n, 0);
    }

    private strokesChanged(why: 'boss' | 'challenge' | 'fixed' | 'lost' | 'low', sure: number, fresh: number): void {
        this.character.emit({ type: 'strokes', why, sure, fresh });
        this.character.emit({ type: 'changed' });
    }

    resetStatPoints(): CommandResult {
        return this.done(this.character.resetStatPoints());
    }

    compareEquip(uid: string, slot?: EquipSlot): StatDelta[] {
        return this.character.compareEquip(uid, slot);
    }

    /** valor × multiplicador de rareza × fracción de venta × (0,75 + 0,5 · calidad de tiradas) × cantidad (mín. 1 por unidad). */
    sellValue(uid: string): number {
        const c = this.character;
        const inst = c.inventory.find(uid) ?? Object.values(c.equipment.slots).find((i) => i?.uid === uid) ?? null;
        if (!inst) return 0;
        const def = this.content.items[inst.itemId]!;
        const r = this.content.rules;
        // Mínimo 1 moneda por unidad si el objeto vale algo (los materiales baratos redondeaban a 0).
        const each = Math.max(
            def.value > 0 ? 1 : 0,
            Math.floor(def.value * r.rarityValue[def.rarity] * r.sellRatio * (0.75 + 0.5 * rollQuality(def, inst))),
        );
        return each * inst.quantity;
    }

    // ─── Barra y pociones rápidas (contrato ampliado por la rama B) ────────────

    castHotbar(index: number): CommandResult {
        if (!this.world) return fail('No hay partida en marcha');
        const block = this.world.castSlot(index);
        return block === null || block === 'queued' ? OK : fail(CAST_BLOCK_TEXT[block]);
    }

    hotbarState(): HotbarSlotState[] {
        if (this.world) return this.world.hotbarState();
        return this.character.spellbook.hotbar.map((spellId) => ({
            spellId,
            cooldownRemaining: 0,
            cooldownTotal: 0,
            affordable: true,
        }));
    }

    /**
     * Q/E: usa el consumible que más restaura de ese tipo (vida o recurso) y que
     * no esté en enfriamiento.
     */
    quickUse(kind: QuickUseKind): CommandResult {
        const c = this.character;
        const wanted = kind === 'health' ? 'heal' : 'restoreResource';
        let best: { uid: string; amount: number } | null = null;
        for (const inst of c.inventory.slots) {
            if (!inst) continue;
            const use = this.content.items[inst.itemId]?.use;
            if (use?.kind !== 'effects' || (c.itemCooldowns[inst.itemId] ?? 0) > 0) continue;
            let amount = 0;
            for (const e of use.effects) {
                if (e.type !== wanted) continue;
                amount +=
                    e.type === 'heal'
                        ? (e.min + e.max) / 2
                        : e.type === 'restoreResource'
                          ? e.amount + ((e.percent ?? 0) * c.maxResource) / 100
                          : 0;
            }
            if (amount > 0 && (!best || amount > best.amount)) best = { uid: inst.uid, amount };
        }
        if (!best) return fail(kind === 'health' ? 'Sin pociones de vida' : 'Sin tónicos de recurso');
        return this.useItem(best.uid);
    }

    // ─── Mercaderes (Slice 05) ───────────────────────────────────────────────

    private shop(merchantId: string): Shop | null {
        let shop = this.shops.get(merchantId);
        if (!shop) {
            const def = this.content.merchants[merchantId];
            if (!def) return null;
            shop = new Shop(this.content, def, this.character);
            this.shops.set(merchantId, shop);
        }
        return shop;
    }

    merchant(merchantId: string): MerchantView | null {
        return this.shop(merchantId)?.view() ?? null;
    }

    buy(merchantId: string, index: number, quantity: number): CommandResult {
        if (this.character.spectral.active) return fail('Recupera tu forma viva para comerciar');
        const shop = this.shop(merchantId);
        return shop ? this.done(shop.buy(index, quantity)) : fail('No hay mercader');
    }

    sell(merchantId: string, uid: string, quantity: number): CommandResult {
        if (this.character.spectral.active) return fail('Recupera tu forma viva para comerciar');
        const shop = this.shop(merchantId);
        const inst = this.character.inventory.find(uid);
        if (!shop || !inst) return fail(shop ? 'No está en la mochila' : 'No hay mercader');
        const unit = Math.floor(this.sellValue(uid) / inst.quantity);
        return this.done(shop.sell(uid, quantity, unit));
    }

    buyBack(merchantId: string, index: number): CommandResult {
        if (this.character.spectral.active) return fail('Recupera tu forma viva para comerciar');
        const shop = this.shop(merchantId);
        return shop ? this.done(shop.buyBack(index)) : fail('No hay mercader');
    }

    // ─── Misiones y diálogos (Slice 06) ──────────────────────────────────────

    talk(npcId: string): DialogueView | null {
        if (this.character.spectral.active) return null;
        const npc = this.content.npcs[npcId];
        if (!npc) return null;
        this.conversation = new Conversation(this.content, npc, this.questLog);
        return this.conversation.view();
    }

    dialogue(): DialogueView | null {
        return this.conversation?.view() ?? null;
    }

    chooseDialogue(index: number): DialogueView | null {
        if (this.character.spectral.active) return null;
        const conv = this.conversation;
        if (!conv) return null;
        const step = conv.choose(index);
        if (!step.view) this.conversation = null;
        if (step.openShop && conv.npc.merchantId !== null)
            this.character.emit({ type: 'openMerchant', merchantId: conv.npc.merchantId });
        if (step.clip) this.character.emit({ type: 'npcClip', npcId: conv.npc.id, clip: step.clip });
        if (step.enterDungeon !== undefined)
            this.character.emit({
                type: 'enterDungeon',
                floor: step.enterDungeon,
                ...(step.enterDungeonId === undefined ? {} : { dungeon: step.enterDungeonId }),
            });
        if (step.leaveDungeon) this.character.emit({ type: 'leaveDungeon' });
        if (step.boardBoat) this.character.emit({ type: 'boardBoat' });
        if (step.practice !== undefined) this.character.emit({ type: 'practice', order: step.practice });
        this.character.emit({ type: 'changed' });
        return step.view;
    }

    endDialogue(): void {
        this.conversation = null;
    }

    quests(): QuestView[] {
        return this.questLog.views();
    }

    /** PRIN-NIVEL: principal que solo espera nivel, con secundarias cercanas. */
    storyGate(): StoryGateView | null {
        return this.questLog.storyGate();
    }

    trackedQuest(): QuestView | null {
        const id = this.questLog.tracked;
        return id ? this.questLog.view(id) : null;
    }

    trackQuest(questId: string | null): CommandResult {
        return this.questLog.track(questId);
    }

    abandonQuest(questId: string): CommandResult {
        return this.questLog.abandon(questId);
    }

    npcMarker(npcId: string): NpcMarker | null {
        return this.questLog.markerFor(npcId);
    }

    // ─── Energía (muerte-botin) ──────────────────────────────────────────────

    /** Restaura la energía de un guardado (falta en los antiguos = la inicial). */
    loadEnergy(save: SaveData['energy']): void {
        this.energy = new Energy(this.content.energy, save);
        // 0 significa muerto: un guardado antiguo en forma espectral no conserva Pulso.
        if (this.character.spectral.active) {
            this.energy.value = 0;
            this.energy.exhausted = true;
        }
        this.applyEnergyPenalty();
    }

    /** Lo llama `main.ts` al caer el jugador: resta Pulso y solo a 0 pasa a forma de fantasma. */
    onDeath(): EnergyDeathReport {
        if (this.character.spectral.active)
            return {
                lost: 0,
                value: this.energy.value,
                max: this.energy.def.max,
                exhausted: this.energy.exhausted,
                justExhausted: false,
            };
        const wet = this.character.strokes.fall();
        if (wet > 0) this.strokesChanged('lost', 0, wet);
        const before = this.energy.value;
        const r = this.energy.die();
        if (r.value <= 0) this.character.spectral.die();
        this.applyEnergyPenalty();
        // MUE-01: aviso la primera vez que el Pulso cruza ≤20.
        if (!this.pulseLowWarned && r.value <= 20 && before > 20) {
            this.pulseLowWarned = true;
            this.character.emit({ type: 'pulseLow' });
        }
        if (r.justExhausted)
            this.character.emit({
                type: 'message',
                text: `${this.energy.def.penalty.name}: ${this.energy.def.penalty.description}`,
            });
        this.character.emit({ type: 'changed' });
        return r;
    }

    /** Descanso junto a una piedra de viaje (lo llama `main.ts` cada fotograma que el jugador está cerca). */
    restEnergy(dt: number): void {
        if (this.character.alive && !this.character.spectral.active) this.energyChanged(this.energy.rest(dt));
    }

    /** Tras sumar energía: aplica o quita la penalización y avisa sólo si cambió el número entero. */
    private energyChanged(gained: number): void {
        if (gained <= 0) return;
        const wasPenalized = this.character.stats.has(ENERGY_SOURCE);
        this.applyEnergyPenalty();
        if (wasPenalized && !this.energy.exhausted)
            this.character.emit({
                type: 'message',
                text: `Recuperas el ${this.energy.def.name.toLowerCase()}: se acabó «${this.energy.def.penalty.name}»`,
            });
        // MUE-01: al subir de 20, se puede volver a avisar la próxima vez que baje.
        if (this.pulseLowWarned && this.energy.value > 20) {
            this.pulseLowWarned = false;
        }
        if (
            Math.floor(this.energy.value) !== Math.floor(this.energy.value - gained) ||
            wasPenalized !== this.character.stats.has(ENERGY_SOURCE)
        ) {
            this.character.emit({ type: 'changed' });
        }
    }

    /** Aplica o quita la penalización de energía. Pública para herramientas de desarrollo. */
    applyEnergyPenalty(): void {
        const mods = this.energy.penaltyMods();
        if (mods.length) this.character.stats.set(ENERGY_SOURCE, mods);
        else this.character.stats.remove(ENERGY_SOURCE);
        this.character.clampPools();
    }

    // ─── Botín de fin de combate (muerte-botin) ──────────────────────────────

    /** Restaura recompensas pendientes sin volver a conceder la XP ya ganada. */
    loadSpoils(raw: SaveData['spoils']): void {
        if (!raw || typeof raw !== 'object' || !Array.isArray(raw.items)) return;
        const numeric = [raw.gold, raw.xp, raw.kills, raw.seconds, raw.share];
        if (!numeric.every((v) => typeof v === 'number' && Number.isFinite(v) && v >= 0)) return;
        const items = raw.items
            .filter(
                (it) =>
                    it &&
                    typeof it.uid === 'string' &&
                    Object.hasOwn(this.content.items, it.itemId) &&
                    Number.isSafeInteger(it.quantity) &&
                    it.quantity > 0 &&
                    Array.isArray(it.rolled),
            )
            .map((it) => {
                this.character.items.observe(it.uid);
                const copy = structuredClone(it);
                if (this.character.ownsUid(it.uid)) copy.uid = this.character.items.newUid();
                return copy;
            });
        const participants = Array.isArray(raw.participants)
            ? raw.participants
                  .filter(
                      (p) => p && typeof p.id === 'string' && typeof p.name === 'string' && Number.isFinite(p.share),
                  )
                  .map((p) => ({ ...p }))
            : [];
        const foes = (Array.isArray(raw.foes) ? raw.foes : [])
            .filter((f) => f && typeof f.archetype === 'string' && Number.isFinite(f.level) && Number.isFinite(f.count))
            .map((f) => ({ archetype: f.archetype, level: f.level, count: f.count }));
        const whole = (v: unknown): number => (typeof v === 'number' && Number.isFinite(v) && v > 0 ? v : 0);
        const challenges = (Array.isArray(raw.challenges) ? raw.challenges : [])
            .filter(
                (c) =>
                    c && typeof c.name === 'string' && typeof c.won === 'boolean' && Number.isFinite(c.xp) && Number.isFinite(c.loot),
            )
            .map((c) => ({ name: c.name, won: c.won, xp: c.xp, loot: c.loot }));
        this.addSpoils({
            ...raw,
            items,
            participants,
            foes,
            challenges,
            bonusXp: whole(raw.bonusXp),
            bonusItems: whole(raw.bonusItems),
        });
    }

    /**
     * `equipo-objetos`: lo que la migración del guardado sacó del equipo y no
     * cupo en la mochila espera en el botín pendiente, para no perderlo.
     */
    recoverDisplaced(): void {
        const items = this.character.displaced.splice(0);
        if (items.length === 0) return;
        this.addSpoils({ id: 0, gold: 0, xp: 0, kills: 0, seconds: 0, share: 1, items, participants: [] });
    }

    private addSpoils(spoils: SpoilsView): void {
        let v = spoils;
        const cur = this.pendingSpoils;
        const id = ++this.spoilsSerial;
        v = { ...v, autoCloseSeconds: this.content.spoils.autoCloseSeconds };
        const copy = (it: ItemInstance): ItemInstance => ({ ...it, rolled: it.rolled.map((m) => ({ ...m })) });
        this.pendingSpoils = cur
            ? {
                  ...v,
                  id,
                  gold: cur.gold + v.gold,
                  xp: cur.xp + v.xp,
                  kills: cur.kills + v.kills,
                  foes: tallyFoes(cur.foes ?? [], v.foes ?? []),
                  seconds: cur.seconds + v.seconds,
                  challenges: [...(cur.challenges ?? []), ...(v.challenges ?? [])],
                  bonusXp: (cur.bonusXp ?? 0) + (v.bonusXp ?? 0),
                  bonusItems: (cur.bonusItems ?? 0) + (v.bonusItems ?? 0),
                  items: [...cur.items, ...v.items.map(copy)],
              }
            : { ...v, id, items: v.items.map(copy), participants: v.participants.map((p) => ({ ...p })) };
    }

    spoils(): SpoilsView | null {
        const p = this.pendingSpoils;
        return p
            ? {
                  ...p,
                  items: p.items.map((it) => ({ ...it, rolled: it.rolled.map((m) => ({ ...m })) })),
                  participants: p.participants.map((x) => ({ ...x })),
                  foes: (p.foes ?? []).map((f) => ({ ...f })),
              }
            : null;
    }

    takeSpoils(which: string): CommandResult {
        if (this.character.spectral.active) return fail('No puedes recoger botín en forma espectral');
        const p = this.pendingSpoils;
        if (!p) return fail('No hay botín');
        const c = this.character;
        let full = false;
        if ((which === 'gold' || which === 'all') && p.gold > 0) {
            c.addGold(p.gold);
            p.gold = 0;
        }
        if (which !== 'gold') {
            for (const it of [...p.items]) {
                if (which !== 'all' && it.uid !== which) continue;
                const left = c.pickUp({ ...it, rolled: it.rolled.map((m) => ({ ...m })) }, true);
                if (left > 0) {
                    it.quantity = left;
                    full = true;
                } else p.items.splice(p.items.indexOf(it), 1);
            }
        }
        if (p.gold === 0 && p.items.length === 0) this.pendingSpoils = null;
        c.emit({ type: 'changed' });
        return full ? fail('Inventario lleno') : OK;
    }

    closeSpoils(): void {
        if (this.character.spectral.active) return;
        if (!this.pendingSpoils) return;
        this.takeSpoils('all');
        const left = this.pendingSpoils as SpoilsView | null;
        if (left) for (const it of left.items) this.world?.dropToGround(it);
        this.pendingSpoils = null;
        this.character.emit({ type: 'changed' });
    }

    save(): SaveData {
        const place = this.placeProvider?.() ?? this.startPlace;
        const spoils = this.spoils();
        let s: SaveData = {
            ...this.character.toSave(new Date()),
            quests: this.questLog.toSave(),
            energy: this.energy.toSave(),
            ...(place ? { place } : {}),
            ...(spoils ? { spoils } : {}),
        };
        if (this.saveDecorator) s = this.saveDecorator(s);
        return s;
    }

    on(listener: (e: SessionEvent) => void): () => void {
        return this.character.on(listener);
    }
}

/** Contexto fuera de combate: sólo efectos sobre el propio personaje. */
class OfflineContext implements EffectContext {
    readonly origin: Vec2;
    readonly aim: Vec2;
    readonly dir = 0;
    readonly critChance = 0;
    readonly critBonus = 0;

    constructor(
        readonly content: RpgContent,
        readonly caster: Character,
        readonly rng: Rng,
        readonly tag: string,
    ) {
        this.origin = { ...caster.pos };
        this.aim = { ...caster.pos };
    }

    damage(_t: Actor, _h: HitSpec): void {}
    heal(target: Actor, amount: number): void {
        target.heal(amount);
    }
    restoreResource(target: Actor, amount: number): void {
        if (target instanceof Character) target.resource = Math.min(target.maxResource, target.resource + amount);
    }
    applyStatus(
        target: Actor,
        def: StatusDef,
        duration: number,
        shield?: number,
        opts?: { shareTarget?: unknown; sharePercent?: number },
    ): void {
        target.statuses.apply(def, {
            duration,
            source: this.caster,
            shield: shield ?? 0,
            shareTarget: opts?.shareTarget,
            sharePercent: opts?.sharePercent,
        });
    }
    knockback(): void {}
    dash(): void {}
    teleport(): void {}
    blink(): void {}
    swap(): void {}
    pull(): void {}
    recoil(): void {}
    summon(_p: PetDef): void {}
    zone(_z: ZoneSpec): void {}
    trap(_t: TrapSpec): void {}
    reveal(): void {}
}

/** La fábrica que usa el menú de inicio. */
export class RpgSessionFactory implements GameSessionFactory {
    constructor(readonly content: RpgContent) {}

    newGame(
        classId: string,
        name: string,
        seed: number,
        sex: CharacterSex = 'masculino',
        appearance?: Appearance,
    ): GameSession {
        const rng = new Rng(seed);
        // PN1-01 (creador, 2026-12-15): la partida nueva no se pone el kit ni invoca mascota;
        // el primer equipo se gana con las misiones. Sustituye al kit puesto de REB-10.
        const c = Character.create(this.content, classId, name, rng);
        c.restore();
        c.sex = sex;
        c.appearance = appearance ? { ...appearance } : null;
        const s = new GameSession(this.content, c, rng);
        // RUMBO-01: sólo la partida nueva empieza con el naufragio y la línea de rumbo.
        s.questLog.setFlag(RUMBO_FLAGS.inicio);
        return s;
    }

    load(save: SaveData, seed: number): GameSession {
        const rng = new Rng(seed);
        const content = contentForSave(this.content, save);
        const s = new GameSession(content, Character.fromSave(content, save, rng), rng);
        s.questLog.restore(save.quests);
        s.loadEnergy(save.energy);
        s.loadSpoils(save.spoils);
        s.recoverDisplaced();
        s.startPlace = save.place ?? null;
        s.loadedDungeonState = save.dungeonState ?? null;
        return s;
    }
}
