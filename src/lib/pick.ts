import { rgbToHex } from './color'

export function pickPixelColor(
  data: Uint8ClampedArray,
  width: number,
  height: number,
  x: number,
  y: number,
): string | null {
  if (width <= 0 || height <= 0) return null
  if (x < 0 || y < 0 || x >= width || y >= height) return null
  const offset = (y * width + x) * 4
  if (offset + 3 >= data.length) return null
  return rgbToHex({ r: data[offset], g: data[offset + 1], b: data[offset + 2] })
}

export function mapClientPointToPixel(
  clientX: number,
  clientY: number,
  rect: { left: number; top: number; width: number; height: number },
  imageWidth: number,
  imageHeight: number,
): { x: number; y: number } | null {
  if (rect.width <= 0 || rect.height <= 0 || imageWidth <= 0 || imageHeight <= 0) return null
  const x = Math.floor(((clientX - rect.left) / rect.width) * imageWidth)
  const y = Math.floor(((clientY - rect.top) / rect.height) * imageHeight)
  if (x < 0 || y < 0 || x >= imageWidth || y >= imageHeight) return null
  return { x, y }
}

export function clampLoupePosition(
  left: number,
  top: number,
  stageWidth: number,
  stageHeight: number,
): { left: number; top: number } {
  const marginX = Math.min(64, stageWidth / 2)
  const safeTop = Math.min(Math.max(top, 52), Math.max(52, stageHeight - 16))
  return {
    left: Math.min(Math.max(left, marginX), Math.max(marginX, stageWidth - marginX)),
    top: safeTop,
  }
}
