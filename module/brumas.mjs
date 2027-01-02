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
import { refreshOpenAcervoPanel } from './sheets/acervo-panel.mjs';
import {
    BrumasGrimorioHubSheet,
    refreshOpenGrimorioHub,
    toggleGrimorioHub,
} from './sheets/grimorio-hub-sheet.mjs';
import * as rules from './rules/index.mjs';
import * as macros from './macros.mjs';
import * as fx from './fx/tabletop-fx.mjs';
import * as deck from './cards/extra-deck.mjs';
import { mountTabletopDeck } from './fx/tabletop-deck.mjs';
import { installCardLockout } from './fx/card-lockout.mjs';
import { maybeShowWelcomeSplash } from './fx/welcome-splash.mjs';
import * as bugs from './fx/bug-monitor.mjs';
import '../scripts/acervo/main.mjs';
import '../scripts/portal/main.mjs';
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
    'systems/brumas-rpg/templates/dialog/character-creator.hbs',
    'systems/brumas-rpg/templates/app/grimorio-hub.hbs',
    'systems/brumas-rpg/templates/shared/card-rules.hbs',
    'systems/brumas-rpg/templates/app/acervo-panel.hbs',
];
Hooks.once('init', () => {
    bugs.installBugMonitor();
    console.log('Brumas RPG | init');
    CONFIG.BRUMAS = BRUMAS;
    // GM lockout for the Extra Action Card decks: from init, so the sidebar is filtered from its first render.
    installCardLockout();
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
    // onChange refreshes an open hub on every client, so a mission or dossier edit shows up without reopening it.
    game.settings.register(SYSTEM_ID, 'missions', {
        name: 'BRUMAS.Missions.settingName',
        scope: 'world',
        config: false,
        type: Array,
        default: [],
        onChange: refreshOpenGrimorioHub,
    });
    game.settings.register(SYSTEM_ID, 'dossier', {
        name: 'BRUMAS.Dossier.settingName',
        scope: 'world',
        config: false,
        type: Array,
        default: [],
        onChange: refreshOpenGrimorioHub,
    });
    // Acervo Narrativo: painel próprio do J (entradas no setting, como Missões/Dossiê).
    game.settings.register(SYSTEM_ID, 'acervo', {
        name: 'BRUMAS.Acervo.settingName',
        scope: 'world',
        config: false,
        type: Array,
        default: [],
        onChange: () => {
            refreshOpenGrimorioHub();
            refreshOpenAcervoPanel();
        },
    });
    game.settings.register(SYSTEM_ID, 'worldResource', {
        name: 'BRUMAS.WorldResource.settingName',
        scope: 'world',
        config: false,
        type: Object,
        default: {
            ...rules.DEFAULT_WORLD_RESOURCE,
        },
    });
    // Difficulty tab: GM-written texts per level ({ [level]: { name, description } }); empty = built-in defaults.
    game.settings.register(SYSTEM_ID, 'difficultyLevels', {
        name: 'BRUMAS.Difficulty.settingName',
        scope: 'world',
        config: false,
        type: Object,
        default: {},
        onChange: refreshOpenGrimorioHub,
    });
    // Lore (journal entries in the lore folder) and the Diário list: keep an open hub current on every client.
    for (const hook of [
        'createJournalEntry',
        'updateJournalEntry',
        'deleteJournalEntry',
        'createJournalEntryPage',
        'updateJournalEntryPage',
        'deleteJournalEntryPage',
        'createFolder',
        'updateFolder',
        'deleteFolder',
    ]) {
        Hooks.on(hook, refreshOpenGrimorioHub);
    }
    // Keybinding: `J` opens/toggles the fullscreen Grimório Hub.
    game.keybindings.register(SYSTEM_ID, 'openGrimorioHub', {
        name: 'BRUMAS.Keybinding.openGrimorioHub',
        hint: 'BRUMAS.Keybinding.openGrimorioHubHint',
        editable: [
            {
                key: 'KeyJ',
            },
        ],
        onDown: () => {
            // Typing a J in any text field (the hub search included) must not toggle the hub.
            const focused = document.activeElement;
            if (
                ['INPUT', 'TEXTAREA', 'SELECT'].includes(focused?.tagName) ||
                focused?.isContentEditable
            ) {
                return false;
            }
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
        hub: {
            Sheet: BrumasGrimorioHubSheet,
            toggle: toggleGrimorioHub,
        },
    };
    // Preload templates (fire and forget: hooks do not await returned promises).
    foundry.applications.handlebars.loadTemplates(TEMPLATES);
});
async function migrateLegacySvgIcons() {
    if (!game.user?.isGM) return;
    const base = 'systems/brumas-rpg/assets/icons/';
    const svgMap = {
        'knowledge.svg': `${base}icon_macro_knowledge.webp`,
        'equipment.svg': `${base}icon_macro_equipment.webp`,
        'peculiarity.svg': `${base}icon_macro_peculiarity.webp`,
        'power.svg': `${base}icon_macro_power.webp`,
        'talent-combat.svg': `${base}icon_talent_combat.webp`,
        'talent-movement.svg': `${base}icon_talent_movement.webp`,
        'talent-survival.svg': `${base}icon_talent_survival.webp`,
        'talent-social.svg': `${base}icon_talent_social.webp`,
        'talent-occult.svg': `${base}icon_talent_occult.webp`,
        'weapon.svg': `${base}icon_weapon.webp`,
        'armor.svg': `${base}icon_armor.webp`,
        'shield.svg': `${base}icon_shield.webp`,
        'tool.svg': `${base}icon_tool.webp`,
        'consumable.svg': `${base}icon_consumable.webp`,
        'gm-panel.svg': `${base}icon_macro_gm_panel.webp`,
        'bugs.svg': `${base}icon_macro_bugs.webp`,
    };
    const macroNameMap = [
        [/conhecimento/i, `${base}icon_macro_knowledge.webp`],
        [/equipamento|item/i, `${base}icon_macro_equipment.webp`],
        [/peculiaridade/i, `${base}icon_macro_peculiarity.webp`],
        [/poder/i, `${base}icon_macro_power.webp`],
        [/talento/i, `${base}icon_macro_talent.webp`],
        [/painel do mestre/i, `${base}icon_macro_gm_panel.webp`],
        [/bug/i, `${base}icon_macro_bugs.webp`],
    ];
    const resolveImg = (img, name = '', isMacro = false) => {
        if (!img || !img.startsWith(base) || !img.endsWith('.svg')) return null;
        if (isMacro) {
            for (const [re, target] of macroNameMap) {
                if (re.test(name)) return target;
            }
        }
        const file = img.slice(base.length);
        return svgMap[file] ?? `${base}icon_item.webp`;
    };
    for (const m of game.macros ?? []) {
        const next = resolveImg(m.img, m.name, true);
        if (next) await m.update({ img: next });
    }
    for (const it of game.items ?? []) {
        const next = resolveImg(it.img, it.name, false);
        if (next) await it.update({ img: next });
    }
    for (const actor of game.actors ?? []) {
        const updates = [];
        for (const it of actor.items ?? []) {
            const next = resolveImg(it.img, it.name, false);
            if (next) updates.push({ _id: it.id, img: next });
        }
        if (updates.length) await actor.updateEmbeddedDocuments('Item', updates);
    }
}
Hooks.once('ready', async () => {
    console.log('Brumas RPG | ready');
    fx.registerTabletopFx();
    await deck.ensureExtraActionDecks();
    // Earlier versions left the decks readable by players (OBSERVER). Idempotent: a no-op once fixed.
    await deck.migrateExtraDeckOwnership();
    await migrateLegacySvgIcons();
    mountTabletopDeck();
    bugs.flushPendingBugsOnReady();
    // Welcome splash: once per user per world, after the canvas and sidebars have settled.
    maybeShowWelcomeSplash();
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
