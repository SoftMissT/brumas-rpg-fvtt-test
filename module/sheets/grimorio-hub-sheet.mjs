/**
 * Fullscreen Brumas RPG Grimório Hub (ApplicationV2) opened via the `J` keybinding.
 * Covers 100vw x 100vh with 4 integrated modules:
 *  - Livro de Regras (searchable structured Codex)
 *  - Diário (world JournalEntries visible to the user + active character notes)
 *  - Missões (campaign Mission Board with GM CRUD & visibility control)
 *  - Acervo & Baralho (compendium launchers + live unified 25-card shuffled Deck status)
 */
import { SYSTEM_ID } from '../config.mjs';
import {
    CODEX_CHAPTERS,
    DOSSIER_KINDS,
    MISSION_STATUSES,
    PC_XP_COST,
    TALENT_KEYS,
    TALENT_LEVEL_MAX,
    TALENT_LEVEL_MIN,
    XP_AWARDS,
    canBuyPc,
    canUpgradeKnowledge,
    canUpgradeTalent,
    deleteDossierEntry,
    deleteMission,
    filterCodexChapters,
    filterDossierForUser,
    filterMissionsForUser,
    groupCodexByPart,
    buildCardRulesCatalog,
    toggleMissionObjective,
    upsertDossierEntry,
    upsertMission,
} from '../rules/index.mjs';
import { getDeckStatus } from '../cards/extra-deck.mjs';
import { promptEarnedCard } from '../fx/tabletop-fx.mjs';
import { escapeHtml } from '../catalog/build.mjs';
import { getWorldResourceConfig, promptWorldResourceConfig } from './world-resource-dialog.mjs';
import {
    DIFFICULTY_LEVELS,
    DIFFICULTY_MAX_DICE,
    buildDifficultyTable,
    describeOdds,
    normalizeCustomLevels,
} from '../rules/difficulty.mjs';
import {
    buildLoreEntryData,
    filterLoreRows,
    isLoreFolder,
    loreFolderFlags,
    nextVisibility,
    normalizeLoreDraft,
    ownershipDefaultFor,
    sortLoreRows,
    toLoreRow,
    visibilityFromOwnership,
} from '../rules/lore.mjs';
import {
    ACERVO_CONTENT_TYPE_LABELS,
    ACERVO_PRESENTATION_ICONS,
    ACERVO_PRESENTATION_LABELS,
    ACERVO_SETTING,
    ACERVO_VISIBILITY_LABELS,
    deleteAcervoEntry,
    filterAcervoEntries,
    filterAcervoForUser,
    upsertAcervoEntry,
} from '../rules/acervo.mjs';
import { openAcervoPanel } from './acervo-panel.mjs';
import { isWelcomeSplashOpen, showWelcomeSplash } from '../fx/welcome-splash.mjs';
const { ApplicationV2, HandlebarsApplicationMixin } = foundry.applications.api;
const MISSIONS_SETTING = 'missions';
const DOSSIER_SETTING = 'dossier';
const DIFFICULTY_SETTING = 'difficultyLevels';
/** Hub tab keys, in nav order. The single source for the active-tab check, the switch action and the nav. */
const HUB_TAB_KEYS = Object.freeze([
    'rules',
    'difficulty',
    'diary',
    'lore',
    'acervo',
    'missions',
    'dossier',
    'shop',
    'vault',
]);
/** Nav groups (Consulta / Mesa / Personagem). Presentation only: tab keys and actions are unchanged. */
const HUB_NAV_GROUPS = Object.freeze({
    rules: 'consult',
    difficulty: 'consult',
    diary: 'table',
    lore: 'table',
    acervo: 'table',
    missions: 'table',
    dossier: 'table',
    shop: 'character',
    vault: 'character',
});
let hubInstance = null;
/** Abas em que a busca do topo filtra algo, com a chave i18n do placeholder de cada uma. */
const SEARCH_PLACEHOLDERS = Object.freeze({
    rules: 'BRUMAS.Hub.searchPlaceholder',
    dossier: 'BRUMAS.Hub.searchDossier',
    lore: 'BRUMAS.Hub.searchLore',
    acervo: 'BRUMAS.Hub.searchAcervo',
});
/**
 * DialogV2 devolve a string da ação ('cancel') quando o callback do Cancelar retorna `null`.
 * Só um objeto (o FormData do botão de salvar) conta como envio do formulário.
 */
function isFormResult(data) {
    return Boolean(data) && typeof data === 'object';
}

function resolveActiveActor(explicitActor = null) {
    if (explicitActor?.type === 'character') return explicitActor;
    if (game.user?.character?.type === 'character') return game.user.character;
    const controlled = canvas?.tokens?.controlled?.[0]?.actor;
    if (controlled?.type === 'character' && controlled.isOwner) return controlled;
    return game.actors?.find((a) => a.type === 'character' && a.isOwner) ?? null;
}
/**
 * Whether any other framed Foundry window (ApplicationV2 with a frame, camera pop-outs excepted, or a rendered
 * ApplicationV1 window) is open. Frameless core UI (sidebar, hotbar) is not a window and does not count.
 * @param {ApplicationV2} hub
 * @returns {boolean}
 */
function hasOtherFramedWindow(hub) {
    const CameraPopout = foundry.applications.apps?.av?.CameraPopout;
    for (const app of foundry.applications.instances?.values?.() ?? []) {
        if (app === hub || !app.rendered || !app.hasFrame) continue;
        if (CameraPopout && app instanceof CameraPopout) continue;
        return true;
    }
    return Object.values(ui.windows ?? {}).some((app) => app?.rendered);
}

/** The world's Lore folder (a JournalEntry folder flagged `role: 'lore'`), or null. Never creates anything. */
function findLoreFolder() {
    return game.folders?.contents?.find((folder) => isLoreFolder(folder)) ?? null;
}

/** GM only, called from the create action: the Lore folder, made on first use. */
async function ensureLoreFolder() {
    const existing = findLoreFolder();
    if (existing) return existing;
    return foundry.documents.Folder.create({
        name: game.i18n.localize('BRUMAS.Lore.folderName'),
        type: 'JournalEntry',
        flags: loreFolderFlags(),
    });
}

/**
 * Whether a journal entry sits in a Lore folder (any folder flagged as Lore, so duplicated or imported lore
 * folders still work). These are the only entries the Lore tab may change.
 */
function isLoreEntry(entry) {
    return isLoreFolder(entry?.folder);
}

/** Plain data for lore.mjs from a JournalEntry. Each page carries whether the current user can observe it. */
function loreEntryData(entry) {
    const observer = CONST.DOCUMENT_OWNERSHIP_LEVELS.OBSERVER;
    const entryObservable = Boolean(entry.testUserPermission?.(game.user, observer));
    return {
        id: entry.id,
        name: entry.name,
        ownership: { default: entry.ownership?.default ?? CONST.DOCUMENT_OWNERSHIP_LEVELS.NONE },
        pages: (entry.pages?.contents ?? []).map((page) => ({
            type: page.type,
            src: page.src ?? null,
            sort: page.sort ?? 0,
            observable:
                typeof page.testUserPermission === 'function'
                    ? Boolean(page.testUserPermission(game.user, observer))
                    : entryObservable,
        })),
    };
}

/** Percent with the locale's decimal mark and one decimal. Values are already truncated, so this never rounds. */
function formatPercent(value) {
    const lang = game.i18n?.lang || 'pt-BR';
    const number = new Intl.NumberFormat(lang, { minimumFractionDigits: 1, maximumFractionDigits: 1 });
    return `${number.format(value)}%`;
}

/** Level names and descriptions: the GM's text when it is set, otherwise the localized default. */
function difficultyTexts(stored) {
    const i18n = game.i18n;
    const custom = normalizeCustomLevels(stored);
    return DIFFICULTY_LEVELS.map((level) => ({
        value: level.value,
        name: custom[level.value].name || i18n.localize(`BRUMAS.Difficulty.Level.${level.key}.name`),
        description:
            custom[level.value].description ||
            i18n.localize(`BRUMAS.Difficulty.Level.${level.key}.description`),
    }));
}

/** Result card text for one calculator state. */
function oddsView({ percent, band }, level) {
    const i18n = game.i18n;
    return {
        percentLabel: formatPercent(percent),
        bandLabel: i18n.localize(`BRUMAS.Difficulty.Band.${band}`),
        needsLabel: i18n.format('BRUMAS.Difficulty.needs', { count: level }),
    };
}

/** Everything the Difficulty tab renders for the given calculator state and the GM's stored texts. */
function buildDifficultyContext(state, stored) {
    const texts = difficultyTexts(stored);
    const table = buildDifficultyTable();
    return {
        dice: state.dice,
        diceMax: DIFFICULTY_MAX_DICE,
        levels: texts.map((t) => ({
            value: t.value,
            label: `${t.value}. ${t.name}`,
            selected: t.value === state.level,
        })),
        columns: table.diceColumns,
        rows: table.rows.map((row, index) => ({
            value: row.value,
            name: texts[index].name,
            description: texts[index].description,
            selected: row.value === state.level,
            cells: row.cells.map((cell) => ({
                dice: cell.dice,
                empty: cell.percent === null,
                label: cell.percent === null ? '' : formatPercent(cell.percent),
                selected: row.value === state.level && cell.dice === state.dice,
            })),
        })),
        odds: oddsView(describeOdds({ dice: state.dice, difficulty: state.level }), state.level),
    };
}

/**
 * Restarts a one-shot CSS class on an element that stays in the DOM: remove it, force a reflow, add it back.
 * Only used for changes that do not re-render the hub, so the animation runs once per change.
 */
function restartMotionClass(el, className) {
    el.classList.remove(className);
    void el.offsetWidth;
    el.classList.add(className);
}

/** True when the user asked the system for reduced motion. */
function prefersReducedMotion() {
    return window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches === true;
}

export class BrumasGrimorioHubSheet extends HandlebarsApplicationMixin(ApplicationV2) {
    constructor(options = {}) {
        super(options);
        this._activeTab = options.tab || 'rules';
        this._activeChapter = options.chapter || CODEX_CHAPTERS[0].id;
        this._query = '';
        this._missionFilter = 'all';
        this._dossierFilter = 'all';
        // Difficulty calculator: kept on the instance so a re-render never resets what the user picked.
        this._difficulty = { level: DIFFICULTY_LEVELS[0].value, dice: 4 };
        this._actor = options.actor ?? null;
        // Search: re-render debounced; focus and caret are carried over (see #rerenderSearch).
        this._searchTimer = null;
        this._searchState = null;
        // Chapter list: scroll the active chapter into view on open and on selection; reader back to top on selection.
        this._scrollActiveChapter = true;
        this._resetReaderScroll = false;
    }
    static DEFAULT_OPTIONS = {
        id: 'brumas-grimorio-hub',
        classes: ['brumas', 'brumas-grimorio-fullscreen'],
        window: {
            frame: false,
            positioned: false,
            resizable: false,
            minimizable: false,
        },
        actions: {
            closeHub: BrumasGrimorioHubSheet.#onCloseHub,
            switchHubTab: BrumasGrimorioHubSheet.#onSwitchHubTab,
            selectChapter: BrumasGrimorioHubSheet.#onSelectChapter,
            jumpCodexSection: BrumasGrimorioHubSheet.#onJumpCodexSection,
            openJournal: BrumasGrimorioHubSheet.#onOpenJournal,
            openAcervo: BrumasGrimorioHubSheet.#onOpenAcervo,
            createJournal: BrumasGrimorioHubSheet.#onCreateJournal,
            createLoreEntry: BrumasGrimorioHubSheet.#onCreateLoreEntry,
            toggleLoreVisibility: BrumasGrimorioHubSheet.#onToggleLoreVisibility,
            deleteLoreEntry: BrumasGrimorioHubSheet.#onDeleteLoreEntry,
            createAcervoEntry: BrumasGrimorioHubSheet.#onCreateAcervoEntry,
            deleteAcervoEntry: BrumasGrimorioHubSheet.#onDeleteAcervoEntry,
            editDifficultyLevels: BrumasGrimorioHubSheet.#onEditDifficultyLevels,
            showWelcome: BrumasGrimorioHubSheet.#onShowWelcome,
            openActorSheet: BrumasGrimorioHubSheet.#onOpenActorSheet,
            filterMissions: BrumasGrimorioHubSheet.#onFilterMissions,
            createMission: BrumasGrimorioHubSheet.#onCreateMission,
            editMission: BrumasGrimorioHubSheet.#onEditMission,
            toggleObjective: BrumasGrimorioHubSheet.#onToggleObjective,
            deleteMission: BrumasGrimorioHubSheet.#onDeleteMission,
            filterDossier: BrumasGrimorioHubSheet.#onFilterDossier,
            createDossier: BrumasGrimorioHubSheet.#onCreateDossier,
            editDossier: BrumasGrimorioHubSheet.#onEditDossier,
            toggleDossierVisibility: BrumasGrimorioHubSheet.#onToggleDossierVisibility,
            deleteDossier: BrumasGrimorioHubSheet.#onDeleteDossier,
            createWorldNpc: BrumasGrimorioHubSheet.#onCreateWorldNpc,
            openDossierActor: BrumasGrimorioHubSheet.#onOpenDossierActor,
            openCompendium: BrumasGrimorioHubSheet.#onOpenCompendium,
            shopBuyPc: BrumasGrimorioHubSheet.#onShopBuyPc,
            shopUpgradeTalent: BrumasGrimorioHubSheet.#onShopUpgradeTalent,
            shopUpgradeKnowledge: BrumasGrimorioHubSheet.#onShopUpgradeKnowledge,
            shopGrantXp: BrumasGrimorioHubSheet.#onShopGrantXp,
            hubConfigureWorldResource: BrumasGrimorioHubSheet.#onConfigureWorldResource,
            hubDrawCard: BrumasGrimorioHubSheet.#onHubDrawCard,
        },
    };
    static PARTS = {
        hub: {
            template: 'systems/brumas-rpg/templates/app/grimorio-hub.hbs',
            // Each region keeps its own scroll position across re-renders (the chapter list and reader included).
            scrollable: ['.brumas-hub-main', '.brumas-hub-chapters', '.brumas-hub-reader'],
        },
    };
    /** @override */
    async _prepareContext() {
        const i18n = game.i18n;
        const isGM = Boolean(game.user?.isGM);
        const actor = resolveActiveActor(this._actor);
        const activeTab = HUB_TAB_KEYS.includes(this._activeTab) ? this._activeTab : 'rules';
        // 1. Rules Codex (complete compiled Brumas RPG manual)
        const chapters = filterCodexChapters(this._query);
        const selectedIndex = Math.max(
            0,
            chapters.findIndex((c) => c.id === this._activeChapter)
        );
        const selectedChapter = chapters[selectedIndex] ?? chapters[0] ?? null;
        const chapterGroups = groupCodexByPart(chapters, selectedChapter?.id ?? null);
        // 2. Diary (world JournalEntries visible to user + character notes)
        const journals = (game.journal?.contents ?? [])
            .filter((entry) =>
                entry.testUserPermission?.(game.user, CONST.DOCUMENT_OWNERSHIP_LEVELS.OBSERVER)
            )
            .map((entry) => ({
                id: entry.id,
                name: entry.name,
                pagesCount: entry.pages?.size ?? 0,
            }))
            .sort((a, b) => a.name.localeCompare(b.name, i18n.lang));
        // 3. Missions
        const rawMissions = game.settings?.get?.(SYSTEM_ID, MISSIONS_SETTING) ?? [];
        const missions = filterMissionsForUser(rawMissions, {
            isGM,
            status: this._missionFilter,
        }).map((m) => ({
            ...m,
            statusLabel: `BRUMAS.Missions.Status.${m.status}`,
            isGmOnly: m.visibility === 'gmOnly',
            doneCount: m.objectives.filter((o) => o.done).length,
            totalObjectives: m.objectives.length,
        }));
        const missionFilters = [
            {
                key: 'all',
                label: 'BRUMAS.Missions.Filter.all',
                active: this._missionFilter === 'all',
            },
            ...MISSION_STATUSES.map((st) => ({
                key: st,
                label: `BRUMAS.Missions.Status.${st}`,
                active: this._missionFilter === st,
            })),
        ];
        // 3.5 Dossier (NPCs, Factions, Locations, Clues)
        const rawDossier = game.settings?.get?.(SYSTEM_ID, DOSSIER_SETTING) ?? [];
        const dossierEntries = filterDossierForUser(rawDossier, {
            isGM,
            kind: this._dossierFilter,
            query: activeTab === 'dossier' ? this._query : '',
        }).map((entry) => {
            const linkedActor = entry.linkedActorId ? game.actors?.get(entry.linkedActorId) : null;
            return {
                ...entry,
                img: entry.img || linkedActor?.img || 'icons/svg/mystery-man.svg',
                kindLabel: `BRUMAS.Dossier.Kind.${entry.kind}`,
                isGmOnly: entry.visibility === 'gmOnly',
                hasLinkedActor: Boolean(linkedActor),
            };
        });
        const dossierFilters = [
            {
                key: 'all',
                label: 'BRUMAS.Dossier.Filter.all',
                active: this._dossierFilter === 'all',
            },
            ...DOSSIER_KINDS.map((k) => ({
                key: k,
                label: `BRUMAS.Dossier.Kind.${k}`,
                active: this._dossierFilter === k,
            })),
        ];
        // 4. Card rules and live 25-card deck
        // Operator rule: the GM gets no deck status and no pending draws (null / empty), only the rules catalog.
        const deck = isGM ? null : getDeckStatus();
        const pendingDraws = isGM ? [] : (actor?.system?.pendingCardDraws ?? []);
        const canDrawPending = !isGM && pendingDraws.length > 0;
        const cardRuleGroups = buildCardRulesCatalog(CONFIG.BRUMAS);
        // 5. Shop (XP -> PC & Talents, PC -> Knowledges, GM XP checklist & World Resource)
        const worldResource = getWorldResourceConfig();
        const actorXp = actor?.system?.xp ?? 0;
        const actorPc = actor?.system?.resources?.pc?.value ?? 0;
        const actorPcBase = actor?.system?.resources?.pc?.base ?? 2;
        const pcShopCheck = canBuyPc({ xp: actorXp });
        const shopTalents = actor
            ? TALENT_KEYS.map((key) => {
                  const item = actor.getTalentItem?.(key);
                  const level = item?.system?.level ?? TALENT_LEVEL_MIN;
                  const up = item
                      ? canUpgradeTalent({ currentLevel: level, xp: actorXp })
                      : { allowed: false, cost: null };
                  return {
                      key,
                      name: item?.name || i18n.localize(`BRUMAS.Talent.${key}`),
                      img: item?.img || CONFIG.BRUMAS?.icons?.talents?.[key] || '',
                      level,
                      isMax: level >= TALENT_LEVEL_MAX,
                      cost: up.cost,
                      canUpgrade: up.allowed,
                      upgradeLabel:
                          up.cost !== null
                              ? i18n.format('BRUMAS.Shop.upgradeTalentBtn', {
                                    next: level + 1,
                                    cost: up.cost,
                                })
                              : i18n.localize('BRUMAS.Shop.maxLevel'),
                  };
              })
            : [];
        const shopKnowledges = actor
            ? actor.items
                  .filter((item) => item.type === 'knowledge')
                  .map((item) => {
                      const up = canUpgradeKnowledge({
                          currentLevel: item.system.level,
                          pc: actorPc,
                      });
                      return {
                          id: item.id,
                          name: item.name,
                          level: item.system.level,
                          rankLabel: `BRUMAS.Knowledge.Rank.${item.system.level}`,
                          isMax: up.cost === null,
                          canUpgrade: up.allowed,
                          upgradeLabel:
                              up.cost !== null
                                  ? i18n.format('BRUMAS.Xp.upgradeKnowledge', { cost: up.cost })
                                  : i18n.localize('BRUMAS.Shop.maxLevel'),
                      };
                  })
                  .sort((a, b) => a.name.localeCompare(b.name, i18n.lang))
            : [];
        const xpChecklist = Object.entries(XP_AWARDS).map(([key, amount]) => ({
            key,
            amount,
            label: `BRUMAS.Shop.XpAward.${key}`,
        }));
        // 2b. Lore do Mundo: journal entries in the Lore folder that this user can observe, sorted by name.
        const loreAll = sortLoreRows(
            (game.journal?.contents ?? [])
                .filter(
                    (entry) =>
                        isLoreEntry(entry) &&
                        entry.testUserPermission?.(game.user, CONST.DOCUMENT_OWNERSHIP_LEVELS.OBSERVER)
                )
                .map((entry) => toLoreRow(loreEntryData(entry))),
            i18n.lang
        );
        const loreRows = filterLoreRows(loreAll, activeTab === 'lore' ? this._query : '').map(
            (row) => ({
                ...row,
                visibilityLabel: `BRUMAS.Missions.Visibility.${row.visibility}`,
                pagesLabel: i18n.format('BRUMAS.Lore.pages', { count: row.pagesCount }),
            })
        );
        // 2b-bis. Acervo Narrativo: entradas do setting de mundo `acervo` visíveis a este usuário.
        const acervoAll = filterAcervoForUser(game.settings?.get?.(SYSTEM_ID, ACERVO_SETTING) ?? [], {
            isGM,
            userId: game.user?.id ?? '',
        });
        const acervoRows = filterAcervoEntries(acervoAll, activeTab === 'acervo' ? this._query : '').map(
            (entry) => ({
                id: entry.id,
                name: entry.name,
                imageUrl: entry.imageUrl,
                icon: entry.icon || ACERVO_PRESENTATION_ICONS[entry.presentation],
                presentationLabel: ACERVO_PRESENTATION_LABELS[entry.presentation],
                contentTypeLabel: ACERVO_CONTENT_TYPE_LABELS[entry.contentType],
                visibilityLabel: ACERVO_VISIBILITY_LABELS[entry.visibility],
                isPrivate: entry.visibility === 'gmOnly' || entry.visibility === 'hidden',
            })
        );
        // 2c. Difficulty calculator and table (state on the instance; GM texts from the world setting).
        const difficulty = buildDifficultyContext(
            this._difficulty,
            game.settings?.get?.(SYSTEM_ID, DIFFICULTY_SETTING) ?? {}
        );
        const tabs = [
            {
                key: 'rules',
                icon: 'fa-book-open',
                label: 'BRUMAS.Hub.Tab.rules',
                active: activeTab === 'rules',
            },
            {
                key: 'difficulty',
                icon: 'fa-scale-balanced',
                label: 'BRUMAS.Hub.Tab.difficulty',
                active: activeTab === 'difficulty',
            },
            {
                key: 'diary',
                icon: 'fa-feather-pointed',
                label: 'BRUMAS.Hub.Tab.diary',
                active: activeTab === 'diary',
                badge: journals.length || null,
            },
            {
                key: 'lore',
                icon: 'fa-scroll',
                label: 'BRUMAS.Hub.Tab.lore',
                active: activeTab === 'lore',
                badge: loreAll.length || null,
            },
            {
                key: 'acervo',
                icon: 'fa-box-archive',
                label: 'BRUMAS.Hub.Tab.acervo',
                active: activeTab === 'acervo',
                badge: acervoAll.length || null,
            },
            {
                key: 'missions',
                icon: 'fa-compass',
                label: 'BRUMAS.Hub.Tab.missions',
                active: activeTab === 'missions',
                badge: missions.length || null,
            },
            {
                key: 'dossier',
                icon: 'fa-id-card',
                label: 'BRUMAS.Hub.Tab.dossier',
                active: activeTab === 'dossier',
                badge: dossierEntries.length || null,
            },
            {
                key: 'shop',
                icon: 'fa-store',
                label: 'BRUMAS.Hub.Tab.shop',
                active: activeTab === 'shop',
                badge: actor ? `${actorXp} XP` : null,
            },
            {
                key: 'vault',
                icon: 'fa-layer-group',
                label: 'BRUMAS.Hub.Tab.vault',
                active: activeTab === 'vault',
                badge: isGM
                    ? null
                    : canDrawPending
                      ? `+${pendingDraws.length}`
                      : `${deck.available}/${deck.total}`,
            },
        ];
        // Each group heading is rendered once, before the first tab of its group.
        tabs.forEach((tab, index) => {
            tab.group = HUB_NAV_GROUPS[tab.key];
            tab.groupHead = index === 0 || tabs[index - 1].group !== tab.group
                ? `BRUMAS.Hub.Group.${tab.group}`
                : null;
        });
        return {
            isGM,
            actor,
            actorNotes: actor?.system?.notes ?? '',
            tabs,
            activeTab,
            isRules: activeTab === 'rules',
            isDifficulty: activeTab === 'difficulty',
            isDiary: activeTab === 'diary',
            isLore: activeTab === 'lore',
            loreRows,
            loreTotal: loreAll.length,
            isAcervo: activeTab === 'acervo',
            acervoRows,
            acervoTotal: acervoAll.length,
            difficulty,
            isMissions: activeTab === 'missions',
            isDossier: activeTab === 'dossier',
            isShop: activeTab === 'shop',
            isVault: activeTab === 'vault',
            query: this._query,
            // A busca só filtra Regras, Dossiê e Lore: nas outras abas fica desativada, com o motivo no placeholder.
            searchPlaceholder: SEARCH_PLACEHOLDERS[activeTab] ?? 'BRUMAS.Hub.searchUnavailable',
            searchDisabled: !SEARCH_PLACEHOLDERS[activeTab],
            chapters: chapters.map((c) => ({
                ...c,
                active: selectedChapter?.id === c.id,
            })),
            chapterGroups,
            selectedChapter: selectedChapter
                ? {
                      ...selectedChapter,
                      readTimeLabel: i18n.format('BRUMAS.Hub.readTime', {
                          minutes: selectedChapter.readMinutes ?? 1,
                      }),
                  }
                : null,
            chaptersCount: chapters.length,
            journals,
            missions,
            missionFilters,
            dossierEntries,
            dossierFilters,
            shop: {
                xp: actorXp,
                pc: actorPc,
                pcBaseLabel: i18n.format('BRUMAS.Resource.pcBase', { base: actorPcBase }),
                pcCost: PC_XP_COST,
                canBuyPc: Boolean(actor) && pcShopCheck.allowed,
                buyPcLabel: i18n.format('BRUMAS.Xp.buyPcCost', { cost: PC_XP_COST }),
                talents: shopTalents,
                knowledges: shopKnowledges,
                xpChecklist,
                worldResource,
                worldResourceColorLabel: `BRUMAS.WorldResource.Color.${worldResource.color}`,
            },
            deck,
            canDrawPending,
            pendingCount: pendingDraws.length,
            cardRuleGroups,
        };
    }
    /** @override */
    _onRender(context, options) {
        super._onRender?.(context, options);
        this.#applyTabEnter(context);
        this.#bindSearch();
        this.#applyChapterScroll();
        this.#bindDifficulty();
        this.#bindCardDecks();
        this.#bindEscape();
    }
    /** @override */
    async _onClose(options) {
        clearTimeout(this._searchTimer);
        this._searchTimer = null;
        this._renderedTab = undefined;
        if (this._escHandler) {
            window.removeEventListener('keydown', this._escHandler, { capture: true });
            this._escHandler = null;
        }
        return super._onClose?.(options);
    }
    /**
     * Card rules deck: prev/next cycle the 5 cards of a suit, moving the offsets so CSS lets the old top card fall
     * behind the stack as the next card comes forward.
     */
    #bindCardDecks() {
        const root = this.element;
        const decks = root?.querySelectorAll('[data-card-deck]') ?? [];
        for (const deck of decks) {
            const cards = [...deck.querySelectorAll('[data-card-deck-card]')];
            if (!cards.length) continue;
            const pos = deck.querySelector('[data-card-deck-pos]');
            let index = 0;
            const paint = (next) => {
                index = ((next % cards.length) + cards.length) % cards.length;
                cards.forEach((card, cardIndex) => {
                    const offset = (cardIndex - index + cards.length) % cards.length;
                    card.dataset.cardDeckOffset = String(offset);
                    card.setAttribute('aria-hidden', offset === 0 ? 'false' : 'true');
                    card.tabIndex = offset === 0 ? 0 : -1;
                });
                if (pos) pos.textContent = `${index + 1} / ${cards.length}`;
            };
            deck.querySelector('[data-card-deck-prev]')?.addEventListener('click', (event) => {
                event.stopPropagation();
                paint(index - 1);
            });
            deck.querySelector('[data-card-deck-next]')?.addEventListener('click', (event) => {
                event.stopPropagation();
                paint(index + 1);
            });
            paint(0);
        }

        const zoomOverlay = root?.querySelector('[data-card-zoom]');
        if (!zoomOverlay) return;
        const zoomFace = zoomOverlay.querySelector('[data-card-zoom-face]');
        const zoomSuit = zoomOverlay.querySelector('[data-card-zoom-suit]');
        const zoomName = zoomOverlay.querySelector('[data-card-zoom-name]');
        const zoomEffect = zoomOverlay.querySelector('[data-card-zoom-effect]');
        const closeBtn = zoomOverlay.querySelector('[data-card-zoom-close]');

        const closeZoom = () => {
            zoomOverlay.hidden = true;
            zoomOverlay.classList.remove(
                'brumas-card-theme--combat',
                'brumas-card-theme--movement',
                'brumas-card-theme--survival',
                'brumas-card-theme--social',
                'brumas-card-theme--occult'
            );
        };

        const openZoom = (cardEl) => {
            const { cardName, cardEffect, cardFace, cardSuit, cardTalent } = cardEl.dataset;
            if (zoomSuit) zoomSuit.textContent = cardSuit ?? '';
            if (zoomName) zoomName.textContent = cardName ?? '';
            if (zoomEffect) zoomEffect.textContent = cardEffect ?? '';
            if (zoomFace) {
                if (cardFace) {
                    zoomFace.src = cardFace;
                    zoomFace.alt = cardName ?? '';
                    zoomFace.hidden = false;
                } else {
                    zoomFace.hidden = true;
                }
            }
            if (cardTalent) zoomOverlay.classList.add(`brumas-card-theme--${cardTalent}`);
            zoomOverlay.hidden = false;
            closeBtn?.focus({ preventScroll: true });
        };

        for (const el of root.querySelectorAll('[data-card-expand]')) {
            el.addEventListener('click', (event) => {
                event.stopPropagation();
                if (el.hasAttribute('data-card-deck-card') && el.dataset.cardDeckOffset !== '0') return;
                openZoom(el);
            });
            el.addEventListener('keydown', (event) => {
                if (event.key !== 'Enter' && event.key !== ' ') return;
                event.preventDefault();
                event.stopPropagation();
                if (el.hasAttribute('data-card-deck-card') && el.dataset.cardDeckOffset !== '0') return;
                openZoom(el);
            });
        }

        closeBtn?.addEventListener('click', closeZoom);
        zoomOverlay.addEventListener('click', (event) => {
            if (event.target === zoomOverlay) closeZoom();
        });
        root.addEventListener('keydown', (event) => {
            if (event.key === 'Escape' && !zoomOverlay.hidden) {
                event.preventDefault();
                event.stopImmediatePropagation();
                closeZoom();
            }
        });
    }
    /**
     * Search input: `_query` follows every keystroke, but the re-render waits until typing pauses (200 ms), so the
     * input is not replaced under the user's fingers. Focus and caret are restored after that re-render.
     */
    #bindSearch() {
        const search = this.element?.querySelector('[data-hub-search]');
        if (!search) return;
        if (this._searchState) {
            const state = this._searchState;
            this._searchState = null;
            if (state.focused) {
                search.focus({ preventScroll: true });
                const end = search.value.length;
                search.setSelectionRange(Math.min(state.start ?? end, end), Math.min(state.end ?? end, end));
            }
        }
        search.addEventListener('input', (ev) => {
            this._query = ev.currentTarget.value ?? '';
            clearTimeout(this._searchTimer);
            this._searchTimer = setTimeout(() => {
                this._searchTimer = null;
                this.#rerenderSearch();
            }, 200);
        });
    }
    /** Re-render after the search debounce, remembering whether the input had focus and where the caret was. */
    #rerenderSearch() {
        const search = this.element?.querySelector('[data-hub-search]');
        this._searchState = search
            ? {
                  focused: search === document.activeElement,
                  start: search.selectionStart,
                  end: search.selectionEnd,
              }
            : null;
        this.render({
            force: false,
        });
    }
    /**
     * Chapter list and reader after a render. The list is only centred on the active chapter when it changed
     * (open or selection), so a plain re-render keeps the reader's position. Selecting a chapter resets the reader.
     */
    #applyChapterScroll() {
        const reader = this.element?.querySelector('.brumas-hub-reader');
        if (reader && this._resetReaderScroll) reader.scrollTop = 0;
        this._resetReaderScroll = false;
        const list = this.element?.querySelector('.brumas-hub-chapters');
        const active = this.element?.querySelector('.brumas-hub-chapter-btn--active');
        if (list && active && this._scrollActiveChapter) {
            const listBox = list.getBoundingClientRect();
            const activeBox = active.getBoundingClientRect();
            list.scrollTop += activeBox.top - listBox.top - (listBox.height - activeBox.height) / 2;
        }
        this._scrollActiveChapter = false;
    }
    /**
     * A real tab change plays the new panel's entrance once. The hub re-renders its whole DOM on every action, so
     * the class is applied only when the active tab differs from the one last rendered (not on search or saves).
     */
    #applyTabEnter(context) {
        const tab = context?.activeTab;
        const previous = this._renderedTab;
        this._renderedTab = tab;
        if (previous === undefined || previous === tab) return;
        this.element?.querySelector('.brumas-hub-main > :first-child')?.classList.add('brumas-hub-panel--enter');
    }
    /** Marks the objective row toggled by the GM, after its re-render, so the check and the strike animate once. */
    #tickObjective(missionId, index) {
        const buttons = this.element?.querySelectorAll('[data-action="toggleObjective"]') ?? [];
        for (const btn of buttons) {
            if (btn.dataset.missionId !== missionId || Number(btn.dataset.objectiveIndex) !== index) continue;
            btn.closest('.brumas-hub-objective')?.classList.add('brumas-hub-objective--tick');
            return;
        }
    }
    /**
     * Escape closes the hub only when it is the topmost thing the user is dealing with. A framed window or dialog
     * above the hub (they all open above it) keeps Escape: core and the dialog close it. Registered in the capture
     * phase so this decision is taken before core's dismiss handler runs.
     */
    #bindEscape() {
        if (this._escHandler) return;
        this._escHandler = (ev) => {
            if (ev.key !== 'Escape' || !this.rendered) return;
            // The welcome splash is above the hub and takes this key (its own listener runs after this one).
            if (isWelcomeSplashOpen()) return;
            if (hasOtherFramedWindow(this)) return;
            const focused = document.activeElement;
            if (
                focused &&
                !this.element?.contains(focused) &&
                ['INPUT', 'TEXTAREA', 'SELECT'].includes(focused.tagName)
            ) {
                return;
            }
            ev.preventDefault();
            ev.stopImmediatePropagation();
            this.close();
        };
        window.addEventListener('keydown', this._escHandler, { capture: true });
    }
    /* -------------------------------------------- */
    /*  Actions                                     */
    /* -------------------------------------------- */
    /** @this {BrumasGrimorioHubSheet} */
    static async #onCloseHub() {
        await this.close();
    }
    /** @this {BrumasGrimorioHubSheet} */
    static #onSwitchHubTab(event, target) {
        const next = target.dataset.tab;
        if (!HUB_TAB_KEYS.includes(next)) return;
        this._activeTab = next;
        this.render({
            force: false,
        });
    }
    /** @this {BrumasGrimorioHubSheet} */
    static #onSelectChapter(event, target) {
        const id = target.dataset.chapter;
        if (!id) return;
        this._activeChapter = id;
        // The reader is reset and the list centred in _onRender, after the DOM is replaced (not in a rAF).
        this._resetReaderScroll = true;
        this._scrollActiveChapter = true;
        this.render({
            force: false,
        });
    }
    /** @this {BrumasGrimorioHubSheet} */
    static #onJumpCodexSection(event, target) {
        const secId = target.dataset.sectionId;
        if (!secId || !this.element) return;
        const heading = this.element.querySelector(`#${CSS.escape(secId)}`);
        heading?.scrollIntoView({ behavior: prefersReducedMotion() ? 'auto' : 'smooth', block: 'start' });
    }
    /** @this {BrumasGrimorioHubSheet} */
    static #onOpenJournal(event, target) {
        const entry = game.journal?.get(target.dataset.journalId);
        entry?.sheet?.render(true);
    }
    /** @this {BrumasGrimorioHubSheet} */
    static #onOpenAcervo(event, target) {
        const id = target.dataset.entryId;
        if (id) openAcervoPanel(id);
    }
    /** @this {BrumasGrimorioHubSheet} */
    static async #onCreateJournal() {
        const i18n = game.i18n;
        const entry = await foundry.documents.JournalEntry.create({
            name: i18n.localize('BRUMAS.Hub.newJournalName'),
            pages: [
                {
                    name: i18n.localize('BRUMAS.Hub.newJournalPage'),
                    type: 'text',
                    text: {
                        content: '',
                    },
                },
            ],
        });
        entry?.sheet?.render(true);
        this.render({
            force: false,
        });
    }
    /** @this {BrumasGrimorioHubSheet} */
    static #onOpenActorSheet() {
        resolveActiveActor(this._actor)?.sheet?.render(true);
    }
    /** @this {BrumasGrimorioHubSheet} */
    static #onFilterMissions(event, target) {
        this._missionFilter = target.dataset.status || 'all';
        this.render({
            force: false,
        });
    }
    /** @this {BrumasGrimorioHubSheet} */
    static async #onCreateMission() {
        if (!game.user?.isGM) return;
        await this.#promptMissionDialog(null);
    }
    /** @this {BrumasGrimorioHubSheet} */
    static async #onEditMission(event, target) {
        if (!game.user?.isGM) return;
        const all = game.settings.get(SYSTEM_ID, MISSIONS_SETTING) ?? [];
        const existing = all.find((m) => m.id === target.dataset.missionId) ?? null;
        if (!existing) return;
        await this.#promptMissionDialog(existing);
    }
    /** @this {BrumasGrimorioHubSheet} */
    static async #onToggleObjective(event, target) {
        if (!game.user?.isGM) return;
        const missionId = target.dataset.missionId;
        const index = Number(target.dataset.objectiveIndex);
        if (!missionId || !Number.isInteger(index)) return;
        const all = game.settings.get(SYSTEM_ID, MISSIONS_SETTING) ?? [];
        const next = toggleMissionObjective(all, missionId, index);
        await game.settings.set(SYSTEM_ID, MISSIONS_SETTING, next);
        // Awaited, so the row is marked on the DOM that stays on screen (the settings onChange may also re-render).
        await this.render({
            force: false,
        });
        this.#tickObjective(missionId, index);
    }
    /** @this {BrumasGrimorioHubSheet} */
    static async #onDeleteMission(event, target) {
        if (!game.user?.isGM) return;
        const missionId = target.dataset.missionId;
        if (!missionId) return;
        const all = game.settings.get(SYSTEM_ID, MISSIONS_SETTING) ?? [];
        await game.settings.set(SYSTEM_ID, MISSIONS_SETTING, deleteMission(all, missionId));
        this.render({
            force: false,
        });
    }
    /** @this {BrumasGrimorioHubSheet} */
    static #onFilterDossier(event, target) {
        this._dossierFilter = target.dataset.kind || 'all';
        this.render({ force: false });
    }
    /** @this {BrumasGrimorioHubSheet} */
    static async #onCreateDossier() {
        if (!game.user?.isGM) return;
        await this.#promptDossierDialog(null);
    }
    /** @this {BrumasGrimorioHubSheet} */
    static async #onEditDossier(event, target) {
        if (!game.user?.isGM) return;
        const all = game.settings.get(SYSTEM_ID, DOSSIER_SETTING) ?? [];
        const existing = all.find((d) => d.id === target.dataset.dossierId) ?? null;
        if (!existing) return;
        await this.#promptDossierDialog(existing);
    }
    /** @this {BrumasGrimorioHubSheet} */
    static async #onToggleDossierVisibility(event, target) {
        if (!game.user?.isGM) return;
        const id = target.dataset.dossierId;
        if (!id) return;
        const all = game.settings.get(SYSTEM_ID, DOSSIER_SETTING) ?? [];
        const existing = all.find((d) => d.id === id);
        if (!existing) return;
        const nextVis = existing.visibility === 'public' ? 'gmOnly' : 'public';
        await game.settings.set(
            SYSTEM_ID,
            DOSSIER_SETTING,
            upsertDossierEntry(all, { ...existing, visibility: nextVis })
        );
        this.render({ force: false });
    }
    /** @this {BrumasGrimorioHubSheet} */
    static async #onDeleteDossier(event, target) {
        if (!game.user?.isGM) return;
        const id = target.dataset.dossierId;
        if (!id) return;
        const all = game.settings.get(SYSTEM_ID, DOSSIER_SETTING) ?? [];
        await game.settings.set(SYSTEM_ID, DOSSIER_SETTING, deleteDossierEntry(all, id));
        this.render({ force: false });
    }
    /** @this {BrumasGrimorioHubSheet} */
    static #onOpenDossierActor(event, target) {
        const actor = game.actors?.get(target.dataset.actorId);
        actor?.sheet?.render(true);
    }
    /** @this {BrumasGrimorioHubSheet} */
    static async #onCreateWorldNpc() {
        if (!game.user?.isGM) return;
        const i18n = game.i18n;
        const content = `
          <div class="brumas-mission-form">
            <label class="brumas-field">
              <span class="brumas-label">${escapeHtml(i18n.localize('BRUMAS.Field.name'))}</span>
              <input type="text" name="name" required>
            </label>
            <div class="brumas-mission-form-row">
              <label class="brumas-field">
                <span class="brumas-label">${escapeHtml(i18n.localize('BRUMAS.Npc.type'))}</span>
                <input type="text" name="npcType" placeholder="Humanoide">
              </label>
              <label class="brumas-field">
                <span class="brumas-label">${escapeHtml(i18n.localize('BRUMAS.Dossier.Field.faction'))}</span>
                <input type="text" name="faction">
              </label>
            </div>
            <label class="brumas-field">
              <span class="brumas-label">${escapeHtml(i18n.localize('BRUMAS.Sheet.portraitUrlField'))}</span>
              <input type="text" name="img" placeholder="icons/svg/mystery-man.svg">
            </label>
            <label class="brumas-field">
              <span class="brumas-label">${escapeHtml(i18n.localize('BRUMAS.Missions.Field.visibility'))}</span>
              <select name="visibility">
                <option value="gmOnly">${escapeHtml(i18n.localize('BRUMAS.Missions.Visibility.gmOnly'))}</option>
                <option value="public">${escapeHtml(i18n.localize('BRUMAS.Missions.Visibility.public'))}</option>
              </select>
            </label>
            <label class="brumas-field">
              <span class="brumas-label">${escapeHtml(i18n.localize('BRUMAS.Missions.Field.summary'))}</span>
              <textarea name="summary" rows="3"></textarea>
            </label>
          </div>
        `;
        const data = await foundry.applications.api.DialogV2.wait({
            classes: ['brumas', 'brumas-dialog'],
            window: { title: i18n.localize('BRUMAS.Dossier.createNpcTitle') },
            position: { width: 460 },
            content,
            buttons: [
                {
                    action: 'create',
                    icon: 'fa-solid fa-user-plus',
                    label: i18n.localize('BRUMAS.Macro.create'),
                    default: true,
                    callback: (event, button) =>
                        new foundry.applications.ux.FormDataExtended(button.form).object,
                },
                {
                    action: 'cancel',
                    icon: 'fa-solid fa-xmark',
                    label: i18n.localize('BRUMAS.Missions.cancel'),
                    callback: () => null,
                },
            ],
            rejectClose: false,
        });
        if (!isFormResult(data) || !String(data.name ?? '').trim()) return;
        const img = String(data.img ?? '').trim() || 'icons/svg/mystery-man.svg';
        const created = await foundry.documents.Actor.create({
            name: String(data.name).trim(),
            type: 'npc',
            img,
            system: {
                npcType: String(data.npcType ?? '').trim(),
                description: String(data.summary ?? '').trim(),
            },
        });
        const all = game.settings.get(SYSTEM_ID, DOSSIER_SETTING) ?? [];
        await game.settings.set(
            SYSTEM_ID,
            DOSSIER_SETTING,
            upsertDossierEntry(all, {
                id: foundry.utils.randomID(),
                kind: 'npc',
                name: created.name,
                subtitle: String(data.npcType ?? '').trim(),
                faction: String(data.faction ?? '').trim(),
                img: created.img,
                visibility: data.visibility,
                summary: String(data.summary ?? '').trim(),
                linkedActorId: created.id,
            })
        );
        this.render({ force: false });
        created.sheet?.render(true);
    }
    async #promptDossierDialog(existing) {
        const i18n = game.i18n;
        const npcActors = (game.actors?.contents ?? []).filter((a) => a.type === 'npc');
        const actorOptions = [
            `<option value="">${escapeHtml(i18n.localize('BRUMAS.Attribute.none'))}</option>`,
            ...npcActors.map(
                (a) =>
                    `<option value="${escapeHtml(a.id)}"${existing?.linkedActorId === a.id ? ' selected' : ''}>${escapeHtml(a.name)}</option>`
            ),
        ].join('');
        const content = `
          <div class="brumas-mission-form">
            <label class="brumas-field">
              <span class="brumas-label">${escapeHtml(i18n.localize('BRUMAS.Field.name'))}</span>
              <input type="text" name="name" value="${escapeHtml(existing?.name ?? '')}" required>
            </label>
            <div class="brumas-mission-form-row">
              <label class="brumas-field">
                <span class="brumas-label">${escapeHtml(i18n.localize('BRUMAS.Field.kind'))}</span>
                <select name="kind">
                  ${DOSSIER_KINDS.map((k) => `<option value="${k}"${existing?.kind === k ? ' selected' : ''}>${escapeHtml(i18n.localize(`BRUMAS.Dossier.Kind.${k}`))}</option>`).join('')}
                </select>
              </label>
              <label class="brumas-field">
                <span class="brumas-label">${escapeHtml(i18n.localize('BRUMAS.Missions.Field.visibility'))}</span>
                <select name="visibility">
                  <option value="gmOnly"${existing?.visibility !== 'public' ? ' selected' : ''}>${escapeHtml(i18n.localize('BRUMAS.Missions.Visibility.gmOnly'))}</option>
                  <option value="public"${existing?.visibility === 'public' ? ' selected' : ''}>${escapeHtml(i18n.localize('BRUMAS.Missions.Visibility.public'))}</option>
                </select>
              </label>
            </div>
            <div class="brumas-mission-form-row">
              <label class="brumas-field">
                <span class="brumas-label">${escapeHtml(i18n.localize('BRUMAS.Dossier.Field.subtitle'))}</span>
                <input type="text" name="subtitle" value="${escapeHtml(existing?.subtitle ?? '')}">
              </label>
              <label class="brumas-field">
                <span class="brumas-label">${escapeHtml(i18n.localize('BRUMAS.Dossier.Field.faction'))}</span>
                <input type="text" name="faction" value="${escapeHtml(existing?.faction ?? '')}">
              </label>
            </div>
            <label class="brumas-field">
              <span class="brumas-label">${escapeHtml(i18n.localize('BRUMAS.Sheet.portraitUrlField'))}</span>
              <input type="text" name="img" value="${escapeHtml(existing?.img ?? '')}" placeholder="https://i.imgur.com/... ou caminho local">
            </label>
            <label class="brumas-field">
              <span class="brumas-label">${escapeHtml(i18n.localize('BRUMAS.Dossier.Field.linkedNpc'))}</span>
              <select name="linkedActorId">${actorOptions}</select>
            </label>
            <label class="brumas-field">
              <span class="brumas-label">${escapeHtml(i18n.localize('BRUMAS.Missions.Field.summary'))}</span>
              <textarea name="summary" rows="3">${escapeHtml(existing?.summary ?? '')}</textarea>
            </label>
          </div>
        `;
        const data = await foundry.applications.api.DialogV2.wait({
            classes: ['brumas', 'brumas-dialog'],
            window: {
                title: i18n.localize(
                    existing ? 'BRUMAS.Dossier.editTitle' : 'BRUMAS.Dossier.createTitle'
                ),
            },
            position: { width: 480 },
            content,
            buttons: [
                {
                    action: 'save',
                    icon: 'fa-solid fa-check',
                    label: i18n.localize('BRUMAS.Dossier.save'),
                    default: true,
                    callback: (event, button) =>
                        new foundry.applications.ux.FormDataExtended(button.form).object,
                },
                {
                    action: 'cancel',
                    icon: 'fa-solid fa-xmark',
                    label: i18n.localize('BRUMAS.Missions.cancel'),
                    callback: () => null,
                },
            ],
            rejectClose: false,
        });
        if (!isFormResult(data)) return;
        const all = game.settings.get(SYSTEM_ID, DOSSIER_SETTING) ?? [];
        await game.settings.set(
            SYSTEM_ID,
            DOSSIER_SETTING,
            upsertDossierEntry(all, {
                id: existing?.id ?? foundry.utils.randomID(),
                kind: data.kind,
                name: data.name,
                subtitle: data.subtitle,
                faction: data.faction,
                img: data.img,
                visibility: data.visibility,
                summary: data.summary,
                linkedActorId: data.linkedActorId,
            })
        );
        this.render({ force: false });
    }
    /** @this {BrumasGrimorioHubSheet} */
    static #onOpenCompendium(event, target) {
        const pack = game.packs?.get(target.dataset.collection);
        pack?.render(true);
    }
    /** @this {BrumasGrimorioHubSheet} */
    static async #onShopBuyPc() {
        const actor = resolveActiveActor(this._actor);
        if (!actor) return;
        try {
            await actor.buyPcWithXp();
            ui.notifications.info(game.i18n.localize('BRUMAS.Shop.boughtPc'));
            this.render({ force: false });
        } catch (err) {
            ui.notifications.error(err.message);
        }
    }
    /** @this {BrumasGrimorioHubSheet} */
    static async #onShopUpgradeTalent(event, target) {
        const actor = resolveActiveActor(this._actor);
        const key = target.dataset.talent;
        if (!actor || !key) return;
        try {
            await actor.upgradeTalentWithXp(key);
            ui.notifications.info(
                game.i18n.format('BRUMAS.Shop.upgradedTalent', {
                    talent: game.i18n.localize(`BRUMAS.Talent.${key}`),
                })
            );
            this.render({ force: false });
        } catch (err) {
            ui.notifications.error(err.message);
        }
    }
    /** @this {BrumasGrimorioHubSheet} */
    static async #onShopUpgradeKnowledge(event, target) {
        const actor = resolveActiveActor(this._actor);
        const itemId = target.dataset.itemId;
        if (!actor || !itemId) return;
        try {
            const item = actor.items.get(itemId);
            await actor.upgradeKnowledgeWithPc(itemId);
            ui.notifications.info(
                game.i18n.format('BRUMAS.Shop.upgradedKnowledge', {
                    knowledge: item?.name ?? '',
                })
            );
            this.render({ force: false });
        } catch (err) {
            ui.notifications.error(err.message);
        }
    }
    /** @this {BrumasGrimorioHubSheet} */
    static async #onShopGrantXp(event, target) {
        if (!game.user?.isGM) return;
        const actor = resolveActiveActor(this._actor);
        const key = target.dataset.xpKey;
        const amount = XP_AWARDS[key];
        if (!actor || !amount) return;
        try {
            await actor.applyGmManagement({ xpDelta: amount });
            ui.notifications.info(
                game.i18n.format('BRUMAS.Shop.grantedXp', {
                    actor: actor.name,
                    amount,
                })
            );
            this.render({ force: false });
        } catch (err) {
            ui.notifications.error(err.message);
        }
    }
    /** @this {BrumasGrimorioHubSheet} */
    static async #onConfigureWorldResource() {
        if (!game.user?.isGM) return;
        const updated = await promptWorldResourceConfig();
        if (updated) this.render({ force: false });
    }
    /** @this {BrumasGrimorioHubSheet} */
    static async #onHubDrawCard() {
        // Operator rule: the GM never draws an Extra Action Card (players claim their own pending draws only).
        if (game.user?.isGM) return;
        const actor = resolveActiveActor(this._actor);
        const talent = actor?.system?.pendingCardDraws?.[0];
        if (!actor || !talent) {
            ui.notifications.warn(game.i18n.localize('BRUMAS.Error.noPendingCardDraw'));
            return;
        }
        await promptEarnedCard(actor, talent);
        this.render({
            force: false,
        });
    }
    /** @this {BrumasGrimorioHubSheet} */
    static #onShowWelcome() {
        showWelcomeSplash({ remember: false });
    }
    /** @this {BrumasGrimorioHubSheet} */
    static async #onCreateLoreEntry() {
        if (!game.user?.isGM) return;
        const draft = await this.#promptLoreEntry();
        if (!draft) return;
        const folder = await ensureLoreFolder();
        const entry = await foundry.documents.JournalEntry.create(
            buildLoreEntryData({
                draft,
                folderId: folder.id,
                textPageName: game.i18n.localize('BRUMAS.Hub.newJournalPage'),
            })
        );
        entry?.sheet?.render(true);
        this.render({ force: false });
    }
    /** @this {BrumasGrimorioHubSheet} */
    static async #onToggleLoreVisibility(event, target) {
        if (!game.user?.isGM) return;
        const entry = game.journal?.get(target.dataset.journalId);
        if (!entry || !isLoreEntry(entry)) return;
        const next = nextVisibility(visibilityFromOwnership(entry.ownership?.default));
        // Only the default level changes, so per-user ownership on the entry is kept.
        await entry.update({ 'ownership.default': ownershipDefaultFor(next) });
    }
    /** @this {BrumasGrimorioHubSheet} */
    static async #onDeleteLoreEntry(event, target) {
        if (!game.user?.isGM) return;
        const entry = game.journal?.get(target.dataset.journalId);
        if (!entry || !isLoreEntry(entry)) return;
        const i18n = game.i18n;
        const confirmed = await foundry.applications.api.DialogV2.confirm({
            classes: ['brumas', 'brumas-dialog'],
            window: { title: i18n.localize('BRUMAS.Lore.deleteTitle') },
            content: `<p>${escapeHtml(i18n.format('BRUMAS.Lore.deleteConfirm', { name: entry.name }))}</p>`,
            yes: { label: i18n.localize('BRUMAS.Lore.delete'), icon: 'fa-solid fa-trash' },
            no: { label: i18n.localize('BRUMAS.Missions.cancel'), icon: 'fa-solid fa-xmark' },
            rejectClose: false,
        });
        if (confirmed !== true) return;
        await entry.delete();
    }
    /** @this {BrumasGrimorioHubSheet} */
    static async #onCreateAcervoEntry() {
        if (!game.user?.isGM) return;
        const i18n = game.i18n;
        const data = await foundry.applications.api.DialogV2.wait({
            classes: ['brumas', 'brumas-dialog'],
            window: { title: i18n.localize('BRUMAS.Acervo.create') },
            position: { width: 460 },
            content: `
              <div class="brumas-mission-form">
                <label class="brumas-field">
                  <span class="brumas-label">${escapeHtml(i18n.localize('BRUMAS.Field.name'))}</span>
                  <input type="text" name="name" maxlength="80" required>
                </label>
                <label class="brumas-field">
                  <span class="brumas-label">${escapeHtml(i18n.localize('BRUMAS.Missions.Field.visibility'))}</span>
                  <select name="visibility">
                    <option value="gmOnly" selected>${escapeHtml(i18n.localize('BRUMAS.Missions.Visibility.gmOnly'))}</option>
                    <option value="public">${escapeHtml(i18n.localize('BRUMAS.Missions.Visibility.public'))}</option>
                  </select>
                </label>
              </div>
            `,
            buttons: [
                {
                    action: 'create',
                    icon: 'fa-solid fa-box-archive',
                    label: i18n.localize('BRUMAS.Macro.create'),
                    default: true,
                    callback: (event, button) =>
                        new foundry.applications.ux.FormDataExtended(button.form).object,
                },
                {
                    action: 'cancel',
                    type: 'button',
                    icon: 'fa-solid fa-xmark',
                    label: i18n.localize('BRUMAS.Missions.cancel'),
                    callback: () => false,
                },
            ],
            rejectClose: false,
        });
        if (!data || typeof data !== 'object') return;
        const parsed = normalizeLoreDraft(data);
        if (!parsed.ok) {
            ui.notifications.warn(
                i18n.localize(parsed.error === 'name' ? 'BRUMAS.Acervo.nameRequired' : 'BRUMAS.Lore.invalidImage')
            );
            return;
        }
        const next = upsertAcervoEntry(game.settings.get(SYSTEM_ID, ACERVO_SETTING) ?? [], {
            name: parsed.draft.name,
            visibility: parsed.draft.visibility,
        });
        await game.settings.set(SYSTEM_ID, ACERVO_SETTING, next);
        // O onChange do setting atualiza o hub; o painel abre já em edição para o Mestre preencher o conteúdo.
        openAcervoPanel(next[0].id, { edit: true });
    }
    /** @this {BrumasGrimorioHubSheet} */
    static async #onDeleteAcervoEntry(event, target) {
        if (!game.user?.isGM) return;
        const entryId = target.dataset.entryId;
        if (!entryId) return;
        const raw = game.settings.get(SYSTEM_ID, ACERVO_SETTING);
        const list = Array.isArray(raw) ? raw : [];
        const entry = list.find((item) => item?.id === entryId);
        if (!entry) return;
        const i18n = game.i18n;
        const confirmed = await foundry.applications.api.DialogV2.confirm({
            classes: ['brumas', 'brumas-dialog'],
            window: { title: i18n.localize('BRUMAS.Acervo.deleteTitle') },
            content: `<p>${escapeHtml(i18n.format('BRUMAS.Acervo.deleteConfirm', { name: entry.name }))}</p>`,
            yes: { label: i18n.localize('BRUMAS.Acervo.delete'), icon: 'fa-solid fa-trash' },
            no: { label: i18n.localize('BRUMAS.Acervo.cancel'), icon: 'fa-solid fa-xmark' },
            rejectClose: false,
        });
        if (!confirmed) return;
        await game.settings.set(SYSTEM_ID, ACERVO_SETTING, deleteAcervoEntry(list, entryId));
    }
    /** @this {BrumasGrimorioHubSheet} */
    static async #onEditDifficultyLevels() {
        if (!game.user?.isGM) return;
        await this.#promptDifficultyEditor();
    }
    /** Lore entry dialog (GM). Resolves to the normalized draft, or null when cancelled or invalid. */
    async #promptLoreEntry() {
        const i18n = game.i18n;
        const content = `
          <div class="brumas-mission-form">
            <label class="brumas-field">
              <span class="brumas-label">${escapeHtml(i18n.localize('BRUMAS.Field.name'))}</span>
              <input type="text" name="name" maxlength="80" required>
            </label>
            <label class="brumas-field">
              <span class="brumas-label">${escapeHtml(i18n.localize('BRUMAS.Lore.imageField'))}</span>
              <input type="text" name="image" placeholder="https://... ou systems/...">
            </label>
            <label class="brumas-field">
              <span class="brumas-label">${escapeHtml(i18n.localize('BRUMAS.Missions.Field.visibility'))}</span>
              <select name="visibility">
                <option value="gmOnly" selected>${escapeHtml(i18n.localize('BRUMAS.Missions.Visibility.gmOnly'))}</option>
                <option value="public">${escapeHtml(i18n.localize('BRUMAS.Missions.Visibility.public'))}</option>
              </select>
            </label>
          </div>
        `;
        const data = await foundry.applications.api.DialogV2.wait({
            classes: ['brumas', 'brumas-dialog'],
            window: { title: i18n.localize('BRUMAS.Lore.create') },
            position: { width: 460 },
            content,
            buttons: [
                {
                    action: 'create',
                    icon: 'fa-solid fa-scroll',
                    label: i18n.localize('BRUMAS.Macro.create'),
                    default: true,
                    callback: (event, button) =>
                        new foundry.applications.ux.FormDataExtended(button.form).object,
                },
                {
                    action: 'cancel',
                    type: 'button',
                    icon: 'fa-solid fa-xmark',
                    label: i18n.localize('BRUMAS.Missions.cancel'),
                    // `false`, not null: a null callback result falls back to the button's action name (truthy).
                    callback: () => false,
                },
            ],
            rejectClose: false,
        });
        if (!data || typeof data !== 'object') return null;
        const parsed = normalizeLoreDraft(data);
        if (!parsed.ok) {
            ui.notifications.warn(
                i18n.localize(
                    parsed.error === 'name' ? 'BRUMAS.Lore.nameRequired' : 'BRUMAS.Lore.invalidImage'
                )
            );
            return null;
        }
        return parsed.draft;
    }
    /** GM: edits the nine level names and descriptions. Empty fields fall back to the built-in text. */
    async #promptDifficultyEditor() {
        const i18n = game.i18n;
        const stored = game.settings.get(SYSTEM_ID, DIFFICULTY_SETTING) ?? {};
        const custom = normalizeCustomLevels(stored);
        const rows = DIFFICULTY_LEVELS.map((level) => {
            const defaultName = i18n.localize(`BRUMAS.Difficulty.Level.${level.key}.name`);
            const defaultDescription = i18n.localize(
                `BRUMAS.Difficulty.Level.${level.key}.description`
            );
            return `
              <div class="brumas-diff-edit-row">
                <h3 class="brumas-diff-edit-title">${level.value}. ${escapeHtml(defaultName)}</h3>
                <label class="brumas-field">
                  <span class="brumas-label">${escapeHtml(i18n.localize('BRUMAS.Field.name'))}</span>
                  <input type="text" name="${level.value}.name" maxlength="40"
                         value="${escapeHtml(custom[level.value].name)}" placeholder="${escapeHtml(defaultName)}">
                </label>
                <label class="brumas-field">
                  <span class="brumas-label">${escapeHtml(i18n.localize('BRUMAS.Difficulty.fieldDescription'))}</span>
                  <input type="text" name="${level.value}.description" maxlength="160"
                         value="${escapeHtml(custom[level.value].description)}" placeholder="${escapeHtml(defaultDescription)}">
                </label>
              </div>
            `;
        }).join('');
        const content = `
          <p class="brumas-diff-edit-hint">${escapeHtml(i18n.localize('BRUMAS.Difficulty.editHint'))}</p>
          <div class="brumas-diff-edit-list">${rows}</div>
        `;
        const result = await foundry.applications.api.DialogV2.wait({
            classes: ['brumas', 'brumas-dialog', 'brumas-diff-editor'],
            window: { title: i18n.localize('BRUMAS.Difficulty.editTitle') },
            position: { width: 560 },
            content,
            buttons: [
                {
                    action: 'save',
                    icon: 'fa-solid fa-check',
                    label: i18n.localize('BRUMAS.Missions.save'),
                    default: true,
                    callback: (event, button) => ({
                        mode: 'save',
                        values: foundry.utils.expandObject(
                            new foundry.applications.ux.FormDataExtended(button.form).object
                        ),
                    }),
                },
                {
                    action: 'restore',
                    icon: 'fa-solid fa-rotate-left',
                    label: i18n.localize('BRUMAS.Difficulty.restore'),
                    callback: () => ({ mode: 'restore' }),
                },
                {
                    action: 'cancel',
                    type: 'button',
                    icon: 'fa-solid fa-xmark',
                    label: i18n.localize('BRUMAS.Missions.cancel'),
                    callback: () => false,
                },
            ],
            rejectClose: false,
        });
        if (!result || typeof result !== 'object') return;
        if (result.mode === 'restore') {
            const confirmed = await foundry.applications.api.DialogV2.confirm({
                classes: ['brumas', 'brumas-dialog'],
                window: { title: i18n.localize('BRUMAS.Difficulty.restore') },
                content: `<p>${escapeHtml(i18n.localize('BRUMAS.Difficulty.restoreConfirm'))}</p>`,
                yes: { label: i18n.localize('BRUMAS.Difficulty.restore'), icon: 'fa-solid fa-rotate-left' },
                no: { label: i18n.localize('BRUMAS.Missions.cancel'), icon: 'fa-solid fa-xmark' },
                rejectClose: false,
            });
            if (confirmed === true) await game.settings.set(SYSTEM_ID, DIFFICULTY_SETTING, {});
            return;
        }
        if (result.mode === 'save') {
            await game.settings.set(
                SYSTEM_ID,
                DIFFICULTY_SETTING,
                normalizeCustomLevels(result.values)
            );
        }
    }
    /**
     * Calculator inputs. Changes update the result card and the table highlight in place: the hub is not
     * re-rendered, so the input keeps its focus while the user types. Out-of-range typing is ignored and
     * clamped only on `change`.
     */
    #bindDifficulty() {
        const root = this.element?.querySelector('[data-hub-difficulty]');
        if (!root) return;
        const levelSelect = root.querySelector('#brumas-diff-level');
        const diceInput = root.querySelector('#brumas-diff-dice');
        levelSelect?.addEventListener('change', (ev) => {
            const value = Number(ev.currentTarget.value);
            if (!DIFFICULTY_LEVELS.some((level) => level.value === value)) return;
            this._difficulty.level = value;
            this.#updateDifficultyView();
        });
        diceInput?.addEventListener('input', (ev) => {
            const value = Math.trunc(Number(ev.currentTarget.value));
            if (!Number.isFinite(value) || value < 1 || value > DIFFICULTY_MAX_DICE) return;
            this._difficulty.dice = value;
            this.#updateDifficultyView();
        });
        diceInput?.addEventListener('change', (ev) => {
            // Number('') is 0, so an empty field must be read as "no value" and fall back to the last valid one.
            const raw = String(ev.currentTarget.value ?? '').trim();
            const typed = raw === '' ? Number.NaN : Math.trunc(Number(raw));
            const value = Number.isFinite(typed)
                ? Math.min(Math.max(typed, 1), DIFFICULTY_MAX_DICE)
                : this._difficulty.dice;
            this._difficulty.dice = value;
            ev.currentTarget.value = String(value);
            this.#updateDifficultyView();
        });
    }
    /** Writes the result card and moves the table highlight from `_difficulty`, without re-rendering. */
    #updateDifficultyView() {
        const root = this.element?.querySelector('[data-hub-difficulty]');
        if (!root) return;
        const { level, dice } = this._difficulty;
        const odds = oddsView(describeOdds({ dice, difficulty: level }), level);
        const setText = (selector, text, { fade = false } = {}) => {
            const el = root.querySelector(selector);
            if (!el) return;
            const changed = el.textContent !== text;
            el.textContent = text;
            if (fade && changed) restartMotionClass(el, 'brumas-diff-fade');
        };
        setText('[data-diff-percent]', odds.percentLabel, { fade: true });
        setText('[data-diff-band]', odds.bandLabel);
        setText('[data-diff-needs]', odds.needsLabel);
        let newlySelected = null;
        for (const cell of root.querySelectorAll('[data-diff-cell]')) {
            const wasSelected = cell.classList.contains('brumas-diff-cell--selected');
            const selected = Number(cell.dataset.level) === level && Number(cell.dataset.dice) === dice;
            cell.classList.toggle('brumas-diff-cell--selected', selected);
            if (selected) cell.setAttribute('aria-current', 'true');
            else cell.removeAttribute('aria-current');
            if (selected && !wasSelected) newlySelected = cell;
        }
        // Pulse only when the selection really moved: `change` after `input` with the same value must not replay it.
        if (newlySelected) {
            for (const cell of root.querySelectorAll('.brumas-diff-cell--pulse')) cell.classList.remove('brumas-diff-cell--pulse');
            restartMotionClass(newlySelected, 'brumas-diff-cell--pulse');
        }
        for (const row of root.querySelectorAll('[data-diff-row]')) {
            row.classList.toggle('brumas-diff-row--selected', Number(row.dataset.diffRow) === level);
        }
    }
    async #promptMissionDialog(existing) {
        const i18n = game.i18n;
        const objectivesText = (existing?.objectives ?? []).map((o) => o.text).join('\n');
        const content = `
          <div class="brumas-mission-form">
            <label class="brumas-field">
              <span class="brumas-label">${escapeHtml(i18n.localize('BRUMAS.Missions.Field.title'))}</span>
              <input type="text" name="title" value="${escapeHtml(existing?.title ?? '')}" required>
            </label>
            <div class="brumas-mission-form-row">
              <label class="brumas-field">
                <span class="brumas-label">${escapeHtml(i18n.localize('BRUMAS.Missions.Field.status'))}</span>
                <select name="status">
                  ${MISSION_STATUSES.map((st) => `<option value="${st}"${existing?.status === st ? ' selected' : ''}>${escapeHtml(i18n.localize(`BRUMAS.Missions.Status.${st}`))}</option>`).join('')}
                </select>
              </label>
              <label class="brumas-field">
                <span class="brumas-label">${escapeHtml(i18n.localize('BRUMAS.Missions.Field.visibility'))}</span>
                <select name="visibility">
                  <option value="public"${existing?.visibility !== 'gmOnly' ? ' selected' : ''}>${escapeHtml(i18n.localize('BRUMAS.Missions.Visibility.public'))}</option>
                  <option value="gmOnly"${existing?.visibility === 'gmOnly' ? ' selected' : ''}>${escapeHtml(i18n.localize('BRUMAS.Missions.Visibility.gmOnly'))}</option>
                </select>
              </label>
            </div>
            <label class="brumas-field">
              <span class="brumas-label">${escapeHtml(i18n.localize('BRUMAS.Missions.Field.reward'))}</span>
              <input type="text" name="reward" value="${escapeHtml(existing?.reward ?? '')}">
            </label>
            <label class="brumas-field">
              <span class="brumas-label">${escapeHtml(i18n.localize('BRUMAS.Missions.Field.summary'))}</span>
              <textarea name="summary" rows="3">${escapeHtml(existing?.summary ?? '')}</textarea>
            </label>
            <label class="brumas-field">
              <span class="brumas-label">${escapeHtml(i18n.localize('BRUMAS.Missions.Field.objectives'))}</span>
              <textarea name="objectives" rows="4" placeholder="Um objetivo por linha">${escapeHtml(objectivesText)}</textarea>
            </label>
          </div>
        `;
        const data = await foundry.applications.api.DialogV2.wait({
            classes: ['brumas', 'brumas-dialog'],
            window: {
                title: i18n.localize(
                    existing ? 'BRUMAS.Missions.editTitle' : 'BRUMAS.Missions.createTitle'
                ),
            },
            position: {
                width: 480,
            },
            content,
            buttons: [
                {
                    action: 'save',
                    icon: 'fa-solid fa-check',
                    label: i18n.localize('BRUMAS.Missions.save'),
                    default: true,
                    callback: (event, button) =>
                        new foundry.applications.ux.FormDataExtended(button.form).object,
                },
                {
                    action: 'cancel',
                    icon: 'fa-solid fa-xmark',
                    label: i18n.localize('BRUMAS.Missions.cancel'),
                    callback: () => null,
                },
            ],
            rejectClose: false,
        });
        if (!isFormResult(data)) return;
        const lines = String(data.objectives ?? '')
            .split(/\r?\n/)
            .map((line) => line.trim())
            .filter(Boolean);
        const prevDone = new Map(
            (existing?.objectives ?? []).map((o) => [o.text, Boolean(o.done)])
        );
        const draft = {
            id: existing?.id ?? foundry.utils.randomID(),
            title: data.title,
            status: data.status,
            visibility: data.visibility,
            reward: data.reward,
            summary: data.summary,
            objectives: lines.map((text) => ({
                text,
                done: prevDone.get(text) ?? false,
            })),
        };
        const all = game.settings.get(SYSTEM_ID, MISSIONS_SETTING) ?? [];
        await game.settings.set(SYSTEM_ID, MISSIONS_SETTING, upsertMission(all, draft));
        this.render({
            force: false,
        });
    }
}
/** Re-render the open hub (called when a world setting it shows changes, on every client). */
export function refreshOpenGrimorioHub() {
    if (hubInstance?.rendered) {
        hubInstance.render({
            force: false,
        });
    }
}
/** Open or toggle the fullscreen Grimório Hub singleton (bound to key `J`). */
export async function toggleGrimorioHub({ tab, actor, forceOpen = false } = {}) {
    if (hubInstance?.rendered && !forceOpen) {
        await hubInstance.close();
        return hubInstance;
    }
    if (!hubInstance) {
        hubInstance = new BrumasGrimorioHubSheet({
            tab,
            actor,
        });
    } else {
        if (tab) hubInstance._activeTab = tab;
        if (actor) hubInstance._actor = actor;
    }
    await hubInstance.render({
        force: true,
    });
    return hubInstance;
}
