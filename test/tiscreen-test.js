'use strict';
// The TI screen panel's picture: each screen mode, sprites, and the screen switched off. Made-up data only.
const assert = require('assert');
const T = require('../lib/tiscreen');
const at = (p, x, y) => p.pixels[y * T.W + x];
const fresh = () => Buffer.alloc(16384);

{ // graphics: square 1 of the top row shows shape 1, white on light blue
  const v = fresh(); v[1] = 1; v[0x808] = 0x80; v[0x380] = 0xF5; v[0x300] = 0xD0;
  const p = T.draw(v, [0, 0xE0, 0, 0x0E, 1, 6, 0, 0xF7]);
  assert.strictEqual(p.mode, 'graphics'); assert.strictEqual(at(p, 8, 0), 15); assert.strictEqual(at(p, 9, 0), 5);
  // colour 0 is see-through: the backdrop shows
  v[0x380] = 0xF0; assert.strictEqual(at(T.draw(v, [0, 0xE0, 0, 0x0E, 1, 6, 0, 0xF7]), 9, 0), 7);
  // the screen switched off is all backdrop
  const off = T.draw(v, [0, 0xA0, 0, 0x0E, 1, 6, 0, 0xF7]); assert.strictEqual(off.on, false); assert.ok(off.pixels.every(c => c === 7));
}
{ // text: letters are 6 wide and start 6 in from the left (as in MAME)
  const v = fresh(); v[0] = 1; v[0x808] = 0xFC;
  const p = T.draw(v, [0, 0xF0, 0, 0x0E, 1, 6, 0, 0xF4]);
  assert.strictEqual(p.mode, 'text'); assert.strictEqual(at(p, 5, 0), 4); assert.strictEqual(at(p, 6, 0), 15); assert.strictEqual(at(p, 11, 0), 15); assert.strictEqual(at(p, 12, 0), 4);
}
{ // bitmap: the bottom third has its own shapes and colours
  const v = fresh(); v[0x1800 + 512] = 1; v[0x1000 + 8] = 0xFF; v[0x2000 + 0x1000 + 8] = 0x60; v[0x1B00] = 0xD0;
  const p = T.draw(v, [2, 0xE0, 6, 0xFF, 3, 0x36, 7, 1]);
  assert.strictEqual(p.mode, 'bitmap'); assert.strictEqual(at(p, 0, 128), 6); assert.strictEqual(at(p, 0, 0), 1);
}
{ // multicolour: two blocks across a square
  const v = fresh(); v[0x800] = 0x2A; v[0x300] = 0xD0;
  const p = T.draw(v, [0, 0xE8, 0, 0x0E, 1, 6, 0, 1]);
  assert.strictEqual(at(p, 0, 0), 2); assert.strictEqual(at(p, 4, 0), 10);
}
{ // sprites: one row lower than the number says, sprite 0 in front, four on a row, >D0 ends the list
  const v = fresh(); v[0x800 + 8] = 0xFF;
  const spr = (i, y, x, c) => v.set([y, x, 1, c], 0x300 + i * 4);
  spr(0, 9, 20, 6); spr(1, 9, 24, 2); spr(2, 9, 60, 3); spr(3, 9, 80, 4); spr(4, 9, 100, 5); v[0x300 + 20] = 0xD0; spr(6, 50, 20, 8);
  const r = [0, 0xC0, 0, 0x0E, 0, 6, 1, 1];
  let p = T.draw(v, r);
  assert.strictEqual(at(p, 20, 9), 1); assert.strictEqual(at(p, 20, 10), 6); assert.strictEqual(at(p, 24, 10), 6); assert.strictEqual(at(p, 28, 10), 2);
  assert.strictEqual(at(p, 80, 10), 4); assert.strictEqual(at(p, 100, 10), 1, 'a fifth sprite on a row is not shown'); assert.strictEqual(at(p, 20, 51), 1, 'nothing after the end of the list');
  r[1] |= 1; p = T.draw(v, r); assert.strictEqual(at(p, 35, 11), 6, 'double size'); assert.strictEqual(at(p, 36, 11), 2);
}
{ // the page's script is sound JavaScript and loads nothing from outside
  const H = require('../lib/tiscreen-html'); new Function('acquireVsCodeApi', 'document', 'window', H.SCRIPT); assert.ok(!/https?:/.test(H.page('n', 'x')));
}
{ // typing in the panel: a key goes down once (no repeats), comes up, and leaving the picture lets go of everything
  const H = require('../lib/tiscreen-html');
  const els = {}, sent = [];
  const el = (id) => els[id] || (els[id] = { h: {}, textContent: '', addEventListener(n, f) { this.h[n] = f; }, getContext: () => ({ createImageData: () => ({ data: [] }), putImageData() {} }) });
  new Function('acquireVsCodeApi', 'document', 'window', 'atob', H.SCRIPT)(() => ({ postMessage: (m) => sent.push(m) }), { getElementById: el }, { addEventListener() {} }, (s) => Buffer.from(s, 'base64').toString('binary'));
  const ev = (code, repeat) => ({ code, repeat: !!repeat, preventDefault() { this.stopped = true; }, stopPropagation() {} });
  const box = els.box.h; sent.length = 0;
  box.keydown(ev('KeyQ')); box.keydown(ev('KeyQ', true)); box.keydown(ev('KeyQ')); box.keyup(ev('KeyQ')); box.keyup(ev('KeyQ'));
  assert.deepStrictEqual(sent, [{ type: 'key', id: 'q', down: true }, { type: 'key', id: 'q', down: false }]);
  const f5 = ev('F5'); box.keydown(f5); assert.ok(!f5.stopped && sent.length === 2, 'keys the TI does not have are left to VS Code');
  box.keydown(ev('AltLeft')); box.keydown(ev('Equal')); box.blur();
  assert.deepStrictEqual(sent.slice(2), [{ type: 'key', id: 'fctn', down: true }, { type: 'key', id: '=', down: true }, { type: 'keysoff' }]);
  box.keyup(ev('Equal')); assert.strictEqual(sent.length, 5, 'nothing more after everything was let go');
  assert.ok(T.KEY_NAMES.has('joyleft') && !T.KEY_NAMES.has('quit') && [...T.KEY_NAMES].every(k => /^[a-z0-9=.,\/;]+$/.test(k)), 'key names are plain words');
}
console.log('tiscreen-test: all good');
