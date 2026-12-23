'use strict';
// Draws what a TI-99/4A would show right now, from the video chip's own memory (16K) and its eight
// registers. The debugger reads both from MAME when the program stops. MAME only redraws its own window
// while the program runs, so while you step this is the picture that is up to date.
// Nothing in here knows about VS Code or MAME.

const { PALETTE } = require('./screen');

const W = 256, H = 192;

// Keys you can press in the TI screen panel: the key on your keyboard (by where it sits) -> the TI's key.
// Alt is the TI's FCTN key. The arrow keys and Tab are joystick 1 and its fire button.
const KEYS = { Space: 'space', Enter: 'enter', NumpadEnter: 'enter', ShiftLeft: 'shift', ShiftRight: 'shift', ControlLeft: 'ctrl', ControlRight: 'ctrl', AltLeft: 'fctn', AltRight: 'fctn',
  Equal: '=', Period: '.', Comma: ',', Slash: '/', Semicolon: ';',
  ArrowLeft: 'joyleft', ArrowRight: 'joyright', ArrowUp: 'joyup', ArrowDown: 'joydown', Tab: 'joyfire' };
for (const c of 'ABCDEFGHIJKLMNOPQRSTUVWXYZ') KEYS['Key' + c] = c.toLowerCase();
for (const d of '0123456789') KEYS['Digit' + d] = d;
const KEY_NAMES = new Set(Object.values(KEYS));

/** Which way of drawing the screen the registers ask for. */
function modeOf(regs) {
  if (regs[1] & 0x10) return 'text';
  if (regs[1] & 0x08) return 'multicolour';
  return regs[0] & 0x02 ? 'bitmap' : 'graphics';
}

const MODE_NAMES = { text: 'text (40 letters across)', multicolour: 'multicolour (big blocks)', bitmap: 'bitmap', graphics: 'graphics (32 squares across)' };

/** The picture as one colour number (0-15) for each of 256 x 192 dots. `vram` is 16384 bytes, `regs` 8 bytes. */
function draw(vram, regs) {
  const px = new Uint8Array(W * H);
  const back = regs[7] & 15;
  px.fill(back || 1);
  const on = (regs[1] & 0x40) !== 0;
  const mode = modeOf(regs);
  if (!on) return { pixels: px, mode, on };
  const at = (a) => vram[a & 0x3FFF];
  const names = (regs[2] & 15) << 10;
  const shapes = (regs[4] & 7) << 11;
  const put = (x, y, c) => { if (c) px[y * W + x] = c; };

  if (mode === 'text') {
    const ink = regs[7] >> 4;
    for (let y = 0; y < H; y++) for (let col = 0; col < 40; col++) {
      const bits = at(shapes + at(names + (y >> 3) * 40 + col) * 8 + (y & 7));
      for (let b = 0; b < 6; b++) if (bits & (0x80 >> b)) put(6 + col * 6 + b, y, ink);
    }
    return { pixels: px, mode, on };                    // text mode shows no sprites
  }

  for (let y = 0; y < H; y++) for (let col = 0; col < 32; col++) {
    const ch = at(names + (y >> 3) * 32 + col);
    if (mode === 'multicolour') {
      const two = at(shapes + ch * 8 + ((y >> 2) & 7));
      for (let b = 0; b < 8; b++) put(col * 8 + b, y, b < 4 ? two >> 4 : two & 15);
      continue;
    }
    let bits, colour;
    if (mode === 'bitmap') {
      const n = (((y >> 6) << 8) + ch) * 8 + (y & 7);    // each third of the screen has its own 256 shapes
      bits = at(((regs[4] & 4) << 11) + (n & (((regs[4] & 3) << 11) | 0x7FF)));
      colour = at(((regs[3] & 0x80) << 6) + (n & (((regs[3] & 0x7F) << 6) | 0x3F)));
    } else {
      bits = at(shapes + ch * 8 + (y & 7));
      colour = at((regs[3] << 6) + (ch >> 3));
    }
    for (let b = 0; b < 8; b++) put(col * 8 + b, y, bits & (0x80 >> b) ? colour >> 4 : colour & 15);
  }
  sprites(px, at, regs);
  return { pixels: px, mode, on };
}

/** The sprites, the way the chip does it: sprite 0 is in front, and only four show on one row. */
function sprites(px, at, regs) {
  const list = (regs[5] & 0x7F) << 7, shapes = (regs[6] & 7) << 11;
  const big = (regs[1] & 2) !== 0, zoom = regs[1] & 1 ? 2 : 1;
  const size = big ? 16 : 8;
  for (let y = 0; y < H; y++) {
    const taken = new Uint8Array(W);
    let shown = 0;
    for (let i = 0; i < 32; i++) {
      const top = at(list + i * 4);
      if (top === 0xD0) break;                           // >D0 ends the list
      const row = y - ((top > 0xE0 ? top - 256 : top) + 1);
      if (row < 0 || row >= size * zoom) continue;
      if (++shown > 4) break;
      const flags = at(list + i * 4 + 3), c = flags & 15;
      const left = at(list + i * 4 + 1) - (flags & 0x80 ? 32 : 0);
      const name = big ? at(list + i * 4 + 2) & 0xFC : at(list + i * 4 + 2);
      const r = Math.floor(row / zoom);
      const bits = (at(shapes + name * 8 + r) << 8) | (big ? at(shapes + name * 8 + 16 + r) : 0);
      for (let b = 0; b < size; b++) {
        if (!(bits & (0x8000 >> b))) continue;
        for (let z = 0; z < zoom; z++) {
          const x = left + b * zoom + z;
          if (x < 0 || x >= W || taken[x]) continue;
          if (c) { taken[x] = 1; px[y * W + x] = c; }      // a see-through sprite hides nothing
        }
      }
    }
  }
}

module.exports = { W, H, PALETTE, MODE_NAMES, KEYS, KEY_NAMES, modeOf, draw };
