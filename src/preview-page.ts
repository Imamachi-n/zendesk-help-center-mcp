const ENTITIES: Record<string, string> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
};
const escape = (text: string) => text.replace(/[&<>"']/g, (c) => ENTITIES[c] ?? c);

interface Content {
  title: string;
  body: string;
}

export interface PreviewPage {
  changeId: string;
  heading: string;
  baseUrl: string;
  before: Content | undefined;
  after: Content;
  diff: string[];
  warnings: string[];
}

const FRAME_STYLE = `body{font:16px/1.7 system-ui;margin:16px}
img,iframe{max-width:100%;height:auto}
table{border-collapse:collapse}td,th{border:1px solid #ccc;padding:4px 8px}`;

const PAGE_STYLE = `body{font:14px/1.6 system-ui;margin:24px;color:#222;background:#fff}
main{display:grid;grid-template-columns:1fr 1fr;gap:16px}
main iframe{width:100%;height:75vh;border:1px solid #ccc}
.diff{font-family:ui-monospace,monospace;white-space:pre-wrap;overflow-wrap:anywhere;border:1px solid #ccc;padding:8px}
.add{background:#e6ffec}.del{background:#ffebe9}
.warn{background:#fff8c5;padding:8px 8px 8px 28px}`;

/** Article HTML only ever appears inside fully sandboxed frames, so its scripts cannot run. */
export function renderPreviewPage(page: PreviewPage): string {
  const frame = (label: string, content: Content | undefined) => {
    if (!content) return `<section><h2>${label}</h2><p>(none)</p></section>`;
    const doc = `<!doctype html><meta charset="utf-8"><base href="${escape(page.baseUrl)}"><style>${FRAME_STYLE}</style><h1>${escape(content.title)}</h1>${content.body}`;
    return `<section><h2>${label}</h2><iframe sandbox="" srcdoc="${escape(doc)}"></iframe></section>`;
  };
  const diff = page.diff
    .map((line) => `<div class="${line.startsWith('+') ? 'add' : 'del'}">${escape(line)}</div>`)
    .join('');
  const warnings = page.warnings.length
    ? `<ul class="warn">${page.warnings.map((w) => `<li>${escape(w)}</li>`).join('')}</ul>`
    : '';
  return `<!doctype html>
<html><head><meta charset="utf-8"><title>${escape(page.heading)}</title><style>${PAGE_STYLE}</style></head>
<body>
<h1>${escape(page.heading)}</h1>
<p>Change ID: <code>${escape(page.changeId)}</code></p>
${warnings}
<main>${frame('Before', page.before)}${frame('After', page.after)}</main>
<h2>Text changes</h2>
<div class="diff">${diff || 'No visible text changes'}</div>
</body></html>
`;
}
