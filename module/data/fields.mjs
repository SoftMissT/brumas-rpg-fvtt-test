/**
 * Field helpers shared by the data models. Every option is explicit so behaviour does not depend on
 * DataField defaults that might differ between Foundry versions.
 */
/**
 * Required, non-nullable integer field.
 * @param {number} initial
 * @param {object} [options]    Extra NumberField options (min, max, ...).
 * @returns {foundry.data.fields.NumberField}
 */
export function integerField(initial, options = {}) {
    return new foundry.data.fields.NumberField({
        required: true,
        nullable: false,
        integer: true,
        initial,
        ...options,
    });
}
/**
 * Rich-text field (listed in system.json documentTypes htmlFields).
 * @returns {foundry.data.fields.HTMLField}
 */
export function htmlField() {
    return new foundry.data.fields.HTMLField({
        required: true,
        blank: true,
        initial: '',
    });
}
/**
 * Plain text field.
 * @returns {foundry.data.fields.StringField}
 */
export function textField() {
    return new foundry.data.fields.StringField({
        required: true,
        blank: true,
        initial: '',
    });
}
/**
 * Required, non-nullable boolean field.
 * @param {boolean} [initial=false]
 * @returns {foundry.data.fields.BooleanField}
 */
export function booleanField(initial = false) {
    return new foundry.data.fields.BooleanField({
        required: true,
        nullable: false,
        initial,
    });
}
