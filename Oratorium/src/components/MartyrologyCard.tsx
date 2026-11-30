import { useMartyrology } from '../hooks/useTraditional'
import { READING_TEXT } from './mass/MassLayout'
import { Card } from './Card'

/** Martirológio Romano (1962) dos santos do dia, em português — vem do motor
 * do Divinum Officium (lido na Prima da véspera, como no coro). O primeiro
 * elogio é o principal do dia. Some sem alarde se o serviço não responder:
 * é um complemento da Missa, não o essencial da página. */
export function MartyrologyCard({ date }: { date: string }) {
  const { data, loading, error } = useMartyrology(date)

  if (error) return null

  return (
    <Card id="martirologio" className="scroll-mt-6">
      <p className="text-xs font-semibold tracking-wide text-amber-700 uppercase dark:text-amber-400">Martirológio Romano</p>
      {loading || !data ? (
        <p className="mt-3 text-sm text-neutral-500 dark:text-neutral-400">Carregando o Martirológio…</p>
      ) : (
        <>
          <h2 className="mt-1 font-serif-reading text-lg leading-snug text-neutral-900 italic dark:text-neutral-50">{data.heading}</h2>
          <div className={`mt-4 space-y-3 ${READING_TEXT}`}>
            {data.entries.map((entry, index) => (
              <p key={index} className={index === 0 ? 'text-neutral-900 dark:text-neutral-50' : undefined}>
                {entry}
              </p>
            ))}
          </div>
          {data.closing.length > 0 && (
            <div className="mt-4 space-y-1 border-t border-black/5 pt-3 text-sm text-neutral-600 dark:border-white/10 dark:text-neutral-400">
              {data.closing.map((line, index) => (
                <p key={index}>{line}</p>
              ))}
            </div>
          )}
          <p className="mt-3 text-xs text-neutral-500 dark:text-neutral-400">Lido na Prima da véspera. Texto do Divinum Officium.</p>
        </>
      )}
    </Card>
  )
}
