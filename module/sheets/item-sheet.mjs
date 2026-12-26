/**
 * Item sheet (ApplicationV2) shared by talent, knowledge, peculiarity, equipment and power.
 */
const { HandlebarsApplicationMixin } = foundry.applications.api;
const { ItemSheetV2 } = foundry.applications.sheets;
export class BrumasItemSheet extends HandlebarsApplicationMixin(ItemSheetV2) {
    static DEFAULT_OPTIONS = {
        classes: ['brumas', 'sheet', 'item'],
        position: {
            width: 560,
            height: 640,
        },
        window: {
            resizable: true,
        },
        form: {
            submitOnChange: true,
        },
        actions: {
            setImage: BrumasItemSheet.#onSetImage,
        },
    };
    static PARTS = {
        sheet: {
            template: 'systems/brumas-rpg/templates/item/item-sheet.hbs',
            scrollable: [''],
        },
    };
    /** @override */
    async _prepareContext(options) {
        const context = await super._prepareContext(options);
        const item = this.document;
        const config = CONFIG.BRUMAS;
        const category = item.system.category;
        const option = (value, label, current) => ({
            value,
            label,
            selected: current === value,
        });
        return Object.assign(context, {
            item,
            system: item.system,
            isTalent: item.type === 'talent',
            isKnowledge: item.type === 'knowledge',
            isPeculiarity: item.type === 'peculiarity',
            isEquipment: item.type === 'equipment',
            isPower: item.type === 'power',
            isWeapon: item.type === 'equipment' && category === 'weapon',
            isArmor: item.type === 'equipment' && category === 'armor',
            isShield: item.type === 'equipment' && category === 'shield',
            isTool: item.type === 'equipment' && category === 'tool',
            isShieldOrTool:
                item.type === 'equipment' && (category === 'shield' || category === 'tool'),
            isConsumableOrItem:
                item.type === 'equipment' && (category === 'consumable' || category === 'item'),
            icon:
                item.img ||
                (item.type === 'equipment'
                    ? (config.icons.items.equipmentCategories[category] ??
                      config.icons.items.equipment)
                    : (config.icons.items[item.type] ?? config.icons.items.talent)),
            typeLabel: `TYPES.Item.${item.type}`,
            rankLabel:
                item.type === 'knowledge' ? `BRUMAS.Knowledge.Rank.${item.system.level}` : null,
            kindOptions: Object.entries(config.peculiarityKinds).map(([value, entry]) =>
                option(value, entry.label, item.system.kind)
            ),
            attributeOptions: ['', ...Object.keys(config.attributes)].map((value) =>
                option(
                    value,
                    value ? config.attributes[value].label : 'BRUMAS.Attribute.none',
                    item.system.attribute ?? ''
                )
            ),
            categoryOptions: Object.entries(config.equipmentCategories).map(([value, entry]) =>
                option(value, entry.label, category)
            ),
            talentKeyOptions: Object.entries(config.talents).map(([value, entry]) =>
                option(value, entry.label, item.system.key)
            ),
            powerKindOptions: Object.entries(config.powerKinds).map(([value, entry]) =>
                option(value, entry.label, item.system.kind)
            ),
            talentOptions: Object.entries(config.talents).map(([value, entry]) =>
                option(value, entry.label, item.system.talent)
            ),
            damageDiceHint: 'BRUMAS.Equipment.damageDiceHint',
            levelMax: config.knowledgeLevelMax,
        });
    }
    /** Open the FilePicker for the Item artwork (works with any element, keyboard accessible). */
    static #onSetImage() {
        const item = this.document;
        const picker = new foundry.applications.apps.FilePicker.implementation({
            type: 'image',
            current: item.img,
            callback: (path) =>
                item.update({
                    img: path,
                }),
        });
        picker.render({
            force: true,
        });
    }
}
