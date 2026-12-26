#!/usr/bin/env node
/**
 * Compila todos os 19 manuais oficiais de docs/SISTEMA/*.md em um módulo
 * puro e pesquisável (module/rules/codex-manual.mjs) para a aba Livro de Regras
 * do Grimório em tela cheia (atalho J).
 *
 * Uso: node tools/build-codex.mjs
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const SOURCE_DIR = join(ROOT, 'docs', 'SISTEMA');
const OUT_FILE = join(ROOT, 'module', 'rules', 'codex-manual.mjs');

const MANUAL_MANIFEST = [
    // Parte I: Fundamentos
    {
        id: 'what-is-rpg',
        part: 'Fundamentos',
        icon: 'fa-compass',
        title: 'O Que é RPG',
        file: 'O Que é RPG.md',
    },
    {
        id: 'what-is-brumas',
        part: 'Fundamentos',
        icon: 'fa-cloud-moon',
        title: 'O Que é Brumas RPG',
        file: 'O que é BrumasRPG.md',
    },
    {
        id: 'rulebook-overview',
        part: 'Fundamentos',
        icon: 'fa-book-open',
        title: 'Livro de Regras (Visão Geral)',
        file: 'Brumas RPG - Livro de Regras.md',
    },
    {
        id: 'world-params',
        part: 'Fundamentos',
        icon: 'fa-globe',
        title: 'Parâmetros do Mundo (NT / NF / NS)',
        file: 'Parâmetros do Mundo.md',
    },
    // Parte II: Mecânicas Centrais
    {
        id: 'rolling-dice',
        part: 'Mecânicas Centrais',
        icon: 'fa-dice-d20',
        title: 'Rolando Dados (Sistema d12)',
        file: 'Rolando Dados.md',
    },
    {
        id: 'conflict',
        part: 'Mecânicas Centrais',
        icon: 'fa-swords',
        title: 'Teste de Conflito',
        file: 'Teste de Conflito.md',
    },
    {
        id: 'results',
        part: 'Mecânicas Centrais',
        icon: 'fa-scale-balanced',
        title: 'Definindo o Resultado',
        file: 'Definindo o Resultado.md',
    },
    {
        id: 'coins',
        part: 'Mecânicas Centrais',
        icon: 'fa-coins',
        title: 'Moedas do Destino',
        file: 'Moedas do Destino.md',
    },
    {
        id: 'cards',
        part: 'Mecânicas Centrais',
        icon: 'fa-layer-group',
        title: 'Cartas de Ações Extras (25 Cartas)',
        file: 'Cartas de Ações Extras.md',
    },
    // Parte III: Criação e Progressão
    {
        id: 'character-creation-guide',
        part: 'Criação e Progressão',
        icon: 'fa-user-plus',
        title: 'Criação de Personagens',
        file: 'Criação de Personagens (Jogadores).md',
    },
    {
        id: 'character-creation-full',
        part: 'Criação e Progressão',
        icon: 'fa-id-card',
        title: 'Criando Personagem de Jogador (Completo)',
        file: 'Criando Personagem de Jogador.md',
    },
    {
        id: 'trade-class',
        part: 'Criação e Progressão',
        icon: 'fa-shield-halved',
        title: 'Ofício, Equipamentos e Poderes',
        file: 'Ofício ou Classe.md',
    },
    {
        id: 'knowledge',
        part: 'Criação e Progressão',
        icon: 'fa-graduation-cap',
        title: 'Conhecimentos (Níveis 1 a 5)',
        file: 'Conhecimentos.md',
    },
    {
        id: 'peculiarities',
        part: 'Criação e Progressão',
        icon: 'fa-Masks-theater',
        title: 'Peculiaridades (Vantagens e Desvantagens)',
        file: 'PECULIARIDADES.md',
    },
    {
        id: 'progression',
        part: 'Criação e Progressão',
        icon: 'fa-arrow-up-right-dots',
        title: 'Evolução de Personagens (XP e Loja)',
        file: 'Evolução de Personagens (XP).md',
    },
    // Parte IV: Catálogos Oficiais
    {
        id: 'list-knowledge',
        part: 'Catálogos Oficiais',
        icon: 'fa-books',
        title: 'Lista de Conhecimentos',
        file: 'Lista de Conhecimentos.md',
    },
    {
        id: 'list-advantages',
        part: 'Catálogos Oficiais',
        icon: 'fa-sparkles',
        title: 'Lista de Vantagens',
        file: 'Lista de Vantagens.md',
    },
    {
        id: 'list-disadvantages',
        part: 'Catálogos Oficiais',
        icon: 'fa-triangle-exclamation',
        title: 'Lista de Desvantagens',
        file: 'LISTA DE DESVANTAGEM.md',
    },
    // Parte V: Condução de Mesa
    {
        id: 'narrator',
        part: 'Condução de Mesa',
        icon: 'fa-crown',
        title: 'Guia do Narrador',
        file: 'Narrador.md',
    },
];

// Normalize FontAwesome free icons so every icon renders reliably in Foundry VTT.
const SAFE_ICONS = {
    'fa-swords': 'fa-burst',
    'fa-Masks-theater': 'fa-masks-theater',
    'fa-books': 'fa-book-bookmark',
    'fa-sparkles': 'fa-star',
};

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

function cleanObsidianMarkdown(raw) {
    let text = String(raw ?? '')
        .replace(/\r\n/g, '\n')
        .replace(/\u00A0/g, ' ')
        .replace(/\u2014/g, '-');

    // Remove YAML frontmatter.
    text = text.replace(/^---\n[\s\S]*?\n---\n*/m, '');

    // Remove vault-internal sections (Tarefas, Timeline, Estrutura de Arquivos).
    text = text.replace(
        /\n##\s+[^\n]*(?:Tarefas|Timeline|Estrutura de Arquivos)[\s\S]*?(?=\n##\s+|$)/gi,
        ''
    );

    // Remove Obsidian metadata tables (Criado por / Hub pai / Maturidade).
    text = text.replace(
        /\|[^\n]*Campo[^\n]*\|[^\n]*Valor[^\n]*\|\n\|[\s:|-]+\|\n(?:\|[^\n]*\|\n)*/gi,
        ''
    );

    // Strip wikilinks [[Target|Alias]] -> Alias, [[Target]] -> Target.
    text = text.replace(/\[\[([^\]|]+)\|([^\]]+)\]\]/g, '$2');
    text = text.replace(/\[\[([^\]]+)\]\]/g, '$1');

    // Remove leading H1 title (the chapter header renders it cleanly).
    text = text.replace(/^\s*#\s+[^\n]+\n+/, '');

    return text.trim();
}

function renderInline(text) {
    let out = escapeHtml(text);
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
    if (rows.length < 2) return { html: '', nextIndex: startIndex + 1 };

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
        .map(
            (cols) =>
                `<tr>${cols.map((c) => `<td>${renderInline(c)}</td>`).join('')}</tr>`
        )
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
                    toc.push({ id: slug, label: cleanTitle });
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
                blocks.push(`<blockquote class="brumas-codex-quote">${renderInline(joined)}</blockquote>`);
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
        const raw = readFileSync(join(SOURCE_DIR, entry.file), 'utf8');
        const cleaned = cleanObsidianMarkdown(raw);
        const parsed = markdownToCodex(cleaned, entry.id);
        return {
            id: entry.id,
            number: String(idx + 1).padStart(2, '0'),
            part: entry.part,
            icon: SAFE_ICONS[entry.icon] ?? entry.icon,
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
 * Auto-generated from docs/SISTEMA/*.md by tools/build-codex.mjs.
 * Complete Brumas RPG Rulebook chapters for the fullscreen Grimorio Hub (J).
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
