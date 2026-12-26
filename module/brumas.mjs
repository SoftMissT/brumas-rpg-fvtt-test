/**
 * Brumas RPG: system entry point (Foundry VTT 14 - 14.999).
 * Uses only namespaced APIs available across that range (no deprecated globals).
 */
import { BRUMAS, SYSTEM_ID } from './config.mjs';
import { BrumasCharacterData } from './data/character.mjs';
import { BrumasNpcData } from './data/npc.mjs';
import {
    BrumasEquipmentData,
    BrumasKnowledgeData,
    BrumasPeculiarityData,
    BrumasPowerData,
    BrumasTalentData,
} from './data/items.mjs';
import { registerDiceSoNice } from './dice/dice-so-nice.mjs';
import { BrumasActor } from './documents/actor.mjs';
import { BrumasRoll } from './rolls/brumas-roll.mjs';
import { BrumasActorSheet } from './sheets/actor-sheet.mjs';
import { BrumasNpcSheet } from './sheets/npc-sheet.mjs';
import { BrumasItemSheet } from './sheets/item-sheet.mjs';
import { BrumasGrimorioHubSheet, toggleGrimorioHub } from './sheets/grimorio-hub-sheet.mjs';
import * as rules from './rules/index.mjs';
import * as macros from './macros.mjs';
import * as fx from './fx/tabletop-fx.mjs';
import * as deck from './cards/extra-deck.mjs';
import { mountTabletopDeck } from './fx/tabletop-deck.mjs';
import * as bugs from './fx/bug-monitor.mjs';
const TEMPLATES = [
    'systems/brumas-rpg/templates/actor/character-sheet.hbs',
    'systems/brumas-rpg/templates/actor/npc-sheet.hbs',
    'systems/brumas-rpg/templates/item/item-sheet.hbs',
    'systems/brumas-rpg/templates/chat/conflict-roll.hbs',
    'systems/brumas-rpg/templates/chat/attack-roll.hbs',
    'systems/brumas-rpg/templates/chat/parts/roll-breakdown.hbs',
    'systems/brumas-rpg/templates/chat/npc-attack.hbs',
    'systems/brumas-rpg/templates/chat/extra-card.hbs',
    'systems/brumas-rpg/templates/chat/destiny-event.hbs',
    'systems/brumas-rpg/templates/dialog/roll-conflict.hbs',
    'systems/brumas-rpg/templates/dialog/item-detail.hbs',
    'systems/brumas-rpg/templates/dialog/collection-popup.hbs',
    'systems/brumas-rpg/templates/app/grimorio-hub.hbs',
];
Hooks.once('init', () => {
    bugs.installBugMonitor();
    console.log('Brumas RPG | init');
    CONFIG.BRUMAS = BRUMAS;
    // Document classes and data models (types are declared in system.json documentTypes).
    CONFIG.Actor.documentClass = BrumasActor;
    Object.assign(CONFIG.Actor.dataModels, {
        character: BrumasCharacterData,
        npc: BrumasNpcData,
    });
    Object.assign(CONFIG.Item.dataModels, {
        talent: BrumasTalentData,
        knowledge: BrumasKnowledgeData,
        peculiarity: BrumasPeculiarityData,
        equipment: BrumasEquipmentData,
        power: BrumasPowerData,
    });
    // Keep core Roll at index 0 (used by /roll); register ours so chat messages can rebuild it.
    CONFIG.Dice.rolls.push(BrumasRoll);
    // Sheets: namespaced DocumentSheetConfig (v13+). Core sheets stay registered; ours are the default.
    const { DocumentSheetConfig } = foundry.applications.apps;
    DocumentSheetConfig.registerSheet(foundry.documents.Actor, SYSTEM_ID, BrumasActorSheet, {
        types: ['character'],
        makeDefault: true,
        label: 'BRUMAS.Sheet.character',
    });
    DocumentSheetConfig.registerSheet(foundry.documents.Actor, SYSTEM_ID, BrumasNpcSheet, {
        types: ['npc'],
        makeDefault: true,
        label: 'BRUMAS.Sheet.npc',
    });
    DocumentSheetConfig.registerSheet(foundry.documents.Item, SYSTEM_ID, BrumasItemSheet, {
        types: ['talent', 'knowledge', 'peculiarity', 'equipment', 'power'],
        makeDefault: true,
        label: 'BRUMAS.Sheet.item',
    });
    // World settings (campaign mission board & dossier for the fullscreen Grimório Hub).
    game.settings.register(SYSTEM_ID, 'missions', {
        name: 'BRUMAS.Missions.settingName',
        scope: 'world',
        config: false,
        type: Array,
        default: [],
    });
    game.settings.register(SYSTEM_ID, 'dossier', {
        name: 'BRUMAS.Dossier.settingName',
        scope: 'world',
        config: false,
        type: Array,
        default: [],
    });
    game.settings.register(SYSTEM_ID, 'worldResource', {
        name: 'BRUMAS.WorldResource.settingName',
        scope: 'world',
        config: false,
        type: Object,
        default: { ...rules.DEFAULT_WORLD_RESOURCE },
    });
    // Keybinding: `J` opens/toggles the fullscreen Grimório Hub.
    game.keybindings.register(SYSTEM_ID, 'openGrimorioHub', {
        name: 'BRUMAS.Keybinding.openGrimorioHub',
        hint: 'BRUMAS.Keybinding.openGrimorioHubHint',
        editable: [{ key: 'KeyJ' }],
        onDown: () => {
            toggleGrimorioHub();
            return true;
        },
    });
    // Small API surface for macros and other packages.
    game.brumas = {
        rules,
        BrumasRoll,
        macros,
        fx,
        deck,
        bugs,
        hub: { Sheet: BrumasGrimorioHubSheet, toggle: toggleGrimorioHub },
    };
    // Preload templates (fire and forget: hooks do not await returned promises).
    foundry.applications.handlebars.loadTemplates(TEMPLATES);
});
Hooks.once('ready', async () => {
    console.log('Brumas RPG | ready');
    fx.registerTabletopFx();
    await deck.ensureExtraActionDecks();
    mountTabletopDeck();
    bugs.flushPendingBugsOnReady();
});
/** Whether the current user may claim (and so see) an earned card of this actor: only a non-GM owner. */
function canClaimCard(actor) {
    return rules.cardAccess({
        isGM: Boolean(game.user?.isGM),
        isOwner: Boolean(actor?.isOwner),
        hasPlayerOwner: Boolean(actor?.hasPlayerOwner),
    }).canClaim;
}
Hooks.on('renderChatMessageHTML', (message, html) => {
    const claimBtn = html.querySelector('[data-brumas-claim-card]');
    if (!claimBtn) return;
    // The Narrator and other players never get the button: the card face is for the owning player only.
    if (!canClaimCard(game.actors.get(claimBtn.dataset.actorId))) {
        claimBtn.remove();
        return;
    }
    claimBtn.addEventListener('click', async () => {
        const actor = game.actors.get(claimBtn.dataset.actorId);
        const talent = claimBtn.dataset.talent;
        if (!actor || !talent) return;
        if (!canClaimCard(actor)) {
            ui.notifications.warn(game.i18n.localize('BRUMAS.Error.notCardOwner'));
            return;
        }
        const pending = actor.system.pendingCardDraws ?? [];
        if (!pending.includes(talent)) {
            ui.notifications.warn(game.i18n.localize('BRUMAS.Error.noPendingCardDraw'));
            return;
        }
        await fx.promptEarnedCard(actor, talent);
    });
});
Hooks.once('diceSoNiceReady', (dice3d) => {
    registerDiceSoNice(dice3d);
});
