/**
 * Category grouping that mirrors the Brumas RPG system structure:
 * Attributes COR/MD/ESP, equipment categories, Power kinds and Talent-linked skill tags.
 * Pure: no Foundry globals.
 */
export const ATTRIBUTE_ORDER = Object.freeze(['cor', 'md', 'esp']);
export const EQUIPMENT_CATEGORY_ORDER = Object.freeze([
    'weapon',
    'armor',
    'shield',
    'tool',
    'consumable',
    'item',
]);
export const POWER_KIND_ORDER = Object.freeze(['magic', 'special']);
/**
 * Group `items` by `getKey(item)` in the given `order` (unknown keys last, alphabetical).
 * Empty groups are omitted.
 * @template T
 * @param {T[]} items
 * @param {(item: T) => string} getKey
 * @param {readonly string[]} [order]
 * @returns {Array<{key: string, items: T[]}>}
 */
export function groupByOrder(items, getKey, order = []) {
    const buckets = new Map();
    for (const item of items) {
        const key = String(getKey(item) ?? '');
        if (!buckets.has(key)) buckets.set(key, []);
        buckets.get(key).push(item);
    }
    const rank = (key) => {
        const index = order.indexOf(key);
        return index === -1 ? order.length : index;
    };
    return [...buckets.entries()]
        .sort(([a], [b]) => rank(a) - rank(b) || a.localeCompare(b))
        .map(([key, entries]) => ({
            key,
            items: entries,
        }));
}
/**
 * Group one Talent's skills by their attribute-tag signature ("COR ou MD"), preserving the
 * system list order of first appearance.
 * @param {Record<string, {talent: string, label: string, tags: string[]}>} skills
 * @param {string} talent
 * @returns {Array<{key: string, tags: string[], skills: Array<{key: string, talent: string, label: string, tags: string[]}>}>}
 */
export function groupSkillsByTags(skills, talent) {
    const groups = [];
    const index = new Map();
    for (const [key, skill] of Object.entries(skills)) {
        if (skill.talent !== talent) continue;
        const groupKey = skill.tags.join('+');
        if (!index.has(groupKey)) {
            index.set(groupKey, groups.length);
            groups.push({
                key: groupKey,
                tags: [...skill.tags],
                skills: [],
            });
        }
        groups[index.get(groupKey)].skills.push({
            key,
            ...skill,
        });
    }
    return groups;
}
