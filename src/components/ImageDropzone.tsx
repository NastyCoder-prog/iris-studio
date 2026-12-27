import { useRef, useState, type DragEvent } from 'react'

type Props = {
  onFile: (file: File) => void
  onSample: () => void
  loading: boolean
}

export function ImageDropzone({ onFile, onSample, loading }: Props) {
  const inputRef = useRef<HTMLInputElement>(null)
  const [over, setOver] = useState(false)

  const handleDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault()
    setOver(false)
    const file = event.dataTransfer.files?.[0]
    if (file) onFile(file)
  }

  return (
    <div
      className={`dropzone${over ? ' is-over' : ''}`}
      onDragOver={(event) => {
        event.preventDefault()
        setOver(true)
      }}
      onDragLeave={() => setOver(false)}
      onDrop={handleDrop}
    >
      <div className="dropzone__art" aria-hidden="true">
        <span className="dropzone__chip dropzone__chip--a" />
        <span className="dropzone__chip dropzone__chip--b" />
        <span className="dropzone__chip dropzone__chip--c" />
        <span className="dropzone__chip dropzone__chip--d" />
      </div>
      <p className="dropzone__title">
        {loading ? 'Reading pixels…' : 'Drop an image to pull out its palette'}
      </p>
      <p className="dropzone__hint">
        PNG, JPG, WebP or SVG · paste with ⌘V · stays on your device
      </p>
      <div className="dropzone__actions">
        <button
          type="button"
          className="btn btn--primary"
          onClick={() => inputRef.current?.click()}
          disabled={loading}
        >
          Choose image
        </button>
        <button type="button" className="btn" onClick={onSample} disabled={loading}>
          Try a sample
        </button>
      </div>
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        hidden
        onChange={(event) => {
          const file = event.target.files?.[0]
          if (file) onFile(file)
          event.target.value = ''
        }}
      />
    </div>
  )
}
