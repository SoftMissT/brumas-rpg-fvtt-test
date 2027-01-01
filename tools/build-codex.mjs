#!/usr/bin/env node

/**
 * Compila os resumos de docs/manual/*.md para o Livro de Regras do Grimório (J).
 * Referência: https://brumasrpg.com.br/api/ai-knowledge
 *
 * Uso: node tools/build-codex.mjs
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const SOURCE_DIR = join(ROOT, 'docs', 'manual');
const OUT_FILE = join(ROOT, 'module', 'rules', 'codex-manual.mjs');
const OFFICIAL_MANUAL = 'https://brumasrpg.com.br/manual-brumasrpg';
const MANUAL_MANIFEST = [
    {
        id: 'what-is-brumas',
        slug: 'o-que-e-brumasrpg',
        title: 'O que é BrumasRPG',
        icon: 'fa-cloud-moon',
        part: 'Fundamentos',
    },
    {
        id: 'conflict',
        slug: 'teste-de-conflito',
        title: 'Teste de Conflito',
        icon: 'fa-burst',
        part: 'Mecânicas Centrais',
    },
    {
        id: 'rolling-dice',
        slug: 'rolando-dados',
        title: 'Rolando Dados',
        icon: 'fa-dice-d20',
        part: 'Mecânicas Centrais',
    },
    {
        id: 'results',
        slug: 'definindo-o-resultado',
        title: 'Definindo o Resultado',
        icon: 'fa-scale-balanced',
        part: 'Mecânicas Centrais',
    },
    {
        id: 'coins',
        slug: 'moedas-do-destino',
        title: 'Moedas do Destino',
        icon: 'fa-coins',
        part: 'Mecânicas Centrais',
    },
    {
        id: 'cards',
        slug: 'cartas-de-acoes-extras',
        title: 'Cartas de Ações Extras',
        icon: 'fa-layer-group',
        part: 'Mecânicas Centrais',
    },
    {
        id: 'character-creation-full',
        slug: 'criando-personagem-jogador',
        title: 'Criando Personagem Jogador',
        icon: 'fa-id-card',
        part: 'Criação e Progressão',
    },
    {
        id: 'progression',
        slug: 'evolucao-de-personagens-xp',
        title: 'Evolução de Personagens (XP)',
        icon: 'fa-arrow-up-right-dots',
        part: 'Criação e Progressão',
    },
    {
        id: 'equipment',
        slug: 'itens-poderes-e-equipamentos',
        title: 'Itens, Poderes e Equipamentos',
        icon: 'fa-shield-halved',
        part: 'Recursos e Personagens do Narrador',
    },
    {
        id: 'npcs',
        slug: 'criando-npcs',
        title: 'Criando NPCs',
        icon: 'fa-users',
        part: 'Recursos e Personagens do Narrador',
    },
    {
        id: 'custom-dice',
        slug: 'dados-customizados',
        title: 'Dados Customizados',
        icon: 'fa-dice',
        part: 'Recursos e Personagens do Narrador',
    },
];

function escapeHtml(value) {
    return String(value ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

function slugify(text) {
    return String(text ?? '')
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '')
        .slice(0, 48);
}

function stripHeadingNoise(text) {
    return String(text ?? '')
        .replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\uFE0F]/gu, '')
        .replace(/\u2014/g, '-')
        .replace(/\s+/g, ' ')
        .trim();
}

function renderInline(text) {
    let out = escapeHtml(text);
    // Markdown images: local system icons and official Imgur illustrations (dice faces / color GIFs)
    out = out.replace(
        /!\[([^\]]*)\]\(((?:systems\/brumas-rpg\/[a-zA-Z0-9_./-]+|https:\/\/i\.imgur\.com\/[^\s)]+))\)/g,
        (match, alt, src) => {
            const cls = /\.gif(?:[?#]|$)/i.test(src)
                ? 'brumas-codex-dice-gif'
                : 'brumas-codex-inline-icon';
            return `<img class="${cls}" src="${src}" alt="${alt}" />`;
        }
    );
    // Color swatch [color:#RRGGBB]
    out = out.replace(
        /\[color:(#[0-9a-fA-F]{6})\]/g,
        '<span class="brumas-codex-swatch" style="--swatch:$1" aria-hidden="true"></span>'
    );
    // Inline code first
    out = out.replace(/`([^`]+)`/g, '<code class="brumas-codex-code">$1</code>');
    // Obsidian highlight ==text==
    out = out.replace(/==([^=]+)==/g, '<mark class="brumas-codex-mark">$1</mark>');
    // Bold **text**
    out = out.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
    // Italic *text*
    out = out.replace(/(^|[^*])\*([^*]+)\*(?!\*)/g, '$1<em>$2</em>');
    return out;
}

function parseTable(lines, startIndex) {
    const rows = [];
    let i = startIndex;
    while (i < lines.length && /^\s*\|/.test(lines[i])) {
        rows.push(lines[i].trim());
        i++;
    }
    if (rows.length < 2)
        return {
            html: '',
            nextIndex: startIndex + 1,
        };
    const splitCells = (row) =>
        row
            .replace(/^\|/, '')
            .replace(/\|$/, '')
            .split('|')
            .map((cell) => cell.trim());
    const headers = splitCells(rows[0]);
    const isSeparator = /^[\s|:-]+$/.test(rows[1]);
    const bodyRows = (isSeparator ? rows.slice(2) : rows.slice(1)).map(splitCells);
    const thead = `<thead><tr>${headers.map((h) => `<th>${renderInline(h)}</th>`).join('')}</tr></thead>`;
    const tbody = `<tbody>${bodyRows
        .map((cols) => `<tr>${cols.map((c) => `<td>${renderInline(c)}</td>`).join('')}</tr>`)
        .join('')}</tbody>`;
    return {
        html: `<div class="brumas-codex-table-wrap"><table class="brumas-codex-table">${thead}${tbody}</table></div>`,
        nextIndex: i,
    };
}

function markdownToCodex(markdown, chapterId) {
    const lines = markdown.split('\n');
    const blocks = [];
    const toc = [];
    const usedSlugs = new Set();
    let summary = '';
    const bullets = [];
    let i = 0;
    while (i < lines.length) {
        const line = lines[i];
        const trimmed = line.trim();
        if (!trimmed || /^---+$/.test(trimmed)) {
            i++;
            continue;
        }
        // Fenced code block
        if (trimmed.startsWith('```')) {
            const codeLines = [];
            i++;
            while (i < lines.length && !lines[i].trim().startsWith('```')) {
                codeLines.push(lines[i]);
                i++;
            }
            if (i < lines.length) i++;
            blocks.push(
                `<pre class="brumas-codex-example"><code>${escapeHtml(codeLines.join('\n').trim())}</code></pre>`
            );
            continue;
        }
        // Headings (H2..H4)
        const headingMatch = trimmed.match(/^(#{2,4})\s+(.+)$/);
        if (headingMatch) {
            const level = headingMatch[1].length;
            const cleanTitle = stripHeadingNoise(headingMatch[2]);
            if (cleanTitle) {
                if (level === 2) {
                    let slug = `${chapterId}-${slugify(cleanTitle) || toc.length + 1}`;
                    while (usedSlugs.has(slug)) slug += '-2';
                    usedSlugs.add(slug);
                    toc.push({
                        id: slug,
                        label: cleanTitle,
                    });
                    blocks.push(
                        `<h2 id="${slug}" class="brumas-codex-h2">${renderInline(cleanTitle)}</h2>`
                    );
                } else if (level === 3) {
                    blocks.push(`<h3 class="brumas-codex-h3">${renderInline(cleanTitle)}</h3>`);
                } else {
                    blocks.push(`<h4 class="brumas-codex-h4">${renderInline(cleanTitle)}</h4>`);
                }
            }
            i++;
            continue;
        }
        // Table
        if (/^\s*\|/.test(line) && i + 1 < lines.length && /^\s*\|[\s:|-]+\|/.test(lines[i + 1])) {
            const { html, nextIndex } = parseTable(lines, i);
            if (html) blocks.push(html);
            i = nextIndex;
            continue;
        }
        // Blockquote or Obsidian Callout
        if (trimmed.startsWith('>')) {
            const quoteLines = [];
            while (i < lines.length && lines[i].trim().startsWith('>')) {
                quoteLines.push(lines[i].trim().replace(/^>\s?/, ''));
                i++;
            }
            const first = quoteLines[0] ?? '';
            const calloutMatch = first.match(/^\[!([a-zA-Z0-9_-]+)\]\s*(.*)$/);
            if (calloutMatch) {
                const rawKind = calloutMatch[1].toLowerCase();
                const kind = ['warning', 'caution', 'danger'].includes(rawKind)
                    ? 'warn'
                    : ['tip', 'success'].includes(rawKind)
                      ? 'tip'
                      : 'info';
                const calloutTitle = stripHeadingNoise(calloutMatch[2] || rawKind);
                const bodyLines = quoteLines.slice(1).filter((l) => l.trim().length > 0);
                const bodyHtml = bodyLines
                    .map((l) => {
                        if (/^[-*]\s+/.test(l)) {
                            return `<p class="brumas-codex-callout-item">${renderInline(l.replace(/^[-*]\s+/, ''))}</p>`;
                        }
                        return `<p>${renderInline(l)}</p>`;
                    })
                    .join('');
                blocks.push(
                    `<aside class="brumas-codex-callout brumas-codex-callout--${kind}"><div class="brumas-codex-callout-title">${renderInline(calloutTitle)}</div>${bodyHtml}</aside>`
                );
            } else {
                const joined = quoteLines.filter(Boolean).join(' ');
                if (!summary && joined.length > 24) summary = joined.replace(/\*\*/g, '');
                blocks.push(
                    `<blockquote class="brumas-codex-quote">${renderInline(joined)}</blockquote>`
                );
            }
            continue;
        }
        // Unordered list
        if (/^[-*]\s+/.test(trimmed)) {
            const items = [];
            while (i < lines.length && /^\s*[-*]\s+/.test(lines[i])) {
                const itemText = lines[i].trim().replace(/^[-*]\s+/, '');
                items.push(itemText);
                if (bullets.length < 6) bullets.push(itemText.replace(/\*\*/g, ''));
                i++;
            }
            blocks.push(
                `<ul class="brumas-codex-list">${items.map((it) => `<li>${renderInline(it)}</li>`).join('')}</ul>`
            );
            continue;
        }
        // Ordered list
        if (/^\d+\.\s+/.test(trimmed)) {
            const items = [];
            while (i < lines.length && /^\s*\d+\.\s+/.test(lines[i])) {
                items.push(lines[i].trim().replace(/^\d+\.\s+/, ''));
                i++;
            }
            blocks.push(
                `<ol class="brumas-codex-list brumas-codex-list--ordered">${items.map((it) => `<li>${renderInline(it)}</li>`).join('')}</ol>`
            );
            continue;
        }
        // Paragraph
        const paraLines = [];
        while (
            i < lines.length &&
            lines[i].trim() !== '' &&
            !/^(#{2,4})\s+/.test(lines[i].trim()) &&
            !lines[i].trim().startsWith('```') &&
            !lines[i].trim().startsWith('>') &&
            !/^[-*]\s+/.test(lines[i].trim()) &&
            !/^\d+\.\s+/.test(lines[i].trim()) &&
            !/^---+$/.test(lines[i].trim()) &&
            !/^\s*\|/.test(lines[i])
        ) {
            paraLines.push(lines[i].trim());
            i++;
        }
        const paragraph = paraLines.join(' ');
        if (paragraph) {
            if (!summary && paragraph.length > 24) summary = paragraph.replace(/\*\*/g, '');
            blocks.push(`<p class="brumas-codex-p">${renderInline(paragraph)}</p>`);
        }
    }
    const html = blocks.join('\n');
    const plain = markdown
        .replace(/```[\s\S]*?```/g, ' ')
        .replace(/[#>*`|_=]/g, ' ')
        .replace(/\s+/g, ' ')
        .trim();
    const words = plain ? plain.split(/\s+/).length : 0;
    const readMinutes = Math.max(1, Math.round(words / 200));
    return {
        html,
        toc,
        summary: summary || plain.slice(0, 180),
        bullets,
        readMinutes,
        searchText: plain
            .toLowerCase()
            .normalize('NFD')
            .replace(/[\u0300-\u036f]/g, ''),
    };
}

function buildAll() {
    const chapters = MANUAL_MANIFEST.map((entry, idx) => {
        const source = readFileSync(join(SOURCE_DIR, `${entry.slug}.md`), 'utf8');
        const parsed = markdownToCodex(source.replace(/\r\n/g, '\n'), entry.id);
        return {
            id: entry.id,
            number: String(idx + 1).padStart(2, '0'),
            part: entry.part,
            icon: entry.icon,
            sourceUrl: `${OFFICIAL_MANUAL}#${entry.slug}`,
            title: entry.title,
            kicker: entry.part,
            summary: parsed.summary,
            bullets: parsed.bullets,
            readMinutes: parsed.readMinutes,
            toc: parsed.toc,
            html: parsed.html,
            searchText: parsed.searchText,
        };
    });
    const out = `/**
 * Auto-generated from docs/manual/*.md by tools/build-codex.mjs.
 * BrumasRPG rules reference for the fullscreen Grimório Hub (J).
 * Zero Foundry globals: safe to import in Node tests and Foundry runtime.
 */
export const CODEX_MANUAL_CHAPTERS = Object.freeze(${JSON.stringify(chapters, null, 2)});
`;
    writeFileSync(OUT_FILE, out, 'utf8');
    console.log(
        `codex: OK (${chapters.length} chapters compiled -> module/rules/codex-manual.mjs, ${Math.round(out.length / 1024)} KB)`
    );
}
buildAll();
