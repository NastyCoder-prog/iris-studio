import { useMemo, useState } from 'react'
import { bestTextColor, hexToRgb } from '../lib/color'
import type { PaletteColor } from '../lib/palette'
import { buildRamp, rampGradientCss, rgbToOklch } from '../lib/ramp'

type Props = {
  palette: PaletteColor[]
  onCopy: (text: string, message: string) => void
}

export function RampPanel({ palette, onCopy }: Props) {
  const [selected, setSelected] = useState(0)

  const index = Math.min(selected, Math.max(0, palette.length - 1))
  const color = palette[index]
  const ramp = useMemo(() => (color ? buildRamp(color.hex) : []), [color])

  if (!color) return null

  const base = rgbToOklch(hexToRgb(color.hex))
  const gradient = rampGradientCss(color.hex)

  return (
    <div className="ramps">
      <div className="ramps__picker">
        <div className="ramps__picks" role="group" aria-label="Choose a swatch to ramp">
          {palette.map((item, itemIndex) => (
            <button
              key={`${item.hex}-${itemIndex}`}
              type="button"
              className={`ramps__pick${itemIndex === index ? ' is-active' : ''}`}
              aria-pressed={itemIndex === index}
              aria-label={`Swatch ${String(itemIndex + 1).padStart(2, '0')}, ${item.hex}`}
              onClick={() => setSelected(itemIndex)}
            >
              <span className="ramps__dot" style={{ background: item.hex }} aria-hidden="true" />
              {String(itemIndex + 1).padStart(2, '0')}
            </button>
          ))}
        </div>
        <span className="ramps__base">
          base <code>{color.hex}</code> · OKLCH {base.l.toFixed(2)} / {base.c.toFixed(3)} /{' '}
          {Math.round(base.h)}°
        </span>
      </div>

      <div className="ramps__scroll">
        <div className="ramps__grid">
          {ramp.map((item) => (
            <button
              key={item.step}
              type="button"
              className="ramps__step"
              style={{ background: item.hex, color: bestTextColor(hexToRgb(item.hex)) }}
              title={`Copy ${item.hex.toUpperCase()}`}
              onClick={() => onCopy(item.hex, `Copied ${item.hex} — step ${item.step}`)}
            >
              <span className="ramps__step-num">{item.step}</span>
              <span className="ramps__step-hex">{item.hex.toUpperCase()}</span>
            </button>
          ))}
        </div>
      </div>

      <div className="ramps__gradient-row">
        <div
          className="ramps__gradient"
          style={{ background: gradient }}
          role="img"
          aria-label={`Gradient preview for ${color.hex}`}
        />
        <button
          type="button"
          className="btn btn--small"
          onClick={() => onCopy(gradient, 'Gradient CSS copied')}
        >
          Copy gradient CSS
        </button>
      </div>

      <p className="ramps__hint">
        Tints and shades are built in OKLCH: hue stays fixed, lightness follows an 11-step scale,
        and chroma eases toward the sRGB gamut at the ends. Click a step to copy its hex, or take
        every ramp at once from the Ramps tab in Export.
      </p>
    </div>
  )
}
