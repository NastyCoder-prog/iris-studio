import { useMemo, useRef, useState } from 'react'
import {
  downloadText,
  toAndroidXml,
  toCss,
  toDesignTokens,
  toJson,
  toRampsCss,
  toScss,
  toSvgCard,
  toSwift,
  toSwatchList,
  toTailwind,
  type PaletteDocument,
} from '../lib/export'
import type { PaletteColor } from '../lib/palette'

type Tab = 'css' | 'tailwind' | 'ramps' | 'scss' | 'android' | 'swift' | 'text' | 'json' | 'tokens'

const TABS: { id: Tab; label: string; filename: string; mime: string }[] = [
  { id: 'css', label: 'CSS', filename: 'iris-palette.css', mime: 'text/css' },
  { id: 'tailwind', label: 'Tailwind', filename: 'iris-tailwind.css', mime: 'text/css' },
  { id: 'ramps', label: 'Ramps', filename: 'iris-ramps.css', mime: 'text/css' },
  { id: 'scss', label: 'SCSS', filename: 'iris-palette.scss', mime: 'text/x-scss' },
  { id: 'android', label: 'Android', filename: 'iris-palette.xml', mime: 'application/xml' },
  { id: 'swift', label: 'Swift', filename: 'IrisPalette.swift', mime: 'text/x-swift' },
  { id: 'text', label: 'Text', filename: 'iris-palette.txt', mime: 'text/plain' },
  { id: 'json', label: 'JSON', filename: 'iris-palette.json', mime: 'application/json' },
  {
    id: 'tokens',
    label: 'Tokens',
    filename: 'iris.tokens.json',
    mime: 'application/json',
  },
]

type Props = {
  palette: PaletteColor[]
  document: PaletteDocument
  shareUrl: string | null
  onCopy: (text: string, message: string) => void
  onImport: (text: string) => boolean
  paletteName: string
  onNameChange: (name: string) => void
}

function ImportButton({
  label,
  onImport,
}: {
  label: string
  onImport: (text: string) => boolean
}) {
  const inputRef = useRef<HTMLInputElement>(null)
  return (
    <>
      <button
        type="button"
        className="btn btn--small"
        onClick={() => inputRef.current?.click()}
      >
        {label}
      </button>
      <input
        ref={inputRef}
        className="export__file"
        type="file"
        accept=".json,application/json"
        tabIndex={-1}
        aria-hidden="true"
        onChange={async (event) => {
          const file = event.target.files?.[0]
          event.target.value = ''
          if (!file) return
          onImport(await file.text())
        }}
      />
    </>
  )
}

export function ExportPanel({
  palette,
  document,
  shareUrl,
  onCopy,
  onImport,
  paletteName,
  onNameChange,
}: Props) {
  const [tab, setTab] = useState<Tab>('css')

  const content = useMemo(() => {
    if (tab === 'css') return toCss(palette)
    if (tab === 'tailwind') return toTailwind(palette)
    if (tab === 'ramps') return toRampsCss(palette)
    if (tab === 'scss') return toScss(palette)
    if (tab === 'android') return toAndroidXml(palette)
    if (tab === 'swift') return toSwift(palette)
    if (tab === 'text') return `${toSwatchList(palette)}\n`
    if (tab === 'tokens') return toDesignTokens(palette, document.name)
    return toJson(document)
  }, [tab, palette, document])

  const active = TABS.find((item) => item.id === tab) ?? TABS[0]

  if (palette.length === 0) {
    return (
      <div className="export">
        <p className="export__empty">
          Tokens, JSON and a shareable link show up here as soon as there is a palette to
          export. Already have an IRIS palette JSON file? Import it below.
        </p>
        <ImportButton label="Import palette JSON" onImport={onImport} />
      </div>
    )
  }

  return (
    <div className="export">
      <label className="export__name">
        <span className="export__name-label">Palette name</span>
        <input
          className="hex-input export__name-input"
          value={paletteName}
          maxLength={40}
          spellCheck={false}
          autoComplete="off"
          placeholder="IRIS palette"
          onChange={(event) => onNameChange(event.target.value)}
          onBlur={() => {
            if (!paletteName.trim()) onNameChange('IRIS palette')
          }}
        />
      </label>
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
          onClick={() =>
            downloadText('iris-palette.svg', toSvgCard(palette, document.name), 'image/svg+xml')
          }
        >
          SVG card
        </button>
        <ImportButton label="Import JSON" onImport={onImport} />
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
        Tokens follow the swatch order; the Ramps tab adds eleven OKLCH tints and shades for
        every swatch, and Tokens wraps the palette plus ramps in W3C Design Tokens JSON. The JSON
        export matches{' '}
        <code>schema.json</code> in the repository, and the share link carries the palette,
        vision mode and contrast pair in the URL.
      </p>
    </div>
  )
}
