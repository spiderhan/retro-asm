'use strict';
// The examples that come with the extension (examples/index.json): what to show in the pick list, and
// which files to copy where when one is opened. Nothing is ever written over.
// Nothing in here knows about VS Code.

const fs = require('fs');
const path = require('path');

const TARGET = 'retro-asm-examples';

// The commands the tour's buttons may run once an example is open.
const THEN = ['retroAsm.explainSelection', 'retroAsm.help', 'retroAsm.editSprite', 'retroAsm.playSound', 'retroAsm.showScreen', 'retroAsm.build', 'retroAsm.debug'];

/** Is there already a red dot on this line of this file? `breakpoints` is vscode.debug.breakpoints (lines count from 0). */
function hasDot(breakpoints, file, line) {
  // Windows paths (C:\...) don't care about capitals
  const same = (p) => { const n = path.normalize(p); return /^[a-z]:/i.test(n) ? n.toLowerCase() : n; };
  return (breakpoints || []).some(b => b && b.location && b.location.range.start.line === line && same(b.location.uri.fsPath) === same(file));
}

/** The line (counted from 0) to put the cursor on: the first line of code holding `words`, else the first comment holding them, else 0. */
function findLine(text, words) {
  if (!words) return 0;
  const lines = String(text).split(/\r?\n/);
  const code = lines.findIndex(l => l.includes(words) && !/^\s*(\*|;|\/\/|\\)/.test(l));
  return code >= 0 ? code : Math.max(0, lines.findIndex(l => l.includes(words)));
}

/** The list in <dir>/index.json. */
function load(dir) {
  return JSON.parse(fs.readFileSync(path.join(dir, 'index.json'), 'utf8'));
}

/** The examples with those for `chip` first. Otherwise the order of the list is kept. */
function forChip(list, chip) {
  return [...list.filter(e => e.chip === chip), ...list.filter(e => e.chip !== chip)];
}

/** The lines of the pick list. */
function pickItems(list, chip) {
  return forChip(list, chip).map(e => ({ label: e.title, description: e.about, example: e }));
}

/**
 * What opening an example means:
 * { files: [{ from, to, exists }], main }
 * `from` is the file inside the extension, `to` its place in <root>/retro-asm-examples/<example folder>/.
 * A file with `exists` set is already there, so it is left as it is.
 * `exists(file)` says whether a file is there.
 */
function copyPlan(example, examplesDir, root, exists) {
  const files = example.files.map(f => {
    const to = path.join(root, TARGET, ...f.split('/'));
    return { from: path.join(examplesDir, ...f.split('/')), to, exists: !!exists(to) };
  });
  return { files, main: path.join(root, TARGET, ...example.main.split('/')) };
}

module.exports = { TARGET, THEN, load, findLine, hasDot, forChip, pickItems, copyPlan };
