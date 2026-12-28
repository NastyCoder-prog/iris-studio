import { contrastRatio, hexToRgb } from '../lib/color'

type Props = {
  colors: string[]
  foreground: string
  background: string
  onPick: (next: { foreground: string; background: string }) => void
}

function cellGrade(ratio: number): { label: string; className: string } {
  if (ratio >= 7) return { label: 'AAA', className: 'is-aaa' }
  if (ratio >= 4.5) return { label: 'AA', className: 'is-aa' }
  if (ratio >= 3) return { label: 'AA large only', className: 'is-large' }
  return { label: 'fails WCAG', className: 'is-fail' }
}

export function ContrastMatrix({ colors, foreground, background, onPick }: Props) {
  const unique: string[] = []
  for (const color of colors) {
    const hex = color.toLowerCase()
    if (!unique.includes(hex)) unique.push(hex)
  }
  if (unique.length < 2) return null

  return (
    <div className="matrix">
      <div className="matrix__head">
        <span className="matrix__title">Palette contrast matrix</span>
        <span className="matrix__hint">Rows are text, columns are background.</span>
      </div>
      <div className="matrix__scroll">
        <table
          className="matrix__table"
          aria-label="Contrast ratio for every pair of palette colors"
        >
          <thead>
            <tr>
              <td className="matrix__corner" />
              {unique.map((color) => (
                <th key={color} scope="col">
                  <span
                    className="matrix__dot"
                    style={{ backgroundColor: color }}
                    title={`Background ${color}`}
                  />
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {unique.map((row) => (
              <tr key={row}>
                <th scope="row">
                  <span
                    className="matrix__dot"
                    style={{ backgroundColor: row }}
                    title={`Text ${row}`}
                  />
                </th>
                {unique.map((col) => {
                  const ratio = contrastRatio(hexToRgb(row), hexToRgb(col))
                  const grade = cellGrade(ratio)
                  const selected = foreground === row && background === col
                  return (
                    <td key={col}>
                      <button
                        type="button"
                        className={`matrix__cell ${grade.className}${selected ? ' is-selected' : ''}`}
                        style={{ backgroundColor: col, color: row }}
                        aria-pressed={selected}
                        aria-label={`Text ${row} on background ${col}: ${ratio.toFixed(2)}:1, ${grade.label}`}
                        title={`${row} on ${col} · ${ratio.toFixed(2)}:1 · ${grade.label}`}
                        onClick={() => onPick({ foreground: row, background: col })}
                      >
                        {ratio >= 10 ? Math.round(ratio) : ratio.toFixed(1)}
                      </button>
                    </td>
                  )
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="matrix__legend" aria-hidden="true">
        <span className="matrix__key is-aa">AA 4.5+</span>
        <span className="matrix__key is-large">Large 3+</span>
        <span className="matrix__key is-fail">Fail</span>
        <span className="matrix__key-note">Green bar = body text ready</span>
      </div>
    </div>
  )
}
