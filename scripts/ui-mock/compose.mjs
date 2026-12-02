// Builds the side-by-side page for one pair (mock on the left, built on the right) and the markdown table of the pairs checked.
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

/** HTML that shows the two shots next to each other; the image paths are relative to the page. */
export function sideBySideHtml({ mockFile, builtFile, title }) {
  return `<!doctype html><html><head><meta charset="utf-8"><title>${esc(title)}</title>
<style>body{margin:0;font:14px system-ui,sans-serif;background:#777;color:#fff}
.pair-row{display:flex;gap:8px;align-items:flex-start;padding:8px}
.pair-col{flex:1 1 0;min-width:0}.pair-col img{display:block;width:100%;height:auto}
.pair-label{padding:4px 0;font-weight:600}</style></head><body>
<div class="pair-row"><div class="pair-col"><div class="pair-label">Mock</div><img src="${esc(mockFile)}" alt="mock"></div>
<div class="pair-col"><div class="pair-label">Built</div><img src="${esc(builtFile)}" alt="built"></div></div>
</body></html>`;
}

/** Markdown table of the pairs: one row per pair with its status (`same`, `differs` or the problem). */
export function reportMarkdown(rows) {
  const lines = ['| View | Size | Theme | Mock | Built | Result |', '| --- | --- | --- | --- | --- | --- |'];
  for (const r of rows) {
    const cell = s => String(s ?? '').replace(/\|/g, '\\|').replace(/\n/g, ' ');
    lines.push(`| ${cell(r.view)} | ${cell(r.size)} | ${cell(r.theme)} | ${cell(r.mock)} | ${cell(r.built)} | ${cell(r.result)} |`);
  }
  return `${lines.join('\n')}\n`;
}
