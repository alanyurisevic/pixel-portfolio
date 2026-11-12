import { useEffect } from 'react'

export const THEMES = [
  { id: 'space', label: 'Space', key: '1' },
  { id: 'quest', label: 'Quest', key: '2' },
] as const
export type ThemeId = (typeof THEMES)[number]['id']

/** Floating design switcher: click a theme, or press 1 / 2. */
export function ThemeSwitcher({ current, onChange }: { current: ThemeId; onChange: (t: ThemeId) => void }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null
      if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey || e.repeat) return
      if (el && (el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName))) return
      const t = THEMES.find((th) => th.key === e.key)
      if (t) onChange(t.id)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onChange])

  return (
    <div className="switcher" role="group" aria-label="Choose a design">
      <span className="switcher__label">DESIGN</span>
      {THEMES.map((t) => (
        <button
          key={t.id}
          type="button"
          className="switcher__btn"
          aria-pressed={current === t.id}
          onClick={() => onChange(t.id)}
          title={`${t.label} (press ${t.key})`}
        >
          <kbd>{t.key}</kbd> {t.label}
        </button>
      ))}
    </div>
  )
}
