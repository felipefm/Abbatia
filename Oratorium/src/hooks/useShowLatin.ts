import { useCallback, useState } from 'react'

/** Mostrar o latim ao lado do português nas Missas de 1962 — escolha lembrada. */
const LATIN_STORAGE_KEY = 'oratorium:missa-latim'

function read(): boolean {
  try {
    return window.localStorage.getItem(LATIN_STORAGE_KEY) !== 'nao'
  } catch {
    return true
  }
}

export function useShowLatin(): [boolean, () => void] {
  const [showLatin, setShowLatin] = useState(read)
  const toggle = useCallback(() => {
    setShowLatin((value) => {
      try {
        window.localStorage.setItem(LATIN_STORAGE_KEY, value ? 'nao' : 'sim')
      } catch {
        // sem armazenamento: só não lembra
      }
      return !value
    })
  }, [])
  return [showLatin, toggle]
}
