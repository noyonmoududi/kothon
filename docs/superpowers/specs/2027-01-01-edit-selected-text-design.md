# Edit selected text: design

Status: approved in conversation on 2027-01-01, then changed by the user the same day.

## Changed after first use

These replace what the rest of this document says:

- **One hotkey.** Ctrl+F10 is gone. Ctrl+F9 opens the popup when text is selected, without listening, and dictates when nothing is.
- **Ready-made prompts** are part of the popup.
- **Terminals are no longer refused.** The selection is read with Ctrl+Insert, which does not stop a running program.
- **Smaller popup.** It grows only when there is a result, and the result buttons appear with it.
- With nothing selected there is no popup, so no "nothing selected" message.

## Intent

Select text in any app, press a hotkey, say or type what to change, check the new text, and replace the selection only after confirming. It saves copying text into a separate AI chat and back.

## What the user meets

Ctrl+F10 (changeable in Settings) opens a popup near the mouse pointer.

```
┌────────────────────────────────────────────┐
│ Selected: "pls send me file today itself"  │
│ [ Make this polite____________ ] (mic) [Go]│
│ New text:                                  │
│ "Could you please send me the file today?" │
│ [Cancel]   [Copy] [Try again]  [Replace]   │
└────────────────────────────────────────────┘
```

- The popup opens with the cursor in the prompt box. The microphone stays off until the mic button or the hotkey is pressed; the same again stops it.
- Spoken words appear in the box and run immediately. They can be edited and run again.
- Only Replace, or Enter once the result is showing, changes the text. Esc cancels in every state.
- With nothing selected, the popup says so and nothing can be run.

## Rules

- **Failure:** the original text is never changed by a failure. If pasting is not possible, the new text stays on the clipboard and the user is told.
- **Clipboard:** what was copied before is put back after reading the selection and after pasting.
- **Terminals:** Ctrl+C with no selection can stop a running program, so the feature is refused in common terminal apps, before any key is sent.
- **Administrator windows:** refused, as Windows drops our input there.
- **Untrusted text:** the selection is delimited data in the user turn. Instructions inside it are not followed. The prompt is the only instruction.
- **Privacy:** the selection and prompt go to Gemini only when a prompt is run, and are not saved in history or logged. Spoken prompts use the configured speech provider chain.
- **One at a time:** dictation and editing never record at the same moment.

## Non-goals

Ready-made buttons ("Fix grammar"), keeping bold or other formatting, and saving edits in history.

## Approaches

1. **A separate focusable popup window (chosen).** The overlay must never take focus, and typing needs focus. The popup stays separate from dictation, so dictation keeps working as it does.
2. **Make the overlay pill focusable and larger.** Fewer windows, but it breaks the rule that the overlay never takes focus and puts dictation at risk.
3. **Another dictation mode that treats speech as the instruction.** Smallest change, but it has no typed prompt and no confirmation, which are the point of the request.

Recording reuses the overlay's existing recorder. Reading the selection uses clipboard plus Ctrl+C, the counterpart of how pasting works today.

## Left to the builder

Window size, exact wording, timeouts, and the list of terminal apps.
