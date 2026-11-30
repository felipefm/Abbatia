import { useRef, useState, type KeyboardEvent, type MouseEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import type { LiturgicalColor, TraditionalCelebrationResponse } from '../api/types'
import { useMissal } from '../hooks/useMissal'
import { LAYER_LABEL } from '../lib/calendarLayers'
import { addDays, isPlausibleDate, relativeDayLabel, todayISO } from '../lib/date'
import { getLiturgicalColorTheme } from '../lib/liturgicalColor'
import { parseLiturgicalTitle } from '../lib/liturgicalTitle'
import { daysBetween, findSegment, getLiturgicalYear, type LiturgicalSegment } from '../lib/liturgicalYear'

/** Cabeçalho do dia: anel do ano litúrgico + navegação de datas.
 *
 * Os tempos ficam em volta de um círculo (1º Domingo do Advento no topo,
 * sentido horário). O anel inteiro é um seletor de dia: passar o mouse
 * mostra o dia sob o cursor, clicar vai para ele, e com o foco no anel as
 * setas do teclado andam dia a dia (PageUp/PageDown por semana, Home/End
 * para o começo/fim do ano). O trecho já percorrido do tempo atual fica em
 * destaque e uma seta aponta o dia exibido. No centro, o resumo do dia entre
 * as setas de dia anterior/seguinte; embaixo, seletor de data, "Voltar para
 * hoje" e o selo da cor litúrgica. Substituiu LiturgicalHeader + DateNav.
 *
 * O seletor escolhe o missal da página inteira (ver useMissal): a divisão
 * dos tempos no anel, e no centro e nos selos a celebração do missal
 * escolhido — título/grau/cor do missal atual, ou celebração/classe/cor do
 * de 1962, com a camada própria (Brasil/FSSPX) identificada quando é dela.
 * Os calendários nunca se misturam: enquanto o dado de um missal não chega,
 * o centro mostra só o tempo. Ver docs/melhorias/05-dois-missais-e-anel-liturgico.md. */

const SIZE = 440
const CENTER = SIZE / 2
const RING_RADIUS = 156
const RING_WIDTH = 26
const OUTER_EDGE = RING_RADIUS + RING_WIDTH / 2
const LABEL_FONT_PX = 10
const LABEL_CHAR_PX = 7.8 // largura média estimada de um caractere em caixa alta + espaçamento
const LABEL_GAP_DEG = 3
const SEGMENT_GAP_DEG = 0.6
/** Faixa (em raio) que aceita clique/hover: o anel com uma folga para dentro e para fora. */
const HIT_INNER = RING_RADIUS - RING_WIDTH / 2 - 8
const HIT_OUTER = OUTER_EDGE + 10

const MONTH_YEAR = new Intl.DateTimeFormat('pt-BR', { month: 'long', year: 'numeric', timeZone: 'UTC' })
const WEEKDAY = new Intl.DateTimeFormat('pt-BR', { weekday: 'long', timeZone: 'UTC' })
const SHORT_DATE = new Intl.DateTimeFormat('pt-BR', { day: 'numeric', month: 'short', timeZone: 'UTC' })
const HOVER_DATE = new Intl.DateTimeFormat('pt-BR', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' })
const LONG_DATE = new Intl.DateTimeFormat('pt-BR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' })

function isoToDate(iso: string): Date {
  const [year, month, day] = iso.split('-').map(Number)
  return new Date(Date.UTC(year, month - 1, day))
}

/** Mistura a cor com branco (`amount` de 0 a 1) — versão clara da cor
 * litúrgica para o trecho já percorrido do tempo atual. */
function lighten(hex: string, amount: number): string {
  const value = parseInt(hex.slice(1), 16)
  const channel = (shift: number) => {
    const c = (value >> shift) & 0xff
    return Math.round(c + (255 - c) * amount)
  }
  return `rgb(${channel(16)}, ${channel(8)}, ${channel(0)})`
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
 * faixa, o rótulo é omitido (o nome continua na lista acessível e no hover). */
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

const SEAL_CLASS =
  'inline-flex items-center gap-1.5 rounded-full border border-black/15 px-3 py-1 text-xs font-semibold text-neutral-700 dark:border-white/20 dark:text-neutral-200'

const TITLE_CLASS =
  'line-clamp-3 font-serif-reading text-lg leading-snug font-semibold text-neutral-900 sm:text-xl xl:text-2xl dark:text-neutral-50'

const ARROW_CLASS =
  'pointer-events-auto absolute top-1/2 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full text-2xl text-neutral-500 transition hover:bg-black/5 hover:text-neutral-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-500 dark:text-neutral-400 dark:hover:bg-white/10 dark:hover:text-neutral-50'

interface LiturgicalRingProps {
  /** Dia exibido (yyyy-MM-dd). */
  date: string
  /** Título litúrgico do dia segundo o missal atual (vem da API; pode faltar enquanto carrega). */
  liturgicalTitle?: string
  liturgicalColor?: LiturgicalColor
  /** Celebração do dia no missal de 1962 (vem da API; pode faltar enquanto carrega). */
  traditional?: TraditionalCelebrationResponse
}

export function LiturgicalRing({ date, liturgicalTitle, liturgicalColor, traditional }: LiturgicalRingProps) {
  const navigate = useNavigate()
  const svgRef = useRef<SVGSVGElement>(null)
  const [missal, chooseMissal] = useMissal()
  const [hoverIndex, setHoverIndex] = useState<number | null>(null)
  const [sliderFocused, setSliderFocused] = useState(false)

  const year = getLiturgicalYear(date, missal)
  const current = findSegment(year, date)
  const placed = placeSegments(year.segments, year.start, year.totalDays)

  const today = todayISO()
  const isToday = date === today
  const todayInYear = year.start <= today && today <= year.end

  const dateIndex = daysBetween(year.start, date)
  const markerDeg = angleFor(dateIndex + 0.5, year.totalDays)
  const [markerX, markerY] = polar(RING_RADIUS, markerDeg)
  const [arrowTailX, arrowTailY] = polar(OUTER_EDGE + 30, markerDeg)
  const [arrowHeadX, arrowHeadY] = polar(RING_RADIUS + 12, markerDeg)
  const todayDeg = angleFor(daysBetween(year.start, today) + 0.5, year.totalDays)
  const [todayX, todayY] = polar(OUTER_EDGE + 5, todayDeg)

  const dateObj = isoToDate(date)
  const traditionalColor = traditional?.colors[0]
  const colorTheme =
    missal === '1962'
      ? traditionalColor
        ? getLiturgicalColorTheme(traditionalColor)
        : undefined
      : liturgicalColor
        ? getLiturgicalColorTheme(liturgicalColor)
        : undefined
  const parsedTitle = liturgicalTitle ? parseLiturgicalTitle(liturgicalTitle) : undefined
  // Grau do dia para o selo; sem grau, o domingo ainda merece o seu.
  const sealGrade = parsedTitle?.grade ?? (dateObj.getUTCDay() === 0 ? 'Domingo' : undefined)
  const seasonHex = current ? getLiturgicalColorTheme(current.color).hex : undefined
  const startYear = Number(year.start.slice(0, 4))

  /** Índice do dia (0 = 1º Domingo do Advento) sob o ponto, ou null se o
   * ponto estiver fora da faixa do anel. */
  const indexAtPoint = (clientX: number, clientY: number): number | null => {
    const rect = svgRef.current?.getBoundingClientRect()
    if (!rect || rect.width === 0) return null
    const x = ((clientX - rect.left) / rect.width) * SIZE - CENTER
    const y = ((clientY - rect.top) / rect.height) * SIZE - CENTER
    const radius = Math.hypot(x, y)
    if (radius < HIT_INNER || radius > HIT_OUTER) return null
    const fraction = (((Math.atan2(y, x) * 180) / Math.PI + 90 + 360) % 360) / 360
    return Math.min(year.totalDays - 1, Math.floor(fraction * year.totalDays))
  }

  const goToIndex = (index: number) => {
    const clamped = Math.max(0, Math.min(year.totalDays - 1, index))
    navigate(`/dia/${addDays(year.start, clamped)}`)
  }

  const onRingMouseMove = (event: MouseEvent<SVGSVGElement>) => setHoverIndex(indexAtPoint(event.clientX, event.clientY))
  const onRingClick = (event: MouseEvent<SVGSVGElement>) => {
    const index = indexAtPoint(event.clientX, event.clientY)
    if (index !== null) goToIndex(index)
  }

  const onSliderKeyDown = (event: KeyboardEvent<SVGCircleElement>) => {
    const steps: Record<string, number> = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1, PageDown: 7, PageUp: -7 }
    if (event.key in steps) {
      event.preventDefault()
      goToIndex(dateIndex + steps[event.key])
    } else if (event.key === 'Home' || event.key === 'End') {
      event.preventDefault()
      goToIndex(event.key === 'Home' ? 0 : year.totalDays - 1)
    }
  }

  const hoverIso = hoverIndex !== null ? addDays(year.start, hoverIndex) : null
  const hoverSegment = hoverIso ? findSegment(year, hoverIso) : undefined
  const hoverDeg = hoverIndex !== null ? angleFor(hoverIndex + 0.5, year.totalDays) : 0
  const [hoverX, hoverY] = polar(RING_RADIUS, hoverDeg)
  const [tipX, tipY] = polar(OUTER_EDGE + 22, hoverDeg)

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

      {/* Atalho acessível para o começo de cada tempo (o anel em si é um seletor de dia). */}
      <ul className="sr-only" aria-label="Tempos do ano litúrgico">
        {year.segments.map((segment) => (
          <li key={segment.key}>
            <button type="button" onClick={() => navigate(`/dia/${segment.start}`)}>
              {`${segment.name}: ${SHORT_DATE.format(isoToDate(segment.start))} a ${SHORT_DATE.format(isoToDate(segment.end))}`}
            </button>
          </li>
        ))}
      </ul>

      <div className="relative mx-auto mt-2 aspect-square w-full max-w-[640px]">
        <svg
          ref={svgRef}
          viewBox={`0 0 ${SIZE} ${SIZE}`}
          className="h-full w-full"
          onMouseMove={onRingMouseMove}
          onMouseLeave={() => setHoverIndex(null)}
          onClick={onRingClick}
        >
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

          {placed.map((item) => (
            <path
              key={item.segment.key}
              d={arcPath(RING_RADIUS, item.fromDeg + SEGMENT_GAP_DEG, item.toDeg - SEGMENT_GAP_DEG)}
              fill="none"
              stroke={getLiturgicalColorTheme(item.segment.color).hex}
              strokeWidth={RING_WIDTH}
              opacity={item.segment.key === current?.key ? 0.7 : 0.4}
              pointerEvents="none"
            />
          ))}

          {/* Trecho já percorrido do tempo atual (do começo dele até o dia exibido), em destaque. */}
          {current && (
            <path
              d={arcPath(
                RING_RADIUS,
                angleFor(daysBetween(year.start, current.start), year.totalDays) + SEGMENT_GAP_DEG,
                Math.max(
                  angleFor(dateIndex + 1, year.totalDays),
                  angleFor(daysBetween(year.start, current.start), year.totalDays) + SEGMENT_GAP_DEG + 0.1,
                ),
              )}
              fill="none"
              stroke={lighten(getLiturgicalColorTheme(current.color).hex, 0.35)}
              strokeWidth={RING_WIDTH}
              pointerEvents="none"
            />
          )}

          {placed
            .filter((item) => item.lane !== null)
            .map((item) => (
              <text
                key={item.segment.key}
                aria-hidden="true"
                fontSize={LABEL_FONT_PX}
                letterSpacing="0.12em"
                pointerEvents="none"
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

          {/* Faixa de clique/hover e seletor por teclado (slider). */}
          <circle
            cx={CENTER}
            cy={CENTER}
            r={(HIT_INNER + HIT_OUTER) / 2}
            fill="none"
            stroke="transparent"
            strokeWidth={HIT_OUTER - HIT_INNER}
            className="cursor-pointer focus:outline-none"
            onFocus={(event) => {
              // Só mostra o contorno de foco quando ele veio do teclado (não de um clique).
              let fromKeyboard = true
              try {
                fromKeyboard = event.currentTarget.matches(':focus-visible')
              } catch {
                // navegador sem :focus-visible: mostra sempre
              }
              setSliderFocused(fromKeyboard)
            }}
            onBlur={() => setSliderFocused(false)}
            role="slider"
            tabIndex={0}
            aria-label="Dia no ano litúrgico"
            aria-valuemin={1}
            aria-valuemax={year.totalDays}
            aria-valuenow={dateIndex + 1}
            aria-valuetext={`${LONG_DATE.format(dateObj)}${current ? `, ${current.name}` : ''}`}
            onKeyDown={onSliderKeyDown}
          />

          <g pointerEvents="none">
            {sliderFocused && (
              <circle
                className="stroke-amber-500"
                cx={CENTER}
                cy={CENTER}
                r={OUTER_EDGE + 3}
                fill="none"
                strokeWidth={1.5}
                strokeDasharray="3 4"
              />
            )}

            {todayInYear && !isToday && (
              <circle cx={todayX} cy={todayY} r={4} className="fill-amber-600 dark:fill-amber-400">
                <title>Hoje</title>
              </circle>
            )}

            {hoverIso && hoverIso !== date && (
              <circle cx={hoverX} cy={hoverY} r={7} strokeWidth={2} className="fill-white/40 stroke-white/80" />
            )}

            <line
              x1={arrowTailX}
              y1={arrowTailY}
              x2={arrowHeadX}
              y2={arrowHeadY}
              strokeWidth={2.5}
              strokeLinecap="round"
              markerEnd="url(#anel-seta)"
              className="stroke-amber-700 dark:stroke-amber-400"
            />
            <circle cx={markerX} cy={markerY} r={9} strokeWidth={3.5} className="fill-white stroke-amber-700 dark:fill-neutral-900 dark:stroke-amber-400" />
          </g>

          <defs>
            <marker id="anel-seta" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse">
              <path d="M 0 0 L 10 5 L 0 10 z" className="fill-amber-700 dark:fill-amber-400" />
            </marker>
          </defs>
        </svg>

        {hoverIso && hoverIso !== date && (
          <div
            className="pointer-events-none absolute z-10 -translate-x-1/2 -translate-y-1/2 rounded-full bg-neutral-900 px-2.5 py-1 text-xs font-semibold whitespace-nowrap text-white shadow dark:bg-neutral-100 dark:text-neutral-900"
            style={{ left: `${(tipX / SIZE) * 100}%`, top: `${(tipY / SIZE) * 100}%` }}
          >
            {HOVER_DATE.format(isoToDate(hoverIso))}
            {hoverSegment && <span className="font-normal opacity-70"> · {hoverSegment.shortName}</span>}
          </div>
        )}

        <div className="pointer-events-none absolute inset-0">
          <button type="button" aria-label="Dia anterior" onClick={() => navigate(`/dia/${addDays(date, -1)}`)} className={`${ARROW_CLASS} left-[21%]`}>
            ‹
          </button>
          <button type="button" aria-label="Próximo dia" onClick={() => navigate(`/dia/${addDays(date, 1)}`)} className={`${ARROW_CLASS} right-[21%]`}>
            ›
          </button>

          <div className="absolute inset-x-[30%] inset-y-[25%] flex flex-col items-center justify-center text-center">
            <p className="text-[11px] font-semibold tracking-widest text-neutral-500 uppercase dark:text-neutral-400">
              {WEEKDAY.format(dateObj)} ·{' '}
              {/* Fora de hoje, a distância fica em destaque — para nunca parecer que
               * a página está mostrando o dia de hoje quando não está. */}
              <span className={isToday ? undefined : 'rounded-full bg-amber-100 px-1.5 py-0.5 text-amber-800 dark:bg-amber-500/20 dark:text-amber-300'}>
                {relativeDayLabel(date, today)}
              </span>
            </p>
            <p className="font-serif-reading text-6xl leading-none text-neutral-900 xl:text-7xl dark:text-neutral-50">{dateObj.getUTCDate()}</p>
            <p className="mt-1 font-serif-reading text-sm text-neutral-600 italic xl:text-base dark:text-neutral-400">{MONTH_YEAR.format(dateObj)}</p>
            <span className="my-2 h-px w-10 bg-black/10 dark:bg-white/15" />
            {missal === 'novo' && parsedTitle ? (
              <h1 className={TITLE_CLASS}>{parsedTitle.isPlaceholder ? current?.name : parsedTitle.name}</h1>
            ) : null}
            {missal === '1962' && traditional ? <h1 className={TITLE_CLASS}>{traditional.name}</h1> : null}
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

      {/* Selos do dia, como no Ordo: cor + grau (missal atual) ou cor +
       * classe + camada própria (1962). */}
      {colorTheme && (
        <ul className="mt-2 flex flex-wrap items-center justify-center gap-2" aria-label="Selos do dia">
          <li className={SEAL_CLASS}>
            <span aria-hidden="true" className="h-2.5 w-2.5 rounded-full ring-1 ring-black/10 dark:ring-white/20" style={{ backgroundColor: colorTheme.hex }} />
            <span className="sr-only">Cor litúrgica: </span>
            {colorTheme.label}
          </li>
          {missal === 'novo' && sealGrade && <li className={SEAL_CLASS}>{sealGrade}</li>}
          {missal === '1962' && traditional && <li className={SEAL_CLASS}>{traditional.rankLabel}</li>}
          {missal === '1962' && traditional && traditional.layer !== 'universal' && (
            <li className={`${SEAL_CLASS} border-amber-600/40 text-amber-800 dark:text-amber-300`}>{LAYER_LABEL[traditional.layer]}</li>
          )}
        </ul>
      )}

      <div className="mt-3 flex flex-wrap items-center justify-center gap-2">
        {/* Input nativo de data: seletor de calendário completo de graça,
         * inclusive no celular (onde o PWA roda). `[color-scheme:dark]` faz o
         * popup respeitar o tema escuro. */}
        <input
          type="date"
          value={date}
          onChange={(event) => {
            if (isPlausibleDate(event.target.value)) {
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
            className="rounded-full bg-amber-700 px-4 py-1.5 text-sm font-semibold text-white transition hover:bg-amber-800 dark:bg-amber-500 dark:text-neutral-950 dark:hover:bg-amber-400"
          >
            Voltar para hoje
          </button>
        )}
      </div>
    </header>
  )
}
