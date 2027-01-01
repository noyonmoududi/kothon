// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { EDIT_PRESETS, type EditView } from '@shared/edit'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { stubBrowser } from './setup-dom'

const READY: EditView = { state: 'ready', selection: 'old text', instruction: '', spoken: 0 }

let show: (view: EditView) => void

beforeEach(async () => {
  vi.resetModules()
  stubBrowser()
  let listener: (view: EditView) => void = () => {}
  window.kothon.onEditView = (next) => {
    listener = next
    return () => {}
  }
  const { EditPopup } = await import('@/edit/EditPopup')
  render(<EditPopup />)
  show = (view) => act(() => listener(view))
})
afterEach(cleanup)

const box = () => screen.getByRole<HTMLInputElement>('textbox')
const button = (name: string) => screen.getByRole<HTMLButtonElement>('button', { name })
const sent = () => vi.mocked(window.kothon.editAction).mock.calls.map(([action]) => action)

describe('edit popup', () => {
  it('waits for a typed prompt and cannot replace anything yet', () => {
    show(READY)
    expect(screen.getByText('old text')).toBeTruthy()
    expect(document.activeElement).toBe(box())
    expect(button('Go').disabled).toBe(true)
    expect(screen.queryByRole('button', { name: 'Replace' })).toBeNull()

    fireEvent.change(box(), { target: { value: ' make it polite ' } })
    fireEvent.submit(box())
    expect(sent()).toEqual([{ action: 'run', instruction: 'make it polite' }])
  })

  it('runs a ready-made prompt with one click and shows it in the text box', () => {
    show(READY)
    fireEvent.click(button('Fix grammar'))
    const instruction = EDIT_PRESETS[0]?.instruction
    expect(sent()).toEqual([{ action: 'run', instruction }])
    expect(box().value).toBe(instruction)
  })

  it('replaces with Enter only when Enter was pressed on Replace', () => {
    show(READY)
    show({ ...READY, state: 'rewriting' })
    show({ ...READY, result: 'new text' })
    const replace = button('Replace')
    expect(document.activeElement).toBe(replace)

    // Still held from running the prompt, then let go.
    fireEvent.keyDown(replace, { key: 'Enter', repeat: true })
    fireEvent.keyUp(replace, { key: 'Enter' })
    expect(sent()).toEqual([])

    fireEvent.keyDown(replace, { key: 'Enter' })
    expect(sent()).toEqual([])
    fireEvent.keyUp(replace, { key: 'Enter' })
    expect(sent()).toEqual([{ action: 'replace' }])
  })

  it('puts a spoken prompt in the text box, where it can be edited and run again', () => {
    show(READY)
    fireEvent.change(box(), { target: { value: 'typed' } })
    show({ ...READY, state: 'listening' })
    expect(button('Stop listening').disabled).toBe(false)
    expect(box().value).toBe('typed')
    show({ ...READY, instruction: 'spoken', spoken: 1, result: 'new text' })
    expect(box().value).toBe('spoken')
    fireEvent.change(box(), { target: { value: 'spoken, shorter' } })
    fireEvent.click(button('Try again'))
    expect(sent()).toEqual([{ action: 'run', instruction: 'spoken, shorter' }])
  })

  it('cancels with Esc while it is working', () => {
    show({ ...READY, state: 'rewriting' })
    fireEvent.keyDown(document.body, { key: 'Escape' })
    expect(sent()).toEqual([{ action: 'cancel' }])
  })

  it('offers only Cancel when there is nothing to edit', () => {
    show({ ...READY, state: 'unavailable', selection: '', message: 'Too long.' })
    expect(screen.getByRole('status').textContent).toBe('Too long.')
    expect(box().disabled).toBe(true)
    for (const name of ['Speak the prompt', 'Go', 'Fix grammar'])
      expect(button(name).disabled).toBe(true)
    expect(button('Cancel').disabled).toBe(false)
  })
})

describe('edit popup bubbles', () => {
  it('shows a listening bubble and keeps the prompt box', () => {
    show({ ...READY, state: 'listening', clock: { elapsedMs: 12_000, since: null } })
    expect(screen.getByText('Say what to change')).toBeTruthy()
    expect(screen.getByRole('timer').textContent).toBe('0:12')
    expect(screen.getByRole('status').textContent).toBe('Listening…')
    expect(box()).toBeTruthy()
    expect(screen.queryByRole('group', { name: 'Ready-made prompts' })).toBeNull()
  })

  it('shows the new text as it is, and copies exactly that', () => {
    show({ ...READY, result: 'new text' })
    expect(screen.getByRole('region', { name: 'New text' }).textContent).toBe('new text')
    fireEvent.click(button('Copy'))
    expect(sent()).toEqual([{ action: 'copy' }])
  })
})

describe('edit popup quick prompts', () => {
  it('shows the prompts it was given instead of the defaults', () => {
    show({ ...READY, prompts: [{ label: 'Friendly', instruction: 'Make it warm.' }] })
    fireEvent.click(button('Friendly'))
    expect(sent()).toEqual([{ action: 'run', instruction: 'Make it warm.' }])
    expect(screen.queryByRole('button', { name: 'Fix grammar' })).toBeNull()
  })

  it('opens the settings page from the edit chip', () => {
    show(READY)
    fireEvent.click(button('Edit prompts'))
    expect(sent()).toEqual([{ action: 'settings' }])
  })

  it('shortens a long selection and lets it be shown in full', () => {
    show({ ...READY, selection: 'long text '.repeat(20) })
    fireEvent.click(button('Show all'))
    expect(button('Show less')).toBeTruthy()
  })
})

describe('edit popup listening controls', () => {
  it('pauses, resumes and stops, and shows the time heard', () => {
    show({ ...READY, state: 'listening', clock: { elapsedMs: 5000, since: null } })
    expect(screen.getByRole('timer').textContent).toBe('0:05')
    fireEvent.click(button('Resume'))
    show({ ...READY, state: 'listening', clock: { elapsedMs: 5000, since: Date.now() } })
    fireEvent.click(button('Pause'))
    fireEvent.click(button('Stop'))
    expect(sent()).toEqual([{ action: 'resume' }, { action: 'pause' }, { action: 'listen' }])
  })
})
