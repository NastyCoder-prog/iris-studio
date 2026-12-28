import { useMemo } from 'react'
import {
  AUDIT_LEVEL_LABELS,
  CONFUSABLE_DELTA_E,
  FIX_TARGET_DELTA_E,
  INDISTINGUISHABLE_DELTA_E,
  SUBTLE_DELTA_E,
  auditPalette,
  suggestPairFixes,
  type PairAudit,
  type ShadeFix,
} from '../lib/audit'
import { simulateHex, VISION_TYPES, type VisionType } from '../lib/colorblind'
import type { PaletteColor } from '../lib/palette'

type Props = {
  palette: PaletteColor[]
  onApplyColor: (index: number, hex: string) => void
}

const VISION_LABELS = Object.fromEntries(
  VISION_TYPES.map((type) => [type.id, type.label]),
) as Record<VisionType, string>

function FixButton({
  index,
  original,
  fix,
  onApply,
}: {
  index: number
  original: string
  fix: ShadeFix
  onApply: (index: number, hex: string) => void
}) {
  const direction = fix.lightnessDelta > 0 ? 'lighter' : 'darker'
  return (
    <button
      type="button"
      className="audit-fix"
      onClick={() => onApply(index, fix.hex)}
      aria-label={`Nudge ${original} to ${fix.hex}: ${direction} by ${Math.abs(fix.lightnessDelta)}% lightness, now ΔE00 ${fix.deltaE.toFixed(1)} from its partner`}
      title={`Same hue and saturation, ${direction} — ΔE00 ${fix.deltaE.toFixed(1)} from its partner`}
    >
      <span className="audit-fix__chip" style={{ backgroundColor: fix.hex }} aria-hidden="true" />
      <span className="audit-fix__hex">{fix.hex}</span>
      <span className="audit-fix__meta">
        {fix.lightnessDelta > 0 ? '+' : ''}
        {fix.lightnessDelta} L · ΔE {fix.deltaE.toFixed(1)}
      </span>
    </button>
  )
}

function PairRow({
  pair,
  fix,
  onApplyColor,
}: {
  pair: PairAudit
  fix: { forA: ShadeFix | null; forB: ShadeFix | null } | undefined
  onApplyColor: (index: number, hex: string) => void
}) {
  const shownA = simulateHex(pair.a, pair.worstVision)
  const shownB = simulateHex(pair.b, pair.worstVision)
  const hasFix = Boolean(fix && (fix.forA || fix.forB))

  return (
    <tr className={`audit-row is-${pair.level}`}>
      <td>
        <div className="audit-pair">
          <span className="audit-chip" style={{ backgroundColor: pair.a }} aria-hidden="true" />
          <span className="audit-chip" style={{ backgroundColor: pair.b }} aria-hidden="true" />
          <span className="audit-pair__hexes">
            <span>{pair.a}</span>
            <span>{pair.b}</span>
          </span>
        </div>
      </td>
      <td>
        <div className="audit-seen">
          <span className="audit-seen__label">
            {pair.worstVision === 'normal' ? 'Normal' : VISION_LABELS[pair.worstVision]}
          </span>
          <span className="audit-seen__chips" aria-hidden="true">
            <i style={{ backgroundColor: shownA }} />
            <i style={{ backgroundColor: shownB }} />
          </span>
        </div>
      </td>
      <td>
        <span
          className={`audit-badge is-${pair.level}`}
          title={`${AUDIT_LEVEL_LABELS[pair.level]} — ΔE00 ${pair.worstDeltaE.toFixed(1)}`}
        >
          {pair.worstDeltaE.toFixed(1)}
        </span>
        <span className="audit-level-label">{AUDIT_LEVEL_LABELS[pair.level]}</span>
      </td>
      <td>
        {hasFix && fix ? (
          <div className="audit-fixes">
            {fix.forA && (
              <FixButton index={pair.aIndex} original={pair.a} fix={fix.forA} onApply={onApplyColor} />
            )}
            {fix.forB && (
              <FixButton index={pair.bIndex} original={pair.b} fix={fix.forB} onApply={onApplyColor} />
            )}
          </div>
        ) : (
          <span className="audit-ok" aria-label="No change needed">
            clear
          </span>
        )}
      </td>
    </tr>
  )
}

export function VisionAudit({ palette, onApplyColor }: Props) {
  const hexes = useMemo(() => palette.map((color) => color.hex), [palette])
  const audit = useMemo(() => auditPalette(hexes), [hexes])
  const fixes = useMemo(() => {
    const map = new Map<string, { forA: ShadeFix | null; forB: ShadeFix | null }>()
    for (const pair of audit.pairs) {
      if (pair.worstDeltaE >= CONFUSABLE_DELTA_E) continue
      const id = `${pair.aIndex}-${pair.bIndex}`
      map.set(id, suggestPairFixes(pair, hexes))
    }
    return map
  }, [audit, hexes])

  if (palette.length < 2) {
    return (
      <div className="audit">
        <p className="audit__empty">
          Add at least two colors and IRIS checks every pair for pairs that collapse together —
          under normal vision and through four color-vision simulations.
        </p>
      </div>
    )
  }

  return (
    <div className="audit">
      <div className="audit__score" role="list" aria-label="Clashes per vision scenario">
        {audit.summaries.map((summary) => (
          <div
            key={summary.vision}
            role="listitem"
            className={`audit-card${summary.clashes > 0 ? ' is-clash' : ' is-clear'}`}
          >
            <span className="audit-card__label">{summary.label}</span>
            <strong className="audit-card__value">
              {summary.clashes === 0
                ? 'No clashes'
                : `${summary.clashes} clash${summary.clashes === 1 ? '' : 'es'}`}
            </strong>
            <span className="audit-card__meta">
              {summary.worstDeltaE === null
                ? 'no pairs yet'
                : `closest pair ΔE ${summary.worstDeltaE.toFixed(1)}`}
            </span>
          </div>
        ))}
      </div>

      <div className="audit__head">
        <h3 className="audit__title">
          {audit.flagged === 0
            ? 'Every pair stays distinguishable'
            : `${audit.flagged} pair${audit.flagged === 1 ? '' : 's'} of ${audit.pairs.length} could be confused`}
        </h3>
        <p className="audit__lede">
          Pairs ranked by how alike they look in the worst vision scenario. Each row shows the
          pair, the scenario that blurs it most (with both colors simulated), and its ΔE00.
        </p>
      </div>

      <div className="audit__scroll">
        <table
          className="audit__table"
          aria-label="Palette color pairs ranked by how similar they look"
        >
          <thead>
            <tr>
              <th scope="col">Pair</th>
              <th scope="col">Looks closest under</th>
              <th scope="col">ΔE00</th>
              <th scope="col">Nudge</th>
            </tr>
          </thead>
          <tbody>
            {audit.pairs.map((pair) => (
              <PairRow
                key={`${pair.aIndex}-${pair.bIndex}`}
                pair={pair}
                fix={fixes.get(`${pair.aIndex}-${pair.bIndex}`)}
                onApplyColor={onApplyColor}
              />
            ))}
          </tbody>
        </table>
      </div>

      <div className="audit__legend" aria-hidden="true">
        <span className="audit-key is-distinct">≥ {SUBTLE_DELTA_E} clearly distinct</span>
        <span className="audit-key is-subtle">
          {CONFUSABLE_DELTA_E}–{SUBTLE_DELTA_E} subtle
        </span>
        <span className="audit-key is-confusable">
          {INDISTINGUISHABLE_DELTA_E}–{CONFUSABLE_DELTA_E} can be confused
        </span>
        <span className="audit-key is-indistinguishable">
          &lt; {INDISTINGUISHABLE_DELTA_E} near-identical
        </span>
      </div>

      <p className="audit__note">
        ΔE00 (CIEDE2000) is a perceptual color distance: below {CONFUSABLE_DELTA_E} a pair is
        easy to mix up, below {INDISTINGUISHABLE_DELTA_E} it is nearly the same color. Every pair
        is compared with normal vision and through protanopia, deuteranopia, tritanopia and
        achromatopsia simulations (Machado matrices in linear RGB). A nudge keeps hue and
        saturation, moving only HSL lightness to the nearest shade that reaches ΔE00{' '}
        {FIX_TARGET_DELTA_E} against its partner without creating a new clash with the rest of the
        palette — or the best available shift when no shade gets there. Click one to apply it.
      </p>
    </div>
  )
}
