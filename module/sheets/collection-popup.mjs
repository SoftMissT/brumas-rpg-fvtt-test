/**
 * Expandable Collection Pop-up (ApplicationV2) for Brumas RPG characters.
 * Lets players inspect all of their Knowledge, Peculiarities, Equipment, Powers,
 * and Extra Action Cards in a spacious, searchable modal without cluttering the main sheet.
 */
import { promptConflict } from '../rolls/conflict-dialog.mjs';
import { openItemDetail } from './item-detail.mjs';
import {
    ATTRIBUTE_ORDER,
    CARD_HAND_MAX,
    EQUIPMENT_CATEGORY_ORDER,
    POWER_KIND_ORDER,
    TALENT_KEYS,
    canUpgradeKnowledge,
    groupByOrder,
    peculiarityBalance,
} from '../rules/index.mjs';

const { ApplicationV2, HandlebarsApplicationMixin } = foundry.applications.api;

const SECTIONS = ['knowledge', 'peculiarity', 'equipment', 'power', 'cards'];

export class BrumasCollectionSheet extends HandlebarsApplicationMixin(ApplicationV2) {
    /** @param {Actor} actor @param {{ section?: string }} [options] */
    constructor(actor, options = {}) {
        const section = SECTIONS.includes(options.section) ? options.section : 'knowledge';
        super({
            ...options,
            id: `brumas-collection-${actor.id}`,
            window: {
                title: `${actor.name} — ${game.i18n.localize('BRUMAS.Popup.title')}`,
                resizable: true,
            },
        });
        this.actor = actor;
        this.section = section;
        this._searchQuery = '';
    }

    static DEFAULT_OPTIONS = {
        classes: ['brumas', 'brumas-dialog', 'brumas-collection-popup'],
        position: { width: 820, height: 640 },
        window: { resizable: true },
        actions: {
            switchSection: BrumasCollectionSheet.#onSwitchSection,
            viewItem: BrumasCollectionSheet.#onViewItem,
            editItem: BrumasCollectionSheet.#onEditItem,
            deleteItem: BrumasCollectionSheet.#onDeleteItem,
            createItem: BrumasCollectionSheet.#onCreateItem,
            rollAttack: BrumasCollectionSheet.#onRollAttack,
            rollArmor: BrumasCollectionSheet.#onRollArmor,
            wearArmor: BrumasCollectionSheet.#onWearArmor,
            repairArmor: BrumasCollectionSheet.#onRepairArmor,
            upgradeKnowledge: BrumasCollectionSheet.#onUpgradeKnowledge,
            drawCard: BrumasCollectionSheet.#onDrawCard,
            playCard: BrumasCollectionSheet.#onPlayCard,
            discardCard: BrumasCollectionSheet.#onDiscardCard,
        },
    };

    static PARTS = {
        body: {
            template: 'systems/brumas-rpg/templates/dialog/collection-popup.hbs',
            scrollable: ['.brumas-popup-scroll'],
        },
    };

    /** @override */
    async _prepareContext() {
        const actor = this.actor;
        const system = actor.system;
        const config = CONFIG.BRUMAS;
        const i18n = game.i18n;
        const isGM = Boolean(game.user?.isGM);
        const editMode = Boolean(system.editMode);
        const canManageItems = editMode;
        const canEditResources = isGM || editMode;
        const isActive = system.active !== false;
        const canPlay = isGM || isActive;
        const canRevealCards = !isGM && Boolean(actor.isOwner);

        const itemsOf = (type) => actor.items.filter((item) => item.type === type);
        const byName = (left, right) => left.item.name.localeCompare(right.item.name, i18n.lang);
        const attributeRank = (key) => {
            const idx = ATTRIBUTE_ORDER.indexOf(key);
            return idx === -1 ? ATTRIBUTE_ORDER.length : idx;
        };
        const byAttrThenName = (left, right) =>
            attributeRank(left.item.system.attribute) -
                attributeRank(right.item.system.attribute) || byName(left, right);

        const pcValue = system.resources.pc.value;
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
                    canUpgrade: canPlay && upgrade.allowed,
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

        const peculiarityItems = itemsOf('peculiarity');
        const balance = peculiarityBalance({
            advantageCosts: peculiarityItems
                .filter((i) => i.system.kind === 'advantage')
                .map((i) => i.system.cost),
            disadvantageCosts: peculiarityItems
                .filter((i) => i.system.kind === 'disadvantage')
                .map((i) => i.system.cost),
        });
        const peculiarities = peculiarityItems
            .map((item) => ({
                item,
                isAdvantage: item.system.kind === 'advantage',
                attributeLabel: item.system.attribute
                    ? config.attributes[item.system.attribute].label
                    : '',
            }))
            .sort(byAttrThenName);
        const peculiarityGroups = ['advantage', 'disadvantage']
            .map((kind) => {
                const entries = peculiarities.filter((e) => e.item.system.kind === kind);
                return {
                    key: kind,
                    label: `BRUMAS.Peculiarity.kind.${kind}`,
                    tone: kind === 'advantage' ? 'adv' : 'dis',
                    items: entries,
                    count: entries.length,
                    totalCost: entries.reduce((sum, e) => sum + (e.item.system.cost ?? 0), 0),
                };
            })
            .filter((g) => g.count > 0);

        const equipment = itemsOf('equipment')
            .map((item) => ({
                item,
                isWeapon: item.system.category === 'weapon',
                isArmor: item.system.category === 'armor',
                isShield: item.system.category === 'shield',
                isTool: item.system.category === 'tool',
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
        const cardSlots = Array.from({ length: CARD_HAND_MAX }, (_, idx) => cards[idx] ?? null);
        const talents = TALENT_KEYS.map((key) => ({
            key,
            label: config.talents[key].label,
            img: actor.getTalentItem(key)?.img || config.icons.talents[key],
        }));

        const tabs = [
            {
                key: 'knowledge',
                label: 'BRUMAS.Section.knowledge',
                icon: 'fa-book-open',
                count: knowledge.length,
                active: this.section === 'knowledge',
            },
            {
                key: 'peculiarity',
                label: 'BRUMAS.Section.peculiarities',
                icon: 'fa-scale-balanced',
                count: peculiarities.length,
                active: this.section === 'peculiarity',
            },
            {
                key: 'equipment',
                label: 'BRUMAS.Section.equipment',
                icon: 'fa-shield-halved',
                count: equipment.length,
                active: this.section === 'equipment',
            },
            {
                key: 'power',
                label: 'BRUMAS.Section.powers',
                icon: 'fa-wand-sparkles',
                count: powers.length,
                active: this.section === 'power',
            },
            {
                key: 'cards',
                label: 'BRUMAS.Cards.title',
                icon: 'fa-layer-group',
                count: cards.length,
                active: this.section === 'cards',
            },
        ];

        return {
            actor,
            section: this.section,
            isKnowledge: this.section === 'knowledge',
            isPeculiarity: this.section === 'peculiarity',
            isEquipment: this.section === 'equipment',
            isPower: this.section === 'power',
            isCards: this.section === 'cards',
            tabs,
            searchQuery: this._searchQuery,
            canManageItems,
            canEditResources,
            canPlay,
            canRevealCards,
            isGM,
            knowledgeGroups,
            peculiarityGroups,
            hasPeculiarities: peculiarityItems.length > 0,
            balanceBalanced: balance.difference === 0,
            balanceLabel: i18n.format('BRUMAS.Peculiarity.balanceSummary', {
                advantages: balance.advantageTotal,
                disadvantages: balance.disadvantageTotal,
                difference: Math.abs(balance.difference),
            }),
            equipmentGroups,
            powerGroups,
            cards,
            cardSlots,
            canDrawCard: isGM && cards.length < CARD_HAND_MAX,
            cardHandMax: CARD_HAND_MAX,
            talents,
        };
    }

    /** @override */
    async _onRender(context, options) {
        await super._onRender(context, options);
        const input = this.element?.querySelector('.brumas-popup-search');
        if (input) {
            const applyFilter = (query) => {
                this._searchQuery = query;
                const needle = query.trim().toLowerCase();
                for (const row of this.element.querySelectorAll('.brumas-popup-item')) {
                    const text = (row.dataset.search ?? row.textContent ?? '').toLowerCase();
                    row.hidden = Boolean(needle && !text.includes(needle));
                }
                for (const cat of this.element.querySelectorAll('.brumas-popup-category')) {
                    const visible = cat.querySelectorAll('.brumas-popup-item:not([hidden])').length;
                    cat.hidden = visible === 0;
                }
            };
            if (this._searchQuery) applyFilter(this._searchQuery);
            input.addEventListener('input', () => applyFilter(input.value));
        }
    }

    #itemFrom(target) {
        const id = target.closest('[data-item-id]')?.dataset.itemId;
        return id ? this.actor.items.get(id) : undefined;
    }

    /** @this {BrumasCollectionSheet} */
    static async #onSwitchSection(event, target) {
        const next = target.dataset.section;
        if (!SECTIONS.includes(next) || next === this.section) return;
        this.section = next;
        this._searchQuery = '';
        await this.render();
    }

    /** @this {BrumasCollectionSheet} */
    static async #onViewItem(event, target) {
        const item = this.#itemFrom(target);
        if (item) await openItemDetail(item);
    }

    /** @this {BrumasCollectionSheet} */
    static #onEditItem(event, target) {
        this.#itemFrom(target)?.sheet.render({ force: true });
    }

    /** @this {BrumasCollectionSheet} */
    static async #onDeleteItem(event, target) {
        const item = this.#itemFrom(target);
        if (!item) return;
        await item.delete();
        await this.render();
    }

    /** @this {BrumasCollectionSheet} */
    static async #onCreateItem(event, target) {
        const type = target.dataset.type;
        const icons = CONFIG.BRUMAS.icons.items;
        const img =
            type === 'equipment'
                ? icons.equipmentCategories.item
                : (icons[type] ?? icons.equipment);
        const data = { name: game.i18n.localize(`TYPES.Item.${type}`), type, img };
        if (type === 'equipment') data.system = { category: 'item' };
        await this.actor.createEmbeddedDocuments('Item', [data]);
        await this.render();
    }

    /** @this {BrumasCollectionSheet} */
    static async #onRollAttack(event, target) {
        const item = this.#itemFrom(target);
        if (!item) return;
        const choice = await promptConflict(this.actor, item.system.talent);
        if (!choice) return;
        try {
            await this.actor.rollItemAttack(item.id, choice);
        } catch (err) {
            ui.notifications.error(err.message);
        }
    }

    /** @this {BrumasCollectionSheet} */
    static async #onRollArmor(event, target) {
        const item = this.#itemFrom(target);
        if (!item) return;
        try {
            await this.actor.rollArmorResistance(item.id);
        } catch (err) {
            ui.notifications.error(err.message);
        }
    }

    /** @this {BrumasCollectionSheet} */
    static async #onWearArmor(event, target) {
        const item = this.#itemFrom(target);
        if (!item) return;
        try {
            await this.actor.wearArmorItem(item.id, 1);
            await this.render();
        } catch (err) {
            ui.notifications.error(err.message);
        }
    }

    /** @this {BrumasCollectionSheet} */
    static async #onRepairArmor(event, target) {
        const item = this.#itemFrom(target);
        if (!item) return;
        try {
            await this.actor.repairArmor(item.id);
            await this.render();
        } catch (err) {
            ui.notifications.error(err.message);
        }
    }

    /** @this {BrumasCollectionSheet} */
    static async #onUpgradeKnowledge(event, target) {
        const item = this.#itemFrom(target);
        if (!item) return;
        try {
            await this.actor.upgradeKnowledgeWithPc(item.id);
            await this.render();
        } catch (err) {
            ui.notifications.error(err.message);
        }
    }

    /** @this {BrumasCollectionSheet} */
    static async #onDrawCard(event, target) {
        try {
            await this.actor.drawExtraCard(target.dataset.talent);
            await this.render();
        } catch (err) {
            ui.notifications.error(err.message);
        }
    }

    /** @this {BrumasCollectionSheet} */
    static async #onPlayCard(event, target) {
        const index = Number(target.dataset.index);
        if (!Number.isInteger(index)) return;
        try {
            await this.actor.playExtraCard(index);
            await this.render();
        } catch (err) {
            ui.notifications.error(err.message);
        }
    }

    /** @this {BrumasCollectionSheet} */
    static async #onDiscardCard(event, target) {
        const index = Number(target.dataset.index);
        if (!Number.isInteger(index)) return;
        await this.actor.discardExtraCard(index);
        await this.render();
    }
}

/** Open or switch the Collection Pop-up for an Actor. */
export async function openCollectionPopup(actor, section = 'knowledge') {
    if (!actor) return null;
    const existing = foundry.applications.instances.get(`brumas-collection-${actor.id}`);
    if (existing) {
        if (SECTIONS.includes(section)) existing.section = section;
        await existing.render({ force: true });
        existing.bringToFront?.();
        return existing;
    }
    const app = new BrumasCollectionSheet(actor, { section });
    await app.render({ force: true });
    return app;
}
