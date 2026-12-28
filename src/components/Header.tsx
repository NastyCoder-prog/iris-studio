import { IrisMark } from './IrisMark'

export function Header() {
  return (
    <header className="site-header">
      <a className="brand" href="#top" aria-label="IRIS home">
        <IrisMark />
        <span className="brand__name">IRIS</span>
      </a>
      <nav className="site-nav" aria-label="Sections">
        <a href="#studio">Studio</a>
        <a href="#contrast">Contrast</a>
        <a href="#ramps">Ramps</a>
        <a href="#audit">Audit</a>
        <a href="#export">Export</a>
        <a href="#preview">Preview</a>
        <a href="#about">How it works</a>
      </nav>
      <a
        className="header-badge"
        href="https://embassy.hackclub.com"
        target="_blank"
        rel="noreferrer"
      >
        Hack Club Embassy
      </a>
    </header>
  )
}
