const CARDS = [
  {
    number: '01',
    title: 'Palette, not pixel soup',
    body: 'Median-cut quantisation samples the image in your browser, splits the widest color box until it has 5–8 swatches, and orders them by coverage. Lock any swatch to keep it across re-extractions.',
  },
  {
    number: '02',
    title: 'Five ways to see',
    body: 'Matrices in linear RGB simulate protanopia, deuteranopia, tritanopia and achromatopsia on the image and on every swatch — so you notice what disappears.',
  },
  {
    number: '03',
    title: 'Contrast you can defend',
    body: 'Live WCAG 2.1 ratios with AA and AAA badges, a full palette-pair matrix, and the closest passing shade suggested for any pair that fails — computed on your true colors.',
  },
  {
    number: '04',
    title: 'Tokens that ship',
    body: 'Copy CSS variables, Tailwind @theme tokens or schema-shaped JSON. The palette, vision mode and contrast pair live in the URL, so sharing is one link.',
  },
]

export function About() {
  return (
    <section id="about" className="about" aria-labelledby="about-title">
      <div className="about__head">
        <p className="eyebrow">Under the hood</p>
        <h2 id="about-title">Small tool, honest math.</h2>
        <p className="about__lede">
          IRIS runs entirely in this tab. No uploads, no account, no tracking — just canvas
          pixels, a WCAG 2.1 contrast implementation and vision simulations you can compare
          side by side.
        </p>
      </div>

      <div className="about__grid">
        {CARDS.map((card) => (
          <article key={card.number} className="about-card">
            <span className="about-card__num">{card.number}</span>
            <h3>{card.title}</h3>
            <p>{card.body}</p>
          </article>
        ))}
      </div>
    </section>
  )
}
