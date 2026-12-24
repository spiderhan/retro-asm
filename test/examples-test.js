// The examples that ship with the extension: the list matches the files, correct examples give no
// warnings, the mistake examples give exactly the warnings their comments promise, and copying never
// writes over anything.  Run: node test/examples-test.js
const path = require('path'), fs = require('fs'), os = require('os');
const { loadFolder, guessDialect } = require('../lib/dialect');
const { Project } = require('../lib/project');
const F = require('../lib/features');
const A = require('../lib/analysis');
const SCR = require('../lib/screen');
const S = require('../lib/skool');
const BA = require('../lib/basicasm');
const EX = require('../lib/examples');

let failed = 0;
const ok = (name, cond, extra) => { console.log((cond ? 'ok   ' : 'FAIL ') + name + (cond || extra === undefined ? '' : '  ' + JSON.stringify(extra))); if (!cond) failed++; };

const dir = path.join(__dirname, '..', 'examples');
const list = EX.load(dir);
const chips = new Map(loadFolder(path.join(__dirname, '..', 'dialects')).dialects.map(D => [D.id, D]));

// ---- the list and the files match both ways ----
const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap(x => x.isDirectory() ? walk(path.join(d, x.name)) : [path.relative(dir, path.join(d, x.name)).split(path.sep).join('/')]);
const onDisk = walk(dir).filter(f => f !== 'index.json').sort();
const listed = [...new Set(list.flatMap(e => e.files))].sort();
ok('every listed file is there', listed.every(f => onDisk.includes(f)), listed.filter(f => !onDisk.includes(f)));
ok('every example file is listed', onDisk.every(f => listed.includes(f)), onDisk.filter(f => !listed.includes(f)));
ok('ids are not used twice', new Set(list.map(e => e.id)).size === list.length);
ok('every entry is filled in', list.every(e => e.id && e.title && e.about && e.feature && chips.has(e.chip) && e.files.includes(e.main)), list.filter(e => !chips.has(e.chip)));
ok('the files of an example sit in one folder', list.every(e => e.files.every(f => path.posix.dirname(f) === path.posix.dirname(e.main))));
ok('there is a first program for each computer', ['tms9900', 'z80', 'z80n', '6502', 'bbc'].every(c => list.some(e => e.chip === c && e.feature === 'First program')));

// ---- the extension's own checks, with each main file read the way the extension would read it ----
function read(e) {
  const file = path.join(dir, e.main);
  const text = fs.readFileSync(file, 'utf8');
  const P = new Project();
  P.chips = [...chips.values()];
  P.fileSize = (p) => { try { return fs.statSync(p).size; } catch (err) { return null; } };
  const ext = path.extname(file);
  if (ext === '.bas') { const m = BA.mask(text); const model = P.set(file, m.text, chips.get('bbc')); model.noAddresses = true; return { P, file, text, model, basic: m }; }
  const claim = [...chips.values()].filter(D => D.fileExtensions.includes(ext));
  const D = claim.length === 1 ? claim[0] : guessDialect(text, claim);
  return { P, file, text, model: P.set(file, text, D) };
}
function warnings(r) {
  const out = F.check(r.P, r.file);
  if (r.model.D.id === 'tms9900') out.push(...SCR.problemsFor(r.P, r.file, A.dataBlock));
  return out;
}

for (const e of list) {
  const r = read(e);
  ok(`${e.id}: read as ${e.chip}`, r.model.D.id === e.chip, r.model.D.id);
  if (r.basic) { ok(`${e.id}: has assembly, with its labels found`, r.basic.any && r.model.defs.size >= 2); continue; }   // .bas files get no warnings
  const found = warnings(r);
  if (!e.mistakes) { ok(`${e.id}: no warnings`, found.length === 0, found.map(w => `${w.line + 1}: ${w.message}`)); continue; }
  // "Expect: words" in a comment: exactly one warning, containing those words, on the next line of code
  const lines = r.text.split(/\r?\n/);
  const isComment = (l) => !l.trim() || /^\s*[*;]/.test(l);
  const wanted = [];
  lines.forEach((l, i) => {
    const m = /^\s*[*;]\s*Expect: (.+?)\s*$/.exec(l);
    if (!m) return;
    let k = i + 1;
    while (k < lines.length && isComment(lines[k])) k++;
    wanted.push({ line: k, words: m[1] });
  });
  const left = found.slice();
  for (const w of wanted) {
    const at = left.findIndex(x => x.line === w.line && x.message.includes(w.words));
    ok(`${e.id}: line ${w.line + 1} warns "${w.words}"`, at >= 0, found.filter(x => x.line === w.line).map(x => x.message));
    if (at >= 0) left.splice(at, 1);
  }
  ok(`${e.id}: no warnings that no comment promises`, left.length === 0, left.map(w => `${w.line + 1}: ${w.message}`));
}

// ---- side by side: every address in the made-up port's comments is in the made-up .skool file ----
{
  const index = S.parseSkool(fs.readFileSync(path.join(dir, 'original/original.skool'), 'utf8'));
  const refs = fs.readFileSync(path.join(dir, 'original/port.a99'), 'utf8').split('\n').flatMap(l => S.findRefsInText(l));
  ok('original: the addresses in the port are found in the .skool file', refs.length >= 5 && refs.every(x => { const h = S.lookup(index, x.addr); return h && h.exact; }), refs.filter(x => !S.lookup(index, x.addr)));
}

// ---- the pick list and the copy plan ----
{
  const items = EX.pickItems(list, 'bbc');
  ok('pick list: the current chip comes first', items[0].example.chip === 'bbc' && items.length === list.length);
  ok('pick list: title and one sentence on each line', items.every(i => i.label === i.example.title && i.description === i.example.about));
  ok('pick list: with no chip, the list keeps its order', EX.pickItems(list, null).map(i => i.example.id).join() === list.map(e => e.id).join());

  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'retroasm-ex-'));
  const orig = list.find(e => e.id === 'original');
  const first = EX.copyPlan(orig, dir, root, fs.existsSync);
  ok('copy plan: into retro-asm-examples/<folder>/', first.main === path.join(root, 'retro-asm-examples', 'original', 'port.a99') && first.files.length === 2 && first.files.every(f => !f.exists && f.to.startsWith(path.join(root, 'retro-asm-examples', 'original') + path.sep)), first);
  fs.mkdirSync(path.dirname(first.main), { recursive: true });
  fs.writeFileSync(first.main, 'my own changes\n');
  const second = EX.copyPlan(orig, dir, root, fs.existsSync);
  ok('copy plan: a file already there is marked, so it is not written over', second.files.filter(f => f.exists).map(f => path.basename(f.to)).join() === 'port.a99', second.files);
  fs.rmSync(root, { recursive: true, force: true });

  // the made-up .skool file of a copied example is not picked up for your own code
  // (two folders deep, so the search of the folder above stays inside our own temporary folder)
  const top = fs.mkdtempSync(path.join(os.tmpdir(), 'retroasm-ex-'));
  const ws = path.join(top, 'work', 'mine');
  fs.mkdirSync(path.join(ws, 'retro-asm-examples', 'original'), { recursive: true });
  fs.copyFileSync(path.join(dir, 'original/original.skool'), path.join(ws, 'retro-asm-examples/original/original.skool'));
  ok('the example .skool file is not used for your own source', S.findSkool(path.join(ws, 'mine.a99'), '', ws) === null);
  // the side by side example, copied the way "Open an example" copies it, finds the .skool file beside it
  const plan = EX.copyPlan(orig, dir, ws, () => false);
  for (const f of plan.files) fs.copyFileSync(f.from, f.to);
  const found = S.findSkool(plan.main, '', ws);
  ok('... but a source inside retro-asm-examples finds the one beside it', found === path.join(path.dirname(plan.main), 'original.skool'), found);
  fs.rmSync(top, { recursive: true, force: true });
}

console.log(failed ? `\n${failed} FAILED` : '\nexamples-test: all good');
process.exit(failed ? 1 : 0);
