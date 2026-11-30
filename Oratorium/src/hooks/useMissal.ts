import { useCallback, useEffect, useSyncExternalStore } from 'react'
import { useSearchParams } from 'react-router-dom'
import type { Missal } from '../lib/liturgicalYear'

/** Qual missal a página mostra: o atual ou o de 1962.
 *
 * A escolha fica no localStorage (vale para a próxima visita e para qualquer
 * dia que se abra) e pode vir na URL (`?rito=1962` ou `?rito=novo`), para um
 * link abrir direto no missal certo — o da URL vence e passa a ser o lembrado.
 * Todos os componentes que chamam o hook ficam em sincronia (anel, próximos
 * dias, calendário, conteúdo do dia), inclusive entre abas. */

export const MISSAL_STORAGE_KEY = 'oratorium:anel-missal'

const listeners = new Set<() => void>()

function readStored(): Missal {
  try {
    return window.localStorage.getItem(MISSAL_STORAGE_KEY) === '1962' ? '1962' : 'novo'
  } catch {
    return 'novo'
  }
}

function writeStored(value: Missal) {
  try {
    window.localStorage.setItem(MISSAL_STORAGE_KEY, value)
  } catch {
    // armazenamento indisponível (modo privado etc.): só não lembra a escolha
  }
  listeners.forEach((listener) => listener())
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  const onStorage = (event: StorageEvent) => {
    if (event.key === MISSAL_STORAGE_KEY) listener()
  }
  window.addEventListener('storage', onStorage)
  return () => {
    listeners.delete(listener)
    window.removeEventListener('storage', onStorage)
  }
}

function parseRito(value: string | null): Missal | null {
  if (value === '1962') return '1962'
  if (value === 'novo') return 'novo'
  return null
}

export function useMissal(): [Missal, (value: Missal) => void] {
  const [params, setParams] = useSearchParams()
  const stored = useSyncExternalStore(subscribe, readStored, () => 'novo' as Missal)
  const fromUrl = parseRito(params.get('rito'))
  const missal = fromUrl ?? stored

  // Link com ?rito=…: passa a ser a escolha lembrada.
  useEffect(() => {
    if (fromUrl && fromUrl !== stored) writeStored(fromUrl)
  }, [fromUrl, stored])

  const choose = useCallback(
    (value: Missal) => {
      writeStored(value)
      setParams(
        (current) => {
          const next = new URLSearchParams(current)
          if (value === '1962') next.set('rito', '1962')
          else next.delete('rito')
          return next
        },
        { replace: true },
      )
    },
    [setParams],
  )

  return [missal, choose]
}
