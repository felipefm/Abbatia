export interface TableOfContentsItem {
  /** Âncora na página, sem o "#". */
  id: string
  label: string
}

interface TableOfContentsProps {
  items: TableOfContentsItem[]
}

const LINK_CLASS = 'text-amber-700 underline decoration-dotted underline-offset-4 dark:text-amber-400'

/** Sumário da página (barra lateral esquerda). Os itens dependem do missal:
 * Santo/Leituras/Homilia no atual, as partes da Missa no de 1962. */
export function TableOfContents({ items }: TableOfContentsProps) {
  if (items.length === 0) return null

  return (
    <nav
      aria-label="Sumário"
      className="rounded-2xl border border-black/5 bg-white p-4 text-sm shadow-sm dark:border-white/10 dark:bg-neutral-900"
    >
      <ul className="space-y-1.5">
        {items.map((item) => (
          <li key={item.id}>
            <a href={`#${item.id}`} className={LINK_CLASS}>
              {item.label}
            </a>
          </li>
        ))}
      </ul>
    </nav>
  )
}
