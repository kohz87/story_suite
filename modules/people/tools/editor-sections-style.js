/* The look of NPC State's dossier editor laid out in sections inside the edit window (./editor-sections.js): the edit window's own tokens
   (--g-*, ui/css/edit-window.css), a list beside the open section when the window is wide, the list or one section on a phone. */
const STYLE_ID = 'people_editor_sections_styles';

const CSS = `
.ppl-editor-host #people_editor_content{display:block}
.pes{container:pes / inline-size;color:var(--g-text,#d8d8e2);font-weight:700}
.pes [hidden]{display:none!important}
.pes-state{display:flex;flex-wrap:wrap;gap:6px 10px;align-items:center;margin:0 0 10px;font-size:12.5px;color:var(--g-soft,#a3a6bb)}
.pes-pill{flex:none;border-radius:999px;padding:1px 9px;background:#123326;color:#7fe0b0;font-weight:800;font-size:12px}
.pes-state .delta-editor-life-control{display:flex;flex-wrap:wrap;align-items:center;gap:6px;margin-left:auto}
.pes-state .delta-editor-life-control label{display:flex;align-items:center;gap:6px;margin:0}
.pes-state .delta-editor-life-control select{width:auto;min-width:0;margin:0}
.pes-state .delta-editor-life-control .menu_button{margin:0;width:auto}
.pes-state [data-delta-life-status]{display:none}
.pes-body{display:grid;grid-template-columns:minmax(0,1fr);gap:0}
.pes-nav{display:grid;gap:2px;align-content:start}
.pes-nav button{display:grid;gap:1px;width:100%;margin:0;padding:10px;border:0;border-bottom:1px solid var(--g-rule,#26283a);border-radius:0;background:none;color:inherit;font:inherit;text-align:left;cursor:pointer}
.pes-nav b{font-weight:800;font-size:14px;color:var(--g-ink,#ecebf3)}
.pes-nav small{font-weight:700;font-size:12.5px;color:var(--g-muted,#8f92ad);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.pes-nav button.on{background:var(--g-on,#2c2e3c);border-radius:10px;border-bottom-color:transparent}
.pes-pane{display:none;gap:12px;align-content:start}
.pes[data-open] .pes-nav{display:none}
.pes-pane[data-on]{display:grid}
.pes-pane h3{margin:0;font-size:17px;font-weight:900;color:var(--g-ink,#ecebf3)}
.pes-back{justify-self:start;margin:0;padding:4px 2px;border:0;background:none;color:var(--g-soft,#a3a6bb);font:inherit;font-weight:800;cursor:pointer}
.pes-back+h3{display:none}
.pes-fields{display:grid;grid-template-columns:minmax(0,1fr);gap:12px}
.pes-fields label,.pes .delta-editor-section-grid>label{display:grid;gap:4px;margin:0;font-size:12.5px;font-weight:800;color:var(--g-soft,#a3a6bb)}
.pes .pes-l{color:var(--g-soft,#a3a6bb)}
.pes .text_pole{width:100%;max-width:100%;margin:0}
.pes textarea.text_pole{min-height:64px;resize:vertical}
.pes label.ppl-editor-lock{display:flex;flex-wrap:wrap;align-items:center;gap:4px 8px;color:var(--g-text,#d8d8e2)}
.pes label.ppl-editor-lock .pes-h{flex-basis:100%;padding-left:26px;color:var(--g-muted,#8f92ad);font-weight:700}
.pes .delta-editor-appearance-forms{margin:0;padding:0;border:0;background:none}
.pes .delta-editor-appearance-forms>h4,.pes .delta-editor-appearance-actions{display:none}
.pes .delta-editor-section-grid{display:grid;grid-template-columns:minmax(0,1fr);gap:12px}
.pes .ppl-editor-stats{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:8px}
.pes .ppl-editor-notes{display:grid;gap:6px}
.pes .ppl-editor-portrait-overrides{display:block!important}
.pes-add{display:flex;flex-wrap:wrap;gap:6px;align-items:center;font-size:12.5px;color:var(--g-muted,#8f92ad)}
.pes-chip{margin:0;padding:3px 10px;border:1px dashed var(--g-fieldline,#3a3c48);border-radius:999px;background:none;color:var(--g-text,#d8d8e2);font:inherit;font-size:12.5px;font-weight:800;cursor:pointer}
@container pes (min-width: 600px){
  .pes-body{grid-template-columns:200px minmax(0,1fr);gap:16px}
  .pes .pes-nav,.pes[data-open] .pes-nav{display:grid;border-right:1px solid var(--g-line,#2a2b33);padding-right:8px}
  .pes-nav button{border-bottom:0;border-radius:10px}
  .pes-back{display:none}
  .pes-back+h3{display:block}
  .pes-fields,.pes .delta-editor-section-grid{grid-template-columns:minmax(0,1fr) minmax(0,1fr)}
  .pes-fields>.pes-wide,.pes .delta-editor-section-grid>.pes-wide,.pes .delta-editor-appearance-forms{grid-column:1/-1}
}`;

/** Adds the stylesheet once. */
export function injectEditorSectionStyles(doc = globalThis.document) {
    if (!doc || doc.getElementById(STYLE_ID)) return;
    const style = doc.createElement('style');
    style.id = STYLE_ID;
    style.textContent = CSS;
    doc.head.append(style);
}
