/**
 * Small input guards shared by the pure rule functions.
 * No Foundry globals: this module must stay importable from plain Node (node --test).
 */

/**
 * Assert that a value is an integer inside an inclusive range.
 * @param {unknown} value
 * @param {string} name             Name used in the error message.
 * @param {object} [range]
 * @param {number} [range.min]
 * @param {number} [range.max]
 * @returns {number}                The validated value.
 */
export function assertInteger(value, name, { min = -Infinity, max = Infinity } = {}) {
    if (!Number.isInteger(value))
        throw new TypeError(`${name} must be an integer, got ${String(value)}`);
    if (value < min || value > max)
        throw new RangeError(`${name} must be between ${min} and ${max}, got ${value}`);
    return value;
}

/**
 * Assert that a value is an array of integers inside an inclusive range.
 * @param {unknown} values
 * @param {string} name
 * @param {object} [range]
 * @returns {number[]}
 */
export function assertIntegerArray(values, name, range = {}) {
    if (!Array.isArray(values)) throw new TypeError(`${name} must be an array`);
    values.forEach((value, index) => assertInteger(value, `${name}[${index}]`, range));
    return values;
}
