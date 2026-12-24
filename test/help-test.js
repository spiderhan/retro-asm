// The "What can I do?" list: every command it runs exists, its keys are the ones really bound, no
// command is left out, and lines for one computer are hidden on the others.  Run: node test/help-test.js
const path = require('path'), fs = require('fs');
const H = require('../lib/help');
const EX = require('../lib/examples');

let failed = 0;
const ok = (name, cond, extra) => { console.log((cond ? 'ok   ' : 'FAIL ') + name + (cond || extra === undefined ? '' : '  ' + JSON.stringify(extra))); if (!cond) failed++; };
const pkg = JSON.parse(fs.readFileSync(path.join(__dirname, '../package.json'), 'utf8'));
const examples = EX.load(path.join(__dirname, '../examples'));

// commands that VS Code itself provides (views get a ".focus" command of their own)
const BUILT_IN = ['workbench.actions.view.problems', 'workbench.action.navigateBack', 'workbench.action.gotoSymbol', 'workbench.action.showAllSymbols',
  'workbench.action.openSettings', 'outline.focus', 'editor.action.quickFix', 'editor.action.revealDefinition', 'editor.action.goToReferences', 'editor.action.rename',
  'retroAsm.thisLine.focus', 'retroAsm.registers.focus', 'retroAsm.hardware.focus',
  // the four panels of VS Code's Run and Debug side bar
  'workbench.debug.action.focusVariablesView', 'workbench.debug.action.focusWatchView', 'workbench.debug.action.focusCallStackView', 'workbench.debug.action.focusBreakpointsView'];
// our own commands that make no sense as a help line
const NOT_IN_HELP = ['retroAsm.panel.refresh', 'retroAsm.panel.goto', 'retroAsm.showPanel', 'retroAsm.help'];

const declared = pkg.contributes.commands.map(c => c.command);
const views = pkg.contributes.views.retroAsm.map(v => v.id);
const all = (list) => list.flatMap(g => g.lines || [g]);
const groupsOf = (list) => list.filter(g => g.lines);

for (const chip of [null, 'tms9900', 'z80', 'z80n', '6502', 'bbc', 'gpl', 'bbcbasic', 'mychip']) for (const mac of [false, true]) {
  const lines = all(H.helpFor(chip, mac, examples));
  const unknown = lines.filter(l => l.command && !declared.includes(l.command) && !BUILT_IN.includes(l.command));
  ok(`${chip} ${mac ? 'Mac' : 'PC'}: every command exists`, unknown.length === 0, unknown.map(l => l.command));
  ok(`${chip} ${mac ? 'Mac' : 'PC'}: every line says how`, lines.every(l => l.label && l.tooltip));
}
ok('every ".focus" command is for a view we have', BUILT_IN.filter(c => c.startsWith('retroAsm.')).every(c => views.includes(c.replace(/\.focus$/, ''))));
ok('the help view is first in the side panel', views[0] === 'retroAsm.help', views);

// ---- keys: exactly what package.json binds ----
for (const mac of [false, true]) {
  const lines = all(H.helpFor(null, mac, examples));
  const bound = new Map(pkg.contributes.keybindings.map(k => [k.command, (mac && k.mac) || k.key]));
  const wrong = lines.filter(l => l.command && declared.includes(l.command) && l.key !== bound.get(l.command));
  ok(`${mac ? 'Mac' : 'PC'}: keys shown for our commands are the ones bound`, wrong.length === 0, wrong.map(l => [l.command, l.key, bound.get(l.command)]));
  ok(`${mac ? 'Mac' : 'PC'}: every bound key is shown`, [...bound].every(([c, k]) => lines.some(l => l.command === c && l.key === k)), [...bound.keys()].filter(c => !lines.some(l => l.command === c && l.key)));
}
ok('KEYS has nothing package.json does not bind', Object.keys(H.KEYS).every(c => pkg.contributes.keybindings.some(k => k.command === c)));

// ---- nothing forgotten ----
{
  const used = new Set(all(H.helpFor(null, false, examples)).map(l => l.command));
  const missing = declared.filter(c => !used.has(c) && !NOT_IN_HELP.includes(c));
  ok('every command in package.json is in the help', missing.length === 0, missing);
}

// ---- chips ----
const labels = (chip, mac) => all(H.helpFor(chip, mac, examples)).map(l => l.label);
const commands = (chip) => all(H.helpFor(chip, false, examples)).map(l => l.command);
const TI_ONLY = ['retroAsm.debug', 'retroAsm.runInMame', 'retroAsm.playSound', 'retroAsm.showScreen', 'retroAsm.editScreenInPixelEditor', 'retroAsm.newGameFromKit', 'retroAsm.convertToXas99'];
ok('TI-99/4A lines show for the TI, with no suffix', TI_ONLY.every(c => commands('tms9900').includes(c)) && !labels('tms9900').some(l => l.endsWith('(TI-99/4A)') && !l.startsWith('Example:')));
for (const chip of ['z80', 'z80n', '6502', 'bbc', 'gpl', 'bbcbasic', 'mychip']) ok(`TI-99/4A lines are hidden for ${chip}`, !TI_ONLY.some(c => commands(chip).includes(c)) && !groupsOf(H.helpFor(chip, false, examples)).some(g => g.label === 'Step through a program' || g.label === 'Make a game from blocks'));
ok('with no file open they are listed, and say TI-99/4A', TI_ONLY.every(c => commands(null).includes(c)) && labels(null).includes('Run in MAME (TI-99/4A)'));
ok('with no file open there is "Open an example"', labels(null).includes('Open an example'));
ok('GPL has no registers, timing or emulator lines', !['retroAsm.registers.focus', 'retroAsm.toggleCycles', 'retroAsm.buildAndRun'].some(c => commands('gpl').includes(c)) && commands('gpl').includes('retroAsm.build'));
ok('a BASIC listing has no build or tidy lines', !['retroAsm.build', 'retroAsm.lineUp'].some(c => commands('bbcbasic').includes(c)));
{
  const ex = (chip) => all(H.helpFor(chip, false, examples)).filter(l => l.label.startsWith('Example:')).map(l => l.args[0]);
  ok('one line for each example that fits the chip', ex('z80').join() === examples.filter(e => e.chip === 'z80').map(e => e.id).join(), ex('z80'));
  ok('every example when no file is open', ex(null).length === examples.length);
  ok('a BASIC listing gets the BBC examples', ex('bbcbasic').includes('basic'));
}

// ---- the tour is the first thing in the list, not inside a group ----
for (const chip of [null, 'tms9900', 'z80', 'gpl', 'bbcbasic']) {
  const first = H.helpFor(chip, false, examples)[0];
  ok(`${chip}: "Take the tour" is at the very top`, !first.lines && first.command === 'retroAsm.tour' && first.label === 'Take the tour', first);
}

// ---- Mac keys ----
const key = (mac, command) => all(H.helpFor('tms9900', mac, examples)).find(l => l.command === command).description;
ok('Windows keys on Windows', key(false, 'retroAsm.explainSelection') === 'Ctrl+Alt+E' && key(false, 'workbench.action.navigateBack') === 'Alt+Left');
ok('Mac keys on a Mac', key(true, 'retroAsm.explainSelection') === 'Cmd+Option+E' && key(true, 'retroAsm.lineUp') === 'Shift+Option+L' && key(true, 'workbench.action.navigateBack') === 'Ctrl+-');

// ---- the debugger's left-hand column ----
{
  const g = groupsOf(H.helpFor('tms9900', false, examples)).find(x => x.label === 'Step through a program');
  for (const [name, view, words] of [
    ['Variables', 'Variables', ['PC', 'WP', 'ST', 'Status flags', 'Workspace (R0-R15)', 'hex', 'MOVB', 'double-click']],
    ['Watch', 'Watch', ['R3', 'label', '>8300', 'word']],
    ['Call Stack', 'CallStack', ['via R11', 'guess', 'Click a line']],
    ['Breakpoints', 'Breakpoints', ['Untick', 'Function Breakpoints', 'condition', 'hit count']]
  ]) {
    const line = g.lines.find(l => l.label.startsWith(name + ':'));
    ok(`${name}: has a line that goes to the panel and explains it`, line && line.command === `workbench.debug.action.focus${view}View` && line.say === true && words.every(w => line.tooltip.includes(w)), line);
  }
  ok('the panel lines are only for the TI', !commands('z80').some(c => String(c).startsWith('workbench.debug.')));
}

// ---- the reminders for stepping through ----
{
  const g = groupsOf(H.helpFor('tms9900', false, examples)).find(x => x.label === 'Step through a program');
  const text = g.lines.map(l => `${l.description} ${l.label} ${l.tooltip}`).join('\n');
  ok('the debugging reminders are all there', ['yellow line', 'about to run', 'F10', 'F5', 'Shift+F5', 'Workspace (R0-R15)', 'TI screen', 'MOVB', 'first two digits'].every(w => text.includes(w)), text);
}

console.log(failed ? `\n${failed} FAILED` : '\nhelp-test: all good');
process.exit(failed ? 1 : 0);
