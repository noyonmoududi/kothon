import { detectedLabel, languageHint, spokenLanguage } from '@shared/language'
import { DEFAULT_SETTINGS, settingsSchema } from '@shared/schemas'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { createGeminiProvider } from '../../src/main/providers/gemini'

const auto = (text: string, lang?: 'en' | 'bn') => spokenLanguage('auto', { text, lang })

describe('language detection', () => {
  it.each([
    ['Please send the report before 5 pm.', 'en'],
    ['আমি আজ অফিসে যাব।', 'bn'],
    ['আমার বাজেট ৫০০০ টাকা।', 'bn'],
  ])('reads %s as %s', (text, lang) => {
    expect(auto(text)).toEqual({ lang, mixed: false })
  })

  it('flags mixed speech and names the main language', () => {
    expect(auto('আজকের meeting টা cancel করো')).toEqual({ lang: 'bn', mixed: true })
    expect(auto('Tell him আসছি in five minutes')).toEqual({ lang: 'en', mixed: true })
  })

  it('names no language for digits, signs and empty text', () => {
    for (const text of ['', '12:30', '৫০০', '?!']) expect(auto(text)).toEqual({ mixed: false })
  })

  it('takes the main language from the provider and still flags a mix', () => {
    expect(auto('আজকের meeting টা', 'en')).toEqual({ lang: 'en', mixed: true })
  })

  it('lets a fixed language override the script and the provider', () => {
    const heard = { text: 'আজকের meeting টা', lang: 'bn' } as const
    expect(spokenLanguage('en', heard)).toEqual({ lang: 'en', mixed: false })
    expect(languageHint('bn')).toBe('bn')
    expect(languageHint('auto')).toBeUndefined()
  })

  it('labels a detected language only', () => {
    expect(detectedLabel('auto', { lang: 'bn', mixed: false })).toBe('Detected: Bangla')
    expect(detectedLabel('auto', { lang: 'en', mixed: true })).toBe('Detected: English')
    expect(detectedLabel('auto', { mixed: false })).toBeUndefined()
    expect(detectedLabel('bn', { lang: 'bn', mixed: false })).toBeUndefined()
  })

  it('is automatic by default and refuses other languages', () => {
    expect(DEFAULT_SETTINGS.language).toBe('auto')
    expect(settingsSchema.shape.language.safeParse('fr').success).toBe(false)
  })
})

describe('Gemini language detection', () => {
  afterEach(() => vi.unstubAllGlobals())

  async function transcribe(...annotations: unknown[]) {
    const content = [{ type: 'text', text: 'hello', annotations }]
    vi.stubGlobal('fetch', async () =>
      Response.json({
        id: 'i1',
        status: 'completed',
        steps: [{ type: 'model_output', content }],
      }),
    )
    const gemini = createGeminiProvider({ getApiKey: () => 'test', getModel: () => 'test-model' })
    return gemini.transcribe(Buffer.from('x'), 'audio/wav', {
      signal: new AbortController().signal,
    })
  }

  const segment = (language_code: unknown) => ({ type: 'word_info', text: 'x', language_code })

  it.each([
    ['bn-BD', 'bn'],
    ['en', 'en'],
  ])('reads %s as %s', async (code, lang) => {
    await expect(transcribe(segment(code), segment(code))).resolves.toEqual({ text: 'hello', lang })
  })

  it.each([
    ['segments that disagree', [segment('bn'), segment('en-US')]],
    ['an unsupported language', [segment('hi-IN')]],
    ['no code', [segment(undefined)]],
    ['a malformed code', [segment(42)]],
    ['no annotations', []],
  ])('keeps the text and names no language for %s', async (_name, annotations) => {
    await expect(transcribe(...annotations)).resolves.toEqual({ text: 'hello' })
  })
})
