import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type FormEvent, type PointerEvent, type ReactNode } from 'react'
import {
  boxNames,
  cardColors,
  defaultBoxes,
  defaultName,
  fillRows,
  longestName,
  mostLayouts,
  moveBox,
  nameProblem,
  newName,
  readBoxes,
  starts,
  writeBoxes,
  type Box,
  type BoxId,
  type Saved,
  type Width,
} from '../statsLayout.ts'
import buttons from './Button.module.css'
import SignInButton from './SignInButton.tsx'
import styles from './StatsBoard.module.css'

interface Props {
  heading: ReactNode
  // What goes in each box. One that has nothing to show right now is left out.
  contents: Partial<Record<BoxId, ReactNode>>
  // Null when signed out, or when theirs could not load.
  saved: Saved | null
  isSignedIn: boolean
  onSave: (saved: Saved) => Promise<void>
}

const sizes: { width: Width; letter: string; name: string }[] = [
  { width: 1, letter: 'S', name: 'Small' },
  { width: 2, letter: 'M', name: 'Medium' },
  { width: 4, letter: 'L', name: 'Large' },
]
// These have charts or lists, so on a phone they always take the full width.
const wideOnPhones: BoxId[] = ['decades', 'genres', 'artists', 'labels', 'once', 'clean', 'disagree', 'random']
const gap = 16

// The boxes on the Stats page. Anyone signed in can arrange them and save up to two layouts.
export default function StatsBoard({ heading, contents, saved, isSignedIn, onSave }: Props) {
  const showing = saved?.showing ?? -1
  const current = saved?.layouts[showing]
  const [draft, setDraft] = useState<{ name: string; color: string; boxes: Box[] } | null>(null)
  const [problem, setProblem] = useState('')
  const [message, setMessage] = useState('')
  const [saving, setSaving] = useState(false)
  // While dragging, the boxes keep their places in the page and only look moved. Otherwise the
  // one being dragged could be let go.
  const [dragging, setDragging] = useState<{ id: BoxId; places: BoxId[] } | null>(null)
  const board = useRef<HTMLDivElement>(null)
  const nameBox = useRef<HTMLInputElement>(null)
  const customize = useRef<HTMLButtonElement>(null)
  const before = useRef(new Map<Element, DOMRect>())
  // A button to go back to after its box moves.
  const focusNext = useRef<string[]>([])

  const isEditing = draft !== null
  const boxes = (draft?.boxes ?? (current ? readBoxes(current.boxes) : defaultBoxes)).filter(({ id }) => contents[id])
  const colorName = draft?.color ?? current?.color ?? 'Silver'
  const card = cardColors.find(({ name }) => name === colorName) ?? cardColors[0]
  const filled = isEditing ? boxes.map(({ width }) => width) : fillRows(boxes.map(({ width }) => width))
  const hidden = (Object.keys(boxNames) as BoxId[]).filter((id) => contents[id] && !boxes.some((box) => box.id === id))
  const places = dragging ? dragging.places.flatMap((id) => boxes.find((box) => box.id === id) ?? []) : boxes

  useEffect(() => {
    if (!message) return
    const wait = setTimeout(() => setMessage(''), 4000)
    return () => clearTimeout(wait)
  }, [message])

  // Slides the boxes to their new places.
  useLayoutEffect(() => {
    const old = before.current
    before.current = new Map()
    if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      for (const [box, from] of old) {
        const to = box.getBoundingClientRect()
        if (from.left === to.left && from.top === to.top) continue
        box.animate([{ translate: `${from.left - to.left}px ${from.top - to.top}px` }, { translate: '0 0' }], { duration: 180, easing: 'ease-out' })
      }
    }
    for (const label of focusNext.current) {
      const button = document.querySelector<HTMLButtonElement>(`button[aria-label="${label}"]`)
      if (!button || button.disabled) continue
      button.focus()
      break
    }
    focusNext.current = []
  }, [draft])

  function change(next: Box[], skip?: BoxId) {
    if (!draft) return
    before.current = new Map(
      [...(board.current?.children ?? [])].filter((box) => (box as HTMLElement).dataset.box !== skip).map((box) => [box, box.getBoundingClientRect()]),
    )
    setDraft({ ...draft, boxes: next })
  }

  function start() {
    if (!saved) return
    if (!current && saved.layouts.length >= mostLayouts) {
      setMessage(`You have ${mostLayouts} layouts already. Open one of them to change or delete it.`)
      return
    }
    setMessage('')
    setProblem('')
    setDraft({ name: current?.name ?? newName(saved.layouts), color: colorName, boxes })
  }

  function stop() {
    setDraft(null)
    setDragging(null)
    // The button comes back after this, once the page is drawn again.
    setTimeout(() => customize.current?.focus())
  }

  async function keep(next: Saved, done: string) {
    setSaving(true)
    setProblem('')
    try {
      await onSave(next)
      setMessage(done)
      stop()
    } catch (caught) {
      console.error(caught)
      setProblem('That did not save. Try again.')
    }
    setSaving(false)
  }

  function save(event: FormEvent) {
    event.preventDefault()
    if (!draft || !saved) return
    const wrong = nameProblem(draft.name, saved.layouts, showing)
    if (wrong) {
      setProblem(wrong)
      nameBox.current?.focus()
      return
    }
    const mine = { name: draft.name.trim(), color: draft.color, boxes: writeBoxes(draft.boxes) }
    const layouts = current ? saved.layouts.map((old, index) => (index === showing ? mine : old)) : [...saved.layouts, mine]
    void keep({ layouts, showing: current ? showing : layouts.length - 1 }, `Saved ${mine.name}!`)
  }

  function remove() {
    if (!saved || !current) return
    void keep({ layouts: saved.layouts.filter((_, index) => index !== showing), showing: -1 }, `Deleted ${current.name}.`)
  }

  function show(index: number) {
    if (!saved) return
    setMessage('')
    onSave({ ...saved, showing: index }).catch((caught) => {
      console.error(caught)
      setMessage("The site couldn't remember that for next time.")
    })
  }

  // Both kinds of dragging listen to the whole page, so a fast mouse can't get away.
  function follow(event: PointerEvent, move: (event: globalThis.PointerEvent) => void, done?: () => void) {
    event.preventDefault()
    const stopFollowing = () => {
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', stopFollowing)
      window.removeEventListener('pointercancel', stopFollowing)
      done?.()
    }
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', stopFollowing)
    window.addEventListener('pointercancel', stopFollowing)
  }

  function drag(event: PointerEvent, id: BoxId) {
    let now = boxes
    let last = 0
    setDragging({ id, places: boxes.map((box) => box.id) })
    follow(
      event,
      ({ clientX, clientY }) => {
        if (clientY < 90) window.scrollBy(0, -14)
        if (clientY > window.innerHeight - 70) window.scrollBy(0, 14)
        // Waits for the last move to settle, or boxes flicker back and forth.
        if (performance.now() - last < 200) return
        const over = document
          .elementsFromPoint(clientX, clientY)
          .map((found) => found.closest<HTMLElement>('[data-box]')?.dataset.box)
          .find((found) => found && found !== id)
        if (!over) return
        last = performance.now()
        now = moveBox(now, now.findIndex((box) => box.id === id), now.findIndex((box) => box.id === over))
        change(now, id)
      },
      () => setDragging(null),
    )
  }

  function resize(event: PointerEvent<HTMLElement>, id: BoxId) {
    const box = event.currentTarget.closest('[data-box]')
    if (!box || !board.current) return
    const column = (board.current.clientWidth + gap) / 4
    let now: Width | undefined
    follow(event, ({ clientX }) => {
      const columns = (clientX - box.getBoundingClientRect().left) / column
      const width = columns < 1.5 ? 1 : columns < 3 ? 2 : 4
      if (width === now) return
      now = width
      change(boxes.map((other) => (other.id === id ? { ...other, width } : other)), id)
    })
  }

  function step(index: number, by: -1 | 1) {
    const name = boxNames[boxes[index].id]
    const labels = [`Move ${name} earlier`, `Move ${name} later`]
    focusNext.current = by < 0 ? labels : labels.reverse()
    change(moveBox(boxes, index, index + by))
    setMessage(`${name} is now number ${index + by + 1} of ${boxes.length}.`)
  }

  return (
    <>
      <div className={styles.top}>
        <div>
          {heading}
          {!isEditing && !saved?.layouts.length && (saved || !isSignedIn) && (
            <p className={styles.tip}>
              Make this page yours!{' '}
              {isSignedIn ? (
                <>
                  Click <strong>Customize</strong> to choose what you see.
                </>
              ) : (
                <>
                  <SignInButton label="Sign in" className={buttons.link} /> to choose what you see.
                </>
              )}
            </p>
          )}
        </div>
        {saved && !isEditing && (
          <div className={styles.showing}>
            {saved.layouts.length > 0 && (
              <label>
                Showing{' '}
                <select value={showing} onChange={(event) => show(Number(event.target.value))}>
                  {[defaultName, ...saved.layouts.map(({ name }) => name)].map((name, index) => (
                    <option key={name} value={index - 1}>
                      {name}
                    </option>
                  ))}
                </select>
              </label>
            )}
            <button ref={customize} type="button" className={buttons.silver} onClick={start}>
              Customize
            </button>
          </div>
        )}
      </div>

      {draft && (
        <form className={styles.tools} onSubmit={save} aria-label="Customize this page">
          <label className={styles.field}>
            Layout name
            <input
              ref={nameBox}
              value={draft.name}
              maxLength={longestName}
              autoComplete="off"
              onChange={(event) => {
                setProblem('')
                setDraft({ ...draft, name: event.target.value })
              }}
            />
          </label>
          <label className={styles.field}>
            Start from
            <select
              value=""
              onChange={(event) => {
                const picked = starts.find(({ name }) => name === event.target.value)
                if (picked) change(picked.boxes)
              }}
            >
              <option value="" disabled>
                Pick one
              </option>
              {starts.map(({ name }) => (
                <option key={name}>{name}</option>
              ))}
            </select>
          </label>
          <div className={styles.actions}>
            {current && (
              <button type="button" className={`${buttons.link} ${styles.delete}`} disabled={saving} onClick={remove}>
                Delete this layout
              </button>
            )}
            <button type="button" className={buttons.silver} disabled={saving} onClick={stop}>
              Cancel
            </button>
            <button className={`${buttons.silver} ${buttons.blue}`} disabled={saving}>
              {saving ? 'Saving...' : 'Save'}
            </button>
          </div>
          {problem && (
            <p role="alert" className={styles.problem}>
              {problem}
            </p>
          )}
          <fieldset className={styles.colors}>
            <legend>
              Card color: <strong>{card.name}</strong>
            </legend>
            {cardColors.map(({ name, color }) => (
              <button
                key={name}
                type="button"
                aria-label={name}
                title={name}
                aria-pressed={name === card.name}
                style={{ background: color ?? 'var(--silver)' }}
                onClick={() => setDraft({ ...draft, color: name })}
              />
            ))}
          </fieldset>
          <p className={styles.help}>
            Drag ⠿ or use the arrows to move a box.{' '}
            <span>Drag the blue corner or pick S, M, or L to resize it.</span>
          </p>
          {hidden.length > 0 && (
            <div className={styles.hiddenBoxes} role="group" aria-label="Hidden boxes">
              Hidden:
              {hidden.map((id) => (
                <button key={id} type="button" aria-label={`Show ${boxNames[id]}`} onClick={() => change([...boxes, { id, width: defaultBoxes.find((box) => box.id === id)?.width ?? 2 }])}>
                  + {boxNames[id]}
                </button>
              ))}
            </div>
          )}
        </form>
      )}

      <p role="status" className={message ? styles.message : styles.noMessage}>
        {message}
      </p>

      <div
        ref={board}
        className={[styles.board, isEditing && styles.editing, card.isDark && styles.dark].filter(Boolean).join(' ')}
        style={{ '--card': card.color } as CSSProperties}
      >
        {places.map(({ id, width }) => {
          const index = boxes.findIndex((box) => box.id === id)
          const name = boxNames[id]
          return (
            <div
              key={id}
              data-box={id}
              className={[styles.box, wideOnPhones.includes(id) && styles.wide, dragging?.id === id && styles.lifted].filter(Boolean).join(' ')}
              style={{ '--width': filled[index], order: dragging ? index : undefined } as CSSProperties}
            >
              {isEditing && (
                <div className={styles.bar} role="group" aria-label={name}>
                  {/* Only for a mouse or a finger. The arrows do the same for a keyboard. */}
                  <span className={styles.grip} aria-hidden="true" onPointerDown={(event) => drag(event, id)}>
                    ⠿
                  </span>
                  <button type="button" aria-label={`Move ${name} earlier`} disabled={index === 0} onClick={() => step(index, -1)}>
                    ←
                  </button>
                  <button type="button" aria-label={`Move ${name} later`} disabled={index === boxes.length - 1} onClick={() => step(index, 1)}>
                    →
                  </button>
                  <span className={styles.sizes}>
                    {sizes.map((size) => (
                      <button
                        key={size.letter}
                        type="button"
                        className={size.width === 2 ? styles.medium : undefined}
                        aria-label={`${size.name} ${name}`}
                        aria-pressed={width === size.width}
                        onClick={() => change(boxes.map((box) => (box.id === id ? { ...box, width: size.width } : box)))}
                      >
                        {size.letter}
                      </button>
                    ))}
                  </span>
                  <button type="button" aria-label={`Hide ${name}`} disabled={boxes.length === 1} onClick={() => change(boxes.filter((box) => box.id !== id))}>
                    ✕
                  </button>
                </div>
              )}
              <div className={styles.inside} inert={isEditing}>
                {contents[id]}
              </div>
              {isEditing && (
                <span className={styles.corner} aria-hidden="true" onPointerDown={(event) => resize(event, id)}>
                  ↔
                </span>
              )}
            </div>
          )
        })}
      </div>
    </>
  )
}
