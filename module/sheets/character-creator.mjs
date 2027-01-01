/**
 * 6-step Character Creation Modal (ApplicationV2) for Brumas RPG.
 * Opens automatically when a character sheet has `system.created === false` or via `game.brumas.macros.createCharacter()`.
 */
import { ADVANTAGES_CATALOG } from '../catalog/advantages.mjs';
import { DISADVANTAGES_CATALOG } from '../catalog/disadvantages.mjs';
import { KNOWLEDGE_CATALOG } from '../catalog/knowledge.mjs';
import { buildKnowledgeItem, buildPeculiarityItem } from '../catalog/build.mjs';
import {
    ATTRIBUTE_ORDER,
    CREATION_ATTRIBUTE_MAX,
    CREATION_ATTRIBUTE_POINTS,
    CREATION_PROGRESS,
    CREATION_STEPS,
    CREATION_TALENT_MAX,
    CREATION_TALENT_POINTS,
    KNOWLEDGE_LEVEL_MAX,
    KNOWLEDGE_LEVEL_MIN,
    PECULIARITY_CREATION_MAX,
    TALENT_KEYS,
    TALENT_LEVEL_MIN,
    buildCreationActorUpdate,
    createInitialCreationDraft,
    highestUnlockedStep,
    validateAttributesStep,
    validateConceptStep,
    validateKnowledgeStep,
    validatePeculiaritiesStep,
    validateTalentsStep,
} from '../rules/index.mjs';
import { promptPortraitUrl } from './portrait-url.mjs';

const { ApplicationV2, HandlebarsApplicationMixin } = foundry.applications.api;

const activeCreators = new Map();

function normalizeSearch(value) {
    return String(value ?? '')
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .trim();
}

export class BrumasCharacterCreatorSheet extends HandlebarsApplicationMixin(ApplicationV2) {
    #actor;
    #draft;
    #stepIndex = 0;
    #knowledgeQuery = '';
    #knowledgeDetailIndex = 0;
    #peculiarityTab = 'advantage';
    #peculiarityQuery = '';
    #peculiarityDetailKey = 'adv:0';

    static DEFAULT_OPTIONS = {
        classes: ['brumas', 'brumas-dialog', 'brumas-creator-app'],
        position: { width: 820, height: 680 },
        window: { resizable: true },
        actions: {
            goStep: BrumasCharacterCreatorSheet.#onGoStep,
            prevStep: BrumasCharacterCreatorSheet.#onPrevStep,
            nextStep: BrumasCharacterCreatorSheet.#onNextStep,
            confirmCreate: BrumasCharacterCreatorSheet.#onConfirmCreate,
            pickImage: BrumasCharacterCreatorSheet.#onPickImage,
            setPortraitUrl: BrumasCharacterCreatorSheet.#onSetPortraitUrl,
            openCompendium: BrumasCharacterCreatorSheet.#onOpenCompendium,
            adjustAttribute: BrumasCharacterCreatorSheet.#onAdjustAttribute,
            adjustTalent: BrumasCharacterCreatorSheet.#onAdjustTalent,
            selectKnowledge: BrumasCharacterCreatorSheet.#onSelectKnowledge,
            addKnowledge: BrumasCharacterCreatorSheet.#onAddKnowledge,
            adjustKnowledgeLevel: BrumasCharacterCreatorSheet.#onAdjustKnowledgeLevel,
            removeKnowledge: BrumasCharacterCreatorSheet.#onRemoveKnowledge,
            switchPeculiarityTab: BrumasCharacterCreatorSheet.#onSwitchPeculiarityTab,
            selectPeculiarity: BrumasCharacterCreatorSheet.#onSelectPeculiarity,
            togglePeculiarity: BrumasCharacterCreatorSheet.#onTogglePeculiarity,
        },
    };

    static PARTS = {
        form: {
            template: 'systems/brumas-rpg/templates/dialog/character-creator.hbs',
            scrollable: [
                '.brumas-creator-library-list',
                '.brumas-creator-selected-list',
                '.brumas-creator-summary',
            ],
        },
    };

    constructor(actor, options = {}) {
        super(options);
        this.#actor = actor;
        this.#draft = createInitialCreationDraft({
            name: actor.name ?? '',
            img: actor.img ?? '',
            concept: actor.system?.concept ?? '',
        });
    }

    get title() {
        return game.i18n.localize('BRUMAS.Creator.title');
    }

    /** @override */
    async _prepareContext() {
        const i18n = game.i18n;
        const config = CONFIG.BRUMAS;
        const stepKey = CREATION_STEPS[this.#stepIndex];
        const unlocked = highestUnlockedStep(this.#draft);

        const conceptState = validateConceptStep(this.#draft);
        const attrState = validateAttributesStep(this.#draft.attributes);
        const talentState = validateTalentsStep(this.#draft.talents);
        const knowledgeState = validateKnowledgeStep({
            md: this.#draft.attributes.md,
            selected: this.#draft.knowledge,
        });
        const pecState = validatePeculiaritiesStep({
            advantages: this.#draft.advantages,
            disadvantages: this.#draft.disadvantages,
        });

        const stepValidMap = {
            concept: conceptState.valid,
            attributes: attrState.valid,
            talents: talentState.valid,
            knowledge: knowledgeState.valid,
            peculiarities: pecState.valid,
            confirm: unlocked === 5,
        };

        const steps = CREATION_STEPS.map((key, index) => ({
            key,
            index,
            number: index + 1,
            label: i18n.localize(`BRUMAS.Creator.step.${key}`),
            active: index === this.#stepIndex,
            completed: index < this.#stepIndex && stepValidMap[key],
            locked: index > unlocked,
        }));

        const attributes = ATTRIBUTE_ORDER.map((key) => {
            const value = this.#draft.attributes[key] ?? 0;
            return {
                key,
                abbr: i18n.localize(config.attributes[key].abbr),
                label: i18n.localize(config.attributes[key].label),
                value,
                canDecrease: value > 0,
                canIncrease: value < CREATION_ATTRIBUTE_MAX && attrState.remaining > 0,
            };
        });

        const talents = TALENT_KEYS.map((key) => {
            const level = this.#draft.talents[key] ?? TALENT_LEVEL_MIN;
            return {
                key,
                label: i18n.localize(config.talents[key].label),
                img: config.icons.talents[key],
                level,
                pips: Array.from({ length: CREATION_TALENT_MAX }, (_, idx) => ({
                    filled: idx < level,
                })),
                canDecrease: level > TALENT_LEVEL_MIN,
                canIncrease: level < CREATION_TALENT_MAX && talentState.remaining > 0,
            };
        });

        const kQuery = normalizeSearch(this.#knowledgeQuery);
        const selectedKnowledgeMap = new Map(
            this.#draft.knowledge.map((entry, idx) => [entry.catalogIndex, { ...entry, idx }])
        );
        const knowledgeCatalog = KNOWLEDGE_CATALOG.map((entry, catalogIndex) => ({
            catalogIndex,
            name: entry.name,
            attribute: entry.attribute,
            attributeAbbr: entry.attribute ? i18n.localize(config.attributes[entry.attribute].abbr) : '-',
            nt: entry.nt,
            nf: entry.nf,
            ns: entry.ns,
            description: entry.description,
            selected: selectedKnowledgeMap.has(catalogIndex),
            activeDetail: catalogIndex === this.#knowledgeDetailIndex,
            canAdd: !selectedKnowledgeMap.has(catalogIndex) && knowledgeState.remaining >= 1,
        })).filter((item) => !kQuery || normalizeSearch(item.name).includes(kQuery));

        const knowledgeDetail = KNOWLEDGE_CATALOG[this.#knowledgeDetailIndex] ?? KNOWLEDGE_CATALOG[0] ?? null;

        const selectedKnowledge = this.#draft.knowledge.map((entry, index) => {
            const cat = KNOWLEDGE_CATALOG[entry.catalogIndex];
            return {
                index,
                catalogIndex: entry.catalogIndex,
                name: cat?.name ?? entry.name,
                level: entry.level,
                rankLabel: i18n.localize(`BRUMAS.Knowledge.rank.${entry.level}`),
                canDecrease: entry.level > KNOWLEDGE_LEVEL_MIN,
                canIncrease: entry.level < KNOWLEDGE_LEVEL_MAX && knowledgeState.remaining >= 1,
            };
        });

        const pQuery = normalizeSearch(this.#peculiarityQuery);
        const isAdvTab = this.#peculiarityTab === 'advantage';
        const advSet = new Set(this.#draft.advantages.map((e) => e.catalogIndex));
        const disSet = new Set(this.#draft.disadvantages.map((e) => e.catalogIndex));
        const activeCatalog = isAdvTab ? ADVANTAGES_CATALOG : DISADVANTAGES_CATALOG;
        const activeSet = isAdvTab ? advSet : disSet;
        const activeCount = isAdvTab ? pecState.advCount : pecState.disCount;

        const peculiarityCatalog = activeCatalog
            .map((entry, catalogIndex) => {
                const itemKey = `${isAdvTab ? 'adv' : 'dis'}:${catalogIndex}`;
                const selected = activeSet.has(catalogIndex);
                return {
                    itemKey,
                    catalogIndex,
                    name: entry.name,
                    cost: entry.cost,
                    attributeAbbr: entry.attribute
                        ? i18n.localize(config.attributes[entry.attribute].abbr)
                        : '-',
                    description: entry.description,
                    selected,
                    activeDetail: itemKey === this.#peculiarityDetailKey,
                    disabled: !selected && activeCount >= PECULIARITY_CREATION_MAX,
                };
            })
            .filter((item) => !pQuery || normalizeSearch(item.name).includes(pQuery));

        const [detailPrefix, detailIdxStr] = this.#peculiarityDetailKey.split(':');
        const detailEntry =
            (detailPrefix === 'dis' ? DISADVANTAGES_CATALOG : ADVANTAGES_CATALOG)[
                Number(detailIdxStr)
            ] ?? null;

        return {
            steps,
            stepKey,
            progress: CREATION_PROGRESS[stepKey],
            isConcept: stepKey === 'concept',
            isAttributes: stepKey === 'attributes',
            isTalents: stepKey === 'talents',
            isKnowledge: stepKey === 'knowledge',
            isPeculiarities: stepKey === 'peculiarities',
            isConfirm: stepKey === 'confirm',
            canPrev: this.#stepIndex > 0,
            canNext: this.#stepIndex < CREATION_STEPS.length - 1 && stepValidMap[stepKey],
            canConfirm: this.#stepIndex === CREATION_STEPS.length - 1 && unlocked === 5,
            draft: this.#draft,
            conceptValid: conceptState.valid,
            attributes,
            attrSpent: attrState.spent,
            attrTotal: CREATION_ATTRIBUTE_POINTS,
            attrRemaining: attrState.remaining,
            derived: attrState.derived,
            talents,
            talentTotal: talentState.total,
            talentMaxTotal: CREATION_TALENT_POINTS,
            talentFreeSpent: talentState.freeSpent,
            talentFreeTotal: talentState.freeTotal,
            knowledgeQuery: this.#knowledgeQuery,
            knowledgeCatalog,
            knowledgeDetail,
            selectedKnowledge,
            pcRemaining: knowledgeState.remaining,
            pcBudget: knowledgeState.budget,
            peculiarityQuery: this.#peculiarityQuery,
            isAdvTab,
            peculiarityTotalInTab: activeCatalog.length,
            peculiarityCatalog,
            peculiarityDetail: detailEntry,
            selectedAdvantages: this.#draft.advantages,
            selectedDisadvantages: this.#draft.disadvantages,
            advCount: pecState.advCount,
            disCount: pecState.disCount,
            pecMaxPerKind: PECULIARITY_CREATION_MAX,
            advPp: pecState.advantageTotal,
            disPp: pecState.disadvantageTotal,
            pecCompensated: pecState.compensated,
        };
    }

    /** @override */
    _onRender(context, options) {
        super._onRender(context, options);
        const root = this.element;
        if (!root) return;

        root.querySelector('input[name="creatorName"]')?.addEventListener('input', (event) => {
            this.#draft.name = event.currentTarget.value;
            const nextBtn = root.querySelector('[data-action="nextStep"]');
            if (nextBtn) nextBtn.disabled = !validateConceptStep(this.#draft).valid;
        });

        root.querySelector('textarea[name="creatorConcept"]')?.addEventListener('input', (event) => {
            this.#draft.concept = event.currentTarget.value;
        });

        root.querySelector('input[name="knowledgeSearch"]')?.addEventListener('input', (event) => {
            this.#knowledgeQuery = event.currentTarget.value;
            this.render({ force: false });
        });

        root.querySelector('input[name="peculiaritySearch"]')?.addEventListener('input', (event) => {
            this.#peculiarityQuery = event.currentTarget.value;
            this.render({ force: false });
        });
    }

    /** @override */
    async _onClose(options) {
        activeCreators.delete(this.#actor.id);
        return super._onClose(options);
    }

    static #onGoStep(event, target) {
        const index = Number(target.dataset.index);
        if (!Number.isInteger(index)) return;
        const unlocked = highestUnlockedStep(this.#draft);
        if (index < 0 || index > unlocked) return;
        this.#stepIndex = index;
        this.render();
    }

    static #onPrevStep() {
        if (this.#stepIndex <= 0) return;
        this.#stepIndex -= 1;
        this.render();
    }

    static #onNextStep() {
        const unlocked = highestUnlockedStep(this.#draft);
        if (this.#stepIndex >= CREATION_STEPS.length - 1) return;
        if (this.#stepIndex + 1 > unlocked) return;
        this.#stepIndex += 1;
        this.render();
    }

    static #onPickImage() {
        const FilePickerClass = foundry.applications.apps.FilePicker.implementation;
        new FilePickerClass({
            type: 'image',
            current: this.#draft.img,
            callback: (path) => {
                this.#draft.img = path;
                this.render();
            },
        }).render(true);
    }

    static async #onSetPortraitUrl() {
        const url = await promptPortraitUrl(this.#draft.img);
        if (!url) return;
        this.#draft.img = url;
        this.render();
    }

    static #onOpenCompendium() {
        game.brumas?.hub?.toggle?.();
    }

    static #onAdjustAttribute(event, target) {
        const key = target.dataset.attribute;
        const delta = Number(target.dataset.delta);
        if (!ATTRIBUTE_ORDER.includes(key) || !Number.isInteger(delta)) return;
        const current = this.#draft.attributes[key] ?? 0;
        const state = validateAttributesStep(this.#draft.attributes);
        const next = current + delta;
        if (next < 0 || next > CREATION_ATTRIBUTE_MAX) return;
        if (delta > 0 && state.remaining <= 0) return;
        this.#draft.attributes[key] = next;

        const kState = validateKnowledgeStep({
            md: this.#draft.attributes.md,
            selected: this.#draft.knowledge,
        });
        while (!kState.valid && this.#draft.knowledge.length > 0) {
            this.#draft.knowledge.pop();
            const recheck = validateKnowledgeStep({
                md: this.#draft.attributes.md,
                selected: this.#draft.knowledge,
            });
            if (recheck.valid) break;
        }
        this.render();
    }

    static #onAdjustTalent(event, target) {
        const key = target.dataset.talent;
        const delta = Number(target.dataset.delta);
        if (!TALENT_KEYS.includes(key) || !Number.isInteger(delta)) return;
        const current = this.#draft.talents[key] ?? TALENT_LEVEL_MIN;
        const state = validateTalentsStep(this.#draft.talents);
        const next = current + delta;
        if (next < TALENT_LEVEL_MIN || next > CREATION_TALENT_MAX) return;
        if (delta > 0 && state.remaining <= 0) return;
        this.#draft.talents[key] = next;
        this.render();
    }

    static #onSelectKnowledge(event, target) {
        const idx = Number(target.dataset.catalogIndex);
        if (!Number.isInteger(idx) || !KNOWLEDGE_CATALOG[idx]) return;
        this.#knowledgeDetailIndex = idx;
        this.render();
    }

    static #onAddKnowledge(event, target) {
        const idx = Number(target.dataset.catalogIndex);
        const entry = KNOWLEDGE_CATALOG[idx];
        if (!entry) return;
        if (this.#draft.knowledge.some((k) => k.catalogIndex === idx)) return;
        const state = validateKnowledgeStep({
            md: this.#draft.attributes.md,
            selected: this.#draft.knowledge,
        });
        if (state.remaining < 1) return;
        this.#draft.knowledge.push({ catalogIndex: idx, name: entry.name, level: 1 });
        this.render();
    }

    static #onAdjustKnowledgeLevel(event, target) {
        const index = Number(target.dataset.index);
        const delta = Number(target.dataset.delta);
        const entry = this.#draft.knowledge[index];
        if (!entry || !Number.isInteger(delta)) return;
        const next = entry.level + delta;
        if (next < KNOWLEDGE_LEVEL_MIN || next > KNOWLEDGE_LEVEL_MAX) return;
        const state = validateKnowledgeStep({
            md: this.#draft.attributes.md,
            selected: this.#draft.knowledge,
        });
        if (delta > 0 && state.remaining < 1) return;
        entry.level = next;
        this.render();
    }

    static #onRemoveKnowledge(event, target) {
        const index = Number(target.dataset.index);
        if (!Number.isInteger(index) || !this.#draft.knowledge[index]) return;
        this.#draft.knowledge.splice(index, 1);
        this.render();
    }

    static #onSwitchPeculiarityTab(event, target) {
        const tab = target.dataset.tab === 'disadvantage' ? 'disadvantage' : 'advantage';
        this.#peculiarityTab = tab;
        this.#peculiarityDetailKey = `${tab === 'disadvantage' ? 'dis' : 'adv'}:0`;
        this.render();
    }

    static #onSelectPeculiarity(event, target) {
        const key = String(target.dataset.itemKey ?? '');
        if (!key) return;
        this.#peculiarityDetailKey = key;
        this.render();
    }

    static #onTogglePeculiarity(event, target) {
        const key = String(target.dataset.itemKey ?? '');
        const [prefix, idxText] = key.split(':');
        const catalogIndex = Number(idxText);
        const isAdv = prefix === 'adv';
        const catalog = isAdv ? ADVANTAGES_CATALOG : DISADVANTAGES_CATALOG;
        const entry = catalog[catalogIndex];
        if (!entry) return;
        const list = isAdv ? this.#draft.advantages : this.#draft.disadvantages;
        const existingIdx = list.findIndex((item) => item.catalogIndex === catalogIndex);
        if (existingIdx !== -1) {
            list.splice(existingIdx, 1);
        } else {
            if (list.length >= PECULIARITY_CREATION_MAX) return;
            list.push({ catalogIndex, name: entry.name, cost: entry.cost });
        }
        this.render();
    }

    static async #onConfirmCreate() {
        try {
            const payload = buildCreationActorUpdate(this.#draft);
            await this.#actor.update(payload.actorUpdate);

            const talentUpdates = [];
            for (const key of TALENT_KEYS) {
                const item = this.#actor.getTalentItem?.(key);
                if (item) {
                    talentUpdates.push({ _id: item.id, 'system.level': payload.talents[key] });
                }
            }
            if (talentUpdates.length > 0) {
                await this.#actor.updateEmbeddedDocuments('Item', talentUpdates);
            }

            const itemsToCreate = [
                ...this.#draft.knowledge.map((entry) =>
                    buildKnowledgeItem(KNOWLEDGE_CATALOG[entry.catalogIndex], {
                        level: entry.level,
                    })
                ),
                ...this.#draft.advantages.map((entry) =>
                    buildPeculiarityItem(ADVANTAGES_CATALOG[entry.catalogIndex])
                ),
                ...this.#draft.disadvantages.map((entry) =>
                    buildPeculiarityItem(DISADVANTAGES_CATALOG[entry.catalogIndex])
                ),
            ];
            if (itemsToCreate.length > 0) {
                await this.#actor.createEmbeddedDocuments('Item', itemsToCreate);
            }

            await this.close();
            this.#actor.sheet?.render({ force: true, bypassCreation: true });
        } catch (err) {
            ui.notifications.error(err.message);
            console.error(err);
        }
    }
}

export function openCharacterCreator(actor) {
    if (!actor || actor.type !== 'character') return null;
    const existing = activeCreators.get(actor.id);
    if (existing) {
        existing.render({ force: true });
        return existing;
    }
    const app = new BrumasCharacterCreatorSheet(actor);
    activeCreators.set(actor.id, app);
    app.render({ force: true });
    return app;
}
