// Turns what the pages already write as plain Markdown into parts of the manual, so that they still read well on GitHub.

/** "option + S", "Ctrl+A" or "⌘A", but not a mark such as "+" or a command. */
const KEYS = /^(option|Alt|Ctrl|⌘)(?: ?\+ ?(.+)|([A-Z]))?$/;
const COPY =
  '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 9h11v11H9zM5 15H4V4h11v1"/></svg>';

const textOf = (inline) => inline.children.map((token) => token.content).join('');

/** "## 1. Ask" gets a number that stands out. The address of the heading stays as it is. */
function numberSteps({ tokens, Token }) {
  for (const [i, { type }] of tokens.entries()) {
    const first = type === 'heading_open' && tokens[i + 1].children[0];
    const [, number, rest] = (first && /^(\d+)\. (.+)$/.exec(first.content)) || [];
    if (!number) continue;
    first.content = rest;
    const mark = new Token('html_inline', '', 0);
    // The point is only read and copied.
    mark.content = `<span class="step">${number}<i>. </i></span>`;
    tokens[i + 1].children.unshift(mark);
  }
}

/** On a phone the cells of a row are one below the other, so each has to say what it is, also to a screen reader. */
function labelCells({ tokens }) {
  const ROLES = {
    table_open: 'table',
    thead_open: 'rowgroup',
    tbody_open: 'rowgroup',
    tr_open: 'row',
    th_open: 'columnheader',
    td_open: 'cell',
  };
  let names = [];
  let column = 0;
  for (const [i, token] of tokens.entries()) {
    if (ROLES[token.type]) token.attrSet('role', ROLES[token.type]);
    if (token.type === 'table_open') names = [];
    if (token.type === 'tr_open') column = 0;
    if (token.type === 'th_open') names.push(textOf(tokens[i + 1]));
    if (token.type !== 'td_open') continue;
    // With two columns, the second one plainly belongs to the first.
    if (column && names.length > 2) token.attrSet('data-label', names[column]);
    column++;
  }
}

/** What is copied has the lines of the example. Vue would make a space of a plain line break. */
function keepLines({ tokens }) {
  let inside = false;
  for (const { type, children } of tokens) {
    if (type === 'blockquote_open') inside = true;
    if (type === 'blockquote_close') inside = false;
    if (!inside || !children) continue;
    for (const child of children) if (child.type === 'softbreak') child.type = 'hardbreak';
  }
}

export function manualParts(md) {
  md.core.ruler.push('keep_lines', keepLines);
  md.core.ruler.push('number_steps', numberSteps);
  md.core.ruler.push('label_cells', labelCells);
  const { rules } = md.renderer;
  const { image, code_inline: code } = rules;
  rules.table_open = (tokens, i, options, env, self) => self.renderToken(tokens, i, options);
  rules.image = (...args) =>
    `<button class="picture" type="button" title="大きく表示">${image(...args)}</button>`;
  rules.code_inline = (tokens, i, ...rest) => {
    const [, first, second, letter] = KEYS.exec(tokens[i].content) ?? [];
    if (!first) return code(tokens, i, ...rest);
    const keys = [first, second ?? letter].filter(Boolean);
    return `<span class="keys">${keys.map((key) => `<kbd>${md.utils.escapeHtml(key)}</kbd>`).join('')}</span>`;
  };
  // Every quote in the manual is something to say to Claude.
  rules.blockquote_open = () =>
    `<div class="ask"><div class="who">Claude への頼み方<button class="copy-ask" type="button">${COPY}<span>コピー</span></button></div><blockquote>`;
  rules.blockquote_close = () => '</blockquote></div>';
}
