export function IrisMark({ size = 32 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id="iris-mark-gradient" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#2f36e0" />
          <stop offset="0.55" stopColor="#8a3ffc" />
          <stop offset="1" stopColor="#ff5b3a" />
        </linearGradient>
      </defs>
      <rect width="64" height="64" rx="16" fill="#14130f" />
      <circle cx="32" cy="32" r="20" fill="url(#iris-mark-gradient)" />
      <circle cx="32" cy="32" r="9" fill="#14130f" />
      <circle cx="32" cy="32" r="4" fill="#f6f4ee" />
    </svg>
  )
}
