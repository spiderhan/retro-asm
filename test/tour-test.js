// The guided tour (package.json, "walkthroughs"): every button and tick names a command we have, the
// examples and lines it opens are there, and each step has its page.  Run: node test/tour-test.js
const path = require('path'), fs = require('fs');
const EX = require('../lib/examples');

let failed = 0;
const ok = (name, cond, extra) => { console.log((cond ? 'ok   ' : 'FAIL ') + name + (cond || extra === undefined ? '' : '  ' + JSON.stringify(extra))); if (!cond) failed++; };
const root = path.join(__dirname, '..');
const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
const examples = EX.load(path.join(root, 'examples'));
// ours, and the one VS Code command a button uses
const declared = pkg.contributes.commands.map(c => c.command).concat('workbench.view.debug');

const tour = (pkg.contributes.walkthroughs || []).find(w => w.id === 'retroAsm.tour');
ok('there is one tour, with a title and a description', pkg.contributes.walkthroughs.length === 1 && tour && tour.title === 'Take a tour of Retro ASM' && !!tour.description);
ok('10 to 13 steps, each with its own id', tour.steps.length >= 10 && tour.steps.length <= 13 && new Set(tour.steps.map(s => s.id)).size === tour.steps.length, tour.steps.length);
ok('"Then" commands are all ours', EX.THEN.every(c => declared.includes(c)), EX.THEN.filter(c => !declared.includes(c)));

for (const s of tour.steps) {
  const links = [...s.description.matchAll(/^\[([^\]]+)\]\(command:([\w.]+)(?:\?([^)\s]*))?\)$/gm)];
  ok(`${s.id}: ends with a button`, links.length > 0 && s.description.endsWith(links[links.length - 1][0]) && (s.description.match(/\]\(/g) || []).length === links.length, s.description);
  const ticks = [];
  for (const [, , command, query] of links) {
    ok(`${s.id}: ${command} exists`, declared.includes(command));
    const args = query ? JSON.parse(decodeURIComponent(query)) : [];
    ok(`${s.id}: the link's arguments are a list`, Array.isArray(args), args);
    if (command !== 'retroAsm.openExample') { ok(`${s.id}: ${command} is given nothing`, args.length === 0, args); continue; }
    const [id, opts] = args;
    const e = examples.find(x => x.id === id);
    ok(`${s.id}: the example "${id}" exists`, !!e);
    ok(`${s.id}: says which step it is, and only asks for what is allowed`, opts && opts.tour === s.id && Object.keys(opts).every(k => ['tour', 'at', 'then', 'dot'].includes(k)) && (opts.dot === undefined || (opts.dot === true && !!opts.at)) && (!opts.then || EX.THEN.includes(opts.then)), opts);
    if (e && opts && opts.at) ok(`${s.id}: the line "${opts.at}" is in the example`, fs.readFileSync(path.join(root, 'examples', e.main), 'utf8').includes(opts.at));
    ticks.push('onContext:retroAsm.tourDone.' + s.id);
  }
  const bad = (s.completionEvents || []).filter(ev => !(ev.startsWith('onCommand:') && declared.includes(ev.slice(10))) && !ticks.includes(ev));
  ok(`${s.id}: ticks itself off, with commands we have`, (s.completionEvents || []).length > 0 && bad.length === 0, bad);
  ok(`${s.id}: a step with an example button can be ticked by it`, ticks.every(t => s.completionEvents.includes(t)), s.completionEvents);
  ok(`${s.id}: its page is there`, !!(s.media && s.media.markdown) && fs.existsSync(path.join(root, s.media.markdown)) && fs.readFileSync(path.join(root, s.media.markdown), 'utf8').trim().length > 0);
}
const at = tour.steps.findIndex(s => s.id === 'debug');
ok('"Read the debugger\'s panels" comes right after stepping through', tour.steps[at + 1].id === 'panels');
const panels = fs.readFileSync(path.join(root, 'media', 'tour', 'panels.md'), 'utf8');
const H = require('../lib/help');
const said = H.helpFor('tms9900', false, []).flatMap(g => g.lines || [g]).filter(l => l.say);
ok('its page has the same four explanations as the help list', said.length === 4 && said.every(l => panels.includes(l.label) && panels.includes(l.tooltip)));
const dbg = tour.steps[at].description;
ok('the step-through button puts the red dot there itself, and says so', /%22dot%22%3Atrue/.test(dbg) && ['red dot', 'first line', 'F5', 'press a letter', 'F10'].every(w => dbg.includes(w)), dbg);
{
  const file = path.join(root, 'x.a99');
  const dot = (f, n) => ({ location: { uri: { fsPath: f }, range: { start: { line: n } } } });
  ok('hasDot: same file and line only', EX.hasDot([dot(file, 4)], file, 4) && !EX.hasDot([dot(file, 4)], file, 5) && !EX.hasDot([dot(file + 'x', 4)], file, 4));
  ok('hasDot: other kinds of breakpoint, or none, are fine', !EX.hasDot([{ functionName: 'PRINT' }], file, 0) && !EX.hasDot(undefined, file, 0));
  ok('hasDot: Windows paths ignore capitals', EX.hasDot([dot('C:/Work/a.a99', 1)], 'c:/work/A.a99', 1));
}
ok('the TI-99/4A only steps say so', ['sound', 'screen', 'debug', 'panels', 'blocks'].every(id => tour.steps.find(s => s.id === id).title.includes('TI-99/4A')));
ok('the steps that need other programs point at Set up tools or say what is needed', ['build', 'debug'].every(id => tour.steps.find(s => s.id === id).description.includes('Set up tools')));
ok('no page is left over', fs.readdirSync(path.join(root, 'media', 'tour')).every(f => tour.steps.some(s => s.media.markdown === 'media/tour/' + f)));

// the line a button goes to is a line of code, not the comment that mentions it
ok('findLine skips comments that mention the words', EX.findLine('* press BREAK\n X BREAK\n', 'BREAK') === 1);
ok('findLine finds a comment when that is all there is', EX.findLine('a\n* @screen x\n', '@screen') === 1);
ok('findLine starts at the top when there is nothing to find', EX.findLine('a\nb\n', 'zz') === 0 && EX.findLine('a', undefined) === 0);

console.log(failed ? `\n${failed} FAILED` : '\ntour-test: all good');
process.exit(failed ? 1 : 0);
