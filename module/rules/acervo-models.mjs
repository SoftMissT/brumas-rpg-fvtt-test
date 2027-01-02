/**
 * Pure pagination & presentation model helpers for all 12 Acervo Narrativo models:
 * standard, book, card, parchment, letter, terminal, dossier, newspaper, gallery, timeline, panel, device.
 */

export const ACERVO_INTERACTIVE_MODELS = Object.freeze([
    'standard',
    'book',
    'card',
    'parchment',
    'letter',
    'terminal',
    'dossier',
    'newspaper',
    'gallery',
    'timeline',
    'panel',
    'device',
]);

function extractHeading(html, fallback) {
    const m = String(html ?? '').match(/<h[1-4][^>]*>([\s\S]*?)<\/h[1-4]>/i);
    if (!m) return fallback;
    const text = m[1].replace(/<[^>]+>/g, '').trim();
    return text || fallback;
}

/**
 * Split enriched HTML into interactive pages / tabs / card faces.
 * - `<page>` or `&lt;page&gt;` splits pages in every paginated model.
 * - For `card`, headings (`<h1>`–`<h3>`) also start a new face when no `<page>` marker is present.
 */
export function splitAcervoPages(html = '', presentation = 'standard') {
    const raw = String(html ?? '').trim();
    if (!raw) return [{ index: 0, title: 'Página 1', html: '' }];

    const pageSep = /<p>\s*(?:&lt;page&gt;|<page\s*\/?>)\s*<\/p>|(?:&lt;page&gt;|<page\s*\/?>)/gi;
    let chunks = raw.split(pageSep).map((s) => s.trim()).filter(Boolean);

    if (chunks.length <= 1 && presentation === 'card') {
        const headingParts = raw.split(/(?=<h[1-3][^>]*>)/i).map((s) => s.trim()).filter(Boolean);
        if (headingParts.length > 1) chunks = headingParts;
    }

    if (!chunks.length) chunks = [raw];

    return chunks.map((chunk, index) => ({
        index,
        title: extractHeading(
            chunk,
            presentation === 'dossier'
                ? `Documento ${index + 1}`
                : presentation === 'card'
                  ? `Face ${index + 1}`
                  : `Página ${index + 1}`
        ),
        html: chunk,
    }));
}
