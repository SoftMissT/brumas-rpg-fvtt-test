/**
 * Character sheet (ApplicationV2) for Brumas RPG.
 * Talents are embedded Items (one card per key) and every Item can be dropped onto the sheet.
 * Includes Vitality Condition, Destiny Coin Events, Extra Action Cards hand, XP Evolution,
 * Knowledge (PC upgrades), Peculiarities (balance), Equipment (attack / Armor Resistance / wear / repair),
 * Powers (attack) and Notes.
 */
import { promptConflict } from '../rolls/conflict-dialog.mjs';
import { manageCharacter } from '../macros.mjs';
import { openCollectionPopup } from './collection-popup.mjs';
import { openItemDetail } from './item-detail.mjs';
import { promptPortraitUrl } from './portrait-url.mjs';
import {
    ATTRIBUTE_ORDER,
    CARD_HAND_MAX,
    COIN_CAP,
    EQUIPMENT_CATEGORY_ORDER,
    POWER_KIND_ORDER,
    TALENT_KEYS,
    TALENT_LEVEL_MAX,
    TALENT_LEVEL_MIN,
    canBuyPc,
    canUpgradeKnowledge,
    canUpgradeTalent,
    groupByOrder,
    groupSkillsByTags,
    peculiarityBalance,
    resourceBar,
    talentCreationWarnings,
    talentDropStatus,
} from '../rules/index.mjs';

const { HandlebarsApplicationMixin } = foundry.applications.api;
const { ActorSheetV2 } = foundry.applications.sheets;

export class BrumasActorSheet extends HandlebarsApplicationMixin(ActorSheetV2) {
    static DEFAULT_OPTIONS = {
        classes: ['brumas', 'sheet', 'actor', 'character'],
        position: { width: 1240, height: 820 },
        window: { resizable: true },
        form: { submitOnChange: true },
        actions: {
            setPortraitUrl: BrumasActorSheet.#onSetPortraitUrl,
            switchSheetTab: BrumasActorSheet.#onSwitchSheetTab,
            openCollection: BrumasActorSheet.#onOpenCollection,
            openGmPanel: BrumasActorSheet.#onOpenGmPanel,
            viewItem: BrumasActorSheet.#onViewItem,
            viewTalent: BrumasActorSheet.#onViewTalent,
            rollTalent: BrumasActorSheet.#onRollTalent,
            upgradeTalent: BrumasActorSheet.#onUpgradeTalent,
            adjustTalent: BrumasActorSheet.#onAdjustTalent,
            createTalent: BrumasActorSheet.#onCreateTalent,
            buyPc: BrumasActorSheet.#onBuyPc,
            triggerCoinEvent: BrumasActorSheet.#onTriggerCoinEvent,
            drawCard: BrumasActorSheet.#onDrawCard,
            playCard: BrumasActorSheet.#onPlayCard,
            discardCard: BrumasActorSheet.#onDiscardCard,
            rollArmor: BrumasActorSheet.#onRollArmor,
            wearArmor: BrumasActorSheet.#onWearArmor,
            repairArmor: BrumasActorSheet.#onRepairArmor,
            rollAttack: BrumasActorSheet.#onRollAttack,
            upgradeKnowledge: BrumasActorSheet.#onUpgradeKnowledge,
            createItem: BrumasActorSheet.#onCreateItem,
            editItem: BrumasActorSheet.#onEditItem,
            deleteItem: BrumasActorSheet.#onDeleteItem,
        },
    };

    static PARTS = {
        sheet: {
            template: 'systems/brumas-rpg/templates/actor/character-sheet.hbs',
            scrollable: [''],
        },
    };

    /** @override */
    async _prepareContext(options) {
        const context = await super._prepareContext(options);
        const actor = this.document;
        const system = actor.system;
        const config = CONFIG.BRUMAS;
        const i18n = game.i18n;
        const itemsOf = (type) => actor.items.filter((item) => item.type === type);

        // Soft creation warnings (never validation errors): attributes, Talents, Peculiarity balance.
        const warnings = (system.creationWarnings ?? []).map((warning) =>
            warning.code === 'aboveCreationMax'
                ? i18n.format('BRUMAS.Warning.aboveCreationMax', {
                      attribute: i18n.localize(config.attributes[warning.attribute].label),
                      value: warning.value,
                  })
                : i18n.format('BRUMAS.Warning.creationTotal', { total: warning.total })
        );

        const talents = TALENT_KEYS.map((key) => {
            const item = actor.getTalentItem(key);
            const level = item?.system.level ?? TALENT_LEVEL_MIN;
            const upgrade = item
                ? canUpgradeTalent({ currentLevel: level, xp: system.xp })
                : { allowed: false, cost: null };
            return {
                key,
                label: config.talents[key].label,
                name: item?.name || i18n.localize(config.talents[key].label),
                hasItem: Boolean(item),
                itemId: item?.id ?? '',
                img: item?.img || config.icons.talents[key],
                level,
                pips: Array.from({ length: TALENT_LEVEL_MAX }, (_, index) => ({
                    filled: index < level,
                })),
                diceLabel: i18n.format('BRUMAS.Talent.diceCount', { count: level }),
                canUpgrade: upgrade.allowed,
                upgradeCost: upgrade.cost,
                upgradeLabel:
                    upgrade.cost !== null
                        ? i18n.format('BRUMAS.Xp.upgradeTalent', { cost: upgrade.cost })
                        : '',
                canIncrease: Boolean(item) && level < TALENT_LEVEL_MAX,
                canDecrease: Boolean(item) && level > TALENT_LEVEL_MIN,
                increaseLabel: i18n.format('BRUMAS.Talent.increase', {
                    talent: i18n.localize(config.talents[key].label),
                }),
                decreaseLabel: i18n.format('BRUMAS.Talent.decrease', {
                    talent: i18n.localize(config.talents[key].label),
                }),
                skillsToggle: i18n.format('BRUMAS.Talent.skillsToggle', {
                    count: Object.values(config.skills).filter((skill) => skill.talent === key)
                        .length,
                }),
                rollLabel: i18n.format('BRUMAS.Roll.rollTalent', {
                    talent: i18n.localize(config.talents[key].label),
                }),
                // Skills grouped by linked attribute tags (COR, MD, ESP...), following the system tables.
                skillGroups: groupSkillsByTags(config.skills, key).map((group) => ({
                    key: group.key,
                    label: group.tags
                        .map((tag) => i18n.localize(config.attributes[tag].abbr))
                        .join(` ${i18n.localize('BRUMAS.Attribute.or')} `),
                    skills: group.skills.map((skill) => ({ key: skill.key, label: skill.label })),
                })),
            };
        });

        for (const warning of talentCreationWarnings({
            levels: Object.fromEntries(talents.map((entry) => [entry.key, entry.level])),
        })) {
            if (warning.code === 'aboveCreationMax') {
                warnings.push(
                    i18n.format('BRUMAS.Warning.talentAboveCreationMax', {
                        talent: i18n.localize(config.talents[warning.talent].label),
                        value: warning.value,
                    })
                );
            } else {
                warnings.push(
                    i18n.format('BRUMAS.Warning.talentCreationTotal', { total: warning.total })
                );
            }
        }

        // Peculiarities: two system categories (Vantagens / Desvantagens), ordered by attribute.
        // Advantages must be offset by Disadvantages of equal total (p.18).
        const attributeRank = (key) => {
            const index = ATTRIBUTE_ORDER.indexOf(key);
            return index === -1 ? ATTRIBUTE_ORDER.length : index;
        };
        const byName = (left, right) => left.item.name.localeCompare(right.item.name, i18n.lang);
        const byAttributeThenName = (left, right) =>
            attributeRank(left.item.system.attribute) -
                attributeRank(right.item.system.attribute) || byName(left, right);

        const peculiarityItems = itemsOf('peculiarity');
        const balance = peculiarityBalance({
            advantageCosts: peculiarityItems
                .filter((item) => item.system.kind === 'advantage')
                .map((item) => item.system.cost),
            disadvantageCosts: peculiarityItems
                .filter((item) => item.system.kind === 'disadvantage')
                .map((item) => item.system.cost),
        });
        if (balance.difference !== 0) {
            warnings.push(
                i18n.format('BRUMAS.Warning.peculiarityBalance', {
                    advantages: balance.advantageTotal,
                    disadvantages: balance.disadvantageTotal,
                    difference: Math.abs(balance.difference),
                })
            );
        }

        const peculiarities = peculiarityItems
            .map((item) => ({
                item,
                kindLabel: `BRUMAS.Peculiarity.kind.${item.system.kind}`,
                isAdvantage: item.system.kind === 'advantage',
                attributeLabel: item.system.attribute
                    ? config.attributes[item.system.attribute].label
                    : '',
            }))
            .sort(byAttributeThenName);
        const peculiarityGroups = ['advantage', 'disadvantage']
            .map((kind) => {
                const entries = peculiarities.filter((entry) => entry.item.system.kind === kind);
                return {
                    key: kind,
                    label: `BRUMAS.Peculiarity.kind.${kind}`,
                    tone: kind === 'advantage' ? 'adv' : 'dis',
                    items: entries,
                    count: entries.length,
                    totalCost: entries.reduce(
                        (sum, entry) => sum + (entry.item.system.cost ?? 0),
                        0
                    ),
                };
            })
            .filter((group) => group.count > 0);

        const condition = system.vitalityCondition;
        const pcPurchase = canBuyPc({ xp: system.xp });
        const pcValue = system.resources.pc.value;
        const pcMax = Math.max(system.resources.pc.base ?? 0, pcValue, 1);

        // Game-style HUD bars for the three resources.
        const bar = (key, icon, value, max) => {
            const { percent, state } = resourceBar(value, max);
            return { key, icon, value, max, percent, state };
        };
        const buyPcLabel = i18n.format('BRUMAS.Xp.buyPcCost', { cost: pcPurchase.cost });
        const resourceBars = [
            {
                ...bar('pv', 'fa-heart', system.resources.pv.value, system.resources.pv.max),
                label: 'BRUMAS.Resource.pv.label',
                abbr: 'BRUMAS.Resource.pv.abbr',
                path: 'system.resources.pv.value',
                valueText: `${system.resources.pv.value} / ${system.resources.pv.max}`,
                ariaValue: Math.max(
                    0,
                    Math.min(system.resources.pv.max, system.resources.pv.value)
                ),
                inputMin: '',
                inputId: 'brumas-pv-value',
            },
            {
                ...bar('pb', 'fa-bolt', system.resources.pb.value, system.resources.pb.max),
                label: 'BRUMAS.Resource.pb.label',
                abbr: 'BRUMAS.Resource.pb.abbr',
                path: 'system.resources.pb.value',
                valueText: `${system.resources.pb.value} / ${system.resources.pb.max}`,
                ariaValue: Math.max(0, system.resources.pb.value),
                inputMin: '0',
                inputId: 'brumas-pb-value',
            },
            {
                ...bar('pc', 'fa-book-open', pcValue, pcMax),
                label: 'BRUMAS.Resource.pc.label',
                abbr: 'BRUMAS.Resource.pc.abbr',
                path: 'system.resources.pc.value',
                valueText: `${pcValue} / ${pcMax}`,
                ariaValue: Math.max(0, pcValue),
                inputMin: '0',
                inputId: 'brumas-pc-value',
                footer: i18n.format('BRUMAS.Resource.pcBase', { base: system.resources.pc.base }),
                canBuy: pcPurchase.allowed,
                buyPcLabel,
            },
        ];

        const cards = (system.cards ?? []).map((id, index) => {
            const card = config.extraActionCards[id];
            return {
                index,
                id,
                name: card ? card.label : id,
                effect: card ? card.effect : '',
                talentKey: card?.talent ?? '',
                talentLabel: card ? config.talents[card.talent].label : '',
                talentIcon: card ? config.icons.talents[card.talent] : '',
                backImg: card ? (config.cardBacks?.[card.talent] ?? config.cardBacks?.combat) : '',
            };
        });
        const freshCardIndex = this._freshCardIndex ?? null;
        this._freshCardIndex = null;
        const cardSlots = Array.from({ length: CARD_HAND_MAX }, (_, index) => {
            const entry = cards[index];
            return entry ? { ...entry, flip: index === freshCardIndex } : null;
        });

        const knowledge = itemsOf('knowledge')
            .map((item) => {
                const upgrade = canUpgradeKnowledge({
                    currentLevel: item.system.level,
                    pc: pcValue,
                });
                return {
                    item,
                    levelLabel: `BRUMAS.Knowledge.Rank.${item.system.level}`,
                    bonusDiceLabel: i18n.format('BRUMAS.Knowledge.bonusDice', {
                        dice: item.system.dice,
                    }),
                    attributeLabel: item.system.attribute
                        ? config.attributes[item.system.attribute].label
                        : '',
                    canUpgrade: upgrade.allowed,
                    upgradeLabel: i18n.format('BRUMAS.Xp.upgradeKnowledge', {
                        cost: upgrade.cost ?? 0,
                    }),
                };
            })
            .sort(byName);
        const knowledgeGroups = groupByOrder(
            knowledge,
            (entry) => entry.item.system.attribute || 'none',
            [...ATTRIBUTE_ORDER, 'none']
        ).map((group) => ({
            ...group,
            label:
                group.key === 'none'
                    ? 'BRUMAS.Knowledge.noAttribute'
                    : config.attributes[group.key].label,
            count: group.items.length,
        }));

        const equipment = itemsOf('equipment')
            .map((item) => ({
                item,
                categoryLabel: `BRUMAS.Equipment.Category.${item.system.category}`,
                isWeapon: item.system.category === 'weapon',
                isArmor: item.system.category === 'armor',
                isShield: item.system.category === 'shield',
                isTool: item.system.category === 'tool',
                isConsumableOrItem:
                    item.system.category === 'consumable' || item.system.category === 'item',
                canWear: item.system.category === 'armor' && item.system.durability > 0,
                canRepair:
                    item.system.category === 'armor' &&
                    item.system.maxDurability > 0 &&
                    item.system.durability < item.system.maxDurability,
                showQuantity: item.system.quantity > 1,
                attackLabel: i18n.localize('BRUMAS.Item.rollAttack'),
            }))
            .sort(byName);
        const equipmentGroups = groupByOrder(
            equipment,
            (entry) => entry.item.system.category,
            EQUIPMENT_CATEGORY_ORDER
        ).map((group) => ({
            ...group,
            label: `BRUMAS.Equipment.CategoryPlural.${group.key}`,
            count: group.items.length,
        }));

        const powers = itemsOf('power')
            .map((item) => ({
                item,
                kindLabel: `BRUMAS.Power.Kind.${item.system.kind}`,
                talentLabel: config.talents[item.system.talent]?.label ?? '',
                levelLabel: `BRUMAS.Knowledge.Rank.${Math.max(1, item.system.knowledgeLevel)}`,
                attackLabel: i18n.localize('BRUMAS.Item.rollAttack'),
            }))
            .sort(byName);
        const powerGroups = groupByOrder(
            powers,
            (entry) => entry.item.system.kind,
            POWER_KIND_ORDER
        ).map((group) => ({
            ...group,
            label: config.powerKinds[group.key]?.label ?? `BRUMAS.Power.Kind.${group.key}`,
            count: group.items.length,
        }));

        const coinPips = (held) =>
            Array.from({ length: COIN_CAP }, (_, index) => ({ filled: index < held }));
        const isGM = Boolean(game.user?.isGM);
        const editMode = Boolean(system.editMode);
        const isActive = system.active !== false;
        const canEditFields = editMode;
        const canEditResources = isGM || editMode;
        const canPlay = isGM || isActive;
        // Cards in hand are secret from the GM and other players: only the owning player sees the face.
        const canRevealCards = !isGM && Boolean(actor.isOwner);
        const pendingDraws = (system.pendingCardDraws ?? []).map((key, index) => ({
            index,
            key,
            label: config.talents[key]?.label ?? key,
            img: actor.getTalentItem(key)?.img || config.icons.talents[key],
        }));
        const activeTab = ['talents', 'combat', 'traits', 'cards', 'notes'].includes(
            this._activeTab
        )
            ? this._activeTab
            : 'talents';
        const sheetTabs = [
            {
                key: 'talents',
                label: 'BRUMAS.Tab.talents',
                icon: 'fa-dice-d20',
                badge: null,
                active: activeTab === 'talents',
            },
            {
                key: 'combat',
                label: 'BRUMAS.Tab.combat',
                icon: 'fa-shield-halved',
                badge: equipment.length + powers.length || null,
                active: activeTab === 'combat',
            },
            {
                key: 'traits',
                label: 'BRUMAS.Tab.traits',
                icon: 'fa-book-open',
                badge: knowledge.length + peculiarities.length || null,
                active: activeTab === 'traits',
            },
            {
                key: 'cards',
                label: 'BRUMAS.Tab.cards',
                icon: 'fa-layer-group',
                badge: pendingDraws.length > 0 ? `+${pendingDraws.length}` : `${cards.length}/${CARD_HAND_MAX}`,
                alert: pendingDraws.length > 0,
                active: activeTab === 'cards',
            },
            {
                key: 'notes',
                label: 'BRUMAS.Tab.notes',
                icon: 'fa-feather-pointed',
                badge: warnings.length > 0 ? `!${warnings.length}` : null,
                active: activeTab === 'notes',
            },
        ];
        const vaultLaunchers = [
            {
                key: 'knowledge',
                label: 'BRUMAS.Section.knowledge',
                icon: 'fa-book-open',
                count: knowledge.length,
            },
            {
                key: 'peculiarity',
                label: 'BRUMAS.Section.peculiarities',
                icon: 'fa-scale-balanced',
                count: peculiarities.length,
            },
            {
                key: 'equipment',
                label: 'BRUMAS.Section.equipment',
                icon: 'fa-shield-halved',
                count: equipment.length,
            },
            {
                key: 'power',
                label: 'BRUMAS.Section.powers',
                icon: 'fa-wand-sparkles',
                count: powers.length,
            },
        ];

        return Object.assign(context, {
            actor,
            system,
            isGM,
            editMode,
            isActive,
            canEditFields,
            canEditResources,
            canPlay,
            canRevealCards,
            canManageTalents: isGM && editMode,
            canCreateTalent: isGM,
            canTriggerChaos: isGM && system.coins.chaos >= COIN_CAP,
            canTriggerInspiration: canPlay && system.coins.inspiration >= COIN_CAP,
            pendingDraws,
            hasPendingDraws: pendingDraws.length > 0 && cards.length < CARD_HAND_MAX,
            canManualDrawCard: isGM && cards.length < CARD_HAND_MAX,
            activeTab,
            isTabTalents: activeTab === 'talents',
            isTabCombat: activeTab === 'combat',
            isTabTraits: activeTab === 'traits',
            isTabCards: activeTab === 'cards',
            isTabNotes: activeTab === 'notes',
            sheetTabs,
            vaultLaunchers,
            warnings,
            conditionKey: condition.key,
            conditionLabel: config.npcVitalityConditions[condition.key].label,
            conditionDnModifier: condition.dnModifier,
            incapacitated: condition.incapacitated,
            coinCap: COIN_CAP,
            chaosPips: coinPips(system.coins.chaos),
            inspirationPips: coinPips(system.coins.inspiration),
            resourceBars,
            canBuyPc: pcPurchase.allowed,
            pcXpCost: pcPurchase.cost,
            buyPcLabel,
            attributes: Object.entries(config.attributes).map(([key, attribute]) => ({
                key,
                label: attribute.label,
                abbr: attribute.abbr,
                value: system.attributes[key].value,
                path: `system.attributes.${key}.value`,
            })),
            talents,
            cards,
            cardSlots,
            canDrawCard: cards.length < CARD_HAND_MAX,
            cardHandMax: CARD_HAND_MAX,
            knowledge,
            knowledgeGroups,
            peculiarities,
            peculiarityGroups,
            peculiarityBalance: balance,
            hasPeculiarities: peculiarityItems.length > 0,
            balanceBalanced: balance.difference === 0,
            balanceLabel: i18n.format('BRUMAS.Peculiarity.balanceSummary', {
                advantages: balance.advantageTotal,
                disadvantages: balance.disadvantageTotal,
                difference: Math.abs(balance.difference),
            }),
            equipment,
            equipmentGroups,
            powers,
            powerGroups,
            icons: config.icons.items,
        });
    }

    /* -------------------------------------------- */
    /*  Drag & drop                                 */
    /* -------------------------------------------- */

    /** @override ApplicationV2: highlight the sheet while something is dragged over it. */
    _onDragOver(event) {
        this.element?.classList.add('brumas-drop-active');
        super._onDragOver?.(event);
    }

    /** @override */
    async _onDrop(event) {
        this.element?.classList.remove('brumas-drop-active');
        return super._onDrop(event);
    }

    /**
     * Accept any Item dropped onto the sheet. Talents are unique per key (one Item each);
     * other types are created on the actor by the default flow. Items of this actor are sorted.
     * @override
     */
    async _onDropItem(event, item) {
        if (!this.isEditable || !this.actor.isOwner) return null;

        if (item.parent?.uuid === this.actor.uuid) return super._onDropItem(event, item);

        if (item.type === 'talent') {
            if (game.user && !game.user.isGM) {
                ui.notifications.warn(game.i18n.localize('BRUMAS.Error.gmOnlyTalent'));
                return null;
            }
            const key = item.system?.key;
            const existingKeys = this.actor.items
                .filter((embedded) => embedded.type === 'talent')
                .map((embedded) => embedded.system.key);
            const status = talentDropStatus({ key, existingKeys });
            if (status === 'unknown') {
                ui.notifications.warn(
                    game.i18n.format('BRUMAS.Drop.unknownTalent', { key: String(key) })
                );
                return null;
            }
            if (status === 'duplicate') {
                ui.notifications.warn(
                    game.i18n.format('BRUMAS.Drop.duplicateTalent', {
                        talent: game.i18n.localize(`BRUMAS.Talent.${key}`),
                    })
                );
                return null;
            }
            const data = item.toObject();
            delete data._id;
            delete data._key;
            delete data.folder;
            const [created] = await this.actor.createEmbeddedDocuments('Item', [data]);
            ui.notifications.info(game.i18n.format('BRUMAS.Drop.added', { item: created.name }));
            return created;
        }

        const created = await super._onDropItem(event, item);
        const added = Array.isArray(created) ? created[0] : created;
        if (added?.id)
            ui.notifications.info(game.i18n.format('BRUMAS.Drop.added', { item: added.name }));
        return created;
    }

    /** @override */
    async _onRender(context, options) {
        await super._onRender(context, options);
        const element = this.element;
        if (!element) return;
        // DragDrop does not expose dragleave callbacks on ActorSheetV2: clear the highlight here.
        element.ondragleave = (event) => {
            if (!event.relatedTarget || !element.contains(event.relatedTarget)) {
                element.classList.remove('brumas-drop-active');
            }
        };
        element.ondragend = () => element.classList.remove('brumas-drop-active');
        const portrait = element.querySelector(".brumas-portrait[data-action='editImage']");
        if (portrait) {
            portrait.tabIndex = 0;
            portrait.setAttribute('role', 'button');
            portrait.addEventListener('keydown', (event) => {
                if (event.key !== 'Enter' && event.key !== ' ') return;
                event.preventDefault();
                portrait.click();
            });
        }
    }

    #itemFrom(target) {
        const id = target.closest('[data-item-id]')?.dataset.itemId;
        return id ? this.document.items.get(id) : undefined;
    }

    /** @this {BrumasActorSheet} */
    static async #onSetPortraitUrl() {
        try {
            await promptPortraitUrl(this.document);
        } catch (err) {
            ui.notifications.error(err.message);
            console.error(err);
        }
    }

    /** @this {BrumasActorSheet} */
    static #onSwitchSheetTab(event, target) {
        const next = target.dataset.tab;
        if (!['talents', 'combat', 'traits', 'cards', 'notes'].includes(next)) return;
        this._activeTab = next;
        const root = this.element;
        if (!root) return;
        for (const btn of root.querySelectorAll('.brumas-sheet-tab')) {
            const active = btn.dataset.tab === next;
            btn.classList.toggle('brumas-sheet-tab--active', active);
            btn.setAttribute('aria-selected', active ? 'true' : 'false');
        }
        for (const panel of root.querySelectorAll('.brumas-tab-pane')) {
            const active = panel.dataset.tabPane === next;
            panel.hidden = !active;
            if (active) {
                panel.classList.remove('brumas-tab-pane--enter');
                void panel.offsetWidth;
                panel.classList.add('brumas-tab-pane--enter');
            }
        }
    }

    /** @this {BrumasActorSheet} */
    static async #onOpenCollection(event, target) {
        try {
            await openCollectionPopup(this.document, target.dataset.section || 'knowledge');
        } catch (err) {
            ui.notifications.error(err.message);
            console.error(err);
        }
    }

    /** @this {BrumasActorSheet} */
    static async #onOpenGmPanel() {
        try {
            await manageCharacter(this.document);
        } catch (err) {
            ui.notifications.error(err.message);
            console.error(err);
        }
    }

    /** @this {BrumasActorSheet} */
    static async #onViewItem(event, target) {
        const item = this.#itemFrom(target);
        if (!item) return;
        try {
            await openItemDetail(item);
        } catch (err) {
            ui.notifications.error(err.message);
            console.error(err);
        }
    }

    /** @this {BrumasActorSheet} */
    static async #onViewTalent(event, target) {
        const item = this.document.getTalentItem(target.dataset.talent);
        if (!item) return;
        try {
            await openItemDetail(item);
        } catch (err) {
            ui.notifications.error(err.message);
            console.error(err);
        }
    }

    /** @this {BrumasActorSheet} */
    static async #onRollTalent(event, target) {
        const talent = target.dataset.talent;
        const choice = await promptConflict(this.document, talent);
        if (!choice) return;
        try {
            await this.document.rollConflict({ talent, ...choice });
        } catch (err) {
            ui.notifications.error(err.message);
            console.error(err);
        }
    }

    /** @this {BrumasActorSheet} */
    static async #onUpgradeTalent(event, target) {
        try {
            await this.document.upgradeTalentWithXp(target.dataset.talent);
        } catch (err) {
            ui.notifications.error(err.message);
            console.error(err);
        }
    }

    /** @this {BrumasActorSheet} */
    static async #onAdjustTalent(event, target) {
        const delta = Number(target.dataset.delta);
        if (!Number.isFinite(delta) || delta === 0) return;
        try {
            await this.document.adjustTalentLevel(target.dataset.talent, Math.trunc(delta));
        } catch (err) {
            ui.notifications.error(err.message);
            console.error(err);
        }
    }

    /** @this {BrumasActorSheet} */
    static async #onCreateTalent(event, target) {
        try {
            await this.document.ensureTalent(target.dataset.talent);
        } catch (err) {
            ui.notifications.error(err.message);
            console.error(err);
        }
    }

    /** @this {BrumasActorSheet} */
    static async #onBuyPc() {
        try {
            await this.document.buyPcWithXp();
        } catch (err) {
            ui.notifications.error(err.message);
            console.error(err);
        }
    }

    /** @this {BrumasActorSheet} */
    static async #onTriggerCoinEvent(event, target) {
        try {
            await this.document.triggerDestinyEvent(target.dataset.coin);
        } catch (err) {
            ui.notifications.error(err.message);
            console.error(err);
        }
    }

    /** @this {BrumasActorSheet} */
    static async #onDrawCard(event, target) {
        try {
            await this.document.drawExtraCard(target.dataset.talent);
            this._freshCardIndex = this.document.system.cards.length - 1;
            await this.render();
        } catch (err) {
            this._freshCardIndex = null;
            ui.notifications.error(err.message);
            console.error(err);
        }
    }

    /** @this {BrumasActorSheet} */
    static async #onPlayCard(event, target) {
        const index = Number(target.dataset.index);
        if (!Number.isInteger(index)) return;
        try {
            await this.document.playExtraCard(index);
        } catch (err) {
            ui.notifications.error(err.message);
            console.error(err);
        }
    }

    /** @this {BrumasActorSheet} */
    static async #onDiscardCard(event, target) {
        const index = Number(target.dataset.index);
        if (!Number.isInteger(index)) return;
        await this.document.discardExtraCard(index);
    }

    /** @this {BrumasActorSheet} */
    static async #onRollArmor(event, target) {
        const item = this.#itemFrom(target);
        if (!item) return;
        try {
            await this.document.rollArmorResistance(item.id);
        } catch (err) {
            ui.notifications.error(err.message);
            console.error(err);
        }
    }

    /** @this {BrumasActorSheet} */
    static async #onWearArmor(event, target) {
        const item = this.#itemFrom(target);
        if (!item) return;
        try {
            await this.document.wearArmorItem(item.id, 1);
        } catch (err) {
            ui.notifications.error(err.message);
            console.error(err);
        }
    }

    /** @this {BrumasActorSheet} */
    static async #onRepairArmor(event, target) {
        const item = this.#itemFrom(target);
        if (!item) return;
        try {
            await this.document.repairArmor(item.id);
        } catch (err) {
            ui.notifications.error(err.message);
            console.error(err);
        }
    }

    /** @this {BrumasActorSheet} */
    static async #onRollAttack(event, target) {
        const item = this.#itemFrom(target);
        if (!item) return;
        const choice = await promptConflict(this.document, item.system.talent);
        if (!choice) return;
        try {
            await this.document.rollItemAttack(item.id, choice);
        } catch (err) {
            ui.notifications.error(err.message);
            console.error(err);
        }
    }

    /** @this {BrumasActorSheet} */
    static async #onUpgradeKnowledge(event, target) {
        const item = this.#itemFrom(target);
        if (!item) return;
        try {
            await this.document.upgradeKnowledgeWithPc(item.id);
        } catch (err) {
            ui.notifications.error(err.message);
            console.error(err);
        }
    }

    /** @this {BrumasActorSheet} */
    static async #onCreateItem(event, target) {
        const type = target.dataset.type;
        const icons = CONFIG.BRUMAS.icons.items;
        const img =
            type === 'equipment'
                ? icons.equipmentCategories.item
                : (icons[type] ?? icons.equipment);
        const data = {
            name: game.i18n.localize(`TYPES.Item.${type}`),
            type,
            img,
        };
        if (type === 'equipment') data.system = { category: 'item' };
        await this.document.createEmbeddedDocuments('Item', [data]);
    }

    /** @this {BrumasActorSheet} */
    static #onEditItem(event, target) {
        this.#itemFrom(target)?.sheet.render({ force: true });
    }

    /** @this {BrumasActorSheet} */
    static async #onDeleteItem(event, target) {
        const item = this.#itemFrom(target);
        if (!item) return;
        await item.delete();
    }
}
