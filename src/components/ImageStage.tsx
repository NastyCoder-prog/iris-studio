import {
  useEffect,
  useRef,
  useState,
  type DragEvent,
  type MouseEvent as ReactMouseEvent,
  type PointerEvent as ReactPointerEvent,
} from 'react'
import { bestTextColor, hexToRgb } from '../lib/color'
import { simulatePixels, VISION_TYPES, type VisionType } from '../lib/colorblind'
import type { LoadedImage } from '../lib/image'
import {
  clampLoupePosition,
  mapClientPointToPixel,
  pickPixelColor,
} from '../lib/pick'

type Props = {
  image: LoadedImage
  name: string
  mode: VisionType
  onModeChange: (mode: VisionType) => void
  onFile: (file: File) => void
  onReplace: () => void
  onRemove: () => void
  onPickColor: (hex: string) => void
}

type Loupe = {
  hex: string
  left: number
  top: number
  stageWidth: number
  stageHeight: number
}

export function ImageStage({
  image,
  name,
  mode,
  onModeChange,
  onFile,
  onReplace,
  onRemove,
  onPickColor,
}: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const stageRef = useRef<HTMLDivElement>(null)
  const [over, setOver] = useState(false)
  const [picking, setPicking] = useState(false)
  const [loupe, setLoupe] = useState<Loupe | null>(null)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const context = canvas.getContext('2d')
    if (!context) return
    canvas.width = image.width
    canvas.height = image.height
    const pixels = simulatePixels(image.data.data, mode)
    context.putImageData(new ImageData(pixels, image.width, image.height), 0, 0)
  }, [image, mode])

  useEffect(() => {
    if (!picking) return
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setPicking(false)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [picking])

  const active = VISION_TYPES.find((type) => type.id === mode) ?? VISION_TYPES[0]

  const sampleAt = (clientX: number, clientY: number): Loupe | null => {
    const canvas = canvasRef.current
    const stage = stageRef.current
    if (!canvas || !stage) return null
    const canvasRect = canvas.getBoundingClientRect()
    const point = mapClientPointToPixel(
      clientX,
      clientY,
      canvasRect,
      image.width,
      image.height,
    )
    if (!point) return null
    const hex = pickPixelColor(image.data.data, image.width, image.height, point.x, point.y)
    if (!hex) return null
    const stageRect = stage.getBoundingClientRect()
    return {
      hex,
      left: clientX - stageRect.left,
      top: clientY - stageRect.top,
      stageWidth: stageRect.width,
      stageHeight: stageRect.height,
    }
  }

  const handlePointerMove = (event: ReactPointerEvent<HTMLCanvasElement>) => {
    if (!picking) return
    setLoupe(sampleAt(event.clientX, event.clientY))
  }

  const handleCanvasClick = (event: ReactMouseEvent<HTMLCanvasElement>) => {
    if (!picking) return
    const sample = sampleAt(event.clientX, event.clientY)
    if (sample) {
      onPickColor(sample.hex)
      setLoupe(sample)
    }
  }

  const handleDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault()
    setOver(false)
    const file = event.dataTransfer.files?.[0]
    if (file) onFile(file)
  }

  const loupePosition = loupe
    ? clampLoupePosition(loupe.left, loupe.top, loupe.stageWidth, loupe.stageHeight)
    : null

  return (
    <div className="stage-wrap">
      <div
        ref={stageRef}
        className={`stage${over ? ' is-over' : ''}${picking ? ' is-picking' : ''}`}
        onDragOver={(event) => {
          event.preventDefault()
          setOver(true)
        }}
        onDragLeave={() => setOver(false)}
        onDrop={handleDrop}
      >
        <canvas
          ref={canvasRef}
          role="img"
          aria-label={`${name} preview${
            mode === 'normal' ? '' : ` simulated for ${active.label}`
          }`}
          onClick={handleCanvasClick}
          onPointerMove={handlePointerMove}
          onPointerLeave={() => setLoupe(null)}
        />
        <span className="stage__badge">
          {picking
            ? 'Eyedropper · click to pick'
            : mode === 'normal'
              ? 'Original'
              : `Simulated · ${active.label}`}
        </span>
        {picking && loupe && loupePosition && (
          <div
            className="loupe"
            style={{ left: loupePosition.left, top: loupePosition.top }}
            aria-hidden="true"
          >
            <span
              className="loupe__swatch"
              style={{
                backgroundColor: loupe.hex,
                color: bestTextColor(hexToRgb(loupe.hex)),
              }}
            />
            <span className="loupe__hex">{loupe.hex}</span>
          </div>
        )}
      </div>

      <div className="vision">
        <div className="vision-tabs" role="group" aria-label="Simulate color vision">
          {VISION_TYPES.map((type) => (
            <button
              key={type.id}
              type="button"
              className={`vision-tab${mode === type.id ? ' is-active' : ''}`}
              aria-pressed={mode === type.id}
              onClick={() => onModeChange(type.id)}
            >
              {type.label}
            </button>
          ))}
        </div>
        <p className="vision__desc">{active.description}</p>
      </div>

      {picking && (
        <p className="stage__pick-hint" role="status">
          Click anywhere on the image to add that pixel’s true color to your palette. Press
          Esc to stop picking.
        </p>
      )}

      <div className="stage-actions">
        <button type="button" className="btn btn--small" onClick={onReplace}>
          Change image
        </button>
        <button
          type="button"
          className={`btn btn--small${picking ? ' btn--primary' : ''}`}
          aria-pressed={picking}
          onClick={() => {
            setPicking(!picking)
            setLoupe(null)
          }}
        >
          Eyedropper
        </button>
        <button type="button" className="btn btn--small btn--ghost" onClick={onRemove}>
          Remove
        </button>
        <span className="stage-actions__name" title={name}>
          {name}
        </span>
      </div>
    </div>
  )
}
