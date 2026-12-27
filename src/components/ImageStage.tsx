import { useEffect, useRef, useState, type DragEvent } from 'react'
import { simulatePixels, VISION_TYPES, type VisionType } from '../lib/colorblind'
import type { LoadedImage } from '../lib/image'

type Props = {
  image: LoadedImage
  name: string
  mode: VisionType
  onModeChange: (mode: VisionType) => void
  onFile: (file: File) => void
  onReplace: () => void
  onRemove: () => void
}

export function ImageStage({
  image,
  name,
  mode,
  onModeChange,
  onFile,
  onReplace,
  onRemove,
}: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const [over, setOver] = useState(false)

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

  const active = VISION_TYPES.find((type) => type.id === mode) ?? VISION_TYPES[0]

  const handleDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault()
    setOver(false)
    const file = event.dataTransfer.files?.[0]
    if (file) onFile(file)
  }

  return (
    <div className="stage-wrap">
      <div
        className={`stage${over ? ' is-over' : ''}`}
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
        />
        <span className="stage__badge">
          {mode === 'normal' ? 'Original' : `Simulated · ${active.label}`}
        </span>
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

      <div className="stage-actions">
        <button type="button" className="btn btn--small" onClick={onReplace}>
          Change image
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
