import { bestTextColor, hexToRgb } from '../lib/color'
import { simulateHex, type VisionType } from '../lib/colorblind'
import type { PaletteColor } from '../lib/palette'

type Props = {
  palette: PaletteColor[]
  mode: VisionType
  count: number
  locked: string[]
  onCountChange: (count: number) => void
  onToggleLock: (hex: string) => void
  onCopy: (hex: string, message: string) => void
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

export function PalettePanel({
  palette,
  mode,
  count,
  locked,
  onCountChange,
  onToggleLock,
  onCopy,
}: Props) {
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
      </div>
    )
  }

  return (
    <div className="palette">
      <div className="palette__toolbar">
        <span className="palette__label">Swatches</span>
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
            </div>
          )
        })}
      </div>

      <p className="palette__hint">
        Click a swatch to copy its hex. Lock a swatch to keep it when you change the palette
        size or load a new image.{' '}
        {mode !== 'normal'
          ? 'Swatches preview how they look with simulated vision; exported tokens keep the true colors.'
          : 'Swatches are ordered by how much of the image they cover.'}
        {locked.length > 0 && ` ${locked.length} locked.`}
      </p>
    </div>
  )
}
