import { useMissal } from '../hooks/useMissal'

/** Seletor "Missal atual / Missal de 1962" (o mesmo do anel), ligado à
 * escolha da página inteira (useMissal). */
export function MissalToggle({ label = 'Missal' }: { label?: string }) {
  const [missal, chooseMissal] = useMissal()

  const toggleClass = (active: boolean) =>
    `rounded-full px-3 py-1 text-xs font-semibold transition ${
      active
        ? 'bg-amber-700 text-white dark:bg-amber-500 dark:text-neutral-950'
        : 'text-neutral-600 hover:bg-black/5 dark:text-neutral-300 dark:hover:bg-white/5'
    }`

  return (
    <div className="flex gap-1 rounded-full border border-black/10 p-0.5 dark:border-white/10" role="group" aria-label={label}>
      <button type="button" aria-pressed={missal === 'novo'} onClick={() => chooseMissal('novo')} className={toggleClass(missal === 'novo')}>
        Missal atual
      </button>
      <button type="button" aria-pressed={missal === '1962'} onClick={() => chooseMissal('1962')} className={toggleClass(missal === '1962')}>
        Missal de 1962
      </button>
    </div>
  )
}
