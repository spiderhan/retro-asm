'use strict';
// What goes in the side panel's "What can I do?" list: every feature in plain words, with its key,
// how to use it, and what a click does. extension.js only turns this into tree items.
// Nothing in here knows about VS Code.

// The keys package.json binds to our own commands: [Windows and Linux, Mac]. test/help-test.js keeps them the same.
const KEYS = {
  'retroAsm.explainSelection': ['ctrl+alt+e', 'cmd+alt+e'],
  'retroAsm.build': ['ctrl+alt+b', 'cmd+alt+b'],
  'retroAsm.buildAndRun': ['f5', 'f5'],
  'retroAsm.toggleAddresses': ['ctrl+alt+a', 'cmd+alt+a'],
  'retroAsm.toggleCycles': ['ctrl+alt+t', 'cmd+alt+t'],
  'retroAsm.changeCase': ['shift+alt+u', 'shift+alt+u'],
  'retroAsm.lineUp': ['shift+alt+l', 'shift+alt+l']
};

/** "ctrl+alt+e" -> "Ctrl+Alt+E" (on a Mac, Alt is the Option key). */
function pretty(key, mac) {
  return key.split('+').map(k => (k === 'alt' && mac ? 'Option' : k.charAt(0).toUpperCase() + k.slice(1))).join('+');
}

// Which files a line is for. A chip of your own gets every line that isn't kept to certain chips.
const TI = { only: ['tms9900'] };
const CODE = { not: ['gpl', 'bbcbasic'] };       // real assembly: not GPL, and not a BASIC listing
const ASM = { not: ['bbcbasic'] };               // GPL too
const fits = (line, chip) => !chip || (line.only ? line.only.includes(chip) : !(line.not || []).includes(chip));

// A line: label, how (the tooltip), then what a click does:
//   command (ours or one built into VS Code) and args, or nothing, which shows `how` as a message.
// say: run the command (it brings a panel into view) and then show `how` as a message too.
// keys: [win, mac] for a key that VS Code itself provides. needsFile: does nothing without an assembly file.
const L = (label, how, more) => Object.assign({ label, how }, more);
const C = (label, command, how, more) => L(label, how, Object.assign({ command }, more));
const both = (k) => ({ keys: [k, k] });
const inEditor = (keys, more) => Object.assign({ keys, needsFile: true }, more);

const GROUPS = [
  ['Understand the code', 'lightbulb', [
    L('Hover over anything to see what it means', 'Hold the mouse over an instruction, label, number or register to get a plain English note.'),
    C('Explain these lines in plain English', 'retroAsm.explainSelection', 'Select some lines, or click inside a routine, then run this. A page opens beside your code.'),
    C('See what this line does, in the side panel', 'retroAsm.thisLine.focus', 'The This line section follows your cursor: meaning, size, time and registers.', CODE),
    C('See what is in each register', 'retroAsm.registers.focus', 'Click in a routine. The Registers section lists what each register holds at that line.', CODE),
    L('Say what a register is for', 'Add a comment such as  @reg R4 = Player X  and tooltips will show your words. "In:" and "Out:" comments above a routine work too.', CODE),
    L('Read the summary above each routine', 'The grey line above a routine says who calls it, how big it is and which registers it changes.', CODE),
    C('Show or hide memory addresses', 'retroAsm.toggleAddresses', 'Puts the address of every line down the left of your code.', CODE),
    C('Show or hide how long each line takes', 'retroAsm.toggleCycles', 'Puts the cycle count at the end of every instruction line.', CODE),
    C('See the memory map', 'retroAsm.panel.focusMap', 'Shows the whole memory as a bar, with your program on it and the room left.', CODE),
    C('See the screen, sound and other hardware used', 'retroAsm.hardware.focus', 'Lists each hardware address your code uses. Click a use to go to it.', CODE),
    C('See the mistakes found', 'workbench.actions.view.problems', 'Wavy underlines mark likely mistakes before you build. This lists them all.', ASM),
    C('Fix a comment with only one space before it', 'editor.action.quickFix', 'Click on the underline, then pick the fix that adds the second space.', inEditor(['ctrl+.', 'cmd+.'], TI)),
    C("Show the original game's code at an address", 'retroAsm.openOriginal', 'Needs a SkoolKit .skool file of the original. Addresses like $7B10 in your comments become links.', ASM)
  ]],
  ['Find your way around', 'compass', [
    C('Go to where a label is defined', 'editor.action.revealDefinition', 'Click on a label name, then press the key (or Ctrl+click it, Cmd+click on a Mac).', inEditor(['f12', 'f12'])),
    C('Go back to where you were', 'workbench.action.navigateBack', 'Returns you to the line you jumped from.', { keys: ['alt+left', 'ctrl+-'] }),
    C('Find everywhere a label is used', 'editor.action.goToReferences', 'Click on a label name, then press the key.', inEditor(['shift+f12', 'shift+f12'])),
    C('Jump to a label in this file', 'workbench.action.gotoSymbol', 'Type part of a label name and press Enter.', inEditor(['ctrl+shift+o', 'cmd+shift+o'])),
    C('Jump to a label in any file', 'workbench.action.showAllSymbols', 'The same, but it looks in every file.', { keys: ['ctrl+t', 'cmd+t'] }),
    C('See a list of your routines', 'outline.focus', 'The Outline view lists every routine, with its loop labels inside it.'),
    C('Rename a label everywhere', 'editor.action.rename', 'Click on a label name, press the key and type the new name.', inEditor(['f2', 'f2'])),
    L('Fold a routine away', 'Click the small arrow in the margin beside a routine or a long comment.', ASM)
  ]],
  ['Tidy up', 'wand', [
    C('Tidy the capital letters', 'retroAsm.changeCase', 'Fixes the case of instructions, registers and labels, so you never need Caps Lock. Saving does it too.', Object.assign({ needsFile: true }, ASM)),
    C('Line up the columns', 'retroAsm.lineUp', 'Puts labels, instructions, operands and comments in straight columns.', Object.assign({ needsFile: true }, ASM)),
    C('Make the file suit xas99', 'retroAsm.convertToXas99', 'Adds the second space before comments and removes spaces next to commas.', Object.assign({ needsFile: true }, TI)),
    C('Insert ready-made starter code', 'retroAsm.insertSnippet', 'Pick a whole program, a routine or a loop. Typing its name on an empty line works too.', CODE),
    L('Let it finish your words', 'Start typing and a list of instructions and your own labels appears. Press Tab or Enter to take one.', ASM)
  ]],
  ['Build and run', 'play', [
    C('Set up the assembler and emulator', 'retroAsm.checkTools', 'Shows what each computer needs, what was found and where to get the rest.'),
    C('Build the program', 'retroAsm.build', 'Turns your code into a program. Errors are underlined on their lines.', ASM),
    C('Build and start the emulator', 'retroAsm.buildAndRun', 'Builds, then opens the emulator with your program.', CODE),
    C('Run in MAME', 'retroAsm.runInMame', 'Builds and runs on an emulated TI-99/4A, with nothing to type in it.', TI),
    C('See what the assembler said', 'retroAsm.panel.showOutput', 'Shows everything the last build printed.', ASM)
  ]],
  ['Step through a program', 'debug-alt', [
    C('Start stepping through your program', 'retroAsm.debug', 'Put AORG >A000 before your code, then run this. It stops on the first line, even with no red dot. To choose where else to stop, click left of a line number to make a red dot. You need MAME.', TI),
    L('Choose where to stop (a red dot)', 'Click just left of a line number. Only lines with an instruction can stop the program.', TI),
    L('The yellow line is the line about to run', 'It has not run yet. Registers change when the yellow line moves on.', TI),
    L('Run the next line', 'Press F10 to run the yellow line. A call (BL or BLWP) is run all in one go.', Object.assign(both('f10'), TI)),
    L('Go inside a call', 'Press F11 on a BL or BLWP line to step into the routine.', Object.assign(both('f11'), TI)),
    L('Carry on', 'Press F5 to run until the next red dot.', Object.assign(both('f5'), TI)),
    L('Stop', 'Press Shift+F5 to stop. MAME closes.', Object.assign(both('shift+f5'), TI)),
    L('Find the registers', 'Look in the Variables panel on the left, under "Workspace (R0-R15)". Double-click a value to change it.', TI),
    C('Variables: what is in the registers right now', 'workbench.debug.action.focusVariablesView', 'It has three parts: Registers (PC is where the program is, WP is where R0 to R15 live in memory, ST is the status word), Status flags (on or off) and Workspace (R0-R15). Values are in hex and start with >, and a byte put in a register with MOVB is its first two digits. While stopped, double-click a value to change it (PC cannot be changed).', Object.assign({ say: true }, TI)),
    C('Watch: things to keep an eye on at every stop', 'workbench.debug.action.focusWatchView', 'Press + and type a register (R3), a label or an address (>8300). A label or address shows the word stored there.', Object.assign({ say: true }, TI)),
    C('Call Stack: where you are, and who called you', 'workbench.debug.action.focusCallStackView', 'The top line is where the program is stopped, and the lines below are the routines that called it. "via R11" marks a caller worked out from R11 after BL: a good guess, not a certainty. Click a line to see that place.', Object.assign({ say: true }, TI)),
    C('Breakpoints: every red dot you have set', 'workbench.debug.action.focusBreakpointsView', 'Untick a box to switch a red dot off without removing it. The + on "Function Breakpoints" stops at a label or address. A dot with a small = in it has a condition or hit count, so it does not stop every time.', Object.assign({ say: true }, TI)),
    L('Type into the TI', 'Click the picture in the TI screen panel, then type. Your keys are the TI\'s keys.', TI),
    L('MOVB puts a byte in the first two digits', 'A byte moved into a register with MOVB is its first two digits. The last two are left as they were, so the byte >41 can show as >4137.', TI)
  ]],
  ['Pictures, sound and screens', 'paintcan', [
    C('Draw on these bytes as a picture', 'retroAsm.editSprite', 'Click on a line of bytes (BYTE, DEFB, .byte or EQUB), then run this.', CODE),
    C('Make a new, empty picture here', 'retroAsm.newSprite', 'Puts an empty picture at the cursor and opens the picture editor.', CODE),
    C('Play these bytes as a sound', 'retroAsm.playSound', 'Click on a sound list, then run this. An @sound comment above it adds a link too.', TI),
    C('Show a whole screen', 'retroAsm.showScreen', 'Draws the screen named by an @screen comment.', TI),
    C('Edit a screen in your pixel editor', 'retroAsm.editScreenInPixelEditor', 'Needs your own pixel editor. Set retroAsm.pixelEditor.path first.', TI)
  ]],
  ['Make a game from blocks', 'layout', [
    C('Start a game from a kit', 'retroAsm.newGameFromKit', 'Pick a kit and get a working game in your folder.', TI),
    C('Open the blocks panel', 'retroAsm.openBlocksPanel', 'Drag blocks to change the game.', TI),
    C('Make the game file from a blocks file', 'retroAsm.gameFromBlocks', 'With a .blocks.json file open, writes the .a99 file again.', TI)
  ]],
  ['Notes and chips', 'note', [
    C('Keep my own notes', 'retroAsm.createNotesFile', 'Opens asm-notes.json, where you name registers and memory addresses.'),
    C('Choose which computer this file is for', 'retroAsm.switchDialect', 'Pick the chip. It is also named in the bottom right corner.'),
    C('Add a chip of your own', 'retroAsm.newDialect', 'Starts a new chip file in your project from a template.'),
    C('Reload chip files', 'retroAsm.reloadDialects', 'Reads the chip files again after you change them.'),
    C('Change the settings', 'workbench.action.openSettings', 'Shows every setting of this extension.', { args: ['@ext:hanmade.retro-asm'] })
  ]]
];

/**
 * The groups and lines for the file you are in.
 * chip: a chip id, 'bbcbasic' for a BBC BASIC listing, or null when no assembly file is open.
 * examples: the list from examples/index.json.
 * Returns the tour line first, then the groups [{ label, icon, lines: [{ label, description, tooltip, command, args, needsFile, key }] }]
 */
function helpFor(chip, mac, examples) {
  const i = mac ? 1 : 0;
  const make = (line) => {
    const own = line.command && KEYS[line.command];
    const key = own ? own[i] : line.keys ? line.keys[i] : undefined;
    return {
      label: line.label + (!chip && line.only && line.only.join() === 'tms9900' ? ' (TI-99/4A)' : ''),
      description: key ? pretty(key, mac) : '',
      tooltip: line.how,
      command: line.command,
      args: line.args || [],
      needsFile: !!line.needsFile,
      say: !!line.say,
      key
    };
  };
  const out = GROUPS.map(([label, icon, lines]) => ({ label, icon, lines: lines.filter(l => fits(l, chip)).map(make) })).filter(g => g.lines.length);
  // the tour goes first, on its own, so it is seen without unfolding anything
  out.unshift(make(C('Take the tour', 'retroAsm.tour', 'Click through the main features, one at a time. About two minutes.')));
  const exampleChip = chip === 'bbcbasic' ? 'bbc' : chip;
  out.push({ label: 'Examples and guides', icon: 'book', lines: [
    make(C('Open an example', 'retroAsm.openExample', 'Pick a small made-up program. A copy goes in your folder, so you can change it.')),
    ...(examples || []).filter(e => !exampleChip || e.chip === exampleChip).map(e => make(C('Example: ' + e.title, 'retroAsm.openExample', e.about, { args: [e.id] }))),
    make(C('Open the quick start', 'retroAsm.openQuickStart', 'Ten minutes from installing to a built program.')),
    make(C('Show the cheat sheet for this chip', 'retroAsm.showReference', 'Every instruction on one page, with the memory map.'))
  ] });
  return out;
}

module.exports = { helpFor, pretty, KEYS };
