/**
 * Data models of the Item types: talent, knowledge, peculiarity, equipment, power.
 * Sources: brpg.pdf p.15-20; "Conhecimentos"; "Lista de Conhecimentos"; "Lista de Vantagens";
 * "LISTA DE DESVANTAGEM"; "Ofício ou Classe"; Portal BrumasRPG ("Uso de Itens, Poderes e Equipamentos").
 */
import { knowledgeDice } from '../rules/derived.mjs';
import { TALENT_KEYS } from '../rules/talents.mjs';
import { EQUIPMENT_CATEGORIES, POWER_KINDS, effectiveArmorAbsorption } from '../rules/items.mjs';
import { htmlField, integerField, textField } from './fields.mjs';
const { BooleanField, StringField } = foundry.data.fields;
const TALENT_CHOICES = [...TALENT_KEYS];
const ATTRIBUTE_CHOICES = ['', 'cor', 'md', 'esp'];
const WORLD_PARAMETER_MAX = 9;
/** Talent Item: one per key, level 1..5 (brpg.pdf p.16). Stored as an embedded Item on the character. */
export class BrumasTalentData extends foundry.abstract.TypeDataModel {
    static defineSchema() {
        return {
            key: new StringField({
                required: true,
                nullable: false,
                blank: false,
                initial: 'combat',
                choices: TALENT_CHOICES,
            }),
            // p.16, p.20: talents start at level 1; levels go up to 5; XP raises them.
            level: integerField(1, {
                min: 1,
                max: 5,
            }),
            description: htmlField(),
        };
    }
    /** @override */
    prepareDerivedData() {
        super.prepareDerivedData();
        this.dice = this.level;
    }
}
/** Knowledge (p.18; "Conhecimentos"): levels 1..5 (Iniciante..Mestre), +1 die per level when applicable. */
export class BrumasKnowledgeData extends foundry.abstract.TypeDataModel {
    static defineSchema() {
        return {
            level: integerField(1, {
                min: 1,
                max: 5,
            }),
            // Catalog metadata ("Lista de Conhecimentos"): attribute group and NT/NF/NS thresholds.
            attribute: new StringField({
                required: true,
                nullable: false,
                blank: true,
                initial: '',
                choices: ATTRIBUTE_CHOICES,
            }),
            nt: integerField(0, {
                min: 0,
                max: WORLD_PARAMETER_MAX,
            }),
            nf: integerField(0, {
                min: 0,
                max: WORLD_PARAMETER_MAX,
            }),
            ns: integerField(0, {
                min: 0,
                max: WORLD_PARAMETER_MAX,
            }),
            highFantasy: new BooleanField({
                required: true,
                initial: false,
            }),
            description: htmlField(),
        };
    }
    /** @override */
    prepareDerivedData() {
        super.prepareDerivedData();
        this.dice = knowledgeDice(this.level);
    }
}
/**
 * Peculiarity (p.18; "PECULIARIDADES"): an Advantage or a Disadvantage with a cost in
 * Peculiarity Points (PP). Advantages must be offset by Disadvantages of equal total.
 */
export class BrumasPeculiarityData extends foundry.abstract.TypeDataModel {
    static defineSchema() {
        return {
            kind: new StringField({
                required: true,
                nullable: false,
                blank: false,
                initial: 'advantage',
                choices: ['advantage', 'disadvantage'],
            }),
            attribute: new StringField({
                required: true,
                nullable: false,
                blank: true,
                initial: '',
                choices: ATTRIBUTE_CHOICES,
            }),
            cost: integerField(0, {
                min: 0,
            }),
            description: htmlField(),
        };
    }
}
/**
 * Equipment: covers common Items, Consumables, Weapons, Armor, Shields, and Tools.
 * Only fields relevant to the chosen category are shown on the Item sheet.
 * Weapons: damage dice ("Dano" in "Ofício ou Classe"), parry difficulty; Armor: Absorption (A) /
 * Durability (D); Shields: block bonus; every option keeps the Portal's numeric fields.
 */
export class BrumasEquipmentData extends foundry.abstract.TypeDataModel {
    static defineSchema() {
        return {
            category: new StringField({
                required: true,
                nullable: false,
                blank: false,
                initial: 'item',
                choices: [...EQUIPMENT_CATEGORIES],
            }),
            talent: new StringField({
                required: true,
                nullable: false,
                blank: true,
                initial: 'combat',
                choices: ['', ...TALENT_CHOICES],
            }),
            skill: textField(),
            knowledgeRequired: textField(),
            knowledgeLevel: integerField(0, {
                min: 0,
                max: 5,
            }),
            /** Damage dice from the catalog, e.g. "2d6+1" (full damage roll). */
            damageDice: textField(),
            fullDamage: integerField(0, {
                min: 0,
            }),
            partialDamage: integerField(0, {
                min: 0,
            }),
            /** Attack parry/block penalty to the defender ("Bloquear/Aparar: +N Dificuldade"). */
            parryDifficulty: integerField(0, {
                min: 0,
                max: 9,
            }),
            absorption: integerField(0, {
                min: 0,
            }),
            durability: integerField(0, {
                min: 0,
            }),
            maxDurability: integerField(0, {
                min: 0,
            }),
            /** Block bonus (+1/+2 from "Escudo / Bloqueio Absoluto"). */
            blockBonus: integerField(0, {
                min: 0,
                max: 9,
            }),
            dnReducer: integerField(0, {
                min: 0,
                max: 3,
            }),
            quantity: integerField(1, {
                min: 0,
            }),
            equipped: new BooleanField({
                required: true,
                initial: false,
            }),
            requirement: textField(),
            effect: textField(),
            description: htmlField(),
        };
    }
    /** @override */
    prepareDerivedData() {
        super.prepareDerivedData();
        if (this.category === 'armor') {
            this.effectiveAbsorption = effectiveArmorAbsorption({
                absorption: this.absorption,
                durability: this.durability,
            });
            this.broken = this.durability <= 0;
        } else {
            this.effectiveAbsorption = 0;
            this.broken = false;
        }
    }
}
/** Power (Magic or Special Ability): requires an associated Knowledge and optional Damage / Partial Damage. */
export class BrumasPowerData extends foundry.abstract.TypeDataModel {
    static defineSchema() {
        return {
            kind: new StringField({
                required: true,
                nullable: false,
                blank: false,
                initial: 'magic',
                choices: [...POWER_KINDS],
            }),
            talent: new StringField({
                required: true,
                nullable: false,
                blank: false,
                initial: 'occult',
                choices: TALENT_CHOICES,
            }),
            skill: textField(),
            knowledgeRequired: textField(),
            knowledgeLevel: integerField(1, {
                min: 0,
                max: 5,
            }),
            /** Damage dice from the catalog, e.g. "2d4". */
            damageDice: textField(),
            fullDamage: integerField(0, {
                min: 0,
            }),
            partialDamage: integerField(0, {
                min: 0,
            }),
            /** How the target resists ("Resistir" in "Ofício ou Classe"). */
            resist: textField(),
            effect: textField(),
            description: htmlField(),
        };
    }
}
