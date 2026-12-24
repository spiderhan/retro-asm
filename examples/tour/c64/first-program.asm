// First program for the Commodore 64 (made up, for trying Retro ASM).
// It prints a greeting, then a row of stars. Written for KickAssembler.
//
// Try it:
//   - Hold the mouse over any word or number to see what it means.
//   - Select a few lines, right-click, "Explain these lines in plain English".
//   - Click on "jsr stars" and look at Registers in the side panel.
//   - F12 on print_hello or stars goes to it. Alt+Left (Ctrl+- on a Mac) comes back.
//   - Read the grey line above each routine: who calls it, how big it is.
//   - Ctrl+Alt+T (Cmd+Alt+T) shows how long each line takes.
//   - Ctrl+Alt+B (Cmd+Alt+B) builds it. F5 builds and starts VICE.
//
// If this file is not coloured when you open it again later, add this to your
// VS Code settings:  "files.associations": { "*.asm": "retroasm" }

BasicUpstart2(start)            // A BASIC line, so RUN starts the program

.const CHROUT = $ffd2           // The KERNAL routine that prints one letter

// @reg X = a counter
start:
        jsr print_hello
        ldx #10
        jsr stars
        rts                     // Back to BASIC (the words stay on screen)

// print_hello: print the greeting.
// Out: X = how many letters were printed
print_hello:
        ldx #0                  // Start at the first letter
letter:
        lda message,x
        beq done                // A zero marks the end
        jsr CHROUT              // Print it
        inx
        bne letter
done:
        rts

// stars: print a row of stars.
// In: X = how many stars (1 or more)
stars:
        lda #'*'
        jsr CHROUT
        dex                     // One fewer to do
        bne stars               // Again until none are left
        rts

        .encoding "petscii_upper"   // Store the letters the way CHROUT reads them
message:
        .text "HELLO FROM THE C64"
        .byte 13, 0             // New line, then the end marker
