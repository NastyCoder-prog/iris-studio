import { bestTextColor, hexToRgb } from '../lib/color'
import { simulateHex, type VisionType } from '../lib/colorblind'
import type { PaletteColor } from '../lib/palette'

type Props = {
  palette: PaletteColor[]
  mode: VisionType
  count: number
  onCountChange: (count: number) => void
  onCopy: (hex: string, message: string) => void
}

const COUNTS = [5, 6, 8]

export function PalettePanel({ palette, mode, count, onCountChange, onCopy }: Props) {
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
          return (
            <button
              key={`${color.hex}-${index}`}
              type="button"
              className="swatch"
              style={{ backgroundColor: shown, color: text }}
              onClick={() => onCopy(color.hex, `Copied ${color.hex}`)}
              aria-label={`Copy ${color.hex}${
                mode !== 'normal' ? `, appears as ${shown} with simulated vision` : ''
              }`}
            >
              <span className="swatch__index">{String(index + 1).padStart(2, '0')}</span>
              {color.population > 0 && (
                <span className="swatch__pop">{Math.round(color.population * 100)}%</span>
              )}
              <span className="swatch__meta">
                <span className="swatch__hex">{color.hex}</span>
                {mode !== 'normal' && <span className="swatch__sim">seen as {shown}</span>}
              </span>
            </button>
          )
        })}
      </div>

      <p className="palette__hint">
        Click a swatch to copy its hex.{' '}
        {mode !== 'normal'
          ? 'Swatches preview how they look with simulated vision; exported tokens keep the true colors.'
          : 'Swatches are ordered by how much of the image they cover.'}
      </p>
    </div>
  )
}
