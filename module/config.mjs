/**
 * Static configuration of Brumas RPG, assigned to CONFIG.BRUMAS during `init`.
 * Pure data (no Foundry globals) so the catalog can be checked by plain Node tests.
 * Labels are i18n keys present in both lang/en.json and lang/pt-br.json.
 */
import { DIFFICULTY_TIERS, RESULT_TYPES } from './rules/result.mjs';
import { DICE_SOURCES } from './rules/pool.mjs';
import { COIN_CAP } from './rules/coins.mjs';
import { EXTRA_ACTION_CARDS } from './rules/cards.mjs';
import { EQUIPMENT_CATEGORIES, POWER_KINDS } from './rules/items.mjs';
import { NPC_VITALITY_CONDITIONS } from './rules/npc.mjs';
import { XP_AWARDS } from './rules/xp.mjs';
import { TALENT_KEYS } from './rules/talents.mjs';
export const SYSTEM_ID = 'brumas-rpg';
/** Primitive attributes (p.4, p.15). */
const ATTRIBUTE_KEYS = ['cor', 'md', 'esp'];
/** Talent keys (p.4, p.16). */
const TALENTS = TALENT_KEYS;
/** Icon paths shipped with the system (WebP, OMNI-SYSTEM artwork). */
const ICONS = Object.freeze({
    talents: Object.fromEntries(
        TALENTS.map((key) => [key, `systems/${SYSTEM_ID}/assets/icons/icon_talent_${key}.webp`])
    ),
    items: Object.freeze({
        knowledge: `systems/${SYSTEM_ID}/assets/icons/icon_macro_knowledge.webp`,
        peculiarity: `systems/${SYSTEM_ID}/assets/icons/icon_macro_peculiarity.webp`,
        equipment: `systems/${SYSTEM_ID}/assets/icons/icon_macro_equipment.webp`,
        power: `systems/${SYSTEM_ID}/assets/icons/icon_macro_power.webp`,
        talent: `systems/${SYSTEM_ID}/assets/icons/icon_macro_talent.webp`,
        equipmentCategories: Object.freeze({
            item: `systems/${SYSTEM_ID}/assets/icons/icon_item.webp`,
            consumable: `systems/${SYSTEM_ID}/assets/icons/icon_consumable.webp`,
            weapon: `systems/${SYSTEM_ID}/assets/icons/icon_weapon.webp`,
            armor: `systems/${SYSTEM_ID}/assets/icons/icon_armor.webp`,
            shield: `systems/${SYSTEM_ID}/assets/icons/icon_shield.webp`,
            tool: `systems/${SYSTEM_ID}/assets/icons/icon_tool.webp`,
        }),
    }),
    macros: Object.freeze({
        knowledge: `systems/${SYSTEM_ID}/assets/icons/icon_macro_knowledge.webp`,
        equipment: `systems/${SYSTEM_ID}/assets/icons/icon_macro_equipment.webp`,
        peculiarity: `systems/${SYSTEM_ID}/assets/icons/icon_macro_peculiarity.webp`,
        power: `systems/${SYSTEM_ID}/assets/icons/icon_macro_power.webp`,
        talent: `systems/${SYSTEM_ID}/assets/icons/icon_macro_talent.webp`,
        gmPanel: `systems/${SYSTEM_ID}/assets/icons/icon_macro_gm_panel.webp`,
        bugs: `systems/${SYSTEM_ID}/assets/icons/icon_macro_bugs.webp`,
    }),
});
export { TALENT_KEYS };
/**
 * Skills per Talent with their attribute tag (p.16-17; digest §9).
 * Tag order follows the PDF ("COR ou MD" => ["cor", "md"]). Skills add no dice; the tag names the attribute
 * usable when Bonus Points are spent.
 * @type {Array<[talent: string, key: string, tags: string[]]>}
 */
const SKILL_TABLE = [
    ['combat', 'fight', ['cor', 'md']],
    ['combat', 'parryBlock', ['cor']],
    ['combat', 'weaponTwoHanded', ['cor']],
    ['combat', 'trickery', ['md']],
    ['combat', 'dodge', ['md']],
    ['combat', 'weaponOneHanded', ['md']],
    ['combat', 'aimPrecision', ['md']],
    ['combat', 'breakFree', ['md']],
    ['movement', 'climbing', ['cor']],
    ['movement', 'swimming', ['cor']],
    ['movement', 'leapAcrobatics', ['cor']],
    ['movement', 'runPursuit', ['cor']],
    ['movement', 'drag', ['cor']],
    ['movement', 'driveRide', ['md']],
    ['movement', 'stealth', ['md']],
    ['movement', 'initiative', ['md']],
    ['survival', 'forage', ['md', 'esp']],
    ['survival', 'orientation', ['md', 'esp']],
    ['survival', 'shelterCamp', ['esp', 'md']],
    // DOUBT (digest §11.1): PDF lists 9 Survival skills but says 8; this repeats Movement's "Condução / Montaria".
    ['survival', 'driveRideWild', ['esp', 'md']],
    ['survival', 'tracking', ['esp', 'md']],
    ['survival', 'firstAid', ['esp', 'md']],
    ['survival', 'ingenuity', ['md']],
    ['survival', 'camouflage', ['md']],
    // DOUBT (digest §11.1): "Sentidos Aguçados" does not appear anywhere in the Portal export.
    ['survival', 'keenSenses', ['esp']],
    ['social', 'provoke', ['cor']],
    ['social', 'intimidate', ['md']],
    ['social', 'stealObjects', ['md']],
    ['social', 'silverTongue', ['md']],
    ['social', 'disguiseActing', ['md']],
    ['social', 'charmReadIntent', ['esp']],
    ['social', 'diplomacyPolitics', ['esp']],
    ['social', 'motivateLead', ['esp', 'md']],
    // DOUBT (digest §11.2): the PDF says Occult has 5 skills but lists these 6.
    ['occult', 'persistence', ['cor']],
    ['occult', 'willResistControl', ['md']],
    ['occult', 'faith', ['esp']],
    ['occult', 'sanity', ['esp']],
    ['occult', 'conjuration', ['esp']],
    ['occult', 'premonition', ['esp']],
];
export const BRUMAS = {
    systemId: SYSTEM_ID,
    icons: ICONS,
    attributes: Object.fromEntries(
        ATTRIBUTE_KEYS.map((key) => [
            key,
            {
                label: `BRUMAS.Attribute.${key}.label`,
                abbr: `BRUMAS.Attribute.${key}.abbr`,
            },
        ])
    ),
    talents: Object.fromEntries(
        TALENTS.map((key) => [
            key,
            {
                label: `BRUMAS.Talent.${key}`,
            },
        ])
    ),
    talentLevelMin: 1,
    talentLevelMax: 5,
    knowledgeLevelMin: 1,
    knowledgeLevelMax: 5,
    /** Attribute groups (creation tables / catalog grouping). */
    attributeChoices: Object.fromEntries(
        ['', ...ATTRIBUTE_KEYS].map((key) => [
            key,
            {
                label: key ? `BRUMAS.Attribute.${key}.label` : '',
            },
        ])
    ),
    skills: Object.fromEntries(
        SKILL_TABLE.map(([talent, key, tags]) => [
            key,
            {
                talent,
                label: `BRUMAS.Skill.${key}`,
                tags: [...tags],
            },
        ])
    ),
    resources: {
        pv: {
            label: 'BRUMAS.Resource.pv.label',
            abbr: 'BRUMAS.Resource.pv.abbr',
        },
        pb: {
            label: 'BRUMAS.Resource.pb.label',
            abbr: 'BRUMAS.Resource.pb.abbr',
        },
        pc: {
            label: 'BRUMAS.Resource.pc.label',
            abbr: 'BRUMAS.Resource.pc.abbr',
        },
    },
    coins: {
        cap: COIN_CAP,
        chaos: {
            label: 'BRUMAS.Coin.chaos',
        },
        inspiration: {
            label: 'BRUMAS.Coin.inspiration',
        },
    },
    resultTypes: Object.fromEntries(
        Object.values(RESULT_TYPES).map((key) => [
            key,
            {
                label: `BRUMAS.Result.${key}`,
            },
        ])
    ),
    difficultyTiers: Object.fromEntries(
        DIFFICULTY_TIERS.map(({ key, min, max }) => [
            key,
            {
                label: `BRUMAS.Difficulty.${key}`,
                min,
                max,
            },
        ])
    ),
    diceSources: Object.fromEntries(
        DICE_SOURCES.map((key) => [
            key,
            {
                label: `BRUMAS.DiceSource.${key}`,
            },
        ])
    ),
    peculiarityKinds: {
        advantage: {
            label: 'BRUMAS.Peculiarity.kind.advantage',
        },
        disadvantage: {
            label: 'BRUMAS.Peculiarity.kind.disadvantage',
        },
    },
    npcVitalityConditions: Object.fromEntries(
        Object.keys(NPC_VITALITY_CONDITIONS).map((key) => [
            key,
            {
                label: `BRUMAS.Npc.Condition.${key}`,
            },
        ])
    ),
    equipmentCategories: Object.fromEntries(
        EQUIPMENT_CATEGORIES.map((key) => [
            key,
            {
                label: `BRUMAS.Equipment.Category.${key}`,
            },
        ])
    ),
    powerKinds: Object.fromEntries(
        POWER_KINDS.map((key) => [
            key,
            {
                label: `BRUMAS.Power.Kind.${key}`,
            },
        ])
    ),
    extraActionCards: Object.fromEntries(
        Object.entries(EXTRA_ACTION_CARDS).map(([id, card]) => [
            id,
            {
                ...card,
                label: `BRUMAS.Cards.List.${id}.name`,
                effect: `BRUMAS.Cards.List.${id}.effect`,
            },
        ])
    ),
    xpAwards: Object.fromEntries(
        Object.entries(XP_AWARDS).map(([key, xp]) => [
            key,
            {
                xp,
                label: `BRUMAS.Xp.Award.${key}`,
            },
        ])
    ),
    cardBacks: Object.freeze(
        Object.fromEntries(
            TALENTS.map((key) => [key, `systems/${SYSTEM_ID}/assets/cards/back-${key}.jpg`])
        )
    ),
    cardFaces: Object.freeze(
        Object.fromEntries(
            Object.keys(EXTRA_ACTION_CARDS).map((id) => [
                id,
                `systems/${SYSTEM_ID}/assets/cards/faces/${id}.webp`,
            ])
        )
    ),
};
