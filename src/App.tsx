import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { About } from './components/About'
import { ContrastChecker } from './components/ContrastChecker'
import { ExportPanel } from './components/ExportPanel'
import { Footer } from './components/Footer'
import { Header } from './components/Header'
import { ImageDropzone } from './components/ImageDropzone'
import { ImageStage } from './components/ImageStage'
import { MockupPreview } from './components/MockupPreview'
import { PalettePanel } from './components/PalettePanel'
import { RampPanel } from './components/RampPanel'
import { Toast } from './components/Toast'
import { VisionAudit } from './components/VisionAudit'
import { copyText } from './lib/clipboard'
import type { VisionType } from './lib/colorblind'
import { normalizeHex } from './lib/color'
import { contrastReport } from './lib/contrast'
import { buildPaletteDocument, type PaletteDocument } from './lib/export'
import {
  createHistory,
  pushHistory,
  redoHistory,
  undoHistory,
  type History,
} from './lib/history'
import { parsePaletteImport } from './lib/import'
import {
  addSavedPalette,
  loadSavedPalettes,
  persistSavedPalettes,
  removeSavedPalette,
  type SavedPalette,
} from './lib/library'
import { loadImageSource, type LoadedImage } from './lib/image'
import {
  addPaletteColor,
  editPaletteColor,
  extractPalette,
  MAX_PALETTE_COLORS,
  movePaletteColor,
  paletteFromHexes,
  pickContrastPair,
  removePaletteColor,
  type PaletteColor,
  sortPalette,
  type PaletteSort,
} from './lib/palette'
import { buildShareUrl, encodeShareState, readShareHash } from './lib/share'

type SourceState = {
  loaded: LoadedImage
  name: string
  url: string
}

const DEFAULT_COUNT = 6
const DEFAULT_PALETTE_NAME = 'IRIS palette'
const MAX_FILE_BYTES = 20 * 1024 * 1024
const DEFAULT_FOREGROUND = '#141414'
const DEFAULT_BACKGROUND = '#f4f1e8'

function samePalette(a: PaletteColor[], b: PaletteColor[]): boolean {
  return (
    a.length === b.length && a.every((color, index) => color.hex === b[index].hex)
  )
}

function isImageFile(file: File): boolean {
  if (file.type.startsWith('image/')) return true
  return /\.(png|jpe?g|webp|gif|svg|avif)$/i.test(file.name)
}

export default function App() {
  const [initialShare] = useState(() => readShareHash(window.location.hash))
  const [source, setSource] = useState<SourceState | null>(null)
  const [paletteHistory, setPaletteHistory] = useState<History<PaletteColor[]>>(() =>
    createHistory(initialShare ? paletteFromHexes(initialShare.colors) : []),
  )
  const palette = paletteHistory.present
  const canUndo = paletteHistory.past.length > 0
  const canRedo = paletteHistory.future.length > 0
  const commitPalette = useCallback((next: PaletteColor[]) => {
    setPaletteHistory((previous) => pushHistory(previous, next, samePalette))
  }, [])
  const [mode, setMode] = useState<VisionType>(() => initialShare?.mode ?? 'normal')
  const [count, setCount] = useState(DEFAULT_COUNT)
  const [locked, setLocked] = useState<string[]>([])
  const [paletteName, setPaletteName] = useState(
    () => initialShare?.name ?? DEFAULT_PALETTE_NAME,
  )
  const [savedPalettes, setSavedPalettes] = useState<SavedPalette[]>(() =>
    loadSavedPalettes(),
  )
  const [foreground, setForeground] = useState(
    () => initialShare?.foreground ?? DEFAULT_FOREGROUND,
  )
  const [background, setBackground] = useState(
    () => initialShare?.background ?? DEFAULT_BACKGROUND,
  )
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const [toast, setToast] = useState<string | null>(null)

  const fileInputRef = useRef<HTMLInputElement>(null)
  const blobUrlRef = useRef<string | null>(null)
  const toastTimerRef = useRef<number | null>(null)

  const notify = useCallback((message: string) => {
    setToast(message)
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current)
    toastTimerRef.current = window.setTimeout(() => setToast(null), 2200)
  }, [])

  useEffect(
    () => () => {
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current)
      if (blobUrlRef.current) URL.revokeObjectURL(blobUrlRef.current)
    },
    [],
  )

  const openImage = useCallback(
    async (url: string, name: string, revokeUrl: boolean) => {
      setLoading(true)
      setError(null)
      try {
        const loaded = await loadImageSource(url)
        const next = extractPalette(loaded.data, count)
        const pair = pickContrastPair(next)

        if (blobUrlRef.current && blobUrlRef.current !== url) {
          URL.revokeObjectURL(blobUrlRef.current)
          blobUrlRef.current = null
        }
        if (revokeUrl) blobUrlRef.current = url

        setSource({ loaded, name, url })
        setLocked([])
        commitPalette(next)
        setForeground(pair.foreground)
        setBackground(pair.background)
      } catch (cause) {
        if (revokeUrl) URL.revokeObjectURL(url)
        setError(cause instanceof Error ? cause.message : 'That image could not be opened.')
      } finally {
        setLoading(false)
      }
    },
    [count, commitPalette],
  )

  const handleFile = useCallback(
    (file: File) => {
      if (!isImageFile(file)) {
        setError('That file is not an image. Try a PNG, JPG, WebP or SVG.')
        return
      }
      if (file.size > MAX_FILE_BYTES) {
        setError('That image is over 20 MB. Try a smaller one so the browser stays snappy.')
        return
      }
      const url = URL.createObjectURL(file)
      void openImage(url, file.name, true)
    },
    [openImage],
  )

  const loadSample = useCallback(() => {
    void openImage(`${import.meta.env.BASE_URL}sample.svg`, 'sample-poster.svg', false)
  }, [openImage])

  const handleCountChange = useCallback(
    (nextCount: number) => {
      setCount(nextCount)
      const keptLocked = locked.slice(0, nextCount)
      if (keptLocked.length !== locked.length) setLocked(keptLocked)
      if (!source) return
      const next = extractPalette(source.loaded.data, nextCount, { locked: keptLocked })
      const pair = pickContrastPair(next)
      commitPalette(next)
      setForeground(pair.foreground)
      setBackground(pair.background)
    },
    [source, locked, commitPalette],
  )

  const handleToggleLock = useCallback(
    (hex: string) => {
      if (locked.includes(hex)) {
        setLocked(locked.filter((item) => item !== hex))
        return
      }
      if (locked.length >= count) {
        notify(`Unlock a swatch first — up to ${count} colors can be locked.`)
        return
      }
      setLocked([...locked, hex])
    },
    [locked, count, notify],
  )

  const handleEditColor = useCallback(
    (index: number, hex: string): boolean => {
      const current = palette[index]
      const normalized = normalizeHex(hex)
      if (!current || !normalized) return false
      if (normalized === current.hex) return true
      if (palette.some((color, at) => at !== index && color.hex === normalized)) {
        notify(`${normalized} is already in the palette.`)
        return false
      }
      const next = editPaletteColor(palette, index, normalized)
      if (!next) return false
      commitPalette(next)
      setLocked((previous) =>
        previous.map((item) => (item === current.hex ? normalized : item)),
      )
      if (foreground === current.hex) setForeground(normalized)
      if (background === current.hex) setBackground(normalized)
      return true
    },
    [palette, foreground, background, notify, commitPalette],
  )

  const handleAddColor = useCallback(
    (hex: string): boolean => {
      const normalized = normalizeHex(hex)
      if (!normalized) {
        notify('Enter a hex color like #ff5b3a.')
        return false
      }
      if (palette.length >= MAX_PALETTE_COLORS) {
        notify(`Palette is full — ${MAX_PALETTE_COLORS} colors max. Remove one first.`)
        return false
      }
      if (palette.some((color) => color.hex === normalized)) {
        notify(`${normalized} is already in the palette.`)
        return false
      }
      const next = addPaletteColor(palette, normalized)
      if (!next) return false
      commitPalette(next)
      return true
    },
    [palette, notify, commitPalette],
  )

  const handleMoveColor = useCallback(
    (index: number, offset: number) => {
      commitPalette(movePaletteColor(palette, index, offset))
    },
    [palette, commitPalette],
  )

  const handleSortPalette = useCallback(
    (sort: PaletteSort) => {
      const next = sortPalette(palette, sort)
      if (next.every((color, index) => color.hex === palette[index]?.hex)) return
      commitPalette(next)
      const label = sort === 'coverage' ? 'image coverage' : sort
      notify(`Sorted palette by ${label}`)
    },
    [palette, commitPalette, notify],
  )

  const handleUndo = useCallback(() => {
    const next = undoHistory(paletteHistory)
    if (next === paletteHistory) return
    setPaletteHistory(next)
    const hexes = new Set(next.present.map((color) => color.hex))
    setLocked((previous) => previous.filter((hex) => hexes.has(hex)))
    notify('Undid palette change')
  }, [paletteHistory, notify])

  const handleAuditFix = useCallback(
    (index: number, hex: string) => {
      if (handleEditColor(index, hex)) {
        notify(`Nudged swatch ${String(index + 1).padStart(2, '0')} to ${hex}`)
      }
    },
    [handleEditColor, notify],
  )

  const handleRedo = useCallback(() => {
    const next = redoHistory(paletteHistory)
    if (next === paletteHistory) return
    setPaletteHistory(next)
    const hexes = new Set(next.present.map((color) => color.hex))
    setLocked((previous) => previous.filter((hex) => hexes.has(hex)))
    notify('Redid palette change')
  }, [paletteHistory, notify])

  const handlePickColor = useCallback(
    (hex: string) => {
      if (handleAddColor(hex)) notify(`Added ${hex} to your palette`)
    },
    [handleAddColor, notify],
  )

  const handleRemoveColor = useCallback(
    (index: number) => {
      const target = palette[index]
      if (!target) return
      commitPalette(removePaletteColor(palette, index))
      setLocked((previous) => previous.filter((item) => item !== target.hex))
    },
    [palette, commitPalette],
  )

  const handleImportPalette = useCallback(
    (text: string): boolean => {
      const result = parsePaletteImport(text)
      if (!result.ok) {
        notify(result.error)
        return false
      }
      const pair = pickContrastPair(result.palette)
      commitPalette(result.palette)
      setLocked([])
      setPaletteName(result.name ?? DEFAULT_PALETTE_NAME)
      setForeground(pair.foreground)
      setBackground(pair.background)
      notify(
        `Imported ${result.palette.length} color${result.palette.length === 1 ? '' : 's'}${
          result.name ? ` from “${result.name}”` : ''
        }`,
      )
      return true
    },
    [notify, commitPalette],
  )

  const updateSavedPalettes = useCallback((next: SavedPalette[]) => {
    setSavedPalettes(next)
    persistSavedPalettes(next)
  }, [])

  const handleSavePalette = useCallback(() => {
    if (palette.length === 0) return
    const name = paletteName.trim() || DEFAULT_PALETTE_NAME
    const next = addSavedPalette(savedPalettes, {
      name,
      colors: palette.map((color) => color.hex),
    })
    updateSavedPalettes(next)
    notify(`Saved “${name}” in this browser`)
  }, [palette, paletteName, savedPalettes, updateSavedPalettes, notify])

  const handleLoadSavedPalette = useCallback(
    (item: SavedPalette) => {
      const restored = paletteFromHexes(item.colors)
      if (restored.length === 0) return
      const pair = pickContrastPair(restored)
      commitPalette(restored)
      setPaletteName(item.name)
      setLocked([])
      setForeground(pair.foreground)
      setBackground(pair.background)
      notify(`Loaded “${item.name}”`)
    },
    [notify, commitPalette],
  )

  const handleDeleteSavedPalette = useCallback(
    (id: string) => {
      updateSavedPalettes(removeSavedPalette(savedPalettes, id))
      notify('Removed saved palette')
    },
    [savedPalettes, updateSavedPalettes, notify],
  )

  const clearImage = useCallback(() => {
    if (blobUrlRef.current) {
      URL.revokeObjectURL(blobUrlRef.current)
      blobUrlRef.current = null
    }
    setSource(null)
    commitPalette([])
    setLocked([])
    setPaletteName(DEFAULT_PALETTE_NAME)
    setMode('normal')
    setForeground(DEFAULT_FOREGROUND)
    setBackground(DEFAULT_BACKGROUND)
    setError(null)
    window.history.replaceState(
      null,
      '',
      `${window.location.pathname}${window.location.search}`,
    )
  }, [commitPalette])

  const handleContrastChange = useCallback(
    (next: { foreground?: string; background?: string }) => {
      if (next.foreground) setForeground(next.foreground)
      if (next.background) setBackground(next.background)
    },
    [],
  )

  const handleCopy = useCallback(
    async (text: string, message: string) => {
      const ok = await copyText(text)
      notify(ok ? message : 'Could not copy — select the text and copy it manually.')
    },
    [notify],
  )

  useEffect(() => {
    const onPaste = (event: ClipboardEvent) => {
      const items = event.clipboardData?.items
      if (!items) return
      for (const item of Array.from(items)) {
        if (item.kind === 'file' && item.type.startsWith('image/')) {
          const file = item.getAsFile()
          if (file) {
            event.preventDefault()
            handleFile(file)
          }
        }
      }
    }
    window.addEventListener('paste', onPaste)
    return () => window.removeEventListener('paste', onPaste)
  }, [handleFile])

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (!(event.metaKey || event.ctrlKey) || event.altKey) return
      const key = event.key.toLowerCase()
      if (key !== 'z' && key !== 'y') return
      const target = event.target as HTMLElement | null
      const tag = target?.tagName
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target?.isContentEditable) {
        return
      }
      if (key === 'y' || event.shiftKey) {
        if (!canRedo) return
        event.preventDefault()
        handleRedo()
      } else {
        if (!canUndo) return
        event.preventDefault()
        handleUndo()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [canUndo, canRedo, handleUndo, handleRedo])

  useEffect(() => {
    if (palette.length === 0) return
    const encoded = encodeShareState({
      colors: palette.map((color) => color.hex),
      mode,
      foreground,
      background,
      name: paletteName,
    })
    const next = `${window.location.pathname}${window.location.search}#p=${encoded}`
    window.history.replaceState(null, '', next)
  }, [palette, mode, foreground, background, paletteName])

  const report = useMemo(() => contrastReport(foreground, background), [foreground, background])

  const document = useMemo<PaletteDocument>(
    () => buildPaletteDocument(palette, { name: paletteName, contrast: report }),
    [palette, report, paletteName],
  )

  const shareUrl = useMemo(() => {
    if (palette.length === 0) return null
    const encoded = encodeShareState({
      colors: palette.map((color) => color.hex),
      mode,
      foreground,
      background,
      name: paletteName,
    })
    return buildShareUrl(encoded, window.location)
  }, [palette, mode, foreground, background, paletteName])

  return (
    <div className="app" id="top">
      <Header />

      <main>
        <section className="hero" aria-labelledby="hero-title">
          <p className="eyebrow">Color &amp; accessibility studio</p>
          <h1 id="hero-title">
            See your colors the way <em>everyone</em> else does.
          </h1>
          <p className="hero__lede">
            Drop in an image. IRIS pulls out a palette you can actually use — simulated for
            color blindness, checked against WCAG contrast, and exported as ready-to-ship
            design tokens. All in your browser.
          </p>
        </section>

        <section id="studio" className="studio" aria-label="IRIS studio">
          <article className="panel panel--stage">
            <div className="panel__head">
              <span className="step">01</span>
              <h2>Image</h2>
              {source && (
                <span className="panel__meta">
                  {source.loaded.width}×{source.loaded.height}
                </span>
              )}
            </div>
            {source ? (
              <ImageStage
                image={source.loaded}
                name={source.name}
                mode={mode}
                onModeChange={setMode}
                onFile={handleFile}
                onReplace={() => fileInputRef.current?.click()}
                onRemove={clearImage}
                onPickColor={handlePickColor}
              />
            ) : (
              <ImageDropzone onFile={handleFile} onSample={loadSample} loading={loading} />
            )}
            {error && (
              <p className="error" role="alert">
                {error}
              </p>
            )}
          </article>

          <article className="panel panel--palette">
            <div className="panel__head">
              <span className="step">02</span>
              <h2>Palette</h2>
              {palette.length > 0 && (
                <span className="panel__meta">{palette.length} swatches</span>
              )}
            </div>
            <PalettePanel
              palette={palette}
              mode={mode}
              count={count}
              locked={locked}
              onCountChange={handleCountChange}
              onToggleLock={handleToggleLock}
              onEditColor={handleEditColor}
              onAddColor={handleAddColor}
              onRemoveColor={handleRemoveColor}
              onMoveColor={handleMoveColor}
              onSort={handleSortPalette}
              canUndo={canUndo}
              canRedo={canRedo}
              onUndo={handleUndo}
              onRedo={handleRedo}
              onCopy={handleCopy}
              savedPalettes={savedPalettes}
              onSavePalette={handleSavePalette}
              onLoadPalette={handleLoadSavedPalette}
              onDeletePalette={handleDeleteSavedPalette}
            />
          </article>
        </section>

        <section className="studio studio--lower" aria-label="Contrast and export">
          <article id="contrast" className="panel">
            <div className="panel__head">
              <span className="step">03</span>
              <h2>Contrast check</h2>
            </div>
            <ContrastChecker
              foreground={foreground}
              background={background}
              report={report}
              palette={palette}
              onChange={handleContrastChange}
              onCopy={handleCopy}
            />
          </article>

          <article id="export" className="panel">
            <div className="panel__head">
              <span className="step">04</span>
              <h2>Export</h2>
            </div>
            <ExportPanel
              palette={palette}
              document={document}
              shareUrl={shareUrl}
              onCopy={handleCopy}
              onImport={handleImportPalette}
              paletteName={paletteName}
              onNameChange={setPaletteName}
            />
          </article>
        </section>

        {palette.length > 0 && (
          <section className="studio studio--single" aria-label="Tints and shades">
            <article id="ramps" className="panel">
              <div className="panel__head">
                <span className="step">05</span>
                <h2>Tints and shades</h2>
                <span className="panel__meta">OKLCH · 11 steps</span>
              </div>
              <RampPanel palette={palette} onCopy={handleCopy} />
            </article>
          </section>
        )}

        {palette.length > 0 && (
          <section className="studio studio--single" aria-label="Color-vision audit">
            <article id="audit" className="panel">
              <div className="panel__head">
                <span className="step">06</span>
                <h2>Vision audit</h2>
                <span className="panel__meta">ΔE00 · 5 vision modes</span>
              </div>
              <VisionAudit palette={palette} onApplyColor={handleAuditFix} />
            </article>
          </section>
        )}

        {palette.length > 0 && (
          <section className="studio studio--single" aria-label="Palette preview">
            <article id="preview" className="panel">
              <div className="panel__head">
                <span className="step">07</span>
                <h2>Preview</h2>
                <span className="panel__meta">on a mockup</span>
              </div>
              <MockupPreview palette={palette} onCopy={handleCopy} />
            </article>
          </section>
        )}

        <About />
      </main>

      <Footer />
      <Toast message={toast} />

      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        hidden
        onChange={(event) => {
          const file = event.target.files?.[0]
          if (file) handleFile(file)
          event.target.value = ''
        }}
      />
    </div>
  )
}
