import { useEffect } from 'react'

/** The two worlds, both in the design picker. */
export const THEMES = [
  { id: 'space', label: 'Space', key: '1', inSwitcher: true },
  { id: 'quest', label: 'Quest', key: '2', inSwitcher: true },
] as const
export type ThemeId = (typeof THEMES)[number]['id']
const PICKER = THEMES.filter((t) => t.inSwitcher)

/** Floating design switcher: click a theme, or press its number key. */
export function ThemeSwitcher({ current, onChange }: { current: ThemeId; onChange: (t: ThemeId) => void }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null
      if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey || e.repeat) return
      if (el && (el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName))) return
      const t = PICKER.find((th) => th.key === e.key)
      if (t) onChange(t.id)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onChange])

  return (
    <div className="switcher" role="group" aria-label="Choose a design">
      <span className="switcher__label">DESIGN</span>
      {PICKER.map((t) => (
        <button
          key={t.id}
          type="button"
          className="switcher__btn"
          aria-pressed={current === t.id}
          aria-label={`${t.label} design (key ${t.key})`}
          onClick={() => onChange(t.id)}
          title={`${t.label} (press ${t.key})`}
        >
          <kbd>{t.key}</kbd> <span className="switcher__name">{t.label}</span>
        </button>
      ))}
    </div>
  )
}
