import { Link } from 'react-router-dom'
import { OFFICE_HOURS } from '../lib/officeHours'
import { Card } from './Card'

/** Atalhos para as Horas do Ofício do dia (Breviário de 1962). */
export function OfficeLinksCard({ date }: { date: string }) {
  return (
    <Card id="oficio" eyebrow="Ofício do dia" className="scroll-mt-6">
      <p className="mt-1 text-sm text-neutral-600 dark:text-neutral-400">O Breviário de 1962 em português, Hora por Hora.</p>
      <nav aria-label="Horas do Ofício" className="mt-3 flex flex-wrap gap-1.5">
        {OFFICE_HOURS.map((hour) => (
          <Link
            key={hour.id}
            to={`/oficio/${date}/${hour.id}`}
            className="rounded-full border border-black/10 px-3 py-1 text-xs font-semibold text-neutral-700 transition hover:border-amber-600/50 hover:bg-black/5 dark:border-white/10 dark:text-neutral-200 dark:hover:bg-white/5"
          >
            {hour.label}
          </Link>
        ))}
      </nav>
    </Card>
  )
}
