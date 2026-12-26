/**
 * Data model of the `npc` Actor type (Portal BrumasRPG - "Criando NPCs").
 * Simplified conflict structure: Pressure (acting) and Resistance (opposing) per Talent,
 * Vitality with Life Modifier (0.5..8), Absorption, and up to 5 registered attacks.
 */
import { attributeCreationWarnings } from '../rules/derived.mjs';
import {
    NPC_LIFE_MODIFIER_MAX,
    NPC_LIFE_MODIFIER_MIN,
    NPC_MAX_ATTACKS,
    deriveNpcVitality,
    effectiveNpcStat,
    npcVitalityCondition,
} from '../rules/npc.mjs';
import { htmlField, integerField, textField } from './fields.mjs';
const { ArrayField, NumberField, SchemaField, StringField } = foundry.data.fields;
const valueField = (initial, options) =>
    new SchemaField({
        value: integerField(initial, options),
    });
/** Nullable 1..12 difficulty field (empty/null means undefined "-"). */
const difficultyStatField = () =>
    new NumberField({
        required: true,
        nullable: true,
        integer: true,
        min: 1,
        max: 12,
        initial: null,
    });
const talentOppositionField = () =>
    new SchemaField({
        pressure: difficultyStatField(),
        resistance: difficultyStatField(),
    });
const attackSchema = () =>
    new SchemaField({
        name: textField(),
        talent: new StringField({
            required: true,
            nullable: false,
            choices: ['combat', 'movement', 'survival', 'social', 'occult'],
            initial: 'combat',
        }),
        fullDamage: integerField(0, {
            min: 0,
        }),
        partialDamage: integerField(0, {
            min: 0,
        }),
        description: textField(),
    });
export class BrumasNpcData extends foundry.abstract.TypeDataModel {
    static defineSchema() {
        return {
            // Identity ("Criando NPCs" §1): Tipo (e.g. "Humanoide - Humano") and Descrição.
            npcType: textField(),
            description: htmlField(),
            // Same 3 primitive attributes as PJs (5 points, 0..3 at creation; soft warning only).
            attributes: new SchemaField({
                cor: valueField(0, {
                    min: 0,
                }),
                md: valueField(0, {
                    min: 0,
                }),
                esp: valueField(0, {
                    min: 0,
                }),
            }),
            // Vitality ("Criando NPCs" §3): PV Base = 10 + 3*COR; PV Max = PV Base * lifeModifier (0.5..8).
            lifeModifier: new NumberField({
                required: true,
                nullable: false,
                integer: false,
                min: NPC_LIFE_MODIFIER_MIN,
                max: NPC_LIFE_MODIFIER_MAX,
                initial: 1,
            }),
            resources: new SchemaField({
                pv: new SchemaField({
                    value: integerField(10),
                    max: integerField(10),
                }),
            }),
            // Natural/armor protection reference ("Criando NPCs" §11).
            absorption: integerField(0, {
                min: 0,
            }),
            // Pressure and Resistance per Talent ("Criando NPCs" §5).
            talents: new SchemaField({
                combat: talentOppositionField(),
                movement: talentOppositionField(),
                survival: talentOppositionField(),
                social: talentOppositionField(),
                occult: talentOppositionField(),
            }),
            // Up to 5 registered attacks ("Criando NPCs" §8).
            attacks: new ArrayField(attackSchema(), {
                initial: [],
                validate: (arr) => arr.length <= NPC_MAX_ATTACKS,
            }),
            // Narrative behavior, special nature rules, motivations ("Criando NPCs" §14–15).
            notes: htmlField(),
        };
    }
    /** @override */
    prepareDerivedData() {
        super.prepareDerivedData();
        const attributes = {
            cor: this.attributes.cor.value,
            md: this.attributes.md.value,
            esp: this.attributes.esp.value,
        };
        const { pvBase, pvMax } = deriveNpcVitality({
            cor: attributes.cor,
            lifeModifier: this.lifeModifier,
        });
        this.resources.pv.base = pvBase;
        this.resources.pv.max = pvMax;
        const condition = npcVitalityCondition({
            pv: this.resources.pv.value,
            pvMax,
            cor: attributes.cor,
            lifeModifier: this.lifeModifier,
        });
        this.vitalityCondition = condition;
        for (const talent of Object.values(this.talents)) {
            talent.effectivePressure = effectiveNpcStat({
                base: talent.pressure,
                condition,
                kind: 'pressure',
            });
            talent.effectiveResistance = effectiveNpcStat({
                base: talent.resistance,
                condition,
                kind: 'resistance',
            });
        }
        this.creationWarnings = attributeCreationWarnings(attributes);
    }
}
