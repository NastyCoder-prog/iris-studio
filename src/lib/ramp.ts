import {
  channelToLinear,
  clamp,
  hexToRgb,
  linearToChannel,
  normalizeHex,
  rgbToHex,
  type RGB,
} from './color'

export type Oklch = { l: number; c: number; h: number }

export const RAMP_STEPS = [50, 100, 200, 300, 400, 500, 600, 700, 800, 900, 950] as const

export type RampStepName = (typeof RAMP_STEPS)[number]

export type RampStep = {
  step: RampStepName
  hex: string
}

const STEP_LIGHTNESS = [0.975, 0.94, 0.885, 0.81, 0.72, 0.635, 0.55, 0.47, 0.395, 0.32, 0.24]

const GAMUT_EPSILON = 0.0005

function oklchToLinear(color: Oklch): [number, number, number] {
  const radians = (color.h * Math.PI) / 180
  const a = color.c * Math.cos(radians)
  const b = color.c * Math.sin(radians)

  const l_ = color.l + 0.3963377774 * a + 0.2158037573 * b
  const m_ = color.l - 0.1055613458 * a - 0.0638541728 * b
  const s_ = color.l - 0.0894841775 * a - 1.291485548 * b

  const l = l_ ** 3
  const m = m_ ** 3
  const s = s_ ** 3

  return [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  ]
}

export function rgbToOklch(rgb: RGB): Oklch {
  const r = channelToLinear(rgb.r)
  const g = channelToLinear(rgb.g)
  const b = channelToLinear(rgb.b)

  const l = 0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b
  const m = 0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b
  const s = 0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b

  const l_ = Math.cbrt(l)
  const m_ = Math.cbrt(m)
  const s_ = Math.cbrt(s)

  const L = 0.2104542553 * l_ + 0.793617785 * m_ - 0.0040720468 * s_
  const A = 1.9779984951 * l_ - 2.428592205 * m_ + 0.4505937099 * s_
  const B = 0.0259040371 * l_ + 0.7827717662 * m_ - 0.808675766 * s_

  const c = Math.hypot(A, B)
  const h = c < 1e-7 ? 0 : ((Math.atan2(B, A) * 180) / Math.PI + 360) % 360
  return { l: L, c, h }
}

export function isOklchInGamut(color: Oklch): boolean {
  const channels = oklchToLinear(color)
  return channels.every((value) => value >= -GAMUT_EPSILON && value <= 1 + GAMUT_EPSILON)
}

export function maxChroma(l: number, h: number): number {
  if (l <= 0 || l >= 1) return 0
  let low = 0
  let high = 0.42
  for (let i = 0; i < 24; i += 1) {
    const mid = (low + high) / 2
    if (isOklchInGamut({ l, c: mid, h })) low = mid
    else high = mid
  }
  return low
}

export function oklchToRgb(color: Oklch): RGB {
  const [r, g, b] = oklchToLinear(color)
  return {
    r: Math.round(linearToChannel(clamp(r, 0, 1))),
    g: Math.round(linearToChannel(clamp(g, 0, 1))),
    b: Math.round(linearToChannel(clamp(b, 0, 1))),
  }
}

export function buildRamp(hex: string): RampStep[] {
  const normalized = normalizeHex(hex)
  if (!normalized) throw new Error(`Invalid hex color: ${hex}`)
  const base = rgbToOklch(hexToRgb(normalized))
  const last = RAMP_STEPS.length - 1

  return RAMP_STEPS.map((step, index) => {
    const t = index / last
    const lightness = STEP_LIGHTNESS[index] ?? 0.5
    const weight = 0.32 + 0.68 * Math.sin(Math.PI * t) ** 0.65
    const chroma = Math.min(base.c * weight, maxChroma(lightness, base.h) * 0.98)
    return { step, hex: rgbToHex(oklchToRgb({ l: lightness, c: chroma, h: base.h })) }
  })
}

export const GRADIENT_STOPS = [200, 500, 800] as const

export function rampGradientCss(hex: string, angle = 90): string {
  const ramp = buildRamp(hex)
  const stops = GRADIENT_STOPS.map((step, index) => {
    const item = ramp.find((entry) => entry.step === step)
    const position = index === 0 ? 0 : index === GRADIENT_STOPS.length - 1 ? 100 : 50
    return `${item?.hex ?? '#000000'} ${position}%`
  })
  return `linear-gradient(${angle}deg, ${stops.join(', ')})`
}
