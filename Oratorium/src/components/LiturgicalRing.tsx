import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import type { LiturgicalColor } from '../api/types'
import { addDays, isValidIsoDate, todayISO } from '../lib/date'
import { getLiturgicalColorTheme } from '../lib/liturgicalColor'
import { daysBetween, findSegment, getLiturgicalYear, type LiturgicalSegment, type Missal } from '../lib/liturgicalYear'

/** Cabeçalho do dia: anel do ano litúrgico + navegação de datas.
 *
 * Os tempos ficam em volta de um círculo (1º Domingo do Advento no topo,
 * sentido horário), com o dia exibido marcado sobre o anel e o resumo do dia
 * no centro, entre as setas de dia anterior/seguinte. Embaixo: seletor de
 * data, "Hoje" e o selo da cor litúrgica. Substituiu o antigo
 * LiturgicalHeader + DateNav (removidos).
 *
 * O seletor alterna a DIVISÃO DOS TEMPOS entre o missal atual e o de 1962.
 * Por enquanto título/cor do dia (vindos da API) são só do missal atual — no
 * modo 1962 o centro mostra apenas o tempo de 1962, para não misturar os
 * calendários (a celebração de 1962 entra nas próximas fases; ver
 * docs/melhorias/05-dois-missais-e-anel-liturgico.md). */

const STORAGE_KEY = 'oratorium:anel-missal'

const SIZE = 400
const CENTER = SIZE / 2
const RING_RADIUS = 156
const RING_WIDTH = 26
const OUTER_EDGE = RING_RADIUS + RING_WIDTH / 2
const LABEL_FONT_PX = 10
const LABEL_CHAR_PX = 7.8 // largura média estimada de um caractere em caixa alta + espaçamento
const LABEL_GAP_DEG = 3
const SEGMENT_GAP_DEG = 0.6

const MONTH_YEAR = new Intl.DateTimeFormat('pt-BR', { month: 'long', year: 'numeric', timeZone: 'UTC' })
const WEEKDAY = new Intl.DateTimeFormat('pt-BR', { weekday: 'long', timeZone: 'UTC' })
const SHORT_DATE = new Intl.DateTimeFormat('pt-BR', { day: 'numeric', month: 'short', timeZone: 'UTC' })

function isoToDate(iso: string): Date {
  const [year, month, day] = iso.split('-').map(Number)
  return new Date(Date.UTC(year, month - 1, day))
}

function readStoredMissal(): Missal {
  try {
    return window.localStorage.getItem(STORAGE_KEY) === '1962' ? '1962' : 'novo'
  } catch {
    return 'novo'
  }
}

/** Ângulo em graus no SVG (0 = direita, 90 = baixo); o ano começa no topo (-90). */
function angleFor(dayIndex: number, totalDays: number): number {
  return (dayIndex / totalDays) * 360 - 90
}

function polar(radius: number, angleDeg: number): [number, number] {
  const rad = (angleDeg * Math.PI) / 180
  return [CENTER + radius * Math.cos(rad), CENTER + radius * Math.sin(rad)]
}

function arcPath(radius: number, fromDeg: number, toDeg: number, reverse = false): string {
  const [x1, y1] = polar(radius, reverse ? toDeg : fromDeg)
  const [x2, y2] = polar(radius, reverse ? fromDeg : toDeg)
  const largeArc = toDeg - fromDeg > 180 ? 1 : 0
  return `M ${x1.toFixed(2)} ${y1.toFixed(2)} A ${radius} ${radius} 0 ${largeArc} ${reverse ? 0 : 1} ${x2.toFixed(2)} ${y2.toFixed(2)}`
}

/** Duas "faixas" de rótulos: por fora do anel (preferida) e por dentro, para
 * os tempos curtos cujo nome não cabe por fora sem bater no vizinho (ex.:
 * Septuagésima e a Oitava de Pentecostes no missal de 1962). */
type LabelLane = 'outer' | 'inner'

const INNER_LANE_EDGE = RING_RADIUS - RING_WIDTH / 2 - 5
const INNER_DECOR_RADIUS = INNER_LANE_EDGE - LABEL_FONT_PX - 6

/** Raio da linha de base do texto. Na metade de baixo o caminho é invertido
 * (texto não fica de cabeça para baixo) e as letras crescem para DENTRO,
 * então a linha de base vai uma altura de letra mais para fora. */
function labelRadius(lane: LabelLane, lowerHalf: boolean): number {
  const capHeight = LABEL_FONT_PX * 0.75
  return lane === 'outer'
    ? OUTER_EDGE + 8 + (lowerHalf ? capHeight : 0)
    : INNER_LANE_EDGE - (lowerHalf ? 0 : capHeight)
}

interface PlacedSegment {
  segment: LiturgicalSegment
  fromDeg: number
  toDeg: number
  midDeg: number
  lowerHalf: boolean
  lane: LabelLane | null
}

/** Decide onde cada rótulo cabe sem se sobrepor: os tempos mais longos têm
 * prioridade; tenta por fora, depois por dentro; se não couber em nenhuma
 * faixa, o rótulo é omitido (o nome continua na dica e no aria-label). */
function placeSegments(segments: LiturgicalSegment[], yearStart: string, totalDays: number): PlacedSegment[] {
  const placed: PlacedSegment[] = segments.map((segment) => {
    const fromDeg = angleFor(daysBetween(yearStart, segment.start), totalDays)
    const toDeg = angleFor(daysBetween(yearStart, segment.end) + 1, totalDays)
    const midDeg = (fromDeg + toDeg) / 2
    return { segment, fromDeg, toDeg, midDeg, lowerHalf: Math.sin((midDeg * Math.PI) / 180) > 0.15, lane: null }
  })

  const taken: Record<LabelLane, Array<[number, number]>> = { outer: [], inner: [] }
  const bySize = [...placed].sort((a, b) => b.toDeg - b.fromDeg - (a.toDeg - a.fromDeg))
  for (const item of bySize) {
    for (const lane of ['outer', 'inner'] as const) {
      const radius = labelRadius(lane, item.lowerHalf)
      const halfWidthDeg = ((item.segment.shortName.length * LABEL_CHAR_PX) / radius) * (180 / Math.PI) / 2
      const interval: [number, number] = [item.midDeg - halfWidthDeg - LABEL_GAP_DEG, item.midDeg + halfWidthDeg + LABEL_GAP_DEG]
      if (!taken[lane].some(([from, to]) => interval[0] < to && from < interval[1])) {
        item.lane = lane
        taken[lane].push(interval)
        break
      }
    }
  }
  return placed
}

const ARROW_CLASS =
  'pointer-events-auto absolute top-1/2 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full text-2xl text-neutral-500 transition hover:bg-black/5 hover:text-neutral-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-500 dark:text-neutral-400 dark:hover:bg-white/10 dark:hover:text-neutral-50'

interface LiturgicalRingProps {
  /** Dia exibido (yyyy-MM-dd). */
  date: string
  /** Título litúrgico do dia segundo o missal atual (vem da API; pode faltar enquanto carrega). */
  liturgicalTitle?: string
  liturgicalColor?: LiturgicalColor
}

export function LiturgicalRing({ date, liturgicalTitle, liturgicalColor }: LiturgicalRingProps) {
  const navigate = useNavigate()
  const [missal, setMissal] = useState<Missal>(readStoredMissal)

  const chooseMissal = (value: Missal) => {
    setMissal(value)
    try {
      window.localStorage.setItem(STORAGE_KEY, value)
    } catch {
      // armazenamento indisponível (modo privado etc.): só não lembra a escolha
    }
  }

  const year = getLiturgicalYear(date, missal)
  const current = findSegment(year, date)
  const placed = placeSegments(year.segments, year.start, year.totalDays)

  const today = todayISO()
  const isToday = date === today
  const todayInYear = year.start <= today && today <= year.end

  const markerDeg = angleFor(daysBetween(year.start, date) + 0.5, year.totalDays)
  const [markerX, markerY] = polar(RING_RADIUS, markerDeg)
  const todayDeg = angleFor(daysBetween(year.start, today) + 0.5, year.totalDays)
  const [todayX, todayY] = polar(OUTER_EDGE + 5, todayDeg)

  const dateObj = isoToDate(date)
  const colorTheme = liturgicalColor ? getLiturgicalColorTheme(liturgicalColor) : undefined
  const seasonHex = current ? getLiturgicalColorTheme(current.color).hex : undefined
  const startYear = Number(year.start.slice(0, 4))

  const toggleClass = (active: boolean) =>
    `rounded-full px-3 py-1 text-xs font-semibold transition ${
      active
        ? 'bg-amber-700 text-white dark:bg-amber-500 dark:text-neutral-950'
        : 'text-neutral-600 hover:bg-black/5 dark:text-neutral-300 dark:hover:bg-white/5'
    }`

  return (
    <header
      aria-label="Ano litúrgico"
      className="rounded-2xl border border-black/5 bg-white p-5 shadow-sm sm:p-6 dark:border-white/10 dark:bg-neutral-900"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs font-semibold tracking-wide text-amber-700 uppercase dark:text-amber-400">
          Ano litúrgico {startYear}–{startYear + 1}
        </p>
        <div className="flex gap-1 rounded-full border border-black/10 p-0.5 dark:border-white/10" role="group" aria-label="Divisão dos tempos">
          <button type="button" aria-pressed={missal === 'novo'} onClick={() => chooseMissal('novo')} className={toggleClass(missal === 'novo')}>
            Missal atual
          </button>
          <button type="button" aria-pressed={missal === '1962'} onClick={() => chooseMissal('1962')} className={toggleClass(missal === '1962')}>
            Missal de 1962
          </button>
        </div>
      </div>

      <div className="relative mx-auto mt-3 aspect-square w-full max-w-[600px]">
        <svg viewBox={`0 0 ${SIZE} ${SIZE}`} className="h-full w-full" role="group" aria-label={`Tempos do ano litúrgico, ${missal === '1962' ? 'missal de 1962' : 'missal atual'}`}>
          <defs>
            {placed.map((item) => {
              if (!item.lane) return null
              // Metade de baixo do anel: caminho invertido, para o texto não ficar de cabeça para baixo.
              const span = Math.max(item.toDeg - item.fromDeg, 60)
              return (
                <path
                  key={item.segment.key}
                  id={`anel-rotulo-${missal}-${item.segment.key}`}
                  d={arcPath(labelRadius(item.lane, item.lowerHalf), item.midDeg - span / 2, item.midDeg + span / 2, item.lowerHalf)}
                  fill="none"
                />
              )
            })}
          </defs>

          <circle cx={CENTER} cy={CENTER} r={INNER_DECOR_RADIUS} fill="none" className="stroke-black/10 dark:stroke-white/10" strokeWidth={1} />

          {placed.map((item) => {
            const { segment } = item
            const isCurrent = segment.key === current?.key
            const label = `${segment.name}: ${SHORT_DATE.format(isoToDate(segment.start))} a ${SHORT_DATE.format(isoToDate(segment.end))}`
            return (
              <path
                key={segment.key}
                d={arcPath(RING_RADIUS, item.fromDeg + SEGMENT_GAP_DEG, item.toDeg - SEGMENT_GAP_DEG)}
                fill="none"
                stroke={getLiturgicalColorTheme(segment.color).hex}
                strokeWidth={RING_WIDTH}
                role="link"
                tabIndex={0}
                aria-label={`${label}. Ir para o início deste tempo.`}
                className={`cursor-pointer transition-opacity focus:outline-none ${
                  isCurrent ? 'opacity-100' : 'opacity-40 hover:opacity-75 focus:opacity-75'
                }`}
                onClick={() => navigate(`/dia/${segment.start}`)}
                onKeyDown={(event) => {
                  if (event.key === 'Enter' || event.key === ' ') {
                    event.preventDefault()
                    navigate(`/dia/${segment.start}`)
                  }
                }}
              >
                <title>{label}</title>
              </path>
            )
          })}

          {placed
            .filter((item) => item.lane !== null)
            .map((item) => (
              <text
                key={item.segment.key}
                aria-hidden="true"
                fontSize={LABEL_FONT_PX}
                letterSpacing="0.12em"
                className={
                  item.segment.key === current?.key
                    ? 'fill-amber-700 font-semibold dark:fill-amber-400'
                    : 'fill-neutral-500 dark:fill-neutral-400'
                }
              >
                <textPath href={`#anel-rotulo-${missal}-${item.segment.key}`} startOffset="50%" textAnchor="middle">
                  {item.segment.shortName.toUpperCase()}
                </textPath>
              </text>
            ))}

          {todayInYear && !isToday && (
            <circle cx={todayX} cy={todayY} r={4} className="fill-amber-600 dark:fill-amber-400">
              <title>Hoje</title>
            </circle>
          )}

          <circle cx={markerX} cy={markerY} r={9} strokeWidth={3.5} className="fill-white stroke-amber-700 dark:fill-neutral-900 dark:stroke-amber-400">
            <title>Dia exibido</title>
          </circle>
        </svg>

        <div className="pointer-events-none absolute inset-0">
          <button type="button" aria-label="Dia anterior" onClick={() => navigate(`/dia/${addDays(date, -1)}`)} className={`${ARROW_CLASS} left-[19%]`}>
            ‹
          </button>
          <button type="button" aria-label="Próximo dia" onClick={() => navigate(`/dia/${addDays(date, 1)}`)} className={`${ARROW_CLASS} right-[19%]`}>
            ›
          </button>

          <div className="absolute inset-x-[29%] inset-y-[24%] flex flex-col items-center justify-center text-center">
            <p className="text-[11px] font-semibold tracking-widest text-neutral-500 uppercase dark:text-neutral-400">
              {WEEKDAY.format(dateObj)}
              {isToday && ' · hoje'}
            </p>
            <p className="font-serif-reading text-6xl leading-none text-neutral-900 xl:text-7xl dark:text-neutral-50">{dateObj.getUTCDate()}</p>
            <p className="mt-1 font-serif-reading text-sm text-neutral-600 italic xl:text-base dark:text-neutral-400">{MONTH_YEAR.format(dateObj)}</p>
            <span className="my-2 h-px w-10 bg-black/10 dark:bg-white/15" />
            {missal === 'novo' && liturgicalTitle ? (
              <h1 className="line-clamp-3 font-serif-reading text-lg leading-snug font-semibold text-neutral-900 sm:text-xl xl:text-2xl dark:text-neutral-50">
                {liturgicalTitle}
              </h1>
            ) : null}
            {current && (
              // Texto neutro (o roxo/verde litúrgicos são escuros demais para ler no
              // modo escuro); a cor do tempo vai na bolinha.
              <p className="mt-1 inline-flex items-center gap-1.5 text-[11px] font-semibold tracking-widest text-neutral-500 uppercase dark:text-neutral-400">
                <span aria-hidden="true" className="h-2 w-2 rounded-full" style={{ backgroundColor: seasonHex }} />
                {current.name}
              </p>
            )}
          </div>
        </div>
      </div>

      <div className="mt-3 flex flex-wrap items-center justify-center gap-2">
        {/* Input nativo de data: seletor de calendário completo de graça,
         * inclusive no celular (onde o PWA roda). `[color-scheme:dark]` faz o
         * popup respeitar o tema escuro. */}
        <input
          type="date"
          value={date}
          onChange={(event) => {
            if (isValidIsoDate(event.target.value)) {
              navigate(`/dia/${event.target.value}`)
            }
          }}
          aria-label="Escolher outra data"
          className="rounded-full border border-black/10 bg-transparent px-3 py-1.5 text-sm text-neutral-700 outline-none transition hover:bg-black/5 dark:border-white/10 dark:text-neutral-200 dark:hover:bg-white/5 dark:[color-scheme:dark]"
        />
        {!isToday && (
          <button
            type="button"
            onClick={() => navigate('/hoje')}
            className="rounded-full px-3 py-1.5 text-sm font-semibold text-amber-700 underline decoration-dotted underline-offset-4 dark:text-amber-400"
          >
            Voltar para hoje
          </button>
        )}
        {colorTheme && (
          <span
            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold ${colorTheme.onColorText}`}
            style={{ backgroundColor: colorTheme.hex }}
          >
            <span className="h-2 w-2 rounded-full bg-white/70" />
            Cor litúrgica{missal === '1962' ? ' (missal atual)' : ''}: {colorTheme.label}
          </span>
        )}
      </div>
    </header>
  )
}
