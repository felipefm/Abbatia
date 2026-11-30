import { useParams } from 'react-router-dom'
import { useDevotional } from '../hooks/useDevotional'
import { useMissal } from '../hooks/useMissal'
import { useTraditionalDay } from '../hooks/useTraditional'
import { TraditionalMass } from '../components/TraditionalMass'
import { MartyrologyCard } from '../components/MartyrologyCard'
import { OfficeLinksCard } from '../components/OfficeLinksCard'
import { TwoMissalsCard } from '../components/sidebar/TwoMissalsCard'
import { LiturgicalRing } from '../components/LiturgicalRing'
import { UpcomingDays } from '../components/UpcomingDays'
import { CurrentMass } from '../components/CurrentMass'
import { currentMassParts } from '../lib/massParts'
import { LoadingState, ErrorState } from '../components/StatusStates'
import { TableOfContents, type TableOfContentsItem } from '../components/TableOfContents'
import { MonthCalendar } from '../components/MonthCalendar'
import { ColorMeaningCard } from '../components/sidebar/ColorMeaningCard'
import { PullQuoteCard } from '../components/sidebar/PullQuoteCard'
import { HomilySourceCard } from '../components/sidebar/HomilySourceCard'
import { RosaryMysteryCard } from '../components/sidebar/RosaryMysteryCard'
import { SeasonCountdownCard } from '../components/sidebar/SeasonCountdownCard'
import { OtherSaintsCard } from '../components/sidebar/OtherSaintsCard'
import { DiaryCard } from '../components/sidebar/DiaryCard'
import { isValidIsoDate, todayISO } from '../lib/date'
import { findSegment, getLiturgicalYear } from '../lib/liturgicalYear'

/** Página do devocional de um dia — usada tanto por "/hoje" (`date` de
 * rota indefinido, pede a data atual à API) quanto por "/dia/:date".
 *
 * LAYOUT DE 3 COLUNAS (mobile-first): abaixo de `lg:` é uma coluna só,
 * exatamente como antes (o `order-*` garante que o conteúdo principal vem
 * primeiro na tela, sidebars depois) — a partir de `lg:` vira grid de 3
 * colunas com as duas sidebars fixas (`sticky`) ao rolar.
 *
 * DOIS MISSAIS: o seletor do anel (useMissal, lembrado e aceito na URL como
 * `?rito=1962`) troca o conteúdo do dia. Os dois missais têm o mesmo
 * desenho (components/mass/MassLayout): no atual, CurrentMass — leituras,
 * homilia do Papa e santo do dia; no de 1962, TraditionalMass — o próprio da
 * Missa em português com o latim ao lado. O dia de 1962 é buscado sempre — é leve e alimenta o
 * card "Os dois missais hoje" nos dois modos. */
export function DevotionalPage() {
  const { date } = useParams<{ date?: string }>()
  const { data, loading, slow, error, retry } = useDevotional(date)
  const [missal, chooseMissal] = useMissal()

  const displayDate = data?.date ?? (date && isValidIsoDate(date) ? date : todayISO())
  const traditional = useTraditionalDay(displayDate)
  const traditionalDay = traditional.data && traditional.data.date === displayDate && !traditional.loading ? traditional.data : null
  const devotionalReady = data && !loading && !error ? data : null
  const is1962 = missal === '1962'

  const tocItems: TableOfContentsItem[] = is1962
    ? traditionalDay
      ? [
          { id: 'missa-1962', label: 'Missa de 1962' },
          ...traditionalDay.sections.map((section) => ({ id: `missa-${section.id}`, label: section.label })),
          { id: 'oficio', label: 'Ofício do dia' },
          { id: 'martirologio', label: 'Martirológio' },
        ]
      : []
    : devotionalReady
      ? [{ id: 'missa-atual', label: 'Missa do dia' }, ...currentMassParts(devotionalReady)]
      : []
  const traditionalColor = traditionalDay?.celebration.colors[0]

  return (
    <div className="mx-auto max-w-[1440px] px-4 py-6 lg:grid lg:grid-cols-[240px_minmax(0,1fr)_300px] lg:items-start lg:gap-6 xl:grid-cols-[260px_minmax(0,1fr)_320px] xl:gap-8 xl:px-6">
      <aside className="order-2 flex flex-col gap-4 lg:sticky lg:top-6 lg:order-1 lg:self-start">
        <TableOfContents items={tocItems} />
        {(data || traditionalDay) && <MonthCalendar currentDate={displayDate} missal={missal} />}
      </aside>

      <main className="order-1 flex flex-col gap-4 lg:order-2">
        {/* Cabeçalho do dia + navegação de datas (substituiu o antigo
         * LiturgicalHeader e o DateNav). O anel é calculado localmente (sem
         * API): aparece mesmo enquanto o devocional carrega ou se a API
         * falhar; título e cor do dia entram quando chegam. */}
        <LiturgicalRing
          date={displayDate}
          liturgicalTitle={data && !loading && !error ? data.liturgicalTitle : undefined}
          liturgicalColor={data && !loading && !error ? data.liturgicalColor : undefined}
          traditional={traditionalDay?.celebration}
        />

        <UpcomingDays date={displayDate} missal={missal} />

        {is1962 ? (
          <>
            {traditional.loading && <LoadingState slow={false} />}
            {traditional.error && !traditional.loading && <ErrorState error={traditional.error} onRetry={traditional.retry} />}
            {traditionalDay && <TraditionalMass key={traditionalDay.date} day={traditionalDay} />}
            <OfficeLinksCard date={displayDate} />
            <MartyrologyCard date={displayDate} />
          </>
        ) : (
          <>
            {loading && <LoadingState slow={slow} />}
            {error && !loading && <ErrorState error={error} onRetry={retry} />}
          </>
        )}

        {!is1962 && data && !loading && !error && (
          <CurrentMass devotional={data} seasonName={findSegment(getLiturgicalYear(data.date, 'novo'), data.date)?.name} />
        )}
      </main>

      {!is1962 && devotionalReady && (
        <aside className="order-3 flex flex-col gap-4 lg:sticky lg:top-6 lg:self-start">
          <ColorMeaningCard color={devotionalReady.liturgicalColor} />
          <TwoMissalsCard devotional={devotionalReady} traditional={traditionalDay} missal={missal} onChooseMissal={chooseMissal} />
          <PullQuoteCard readings={devotionalReady.readings} homily={devotionalReady.homily} />
          {devotionalReady.homily && <HomilySourceCard homily={devotionalReady.homily} />}
          <RosaryMysteryCard date={displayDate} />
          <SeasonCountdownCard date={displayDate} />
          <OtherSaintsCard saints={devotionalReady.otherSaints} />
          <DiaryCard date={displayDate} />
        </aside>
      )}

      {/* No missal de 1962, a coluna da direita não depende do devocional do
       * missal atual (santo, homilia e citações são dele). */}
      {is1962 && (traditionalDay || devotionalReady) && (
        <aside className="order-3 flex flex-col gap-4 lg:sticky lg:top-6 lg:self-start">
          {traditionalColor && <ColorMeaningCard color={traditionalColor} missal="1962" />}
          <TwoMissalsCard devotional={devotionalReady} traditional={traditionalDay} missal={missal} onChooseMissal={chooseMissal} />
          <RosaryMysteryCard date={displayDate} />
          <SeasonCountdownCard date={displayDate} />
          <DiaryCard date={displayDate} />
        </aside>
      )}
    </div>
  )
}
