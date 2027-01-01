/**
 * Data model of the `character` Actor type (brpg.pdf p.15-20; Portal BrumasRPG).
 * Talents are embedded `talent` Items (one per key), not numeric fields on the actor.
 */
import { attributeCreationWarnings, deriveResources } from '../rules/derived.mjs';
import { CARD_HAND_MAX, EXTRA_ACTION_CARDS } from '../rules/cards.mjs';
import { COIN_CAP } from '../rules/coins.mjs';
import { TALENT_KEYS } from '../rules/talents.mjs';
import { pjVitalityCondition } from '../rules/vitality.mjs';
import { booleanField, htmlField, integerField, textField } from './fields.mjs';
const { ArrayField, SchemaField, StringField } = foundry.data.fields;
/** @param {number} initial @param {object} [options] */
const valueField = (initial, options) =>
    new SchemaField({
        value: integerField(initial, options),
    });
export class BrumasCharacterData extends foundry.abstract.TypeDataModel {
    static defineSchema() {
        return {
            // p.15: 5 points at creation, each 0..3. The 3 cap is creation-only (soft warning), NOT a schema cap.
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
            resources: new SchemaField({
                // p.15: PV max = 10 + COR x 3. No min on value: PV can go negative (p.14, digest §7).
                pv: new SchemaField({
                    value: integerField(10),
                    max: integerField(10),
                }),
                // p.15: PB max = 3 + ESP. Spent points lower `value`.
                pb: new SchemaField({
                    value: integerField(3, {
                        min: 0,
                    }),
                    max: integerField(3),
                }),
                // p.15, p.18, p.20: PC is a fixed creation pool based on MD; gains later come from the XP Shop.
                pc: new SchemaField({
                    value: integerField(2, {
                        min: 0,
                    }),
                }),
                // GM-configurable 3rd world resource bar (Energia, Cosmo, Sanidade, Mana, etc.).
                custom: new SchemaField({
                    value: integerField(10, {
                        min: 0,
                    }),
                    max: integerField(10, {
                        min: 1,
                    }),
                }),
            }),
            // p.12: at most 3 coins of each type.
            coins: new SchemaField({
                chaos: integerField(0, {
                    min: 0,
                    max: COIN_CAP,
                }),
                inspiration: integerField(0, {
                    min: 0,
                    max: COIN_CAP,
                }),
            }),
            // p.13-14: Extra Action Cards held in hand (max 3 across all Talents).
            cards: new ArrayField(
                new StringField({
                    required: true,
                    nullable: false,
                    choices: Object.keys(EXTRA_ACTION_CARDS),
                }),
                {
                    initial: [],
                    validate: (arr) => arr.length <= CARD_HAND_MAX,
                }
            ),
            // p.13: Talent keys for pending Extra Action Card draws earned from Conflict Tests.
            pendingCardDraws: new ArrayField(
                new StringField({
                    required: true,
                    nullable: false,
                    choices: TALENT_KEYS,
                }),
                {
                    initial: [],
                }
            ),
            // p.20
            xp: integerField(0, {
                min: 0,
            }),
            // GM sheet controls: editMode unlocks structural edits; active enables live play; created tracks 6-step wizard.
            editMode: booleanField(false),
            active: booleanField(true),
            created: booleanField(false),
            // p.15 concept; p.18 trade (Ofício): narrative labels with no mechanics.
            concept: textField(),
            trade: textField(),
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
        const derived = deriveResources(attributes);
        this.resources.pv.max = derived.pvMax;
        this.resources.pb.max = derived.pbMax;
        this.resources.pc.base = derived.pcBase;
        this.vitalityCondition = pjVitalityCondition({
            pv: this.resources.pv.value,
            pvMax: derived.pvMax,
            cor: attributes.cor,
        });
        this.creationWarnings = attributeCreationWarnings(attributes);
    }
}
