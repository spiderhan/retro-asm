'use strict';
// The page that shows the TI's screen beside your code while you debug. It loads nothing from outside.
// The extension works out the picture (lib/tiscreen.js) and sends it as colour numbers.

const T = require('./tiscreen');

const STYLE = `
:root { color-scheme: light dark; }
body { font-family: var(--vscode-font-family); font-size: var(--vscode-font-size); color: var(--vscode-foreground); background: var(--vscode-editor-background); margin: 0; padding: 14px 18px 24px; line-height: 1.45; }
#state { font-weight: 600; margin-bottom: 8px; }
.muted { color: var(--vscode-descriptionForeground); font-size: .92em; margin-top: 8px; max-width: 60em; }
#box { max-width: 768px; border-radius: 6px; outline: none; padding: 3px; border: 2px solid transparent; cursor: pointer; }
#box:focus { border-color: var(--vscode-focusBorder); }
#keys { font-weight: 600; margin-top: 6px; }
canvas { display: block; background: #15151b; border-radius: 4px; image-rendering: pixelated; width: 100%; max-width: 768px; aspect-ratio: 4 / 3; box-shadow: 0 0 0 1px var(--vscode-widget-border, #8884); }
`;

const SCRIPT = `
const vscode = acquireVsCodeApi();
const $ = (id) => document.getElementById(id);
const pal = ${JSON.stringify(T.PALETTE)}.map(c => [parseInt(c.slice(1, 3), 16), parseInt(c.slice(3, 5), 16), parseInt(c.slice(5, 7), 16)]);
function paint(b64) {
  const s = atob(b64), ctx = $('cv').getContext('2d'), img = ctx.createImageData(${T.W}, ${T.H});
  for (let i = 0; i < s.length; i++) { const c = pal[s.charCodeAt(i)] || pal[1]; img.data[i * 4] = c[0]; img.data[i * 4 + 1] = c[1]; img.data[i * 4 + 2] = c[2]; img.data[i * 4 + 3] = 255; }
  ctx.putImageData(img, 0, 0);
}
window.addEventListener('message', (e) => {
  const m = e.data; if (!m || m.type !== 'state') return;
  $('state').textContent = m.state; $('about').textContent = m.about || '';
  if (m.pixels) paint(m.pixels);
});
// Typing: while the picture has the focus, your keys are the TI's keys.
const KEYS = ${JSON.stringify(T.KEYS)};
const down = new Set(), box = $('box');
const hint = (on) => { $('keys').textContent = on ? 'Typing goes to the TI now.' : 'Click the picture, then type: your keys go to the TI.'; };
box.addEventListener('keydown', (e) => {
  const id = KEYS[e.code]; if (!id) return;
  e.preventDefault(); e.stopPropagation();
  if (e.repeat || down.has(id)) return;
  down.add(id); vscode.postMessage({ type: 'key', id, down: true });
});
box.addEventListener('keyup', (e) => {
  const id = KEYS[e.code]; if (!id) return;
  e.preventDefault();
  if (down.delete(id)) vscode.postMessage({ type: 'key', id, down: false });
});
box.addEventListener('focus', () => hint(true));
box.addEventListener('blur', () => { hint(false); if (down.size) { down.clear(); vscode.postMessage({ type: 'keysoff' }); } });
hint(false);
vscode.postMessage({ type: 'ready' });
`;

const BODY = `
<div id="state">Starting...</div>
<div id="box" tabindex="0"><canvas id="cv" width="${T.W}" height="${T.H}" aria-label="The TI-99/4A's screen. Click it, then type: your keys go to the TI."></canvas></div>
<div id="keys"></div>
<div class="muted" id="about"></div>
<div class="muted">This is drawn from the TI's own video memory, so it is right after every step. MAME's window only catches up when the program runs.</div>
<div class="muted">You can type here instead of in MAME's window (which loses the keyboard to its own debug window at every stop). Alt is FCTN. The arrow keys and Tab are joystick 1 and its fire button. The TI only sees a key while the program is running.</div>`;

function page(nonce, cspSource) {
  return `<!DOCTYPE html><html><head><meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src ${cspSource || ''} 'unsafe-inline'; script-src 'nonce-${nonce}';">
<title>TI screen</title><style>${STYLE}</style></head><body>${BODY}<script nonce="${nonce}">${SCRIPT}</script></body></html>`;
}

module.exports = { page, SCRIPT };
