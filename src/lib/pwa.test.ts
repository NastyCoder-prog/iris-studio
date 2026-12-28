import { describe, expect, it } from 'vitest'
import html from '../../index.html?raw'
import favicon from '../../public/favicon.svg?raw'
import manifestRaw from '../../public/manifest.webmanifest?raw'
import sw from '../../public/sw.js?raw'

describe('PWA assets', () => {
  const manifest = JSON.parse(manifestRaw) as {
    name: string
    short_name: string
    start_url: string
    scope: string
    display: string
    theme_color: string
    background_color: string
    icons: { src: string; sizes: string; type: string }[]
  }

  it('ships a valid web app manifest pointing at real icons', () => {
    expect(manifest.name).toContain('IRIS')
    expect(manifest.short_name).toBe('IRIS')
    expect(manifest.start_url).toBe('./')
    expect(manifest.scope).toBe('./')
    expect(manifest.display).toBe('standalone')
    expect(manifest.theme_color).toMatch(/^#[0-9a-f]{6}$/i)
    expect(manifest.background_color).toMatch(/^#[0-9a-f]{6}$/i)
    expect(manifest.icons.length).toBeGreaterThan(0)
    for (const icon of manifest.icons) {
      expect(icon.type).toBe('image/svg+xml')
      expect(favicon).toContain('<svg')
      expect(icon.src).toBe('favicon.svg')
      expect(manifestRaw).toContain('favicon.svg')
    }
  })

  it('ships a service worker with cache-first assets and a navigation fallback', () => {
    expect(sw).toContain("addEventListener('install'")
    expect(sw).toContain("addEventListener('activate'")
    expect(sw).toContain("addEventListener('fetch'")
    expect(sw).toContain('skipWaiting()')
    expect(sw).toContain('clients.claim()')
    expect(sw).toContain("request.mode === 'navigate'")
    expect(sw).toContain("caches.match('./index.html')")
    expect(sw).toContain('caches.open(CACHE_NAME)')
    expect(sw).toContain('cache.addAll(APP_SHELL)')
    expect(sw).toContain("'./index.html'")
    expect(sw).toContain('url.origin !== self.location.origin')
    expect(sw).toContain("request.method !== 'GET'")
    expect(sw).not.toContain('http://')
    expect(sw).not.toContain('https://')
  })

  it('links the manifest from index.html', () => {
    expect(html).toContain('<link rel="manifest" href="/manifest.webmanifest" />')
    expect(html).toContain('<link rel="apple-touch-icon" href="/favicon.svg" />')
    expect(html).toMatch(/<meta name="theme-color"/)
  })
})
