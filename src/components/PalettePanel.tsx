import { useState, type FormEvent } from 'react'
import { bestTextColor, hexToRgb, normalizeHex } from '../lib/color'
import { simulateHex, type VisionType } from '../lib/colorblind'
import type { SavedPalette } from '../lib/library'
import {
  MAX_PALETTE_COLORS,
  PALETTE_SORTS,
  sortPalette,
  type PaletteColor,
  type PaletteSort,
} from '../lib/palette'

type Props = {
  palette: PaletteColor[]
  mode: VisionType
  count: number
  locked: string[]
  onCountChange: (count: number) => void
  onToggleLock: (hex: string) => void
  onEditColor: (index: number, hex: string) => boolean
  onAddColor: (hex: string) => boolean
  onRemoveColor: (index: number) => void
  onMoveColor: (index: number, offset: number) => void
  onSort: (sort: PaletteSort) => void
  canUndo: boolean
  canRedo: boolean
  onUndo: () => void
  onRedo: () => void
  onCopy: (hex: string, message: string) => void
  savedPalettes: SavedPalette[]
  onSavePalette: () => void
  onLoadPalette: (item: SavedPalette) => void
  onDeletePalette: (id: string) => void
}

const COUNTS = [5, 6, 8]

function LockIcon({ locked }: { locked: boolean }) {
  return (
    <svg viewBox="0 0 16 16" width="12" height="12" fill="none" aria-hidden="true">
      <rect x="3.2" y="7.2" width="9.6" height="6" rx="1.6" stroke="currentColor" strokeWidth="1.6" />
      {locked ? (
        <path d="M5.6 7V5.2a2.4 2.4 0 0 1 4.8 0V7" stroke="currentColor" strokeWidth="1.6" />
      ) : (
        <path
          d="M5.6 7V5.2A2.4 2.4 0 0 1 10.2 4.2"
          stroke="currentColor"
          strokeWidth="1.6"
          strokeLinecap="round"
        />
      )}
    </svg>
  )
}

function PencilIcon() {
  return (
    <svg viewBox="0 0 16 16" width="12" height="12" fill="none" aria-hidden="true">
      <path
        d="M3 13l.8-3 7.4-7.4 2.2 2.2L6 12.2 3 13zM9.9 3.9l2.2 2.2"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
    </svg>
  )
}

function PaletteEditor({
  title,
  initialHex,
  submitLabel,
  onApply,
  onRemove,
  onMoveLeft,
  onMoveRight,
  onClose,
}: {
  title: string
  initialHex: string
  submitLabel: string
  onApply: (hex: string) => boolean
  onRemove?: () => void
  onMoveLeft?: () => void
  onMoveRight?: () => void
  onClose: () => void
}) {
  const [draft, setDraft] = useState(initialHex)
  const [error, setError] = useState<string | null>(null)
  const preview = normalizeHex(draft) ?? initialHex

  const submit = (event: FormEvent) => {
    event.preventDefault()
    const normalized = normalizeHex(draft)
    if (!normalized) {
      setError('Use 3 or 6 hex digits, like #ff5b3a.')
      return
    }
    setError(null)
    if (onApply(normalized)) onClose()
  }

  return (
    <form className="palette-editor" onSubmit={submit}>
      <span className="palette-editor__title">{title}</span>
      <input
        className="color-well"
        type="color"
        aria-label="Pick color"
        value={preview}
        onChange={(event) => {
          setDraft(event.target.value)
          setError(null)
        }}
      />
      <input
        className="hex-input palette-editor__hex"
        aria-label="Hex value"
        value={draft}
        spellCheck={false}
        autoComplete="off"
        placeholder="#ff5b3a"
        onChange={(event) => {
          setDraft(event.target.value)
          setError(null)
        }}
      />
      <button type="submit" className="btn btn--small">
        {submitLabel}
      </button>
      {onMoveLeft && (
        <button type="button" className="btn btn--small" aria-label="Move swatch left" onClick={onMoveLeft}>
          ← Move
        </button>
      )}
      {onMoveRight && (
        <button type="button" className="btn btn--small" aria-label="Move swatch right" onClick={onMoveRight}>
          Move →
        </button>
      )}
      {onRemove && (
        <button
          type="button"
          className="btn btn--small"
          onClick={() => {
            onRemove()
            onClose()
          }}
        >
          Remove
        </button>
      )}
      <button type="button" className="btn btn--small" onClick={onClose}>
        Cancel
      </button>
      {error && (
        <p className="palette-editor__error" role="alert">
          {error}
        </p>
      )}
    </form>
  )
}

function SavedList({
  items,
  canSave,
  onSave,
  onLoad,
  onDelete,
}: {
  items: SavedPalette[]
  canSave: boolean
  onSave: () => void
  onLoad: (item: SavedPalette) => void
  onDelete: (id: string) => void
}) {
  return (
    <div className="library">
      <div className="library__head">
        <span className="palette__label">Saved palettes</span>
        <button
          type="button"
          className="btn btn--small"
          disabled={!canSave}
          onClick={onSave}
        >
          Save current
        </button>
      </div>
      {items.length === 0 ? (
        <p className="library__empty">
          Save a palette to keep it in this browser for later. Nothing is uploaded.
        </p>
      ) : (
        <ul className="library__list">
          {items.map((item) => (
            <li key={item.id} className="saved">
              <button
                type="button"
                className="saved__main"
                aria-label={`Load saved palette ${item.name}`}
                onClick={() => onLoad(item)}
              >
                <span className="saved__chips" aria-hidden="true">
                  {item.colors.map((hex) => (
                    <i key={hex} style={{ backgroundColor: hex }} />
                  ))}
                </span>
                <span className="saved__name">{item.name}</span>
                <span className="saved__count">{item.colors.length}</span>
              </button>
              <button
                type="button"
                className="saved__delete"
                aria-label={`Delete saved palette ${item.name}`}
                onClick={() => onDelete(item.id)}
              >
                ×
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

export function PalettePanel({
  palette,
  mode,
  count,
  locked,
  onCountChange,
  onToggleLock,
  onEditColor,
  onAddColor,
  onRemoveColor,
  onMoveColor,
  onSort,
  canUndo,
  canRedo,
  onUndo,
  onRedo,
  onCopy,
  savedPalettes,
  onSavePalette,
  onLoadPalette,
  onDeletePalette,
}: Props) {
  const [editing, setEditing] = useState<{ index: number; hex: string } | 'new' | null>(null)

  if (palette.length === 0) {
    return (
      <div className="palette">
        <div className="palette-skeleton" aria-hidden="true">
          {[0, 1, 2, 3, 4, 5].map((item) => (
            <span key={item} />
          ))}
        </div>
        <p className="palette__hint">
          Your palette lands here. Drop in an image on the left, or hit “Try a
          sample”, and IRIS will find the colors that matter.
        </p>
        <SavedList
          items={savedPalettes}
          canSave={false}
          onSave={onSavePalette}
          onLoad={onLoadPalette}
          onDelete={onDeletePalette}
        />
      </div>
    )
  }

  const editingIndex =
    editing !== null && editing !== 'new' && palette[editing.index]?.hex === editing.hex
      ? editing.index
      : null
  const isFull = palette.length >= MAX_PALETTE_COLORS
  const activeSort =
    palette.length < 2
      ? null
      : (PALETTE_SORTS.find(({ id }) => {
          const sorted = sortPalette(palette, id)
          return sorted.every((color, index) => color.hex === palette[index]?.hex)
        })?.id ?? null)

  return (
    <div className="palette">
      <div className="palette__toolbar">
        <div className="palette__toolbar-left">
          <span className="palette__label">Swatches</span>
          <div className="palette__history" role="group" aria-label="Palette history">
            <button
              type="button"
              className="btn btn--small"
              disabled={!canUndo}
              onClick={onUndo}
              aria-label="Undo palette change"
              title="Undo (Ctrl/⌘+Z)"
            >
              ↶ Undo
            </button>
            <button
              type="button"
              className="btn btn--small"
              disabled={!canRedo}
              onClick={onRedo}
              aria-label="Redo palette change"
              title="Redo (Ctrl/⌘+Shift+Z)"
            >
              ↷ Redo
            </button>
          </div>
        </div>
        <div className="segmented" role="group" aria-label="Number of colors">
          {COUNTS.map((value) => (
            <button
              key={value}
              type="button"
              className={`segmented__btn${count === value ? ' is-active' : ''}`}
              aria-pressed={count === value}
              onClick={() => onCountChange(value)}
            >
              {value}
            </button>
          ))}
        </div>
      </div>

      <div className="palette__sort">
        <span className="palette__label">Sort</span>
        <div className="segmented" role="group" aria-label="Sort palette">
          {PALETTE_SORTS.map(({ id, label }) => (
            <button
              key={id}
              type="button"
              className={`segmented__btn${activeSort === id ? ' is-active' : ''}`}
              aria-pressed={activeSort === id}
              onClick={() => onSort(id)}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      <div className="swatches">
        {palette.map((color, index) => {
          const shown = simulateHex(color.hex, mode)
          const text = bestTextColor(hexToRgb(shown))
          const isLocked = locked.includes(color.hex)
          return (
            <div
              key={`${color.hex}-${index}`}
              className={`swatch${isLocked ? ' is-locked' : ''}`}
              style={{ backgroundColor: shown, color: text }}
            >
              <button
                type="button"
                className="swatch__copy"
                onClick={() => onCopy(color.hex, `Copied ${color.hex}`)}
                aria-label={`Copy ${color.hex}${
                  mode !== 'normal' ? `, appears as ${shown} with simulated vision` : ''
                }${isLocked ? ', locked while re-extracting' : ''}`}
              >
                <span className="swatch__top">
                  <span className="swatch__index">{String(index + 1).padStart(2, '0')}</span>
                  {color.population > 0 && (
                    <span className="swatch__pop">{Math.round(color.population * 100)}%</span>
                  )}
                </span>
                <span className="swatch__meta">
                  <span className="swatch__hex">{color.hex}</span>
                  {mode !== 'normal' && <span className="swatch__sim">seen as {shown}</span>}
                </span>
              </button>
              <button
                type="button"
                className={`swatch__lock${isLocked ? ' is-locked' : ''}`}
                aria-pressed={isLocked}
                aria-label={isLocked ? `Unlock ${color.hex}` : `Lock ${color.hex}`}
                title={isLocked ? 'Unlock this color' : 'Lock this color when re-extracting'}
                onClick={() => onToggleLock(color.hex)}
              >
                <LockIcon locked={isLocked} />
              </button>
              <button
                type="button"
                className="swatch__lock swatch__edit"
                aria-label={`Edit ${color.hex}`}
                aria-expanded={editingIndex === index}
                title="Edit this color"
                onClick={() =>
                  setEditing(
                    editingIndex === index ? null : { index, hex: color.hex },
                  )
                }
              >
                <PencilIcon />
              </button>
            </div>
          )
        })}
      </div>

      <div className="palette__tools">
        <button
          type="button"
          className="palette__add-btn"
          disabled={isFull}
          onClick={() => setEditing('new')}
        >
          + Add color
        </button>
        <span className="palette__tools-hint">
          {isFull ? `${MAX_PALETTE_COLORS} colors max` : 'Pick a swatch’s pencil to edit or remove it'}
        </span>
      </div>

      {editing === 'new' && (
        <PaletteEditor
          key="new"
          title="Add a color"
          initialHex="#ff5b3a"
          submitLabel="Add color"
          onApply={onAddColor}
          onClose={() => setEditing(null)}
        />
      )}
      {editingIndex !== null && editing !== 'new' && (
        <PaletteEditor
          key={`edit-${editingIndex}-${palette[editingIndex].hex}`}
          title={`Edit swatch ${String(editingIndex + 1).padStart(2, '0')}`}
          initialHex={palette[editingIndex].hex}
          submitLabel="Apply"
          onApply={(hex) => onEditColor(editingIndex, hex)}
          onRemove={() => onRemoveColor(editingIndex)}
          onMoveLeft={
            editingIndex > 0
              ? () => {
                  onMoveColor(editingIndex, -1)
                  setEditing({ index: editingIndex - 1, hex: palette[editingIndex].hex })
                }
              : undefined
          }
          onMoveRight={
            editingIndex < palette.length - 1
              ? () => {
                  onMoveColor(editingIndex, 1)
                  setEditing({ index: editingIndex + 1, hex: palette[editingIndex].hex })
                }
              : undefined
          }
          onClose={() => setEditing(null)}
        />
      )}

      <p className="palette__hint">
        Click a swatch to copy its hex. Lock a swatch to keep it when you change the palette
        size or load a new image, or use the pencil to edit, reorder or remove it.{' '}
        {mode !== 'normal'
          ? 'Swatches preview how they look with simulated vision; exported tokens keep the true colors.'
          : 'Swatches start ordered by how much of the image they cover.'}
        {locked.length > 0 && ` ${locked.length} locked.`}
      </p>

      <SavedList
        items={savedPalettes}
        canSave
        onSave={onSavePalette}
        onLoad={onLoadPalette}
        onDelete={onDeletePalette}
      />
    </div>
  )
}
