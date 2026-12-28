import { useState } from 'react'
import { bestTextColor, hexToRgb, normalizeHex } from '../lib/color'
import {
  contrastSummary,
  formatRatio,
  suggestAccessibleShades,
  type ContrastReport,
} from '../lib/contrast'
import type { PaletteColor } from '../lib/palette'
import { ContrastMatrix } from './ContrastMatrix'

type Props = {
  foreground: string
  background: string
  report: ContrastReport | null
  palette: PaletteColor[]
  onChange: (next: { foreground?: string; background?: string }) => void
  onCopy: (text: string, message: string) => void
}

function HexField({
  value,
  label,
  onCommit,
}: {
  value: string
  label: string
  onCommit: (hex: string) => void
}) {
  const [draft, setDraft] = useState(value)
  const [syncedValue, setSyncedValue] = useState(value)

  if (syncedValue !== value) {
    setSyncedValue(value)
    setDraft(value)
  }

  const commit = () => {
    const normalized = normalizeHex(draft)
    if (normalized) {
      if (normalized !== value) onCommit(normalized)
      setDraft(normalized)
    } else {
      setDraft(value)
    }
  }

  return (
    <input
      className="hex-input"
      aria-label={`${label} hex value`}
      value={draft}
      spellCheck={false}
      autoComplete="off"
      onChange={(event) => setDraft(event.target.value)}
      onBlur={commit}
      onKeyDown={(event) => {
        if (event.key === 'Enter') {
          commit()
          event.currentTarget.blur()
        }
      }}
    />
  )
}

const GRADES = [
  { key: 'aaNormal', label: 'AA body', threshold: '4.5:1' },
  { key: 'aaaNormal', label: 'AAA body', threshold: '7:1' },
  { key: 'aaLarge', label: 'AA large', threshold: '3:1' },
  { key: 'aaaLarge', label: 'AAA large', threshold: '4.5:1' },
] as const

function verdict(report: ContrastReport | null): { label: string; tone: 'good' | 'ok' | 'bad' } {
  if (!report) return { label: 'Pick two colors', tone: 'bad' }
  if (report.wcag.aaaNormal) return { label: 'AAA · great for body text', tone: 'good' }
  if (report.wcag.aaNormal) return { label: 'AA · readable body text', tone: 'good' }
  if (report.wcag.aaLarge) return { label: 'AA large only · big text & UI shapes', tone: 'ok' }
  return { label: 'Fails WCAG · too low for text', tone: 'bad' }
}

export function ContrastChecker({
  foreground,
  background,
  report,
  palette,
  onChange,
  onCopy,
}: Props) {
  const summary = verdict(report)
  const fixText = report
    ? suggestAccessibleShades(foreground, background).filter((item) => item.hex !== report.foreground)
    : []
  const fixBackground = report
    ? suggestAccessibleShades(background, foreground).filter((item) => item.hex !== report.background)
    : []

  return (
    <div className="contrast">
      <div
        className="contrast-preview"
        style={{ backgroundColor: background, color: foreground }}
      >
        <span className="contrast-preview__aa" aria-hidden="true">
          Aa
        </span>
        <div>
          <p className="contrast-preview__title">Readable by design</p>
          <p className="contrast-preview__body">
            The quick brown fox jumps over the lazy dog. 0123456789
          </p>
        </div>
      </div>

      <div className="contrast-score" aria-live="polite">
        <span className="contrast-score__ratio">
          {report ? formatRatio(report.ratio) : '—'}
        </span>
        <span className={`contrast-score__verdict is-${summary.tone}`}>{summary.label}</span>
      </div>

      <ul className="grades">
        {GRADES.map((grade) => {
          const pass = report?.wcag[grade.key] ?? false
          return (
            <li
              key={grade.key}
              className={`grade${pass ? ' is-pass' : ' is-fail'}`}
              aria-label={`${grade.label} at ${grade.threshold}: ${pass ? 'pass' : 'fail'}`}
            >
              <span className="grade__icon" aria-hidden="true">
                {pass ? '✓' : '×'}
              </span>
              <span className="grade__label">{grade.label}</span>
              <span className="grade__threshold">{grade.threshold}</span>
            </li>
          )
        })}
      </ul>

      {(fixText.length > 0 || fixBackground.length > 0) && (
        <div className="suggestions">
          <div className="suggestions__head">
            <span className="suggestions__title">Closest passing shades</span>
            <span className="suggestions__hint">Same hue, nudged until it passes. Click to apply.</span>
          </div>
          {fixText.length > 0 && (
            <div className="suggestions__row">
              <span className="suggestions__label">Text</span>
              <div className="suggestions__list">
                {fixText.map((item) => (
                  <button
                    key={item.hex}
                    type="button"
                    className="suggestion"
                    onClick={() => onChange({ foreground: item.hex })}
                    aria-label={`Use ${item.hex} as text color: ${item.grade}, ${formatRatio(item.ratio)}`}
                  >
                    <span
                      className="suggestion__chip"
                      style={{ backgroundColor: item.hex, color: background }}
                      aria-hidden="true"
                    >
                      Aa
                    </span>
                    <span className="suggestion__hex">{item.hex}</span>
                    <span className={`suggestion__grade is-${item.grade.toLowerCase()}`}>
                      {item.grade}
                    </span>
                    <span className="suggestion__ratio">{formatRatio(item.ratio)}</span>
                  </button>
                ))}
              </div>
            </div>
          )}
          {fixBackground.length > 0 && (
            <div className="suggestions__row">
              <span className="suggestions__label">Background</span>
              <div className="suggestions__list">
                {fixBackground.map((item) => (
                  <button
                    key={item.hex}
                    type="button"
                    className="suggestion"
                    onClick={() => onChange({ background: item.hex })}
                    aria-label={`Use ${item.hex} as background color: ${item.grade}, ${formatRatio(item.ratio)}`}
                  >
                    <span
                      className="suggestion__chip"
                      style={{ backgroundColor: item.hex, color: foreground }}
                      aria-hidden="true"
                    >
                      Aa
                    </span>
                    <span className="suggestion__hex">{item.hex}</span>
                    <span className={`suggestion__grade is-${item.grade.toLowerCase()}`}>
                      {item.grade}
                    </span>
                    <span className="suggestion__ratio">{formatRatio(item.ratio)}</span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      <div className="color-rows">
        <div className="color-row">
          <span className="color-row__tag">Text</span>
          <input
            className="color-well"
            type="color"
            aria-label="Text color"
            value={foreground}
            onChange={(event) => onChange({ foreground: event.target.value })}
          />
          <HexField
            label="Text"
            value={foreground}
            onCommit={(hex) => onChange({ foreground: hex })}
          />
          {palette.length > 0 && (
            <div className="dots" role="group" aria-label="Pick text color from palette">
              {palette.map((color, index) => (
                <button
                  key={`${color.hex}-${index}`}
                  type="button"
                  className="dot"
                  style={{ backgroundColor: color.hex }}
                  aria-label={`Use ${color.hex} as text color`}
                  onClick={() => onChange({ foreground: color.hex })}
                />
              ))}
            </div>
          )}
        </div>

        <div className="color-row">
          <span className="color-row__tag">Background</span>
          <input
            className="color-well"
            type="color"
            aria-label="Background color"
            value={background}
            onChange={(event) => onChange({ background: event.target.value })}
          />
          <HexField
            label="Background"
            value={background}
            onCommit={(hex) => onChange({ background: hex })}
          />
          {palette.length > 0 && (
            <div className="dots" role="group" aria-label="Pick background color from palette">
              {palette.map((color, index) => (
                <button
                  key={`${color.hex}-${index}`}
                  type="button"
                  className="dot"
                  style={{ backgroundColor: color.hex }}
                  aria-label={`Use ${color.hex} as background color`}
                  onClick={() => onChange({ background: color.hex })}
                />
              ))}
            </div>
          )}
        </div>
      </div>

      <ContrastMatrix
        colors={palette.map((color) => color.hex)}
        foreground={foreground}
        background={background}
        onPick={onChange}
      />

      <div className="contrast-actions">
        <button
          type="button"
          className="btn btn--small"
          onClick={() => onChange({ foreground: background, background: foreground })}
        >
          Swap colors
        </button>
        <button
          type="button"
          className="btn btn--small"
          onClick={() => onChange({ foreground: bestTextColor(hexToRgb(background)) })}
        >
          Best text for background
        </button>
        {report && (
          <button
            type="button"
            className="btn btn--small"
            onClick={() => onCopy(contrastSummary(report), 'Contrast summary copied')}
          >
            Copy summary
          </button>
        )}
      </div>

      <p className="contrast-note">
        Ratios use the true colors, not the simulated preview. WCAG 2.1 asks for 4.5:1 for
        body text and 3:1 for large text.
      </p>
    </div>
  )
}
