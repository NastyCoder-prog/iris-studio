import { channelToLinear, hexToRgb, type RGB } from './color'

export type Lab = { L: number; a: number; b: number }

/** D65 reference white, as used by sRGB. */
const WHITE = { x: 0.95047, y: 1, z: 1.08883 }
const EPSILON = 216 / 24389
const KAPPA = 24389 / 27

/** sRGB → CIELAB (D65). */
export function rgbToLab(rgb: RGB): Lab {
  const r = channelToLinear(rgb.r)
  const g = channelToLinear(rgb.g)
  const b = channelToLinear(rgb.b)

  const x = (0.4124564 * r + 0.3575761 * g + 0.1804375 * b) / WHITE.x
  const y = (0.2126729 * r + 0.7151522 * g + 0.072175 * b) / WHITE.y
  const z = (0.0193339 * r + 0.119192 * g + 0.9503041 * b) / WHITE.z

  const f = (t: number) => (t > EPSILON ? Math.cbrt(t) : (KAPPA * t + 16) / 116)
  const fx = f(x)
  const fy = f(y)
  const fz = f(z)

  return {
    L: 116 * fy - 16,
    a: 500 * (fx - fy),
    b: 200 * (fy - fz),
  }
}

export function hexToLab(hex: string): Lab {
  return rgbToLab(hexToRgb(hex))
}

/**
 * CIEDE2000 color difference (kL = kC = kH = 1) following Sharma, Wu and Dalal (2005).
 * Roughly: below 1 is invisible, 1–2 is perceptible up close, 2–10 at a glance.
 */
export function deltaE2000(lab1: Lab, lab2: Lab): number {
  const { L: L1, a: a1, b: b1 } = lab1
  const { L: L2, a: a2, b: b2 } = lab2

  const C1 = Math.hypot(a1, b1)
  const C2 = Math.hypot(a2, b2)
  const Cbar = (C1 + C2) / 2
  const Cbar7 = Cbar ** 7
  const G = 0.5 * (1 - Math.sqrt(Cbar7 / (Cbar7 + 25 ** 7)))

  const a1p = (1 + G) * a1
  const a2p = (1 + G) * a2
  const C1p = Math.hypot(a1p, b1)
  const C2p = Math.hypot(a2p, b2)

  const hue = (b: number, ap: number) => {
    if (ap === 0 && b === 0) return 0
    const degrees = (Math.atan2(b, ap) * 180) / Math.PI
    return degrees >= 0 ? degrees : degrees + 360
  }
  const h1p = hue(b1, a1p)
  const h2p = hue(b2, a2p)

  const dLp = L2 - L1
  const dCp = C2p - C1p

  let dhp = 0
  if (C1p * C2p !== 0) {
    const difference = h2p - h1p
    if (Math.abs(difference) <= 180) dhp = difference
    else if (difference > 180) dhp = difference - 360
    else dhp = difference + 360
  }
  const dHp = 2 * Math.sqrt(C1p * C2p) * Math.sin((dhp * Math.PI) / 360)

  const Lbarp = (L1 + L2) / 2
  const Cbarp = (C1p + C2p) / 2

  let hbarp: number
  if (C1p * C2p === 0) {
    hbarp = h1p + h2p
  } else if (Math.abs(h1p - h2p) <= 180) {
    hbarp = (h1p + h2p) / 2
  } else if (h1p + h2p < 360) {
    hbarp = (h1p + h2p + 360) / 2
  } else {
    hbarp = (h1p + h2p - 360) / 2
  }

  const rad = (degrees: number) => (degrees * Math.PI) / 180
  const T =
    1 -
    0.17 * Math.cos(rad(hbarp - 30)) +
    0.24 * Math.cos(rad(2 * hbarp)) +
    0.32 * Math.cos(rad(3 * hbarp + 6)) -
    0.2 * Math.cos(rad(4 * hbarp - 63))
  const deltaTheta = 30 * Math.exp(-(((hbarp - 275) / 25) ** 2))
  const Cbarp7 = Cbarp ** 7
  const Rc = 2 * Math.sqrt(Cbarp7 / (Cbarp7 + 25 ** 7))
  const Sl = 1 + (0.015 * (Lbarp - 50) ** 2) / Math.sqrt(20 + (Lbarp - 50) ** 2)
  const Sc = 1 + 0.045 * Cbarp
  const Sh = 1 + 0.015 * Cbarp * T
  const Rt = -Math.sin(rad(2 * deltaTheta)) * Rc

  const lTerm = dLp / Sl
  const cTerm = dCp / Sc
  const hTerm = dHp / Sh

  return Math.sqrt(lTerm ** 2 + cTerm ** 2 + hTerm ** 2 + Rt * cTerm * hTerm)
}

export function deltaE2000Hex(a: string, b: string): number {
  return deltaE2000(hexToLab(a), hexToLab(b))
}
