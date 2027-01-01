export const APP_NAME = 'Kothon'

/** Start argument for a launch without a window (autostart). */
export const HIDDEN_ARG = '--hidden'

/** Start argument that adds debug lines to the log. */
export const DEBUG_LOG_ARG = '--debug-log'

export const LOG_MAX_BYTES = 5 * 1024 * 1024

/** In `both` mode, a press held longer than this is push-to-talk. */
export const HOLD_THRESHOLD_MS = 450

export const OVERLAY_SIZE = { width: 540, height: 112 }

/** How long a finished or failed result stays on screen. */
export const OVERLAY_DONE_MS = 1500
export const OVERLAY_ERROR_MS = 5000

/** Shorter recordings are accidental taps. Longer ones are stopped. */
export const MIN_RECORDING_MS = 300
export const MAX_RECORDING_MS = 5 * 60_000

/** How long speech to text gets for a dictation. */
export const STT_TIMEOUT_MS = 15_000
/** Added for each minute of audio, as a long recording takes longer to upload and transcribe. */
export const STT_TIMEOUT_PER_MINUTE_MS = 15_000
/** How long the text AI gets before the raw transcript is used. */
export const AI_TIMEOUT_MS = 15_000
/** How long to wait for the audio after asking the overlay to stop. */
export const RECORDING_TIMEOUT_MS = 10_000

/** How long the failed audio is kept, with the Retry button on screen. */
export const OVERLAY_RETRY_MS = 30_000

/** The one service Kothon uses, as it is stored and as the user reads it. */
export const GEMINI_ID = 'gemini'
export const GEMINI_NAME = 'Gemini'

export const DICTATION_MESSAGES = {
  busy: 'Still working on the last one.',
  noSpeech: 'No speech was heard.',
  aiFailed: 'AI processing failed, so the raw text was used.',
  copied: 'Copied to the clipboard.',
  clipboard: 'The clipboard could not be written. The text is in your history.',
  lost: 'The text could not be copied or saved. Try again.',
  failed: {
    no_key: 'Add your Gemini API key in Settings, under API key.',
    timeout: 'The speech service took too long. Check your internet connection.',
    auth: 'The speech service refused the API key.',
    model: 'The speech service rejected the model name. Check Models in Settings.',
    rate_limit: 'The speech service limit is reached. Try again later.',
    cancelled: 'Cancelled.',
    unknown: 'Speech to text failed. Check your internet connection and try again.',
  },
}

/** How many dictations the history shows at first, and per "Show more". */
export const HISTORY_PAGE_SIZE = 50
export const HISTORY_MAX_LIMIT = 100_000
export const HISTORY_QUERY_MAX_LENGTH = 200

export const RECORDING_MESSAGES = {
  'permission-denied':
    'Microphone access is blocked. Allow it in Windows Settings, Privacy & security, Microphone.',
  'no-device': 'No microphone found. Plug one in and try again.',
  'device-lost': 'The microphone was disconnected. Try again to use the default one.',
  unknown: 'The microphone could not be started. Close other apps using it and try again.',
  noAudio: 'The recording could not be read. Try again.',
  limit: 'Recording stopped at 5 minutes.',
  defaultMicrophone: 'Your microphone is not connected, so the default one was used.',
}

/** How long history can be kept, in days. 0 keeps it until the user deletes it. */
export const RETENTION_DAYS = [0, 7, 30, 90, 365] as const
export const RETENTION_CHECK_MS = 60 * 60 * 1000
/** Typed by the user to delete all data. */
export const CLEAR_DATA_CONFIRMATION = 'DELETE'

/** The longest test recording on the Audio settings page. */
export const MIC_TEST_MS = 5000

/** The default text AI model. The user's choice is a setting. */
export const DEFAULT_GEMINI_TEXT_MODEL = 'gemini-3.5-flash-lite'

/** Offered while typing a model name. Any other name can be entered. */
export const MODEL_SUGGESTIONS = {
  speech: ['gemini-transcribe-1', 'gemini-3.5-transcribe'],
  text: ['gemini-3.5-flash-lite', 'gemini-3.8-flash', 'gemini-4-neon'],
} as const

/** The default speech model. The user's choice is a setting. */
export const DEFAULT_GEMINI_STT_MODEL = 'gemini-transcribe-1'
/** The SDK defaults to `v1`, which does not have the speech models. */
export const GEMINI_API_VERSION = 'v1beta'
export const GEMINI_API_URL = 'https://generativelanguage.googleapis.com'
/** Larger audio is uploaded first. A request is limited to 20 MB and base64 adds a third. */
export const GEMINI_INLINE_MAX_BYTES = 14 * 1024 * 1024
export const GEMINI_LANGUAGE_CODES = { en: 'en-US', bn: 'bn-BD' }

/** How long a window gets to come back to the front before the text is only copied. */
export const FOCUS_TIMEOUT_MS = 500
/** How long to wait for the hotkey's modifiers to be let go, or Ctrl+V becomes another shortcut. */
export const KEY_RELEASE_TIMEOUT_MS = 1000
/** The target reads the clipboard after Ctrl+V arrives, so the old content waits this long. */
export const CLIPBOARD_RESTORE_DELAY_MS = 500

/** How long an app gets to answer a copy before the hotkey starts a dictation instead. */
export const COPY_TIMEOUT_MS = 250
/**
 * An app that answers later than that still must not change the user's clipboard. Shorter than
 * the shortest dictation, whose own paste must not be taken for such an answer.
 */
export const LATE_COPY_MS = 300
/** The longest selected text that can be edited. */
export const MAX_SELECTION_LENGTH = 20_000
export const MAX_INSTRUCTION_LENGTH = 2000
/** A long selection takes longer to rewrite than a dictation, and the user sees it working. */
export const EDIT_AI_TIMEOUT_MS = 45_000
/** Small until there is a result to read. */
/** Limits for the user's own ready-made edit prompts. */
export const MAX_QUICK_PROMPT_LABEL = 24
export const MAX_QUICK_PROMPTS = 12

export const EDIT_POPUP_SIZE = { width: 460, height: 300, resultHeight: 480 }

/** Editors that copy the whole line when nothing is selected, and do not say so. Lower case. */
export const LINE_COPY_PROGRAMS = [
  'clion64.exe',
  'goland64.exe',
  'idea64.exe',
  'notepad++.exe',
  'phpstorm64.exe',
  'pycharm64.exe',
  'rider64.exe',
  'rubymine64.exe',
  'studio64.exe',
  'sublime_text.exe',
  'webstorm64.exe',
]

export const EDIT_MESSAGES = {
  tooLong: 'The selected text is too long. Select less than 20,000 characters.',
  lost: 'The text could not be pasted or copied. Try again.',
  copied: 'Copied to the clipboard.',
  failed: {
    timeout: 'The AI took too long. Check your internet connection and try again.',
    no_key: 'Add your Gemini API key in Settings, under API key.',
    auth: 'Gemini refused the API key. Check API key in Settings.',
    model: 'Gemini rejected the model name. Check Models in Settings.',
    rate_limit: 'The Gemini limit is reached. Try again later.',
    cancelled: 'Cancelled.',
    unknown: 'The text could not be rewritten. Try again.',
  },
}

/** Why the text was left on the clipboard instead of being pasted. */
export const INSERT_MESSAGES = {
  elevated: 'That window runs as administrator. The text is copied: press Ctrl+V.',
  focus: 'Could not return to your window. The text is copied: press Ctrl+V.',
  keys: 'A modifier key is still down. The text is copied: press Ctrl+V.',
  blocked: 'Windows blocked the paste. The text is copied: press Ctrl+V.',
} as const
