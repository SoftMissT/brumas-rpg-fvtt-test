/**
 * Subtype data schema and TypeDataModel for `JournalEntryPage` ("acervo-narrativo.conteudo").
 * Schema definition is kept pure so Node tests can inspect it without Foundry globals.
 */

export const ACERVO_SUBTYPE = 'acervo-narrativo.conteudo';

export function buildConteudoSchema(fields = globalThis.foundry?.data?.fields) {
    if (!fields) return null;
    const { ArrayField, BooleanField, HTMLField, ObjectField, SchemaField, StringField } = fields;
    return {
        presentation: new StringField({ required: true, initial: 'standard' }),
        theme: new StringField({ required: true, initial: 'gold' }),
        contentType: new StringField({ required: true, initial: 'document' }),
        icon: new StringField({ required: false, initial: '' }),
        markerColor: new StringField({ required: false, initial: '#e2bd6c' }),
        systemName: new StringField({ required: false, initial: '' }),
        tags: new ArrayField(new StringField({ required: true }), { initial: [] }),
        commands: new ArrayField(new StringField({ required: true }), { initial: [] }),
        pinned: new BooleanField({ initial: false }),
        hidden: new BooleanField({ initial: false }),
        visibility: new StringField({ required: true, initial: 'gmOnly' }),
        playerIds: new ArrayField(new StringField({ required: true }), { initial: [] }),
        body: new HTMLField({ required: false, initial: '' }),
        annotations: new HTMLField({ required: false, initial: '' }),
        puzzles: new ArrayField(new ObjectField(), { initial: [] }),
        secrets: new ObjectField({ initial: {} }),
        device: new ObjectField({ initial: {} }),
        puzzleState: new SchemaField(
            {
                solvedBy: new ObjectField({ initial: {} }),
                attempts: new ObjectField({ initial: {} }),
                cooldownUntil: new ObjectField({ initial: {} }),
                unlocked: new BooleanField({ initial: false }),
            },
            { required: false }
        ),
        legacyId: new StringField({ required: false, initial: '' }),
    };
}

export function createConteudoModelClass() {
    const Base = globalThis.foundry?.abstract?.TypeDataModel;
    if (!Base) return null;
    return class ConteudoModel extends Base {
        static defineSchema() {
            return buildConteudoSchema();
        }
    };
}
