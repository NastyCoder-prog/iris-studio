export type LoadedImage = {
  width: number
  height: number
  data: ImageData
}

export const MAX_IMAGE_DIMENSION = 760

export async function loadImageSource(
  url: string,
  maxDimension = MAX_IMAGE_DIMENSION,
): Promise<LoadedImage> {
  const image = new Image()
  image.decoding = 'async'

  await new Promise<void>((resolve, reject) => {
    image.onload = () => resolve()
    image.onerror = () => reject(new Error('That image could not be loaded.'))
    image.src = url
  })

  if (!image.naturalWidth || !image.naturalHeight) {
    throw new Error('That image has no visible pixels.')
  }

  const scale = Math.min(1, maxDimension / Math.max(image.naturalWidth, image.naturalHeight))
  const width = Math.max(1, Math.round(image.naturalWidth * scale))
  const height = Math.max(1, Math.round(image.naturalHeight * scale))

  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const context = canvas.getContext('2d', { willReadFrequently: true })
  if (!context) throw new Error('Canvas is unavailable in this browser.')

  context.imageSmoothingQuality = 'high'
  context.drawImage(image, 0, 0, width, height)

  return {
    width,
    height,
    data: context.getImageData(0, 0, width, height),
  }
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}
