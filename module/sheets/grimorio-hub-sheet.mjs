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
    toggleMissionObjective,
    upsertDossierEntry,
    upsertMission,
} from '../rules/index.mjs';
import {
    getDeckStatus,
    getExtraActionDeck,
    recallWorldDeck,
    shuffleWorldDeck,
} from '../cards/extra-deck.mjs';
import { promptEarnedCard } from '../fx/tabletop-fx.mjs';
import { escapeHtml } from '../catalog/build.mjs';
import { getWorldResourceConfig, promptWorldResourceConfig } from './world-resource-dialog.mjs';
const { ApplicationV2, HandlebarsApplicationMixin } = foundry.applications.api;
const MISSIONS_SETTING = 'missions';
const DOSSIER_SETTING = 'dossier';
let hubInstance = null;

function resolveActiveActor(explicitActor = null) {
    if (explicitActor?.type === 'character') return explicitActor;
    if (game.user?.character?.type === 'character') return game.user.character;
    const controlled = canvas?.tokens?.controlled?.[0]?.actor;
    if (controlled?.type === 'character' && controlled.isOwner) return controlled;
    return game.actors?.find((a) => a.type === 'character' && a.isOwner) ?? null;
}
export class BrumasGrimorioHubSheet extends HandlebarsApplicationMixin(ApplicationV2) {
    constructor(options = {}) {
        super(options);
        this._activeTab = options.tab || 'rules';
        this._activeChapter = options.chapter || CODEX_CHAPTERS[0].id;
        this._query = '';
        this._missionFilter = 'all';
        this._dossierFilter = 'all';
        this._actor = options.actor ?? null;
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
            createJournal: BrumasGrimorioHubSheet.#onCreateJournal,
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
            hubShuffleDeck: BrumasGrimorioHubSheet.#onHubShuffleDeck,
            hubRecallDeck: BrumasGrimorioHubSheet.#onHubRecallDeck,
            hubOpenDeck: BrumasGrimorioHubSheet.#onHubOpenDeck,
        },
    };
    static PARTS = {
        hub: {
            template: 'systems/brumas-rpg/templates/app/grimorio-hub.hbs',
            scrollable: ['.brumas-hub-main'],
        },
    };
    /** @override */
    async _prepareContext() {
        const i18n = game.i18n;
        const isGM = Boolean(game.user?.isGM);
        const actor = resolveActiveActor(this._actor);
        const activeTab = ['rules', 'diary', 'missions', 'dossier', 'shop', 'vault'].includes(
            this._activeTab
        )
            ? this._activeTab
            : 'rules';
        // 1. Rules Codex (complete compiled Brumas RPG manual)
        const chapters = filterCodexChapters(this._query);
        const selectedIndex = Math.max(
            0,
            chapters.findIndex((c) => c.id === this._activeChapter)
        );
        const selectedChapter = chapters[selectedIndex] ?? chapters[0] ?? null;
        const chapterGroups = groupCodexByPart(chapters, selectedChapter?.id ?? null);
        const prevChapter = selectedIndex > 0 ? chapters[selectedIndex - 1] : null;
        const nextChapter =
            selectedIndex >= 0 && selectedIndex < chapters.length - 1
                ? chapters[selectedIndex + 1]
                : null;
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
        // 4. Vault compendiums + live unified 25-card shuffled Deck
        const packs = (game.packs?.contents ?? [])
            .filter((p) => p.metadata?.packageName === SYSTEM_ID)
            .map((p) => ({
                collection: p.collection,
                label: p.metadata.label,
                type: p.metadata.type,
                count: p.index?.size ?? 0,
            }));
        const deck = getDeckStatus();
        const pendingDraws = actor?.system?.pendingCardDraws ?? [];
        const canDrawPending = !isGM && pendingDraws.length > 0;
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
        const tabs = [
            {
                key: 'rules',
                icon: 'fa-book-open',
                label: 'BRUMAS.Hub.Tab.rules',
                active: activeTab === 'rules',
            },
            {
                key: 'diary',
                icon: 'fa-feather-pointed',
                label: 'BRUMAS.Hub.Tab.diary',
                active: activeTab === 'diary',
                badge: journals.length || null,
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
                badge: canDrawPending
                    ? `+${pendingDraws.length}`
                    : `${deck.available}/${deck.total}`,
            },
        ];
        return {
            isGM,
            actor,
            actorNotes: actor?.system?.notes ?? '',
            tabs,
            activeTab,
            isRules: activeTab === 'rules',
            isDiary: activeTab === 'diary',
            isMissions: activeTab === 'missions',
            isDossier: activeTab === 'dossier',
            isShop: activeTab === 'shop',
            isVault: activeTab === 'vault',
            query: this._query,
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
            prevChapter,
            nextChapter,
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
            packs,
            deck,
            canDrawPending,
            pendingCount: pendingDraws.length,
        };
    }
    /** @override */
    _onRender(context, options) {
        super._onRender?.(context, options);
        const search = this.element?.querySelector('[data-hub-search]');
        if (search) {
            search.addEventListener('input', (ev) => {
                this._query = ev.currentTarget.value ?? '';
                this.render({
                    force: false,
                });
            });
        }
        if (!this._escHandler) {
            this._escHandler = (ev) => {
                if (ev.key === 'Escape' && this.rendered) {
                    ev.preventDefault();
                    this.close();
                }
            };
            window.addEventListener('keydown', this._escHandler);
        }
    }
    /** @override */
    async _onClose(options) {
        if (this._escHandler) {
            window.removeEventListener('keydown', this._escHandler);
            this._escHandler = null;
        }
        return super._onClose?.(options);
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
        if (!['rules', 'diary', 'missions', 'dossier', 'shop', 'vault'].includes(next)) return;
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
        this.render({
            force: false,
        });
        requestAnimationFrame(() => {
            const reader = this.element?.querySelector('.brumas-hub-reader');
            if (reader) reader.scrollTop = 0;
        });
    }
    /** @this {BrumasGrimorioHubSheet} */
    static #onJumpCodexSection(event, target) {
        const secId = target.dataset.sectionId;
        if (!secId || !this.element) return;
        const heading = this.element.querySelector(`#${CSS.escape(secId)}`);
        heading?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
    /** @this {BrumasGrimorioHubSheet} */
    static #onOpenJournal(event, target) {
        const entry = game.journal?.get(target.dataset.journalId);
        entry?.sheet?.render(true);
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
        this.render({
            force: false,
        });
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
        if (!data || !String(data.name ?? '').trim()) return;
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
        if (!data) return;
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
    static async #onHubShuffleDeck() {
        await shuffleWorldDeck();
        this.render({
            force: false,
        });
    }
    /** @this {BrumasGrimorioHubSheet} */
    static async #onHubRecallDeck() {
        await recallWorldDeck();
        this.render({
            force: false,
        });
    }
    /** @this {BrumasGrimorioHubSheet} */
    static #onHubOpenDeck() {
        getExtraActionDeck()?.sheet?.render(true);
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
        if (!data) return;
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
