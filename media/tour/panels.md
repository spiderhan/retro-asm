## Read the panels
They are in **Run and Debug**, down the left. They fill in while a program is stopped.

### Variables: what is in the registers right now
It has three parts: Registers (PC is where the program is, WP is where R0 to R15 live in memory, ST is the status word), Status flags (on or off) and Workspace (R0-R15). Values are in hex and start with >, and a byte put in a register with MOVB is its first two digits. While stopped, double-click a value to change it (PC cannot be changed).

### Watch: things to keep an eye on at every stop
Press + and type a register (R3), a label or an address (>8300). A label or address shows the word stored there.

### Call Stack: where you are, and who called you
The top line is where the program is stopped, and the lines below are the routines that called it. "via R11" marks a caller worked out from R11 after BL: a good guess, not a certainty. Click a line to see that place.

### Breakpoints: every red dot you have set
Untick a box to switch a red dot off without removing it. The + on "Function Breakpoints" stops at a label or address. A dot with a small = in it has a condition or hit count, so it does not stop every time.

## Then try
Open **What can I do?** and click one of the four lines under **Step through a program** to jump to that panel.
