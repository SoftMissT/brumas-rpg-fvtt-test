/**
 * Expanded detail modal for every Brumas Item (Talent, Knowledge, Peculiarity, Equipment, Power).
 * Shows full description, stats and how the rule applies, with collapsible sections.
 */
import { groupSkillsByTags } from '../rules/index.mjs';
const TEMPLATE = 'systems/brumas-rpg/templates/dialog/item-detail.hbs';

function yesNo(value, i18n) {
    return i18n.localize(value ? 'BRUMAS.Detail.yes' : 'BRUMAS.Detail.no');
}

function titleCase(value) {
    const text = String(value ?? '');
    return text ? text.charAt(0).toUpperCase() + text.slice(1) : text;
}
/** Build the fact rows and subtitles for one Item. */
export function buildItemDetailContext(item, config = CONFIG.BRUMAS, i18n = game.i18n) {
    const system = item.system ?? {};
    const t = (key) => i18n.localize(key);
    const rank = (level) =>
        t(`BRUMAS.Knowledge.Rank.${Math.min(5, Math.max(1, Number(level) || 1))}`);
    const talentName = (key) => (key && config.talents[key] ? t(config.talents[key].label) : '');
    const attributeName = (key) =>
        key && config.attributes[key] ? t(config.attributes[key].label) : '';
    const equipmentCategory = (key) =>
        key && config.equipmentCategories[key] ? t(config.equipmentCategories[key].label) : '';
    const facts = [];
    const fact = (label, value) => {
        if (value === undefined || value === null || value === '') return;
        facts.push({
            label,
            value: String(value),
        });
    };
    let subtitle = '';
    let hintKey = 'BRUMAS.Detail.hint.generic';
    const skillGroups = [];
    switch (item.type) {
        case 'talent': {
            hintKey = 'BRUMAS.Detail.hint.talent';
            const level = Number(system.level) || 1;
            const talent = talentName(system.key);
            subtitle = [
                talent,
                i18n.format('BRUMAS.Talent.diceCount', {
                    count: level,
                }),
            ]
                .filter(Boolean)
                .join(' · ');
            fact(t('BRUMAS.Detail.talent'), talent);
            fact(
                t('BRUMAS.Detail.level'),
                `${level} (${i18n.format('BRUMAS.Talent.diceCount', { count: level })})`
            );
            for (const group of groupSkillsByTags(config.skills, system.key)) {
                skillGroups.push({
                    key: group.key,
                    label: group.tags
                        .map((tag) => t(config.attributes[tag].abbr))
                        .join(` ${t('BRUMAS.Attribute.or')} `),
                    skills: group.skills.map((skill) => ({
                        key: skill.key,
                        label: skill.label,
                    })),
                });
            }
            break;
        }
        case 'knowledge': {
            hintKey = 'BRUMAS.Detail.hint.knowledge';
            const level = Number(system.level) || 1;
            const attribute = attributeName(system.attribute) || t('BRUMAS.Knowledge.noAttribute');
            subtitle = `${rank(level)} · ${attribute}`;
            fact(t('BRUMAS.Detail.level'), `${rank(level)} (${level})`);
            fact(t('BRUMAS.Detail.attribute'), attribute);
            fact(
                t('BRUMAS.Detail.dice'),
                i18n.format('BRUMAS.Knowledge.bonusDice', {
                    dice: level,
                })
            );
            fact(
                t('BRUMAS.Detail.ntnfns'),
                `${system.nt ?? 0} / ${system.nf ?? 0} / ${system.ns ?? 0}`
            );
            fact(t('BRUMAS.Detail.highFantasy'), yesNo(system.highFantasy, i18n));
            break;
        }
        case 'peculiarity': {
            hintKey = 'BRUMAS.Detail.hint.peculiarity';
            const kind =
                system.kind === 'disadvantage'
                    ? t('BRUMAS.Peculiarity.kind.disadvantage')
                    : t('BRUMAS.Peculiarity.kind.advantage');
            const attribute = attributeName(system.attribute) || t('BRUMAS.Attribute.none');
            subtitle = `${kind} · ${system.cost ?? 0} PP`;
            fact(t('BRUMAS.Detail.kind'), kind);
            fact(t('BRUMAS.Detail.attribute'), attribute);
            fact(t('BRUMAS.Detail.cost'), `${system.cost ?? 0} PP`);
            break;
        }
        case 'power': {
            hintKey = 'BRUMAS.Detail.hint.power';
            const kind = config.powerKinds[system.kind]
                ? t(config.powerKinds[system.kind].label)
                : titleCase(system.kind);
            const talent = talentName(system.talent);
            subtitle = [kind, talent].filter(Boolean).join(' · ');
            fact(t('BRUMAS.Detail.kind'), kind);
            fact(t('BRUMAS.Detail.talent'), talent);
            fact(t('BRUMAS.Detail.skill'), system.skill);
            if (system.knowledgeRequired) {
                fact(
                    t('BRUMAS.Detail.knowledgeRequired'),
                    `${system.knowledgeRequired} (${rank(system.knowledgeLevel)})`
                );
            }
            fact(t('BRUMAS.Detail.damageDice'), system.damageDice);
            fact(t('BRUMAS.Detail.fullDamage'), system.fullDamage ?? 0);
            fact(t('BRUMAS.Detail.partialDamage'), system.partialDamage ?? 0);
            fact(t('BRUMAS.Detail.resist'), system.resist);
            fact(t('BRUMAS.Detail.effect'), system.effect);
            break;
        }
        default: {
            hintKey = 'BRUMAS.Detail.hint.equipment';
            const category = equipmentCategory(system.category);
            subtitle = category;
            fact(t('BRUMAS.Detail.kind'), category);
            if (system.category === 'weapon') {
                fact(t('BRUMAS.Detail.talent'), talentName(system.talent));
                fact(t('BRUMAS.Detail.skill'), system.skill);
                if (system.knowledgeRequired) {
                    fact(
                        t('BRUMAS.Detail.knowledgeRequired'),
                        `${system.knowledgeRequired} (${rank(system.knowledgeLevel)})`
                    );
                }
                fact(t('BRUMAS.Detail.damageDice'), system.damageDice);
                fact(t('BRUMAS.Detail.fullDamage'), system.fullDamage ?? 0);
                fact(t('BRUMAS.Detail.partialDamage'), system.partialDamage ?? 0);
                fact(t('BRUMAS.Detail.parryDifficulty'), `+${system.parryDifficulty ?? 0} DN`);
                fact(t('BRUMAS.Detail.requirement'), system.requirement);
                fact(t('BRUMAS.Detail.effect'), system.effect);
                fact(t('BRUMAS.Detail.equipped'), yesNo(system.equipped, i18n));
            } else if (system.category === 'armor') {
                fact(t('BRUMAS.Detail.absorption'), system.absorption ?? 0);
                fact(t('BRUMAS.Detail.effectiveAbsorption'), system.effectiveAbsorption ?? 0);
                const broken = t('BRUMAS.Equipment.broken');
                fact(
                    t('BRUMAS.Detail.durability'),
                    `${system.durability ?? 0} / ${system.maxDurability ?? 0}${system.broken ? ` (${broken})` : ''}`
                );
                fact(t('BRUMAS.Detail.requirement'), system.requirement);
                fact(t('BRUMAS.Detail.equipped'), yesNo(system.equipped, i18n));
            } else if (system.category === 'shield') {
                fact(t('BRUMAS.Detail.blockBonus'), `+${system.blockBonus ?? 0}`);
                fact(t('BRUMAS.Detail.dnReducer'), system.dnReducer ?? 0);
                fact(t('BRUMAS.Detail.requirement'), system.requirement);
                fact(t('BRUMAS.Detail.effect'), system.effect);
                fact(t('BRUMAS.Detail.equipped'), yesNo(system.equipped, i18n));
            } else {
                fact(t('BRUMAS.Detail.dnReducer'), system.dnReducer ?? 0);
                fact(t('BRUMAS.Detail.quantity'), system.quantity ?? 0);
                fact(t('BRUMAS.Detail.requirement'), system.requirement);
                fact(t('BRUMAS.Detail.effect'), system.effect);
                fact(t('BRUMAS.Detail.equipped'), yesNo(system.equipped, i18n));
            }
        }
    }
    return {
        itemId: item.id,
        name: item.name,
        img: item.img,
        typeLabel: i18n.localize(`TYPES.Item.${item.type}`),
        subtitle,
        facts,
        hasDescription: Boolean(system.description && String(system.description).trim()),
        description: system.description ?? '',
        hint: t(hintKey),
        skillGroups,
    };
}
/** Open the expanded detail modal for an Item (plus "Abrir ficha" shortcut). */
export async function openItemDetail(item) {
    if (!item?.system) return null;
    const context = buildItemDetailContext(item);
    const content = await foundry.applications.handlebars.renderTemplate(TEMPLATE, context);
    return foundry.applications.api.DialogV2.wait({
        classes: ['brumas', 'brumas-dialog', 'brumas-detail-dialog'],
        window: {
            title: item.name,
        },
        position: {
            width: 560,
        },
        content,
        buttons: [
            {
                action: 'open',
                icon: 'fa-solid fa-up-right-from-square',
                label: game.i18n.localize('BRUMAS.Detail.openSheet'),
                callback: () => {
                    item.sheet.render(true);
                    return 'open';
                },
            },
            {
                action: 'close',
                icon: 'fa-solid fa-xmark',
                label: game.i18n.localize('BRUMAS.Detail.close'),
                default: true,
                callback: () => null,
            },
        ],
        rejectClose: false,
    });
}
