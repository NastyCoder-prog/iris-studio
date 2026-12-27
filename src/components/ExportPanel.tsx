import { useMemo, useState } from 'react'
import {
  downloadText,
  toCss,
  toJson,
  toTailwind,
  type PaletteDocument,
} from '../lib/export'
import type { PaletteColor } from '../lib/palette'

type Tab = 'css' | 'json' | 'tailwind'

const TABS: { id: Tab; label: string; filename: string; mime: string }[] = [
  { id: 'css', label: 'CSS', filename: 'iris-palette.css', mime: 'text/css' },
  { id: 'json', label: 'JSON', filename: 'iris-palette.json', mime: 'application/json' },
  { id: 'tailwind', label: 'Tailwind', filename: 'iris-tailwind.css', mime: 'text/css' },
]

type Props = {
  palette: PaletteColor[]
  document: PaletteDocument
  shareUrl: string | null
  onCopy: (text: string, message: string) => void
}

export function ExportPanel({ palette, document, shareUrl, onCopy }: Props) {
  const [tab, setTab] = useState<Tab>('css')

  const content = useMemo(() => {
    if (tab === 'css') return toCss(palette)
    if (tab === 'json') return toJson(document)
    return toTailwind(palette)
  }, [tab, palette, document])

  const active = TABS.find((item) => item.id === tab) ?? TABS[0]

  if (palette.length === 0) {
    return (
      <div className="export">
        <p className="export__empty">
          Tokens, JSON and a shareable link show up here as soon as there is a palette to
          export.
        </p>
      </div>
    )
  }

  return (
    <div className="export">
      <div className="export__top">
        <div className="segmented segmented--tabs" role="group" aria-label="Export format">
          {TABS.map((item) => (
            <button
              key={item.id}
              type="button"
              className={`segmented__btn${tab === item.id ? ' is-active' : ''}`}
              aria-pressed={tab === item.id}
              onClick={() => setTab(item.id)}
            >
              {item.label}
            </button>
          ))}
        </div>
        <span className="export__filename">{active.filename}</span>
      </div>

      <pre className="code" tabIndex={0} aria-label={`${active.label} export preview`}>
        {content}
      </pre>

      <div className="export__actions">
        <button
          type="button"
          className="btn btn--small btn--primary"
          onClick={() => onCopy(content, `${active.label} copied`)}
        >
          Copy {active.label}
        </button>
        <button
          type="button"
          className="btn btn--small"
          onClick={() => downloadText(active.filename, content, active.mime)}
        >
          Download
        </button>
        <button
          type="button"
          className="btn btn--small"
          disabled={!shareUrl}
          onClick={() => {
            if (shareUrl) onCopy(shareUrl, 'Share link copied')
          }}
        >
          Copy share link
        </button>
      </div>

      <p className="export__hint">
        Tokens follow the swatch order. The JSON export matches{' '}
        <code>schema.json</code> in the repository, and the share link carries the palette,
        vision mode and contrast pair in the URL.
      </p>
    </div>
  )
}
