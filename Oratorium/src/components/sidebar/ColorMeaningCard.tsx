import { Card } from '../Card'
import { getLiturgicalColorTheme } from '../../lib/liturgicalColor'
import type { LiturgicalColor } from '../../api/types'
import type { Missal } from '../../lib/liturgicalYear'

const COLOR_MEANINGS: Record<LiturgicalColor, string> = {
  Verde: 'Tempo Comum — o "dia a dia" da vida cristã, fora dos grandes ciclos do ano litúrgico.',
  Roxo: 'Advento e Quaresma — tempos de preparação, penitência e conversão.',
  Branco: 'Festas do Senhor, de Nossa Senhora e dos santos não-mártires; usado também na Páscoa e no Natal.',
  Vermelho: 'Paixão do Senhor, festas de mártires, e Pentecostes/Espírito Santo.',
  Rosa: 'Domingo Gaudete (3º do Advento) e Laetare (4º da Quaresma) — alegria antecipada em meio à preparação.',
  Preto: 'Missas de defuntos — uso hoje opcional e raro.',
}

/** No Missal de 1962 alguns usos mudam (Septuagésima, Tempo depois da
 * Epifania/de Pentecostes, Sexta-feira Santa). */
const COLOR_MEANINGS_1962: Record<LiturgicalColor, string> = {
  Verde: 'Tempo depois da Epifania e depois de Pentecostes — o crescimento da vida cristã.',
  Roxo: 'Advento, Septuagésima e Quaresma, Têmporas e vigílias — penitência e preparação.',
  Branco: 'Festas do Senhor, de Nossa Senhora, dos anjos e dos santos não-mártires; Natal e Páscoa.',
  Vermelho: 'Pentecostes, festas da Paixão e da Santa Cruz, dos Apóstolos e dos mártires.',
  Rosa: 'Domingo Gaudete (3º do Advento) e Laetare (4º da Quaresma).',
  Preto: 'Sexta-feira Santa e Missas de defuntos.',
}

export function ColorMeaningCard({ color, missal = 'novo' }: { color: LiturgicalColor; missal?: Missal }) {
  const theme = getLiturgicalColorTheme(color)

  return (
    <Card eyebrow="Significado da cor">
      <div className="mt-1 flex items-center gap-2">
        <span className="h-3 w-3 rounded-full" style={{ backgroundColor: theme.hex }} />
        <h3 className="font-serif-reading text-lg text-neutral-900 dark:text-neutral-50">{theme.label}</h3>
      </div>
      <p className="mt-2 text-sm leading-relaxed text-neutral-600 dark:text-neutral-400">{(missal === '1962' ? COLOR_MEANINGS_1962 : COLOR_MEANINGS)[color]}</p>
    </Card>
  )
}
