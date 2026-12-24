   10 REM A made-up program for trying Retro ASM: BBC BASIC with machine code inside [ ]
   20 REM Try it: hold the mouse over LDA or JSR between the [ and the ]
   30 REM Try it: put the cursor on the word again after BNE, and press F12
   40 DIM code% 100
   50 oswrch = &FFEE
   60 FOR pass% = 0 TO 2 STEP 2
   70 P% = code%
   80 [OPT pass%
   90 .stars
  100 LDX #10
  110 .again
  120 LDA #42 : JSR oswrch \ print a star
  130 DEX : BNE again
  140 RTS
  150 ]
  160 NEXT
  170 CALL stars
  180 PRINT
