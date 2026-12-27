import {
  channelToLinear,
  hexToRgb,
  linearToChannel,
  rgbToHex,
  type RGB,
} from './color'

export type VisionType =
  | 'normal'
  | 'protanopia'
  | 'deuteranopia'
  | 'tritanopia'
  | 'achromatopsia'

export const VISION_TYPES: {
  id: VisionType
  label: string
  description: string
}[] = [
  {
    id: 'normal',
    label: 'Normal',
    description: 'Full color spectrum. This is the baseline.',
  },
  {
    id: 'protanopia',
    label: 'Protanopia',
    description: 'Red-blind. Reds darken and greens shift toward ochre. Affects about 1% of men.',
  },
  {
    id: 'deuteranopia',
    label: 'Deuteranopia',
    description: 'Green-blind. Red and green merge toward yellow-brown. Affects about 1% of men.',
  },
  {
    id: 'tritanopia',
    label: 'Tritanopia',
    description: 'Blue-blind. Blues read as teal and yellows drift toward pink. Very rare.',
  },
  {
    id: 'achromatopsia',
    label: 'Achromatopsia',
    description: 'No color perception. Everything appears in shades of gray. Very rare.',
  },
]

export function isVisionType(value: string): value is VisionType {
  return VISION_TYPES.some((type) => type.id === value)
}

type Matrix = [number, number, number][]

const MATRICES: Record<'protanopia' | 'deuteranopia' | 'tritanopia', Matrix> = {
  protanopia: [
    [0.152286, 1.052583, -0.204868],
    [0.114503, 0.786281, 0.099216],
    [-0.003882, -0.048116, 1.051998],
  ],
  deuteranopia: [
    [0.367322, 0.860646, -0.227968],
    [0.280085, 0.672501, 0.047413],
    [-0.01182, 0.04294, 0.968881],
  ],
  tritanopia: [
    [1.255528, -0.076749, -0.178779],
    [-0.078411, 0.930809, 0.147602],
    [0.004733, 0.691367, 0.3039],
  ],
}

export function simulateRgb(rgb: RGB, type: VisionType): RGB {
  if (type === 'normal') return { ...rgb }

  const r = channelToLinear(rgb.r)
  const g = channelToLinear(rgb.g)
  const b = channelToLinear(rgb.b)

  if (type === 'achromatopsia') {
    const gray = linearToChannel(0.2126 * r + 0.7152 * g + 0.0722 * b)
    return {
      r: Math.round(gray),
      g: Math.round(gray),
      b: Math.round(gray),
    }
  }

  const matrix = MATRICES[type]
  return {
    r: Math.round(linearToChannel(matrix[0][0] * r + matrix[0][1] * g + matrix[0][2] * b)),
    g: Math.round(linearToChannel(matrix[1][0] * r + matrix[1][1] * g + matrix[1][2] * b)),
    b: Math.round(linearToChannel(matrix[2][0] * r + matrix[2][1] * g + matrix[2][2] * b)),
  }
}

export function simulateHex(hex: string, type: VisionType): string {
  return rgbToHex(simulateRgb(hexToRgb(hex), type))
}

export function simulatePixels(
  data: Uint8ClampedArray,
  type: VisionType,
): Uint8ClampedArray<ArrayBuffer> {
  const output = new Uint8ClampedArray(data.length)
  if (type === 'normal') {
    output.set(data)
    return output
  }

  for (let i = 0; i < data.length; i += 4) {
    const result = simulateRgb({ r: data[i], g: data[i + 1], b: data[i + 2] }, type)
    output[i] = result.r
    output[i + 1] = result.g
    output[i + 2] = result.b
    output[i + 3] = data[i + 3]
  }
  return output
}
