import { useMemo, useState } from 'react'
import { buildMockupPlan, type MockupTheme } from '../lib/mockup'
import type { PaletteColor } from '../lib/palette'

type Props = {
  palette: PaletteColor[]
  onCopy: (hex: string, message: string) => void
}

const CARDS = [
  { key: 'contrast', label: 'Contrast', value: '4.5+' },
  { key: 'tokens', label: 'Tokens', value: '12' },
  { key: 'themes', label: 'Themes', value: '2' },
] as const

export function MockupPreview({ palette, onCopy }: Props) {
  const [theme, setTheme] = useState<MockupTheme>('light')
  const plan = useMemo(
    () => buildMockupPlan(palette.map((color) => color.hex), theme),
    [palette, theme],
  )
  if (!plan) return null
  const roles = plan.roles
  const cardColors: Record<(typeof CARDS)[number]['key'], string> = {
    contrast: roles.accent,
    tokens: roles.highlight,
    themes: roles.ink,
  }

  return (
    <div className="mockup">
      <div className="mockup__stage">
        <div className="mockup__browser" style={{ backgroundColor: roles.background, color: roles.ink }}>
          <div
            className="mockup__chrome"
            style={{ backgroundColor: roles.surface, borderColor: roles.line }}
          >
            <span className="mockup__dots" aria-hidden="true">
              <i style={{ backgroundColor: roles.highlight }} />
              <i style={{ backgroundColor: roles.accent }} />
              <i style={{ backgroundColor: roles.ink }} />
            </span>
            <span
              className="mockup__url"
              style={{
                backgroundColor: roles.background,
                color: roles.inkSoft,
                borderColor: roles.line,
              }}
            >
              northstar.studio
            </span>
          </div>

          <div className="mockup__page">
            <div className="mockup__nav">
              <span className="mockup__brand">
                <span className="mockup__brand-mark" style={{ backgroundColor: roles.accent }} />
                Northstar
              </span>
              <span className="mockup__links" style={{ color: roles.inkSoft }}>
                <span>Work</span>
                <span>Studio</span>
                <span>Journal</span>
              </span>
              <span className="mockup__navcta" style={{ borderColor: roles.line }}>
                Start
              </span>
            </div>

            <div className="mockup__hero">
              <span
                className="mockup__badge"
                style={{ backgroundColor: roles.accentSoft, color: roles.accentSoftInk }}
              >
                New · Spring release
              </span>
              <h3 className="mockup__title">Design systems that feel like your brand.</h3>
              <p className="mockup__copy" style={{ color: roles.inkSoft }}>
                Palette test drive: every color in this card comes straight from your image,
                assigned to a role and checked for contrast.
              </p>
              <div className="mockup__cta">
                <span
                  className="mockup__btn"
                  style={{ backgroundColor: roles.accent, color: roles.accentText }}
                >
                  Book a call
                </span>
                <span
                  className="mockup__btn mockup__btn--ghost"
                  style={{ borderColor: roles.line }}
                >
                  See work
                </span>
              </div>
            </div>

            <div className="mockup__cards">
              {CARDS.map((card) => (
                <div
                  key={card.key}
                  className="mockup__card"
                  style={{ backgroundColor: roles.surface, borderColor: roles.line }}
                >
                  <span
                    className="mockup__bar"
                    style={{ backgroundColor: cardColors[card.key] }}
                  />
                  <span className="mockup__card-v">{card.value}</span>
                  <span className="mockup__card-k" style={{ color: roles.inkSoft }}>
                    {card.label}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      <div className="mockup__side">
        <div className="mockup__theme">
          <span className="mockup__side-label">Surface</span>
          <div className="segmented" role="group" aria-label="Mockup surface theme">
            {(['light', 'dark'] as const).map((option) => (
              <button
                key={option}
                type="button"
                className={`segmented__btn${theme === option ? ' is-active' : ''}`}
                aria-pressed={theme === option}
                onClick={() => setTheme(option)}
              >
                {option === 'light' ? 'Light' : 'Dark'}
              </button>
            ))}
          </div>
        </div>

        <span className="mockup__side-label">Palette roles</span>
        <ul className="roles">
          {plan.legend.map((entry) => (
            <li key={entry.key}>
              <button
                type="button"
                className="role"
                aria-label={`Copy ${entry.label} color ${entry.hex}`}
                onClick={() =>
                  onCopy(entry.hex, `Copied ${entry.label.toLowerCase()} ${entry.hex}`)
                }
              >
                <span className="role__chip" style={{ backgroundColor: entry.hex }} />
                <span className="role__label">{entry.label}</span>
                <span className="role__hex">{entry.hex}</span>
              </button>
            </li>
          ))}
        </ul>

        <p className="mockup__note">
          Roles are picked automatically: the lightest or darkest swatch becomes the surface,
          the most readable becomes ink, and the most saturated becomes the accent. Click a
          role to copy its hex.
        </p>
      </div>
    </div>
  )
}
