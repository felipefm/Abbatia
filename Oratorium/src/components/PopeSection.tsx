import { useState } from 'react'
import { getPapaDay } from '../api/client'
import type { HomilyResponse, PapaDocumentResponse } from '../api/types'
import { useApi } from '../hooks/useApi'
import { Card } from './Card'
import { MassSection, READING_TEXT } from './mass/MassLayout'
import { Paragraphs } from './Paragraphs'

/** "O Papa" no dia (missal atual): homilia, Angelus e audiência publicados
 * pelo Papa naquela data, vindos do Vatican-Scraper, e — se a chave
 * PapaSobreOEvangelho estiver ligada no servidor — "O Papa sobre este
 * Evangelho" (busca semântica). Sem textos do Vatican-Scraper (chave
 * desligada ou serviço fora do ar), mostra a homilia antiga do banco, se houver. */

const LANGUAGE: Record<string, string> = { en: 'inglês', it: 'italiano', es: 'espanhol', la: 'latim', pl: 'polonês', fr: 'francês', de: 'alemão' }

const LINK = 'text-sm text-amber-700 underline decoration-dotted underline-offset-4 dark:text-amber-400'

/** Quantos parágrafos aparecem antes do "Ler tudo". */
const PREVIEW_PARAGRAPHS = 3

function PapaDocument({ doc, index }: { doc: PapaDocumentResponse; index: number }) {
  const [expanded, setExpanded] = useState(false)
  const paragraphs = expanded ? doc.paragraphs : doc.paragraphs.slice(0, PREVIEW_PARAGRAPHS)
  const hidden = doc.paragraphs.length - PREVIEW_PARAGRAPHS

  return (
    <MassSection id={`papa-${index}`} eyebrow={`${doc.categoryLabel} do Papa`} label={doc.title}>
      {doc.awaitingTranslation && (
        <p className="mb-4 rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-800 dark:bg-amber-950/40 dark:text-amber-300">
          Ainda sem tradução — texto no original{doc.sourceLanguage && LANGUAGE[doc.sourceLanguage] ? ` (${LANGUAGE[doc.sourceLanguage]})` : ''}.
        </p>
      )}
      <div className={`space-y-4 ${READING_TEXT}`}>
        {paragraphs.map((paragraph, i) =>
          /^_{3,}$/.test(paragraph) ? <hr key={i} className="border-black/10 dark:border-white/10" /> : <p key={i}>{paragraph}</p>,
        )}
      </div>
      <div className="mt-4 flex flex-wrap gap-x-4 gap-y-1">
        {hidden > 0 && (
          <button type="button" onClick={() => setExpanded((value) => !value)} aria-expanded={expanded} className={`${LINK} font-semibold`}>
            {expanded ? 'Mostrar menos' : 'Ler tudo'}
          </button>
        )}
        <a href={doc.sourceUrl} target="_blank" rel="noreferrer" className={LINK}>
          Ver no vatican.va →
        </a>
      </div>
    </MassSection>
  )
}

function FallbackHomily({ homily }: { homily: HomilyResponse }) {
  return (
    <MassSection id="papa-0" eyebrow="Homilia do Papa" label={homily.title}>
      {homily.isAwaitingTranslation && (
        <p className="mb-4 rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-800 dark:bg-amber-950/40 dark:text-amber-300">
          Tradução para português ainda pendente — texto exibido no idioma original.
        </p>
      )}
      <Paragraphs text={homily.displayText} className={READING_TEXT} />
      <a href={homily.sourceUrl} target="_blank" rel="noreferrer" className={`mt-4 inline-block ${LINK}`}>
        Ver fonte original no vatican.va →
      </a>
    </MassSection>
  )
}

export function PopeSection({ date, fallbackHomily }: { date: string; fallbackHomily: HomilyResponse | null }) {
  const { data, loading } = useApi(`papa-${date}`, (signal) => getPapaDay(date, signal))

  const fromScraper = data?.papaDoDia && data.available
  const documents = fromScraper ? data.documents : []
  const others = fromScraper ? data.others : []
  const related = data?.papaSobreOEvangelho ? (data.related ?? []) : []

  return (
    <section id="papa" aria-label="O Papa" className="flex scroll-mt-6 flex-col gap-4">
      {loading && !data && <p className="px-1 text-sm text-neutral-500 dark:text-neutral-400">Carregando os textos do Papa…</p>}

      {documents.map((doc, index) => (
        <PapaDocument key={doc.sourceUrl} doc={doc} index={index} />
      ))}

      {!loading && documents.length === 0 && fallbackHomily && <FallbackHomily homily={fallbackHomily} />}

      {!loading && (others.length > 0 || (fromScraper && documents.length === 0 && !fallbackHomily) || (data && data.papaDoDia && !data.available)) && (
        <Card eyebrow="O Papa neste dia">
          {data && data.papaDoDia && !data.available ? (
            <p className="mt-2 text-sm text-neutral-600 dark:text-neutral-400">Os textos do Papa estão indisponíveis no momento.</p>
          ) : documents.length === 0 && !fallbackHomily ? (
            <p className="mt-2 text-sm text-neutral-600 dark:text-neutral-400">Nenhuma homilia, Angelus ou audiência publicados neste dia.</p>
          ) : null}
          {others.length > 0 && (
            <>
              <p className="mt-2 text-sm text-neutral-600 dark:text-neutral-400">Outros textos do Papa publicados neste dia:</p>
              <ul className="mt-2 space-y-1.5">
                {others.map((other) => (
                  <li key={other.sourceUrl}>
                    <a href={other.sourceUrl} target="_blank" rel="noreferrer" className={LINK}>
                      {other.title}
                    </a>
                    {other.awaitingTranslation && <span className="ml-1 text-xs text-neutral-500 dark:text-neutral-400">(sem tradução)</span>}
                  </li>
                ))}
              </ul>
            </>
          )}
        </Card>
      )}

      {related.length > 0 && (
        <Card eyebrow="O Papa sobre este Evangelho">
          <p className="mt-1 text-xs text-neutral-500 dark:text-neutral-400">Experimental — trechos do magistério encontrados por semelhança com o Evangelho do dia.</p>
          <ul className="mt-3 space-y-3">
            {related.map((hit) => (
              <li key={`${hit.sourceUrl}-${hit.snippet.slice(0, 20)}`}>
                <a href={hit.sourceUrl} target="_blank" rel="noreferrer" className="font-serif-reading text-base text-neutral-900 underline decoration-dotted underline-offset-4 dark:text-neutral-50">
                  {hit.title}
                </a>
                <p className="mt-1 text-sm text-neutral-600 italic dark:text-neutral-400">«{hit.snippet}»</p>
              </li>
            ))}
          </ul>
        </Card>
      )}
    </section>
  )
}
