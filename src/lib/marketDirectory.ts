import { useEffect, useState } from 'react'
import path from '@/data/market-directory.json?url'
import { api } from './api'

type File = { from: number; to: number; rows: [number, string, number, number, number | null][] }
export type ItemIdentity = {
  id: number
  name: string
  localName?: string
  mainCategory: number
  subCategory: number
  grade?: number
}
type Directory = { from: number; to: number; items: ItemIdentity[] }

let cached: Promise<Directory> | undefined
// Only names, identifiers and classification are included in this asset.
// Keep this type separate from market listings so prices cannot default to 0.
export function loadDirectory() {
  cached ??= api<File>(path)
    .then(({ from, to, rows }) => ({
      from,
      to,
      items: rows.map(([id, name, mainCategory, subCategory, grade]) => ({
        id,
        name,
        mainCategory,
        subCategory,
        grade: grade ?? undefined,
      })),
    }))
    .catch((error) => {
      cached = undefined
      throw error
    })
  return cached
}

const noItems: ItemIdentity[] = []
export function useItemDirectory(enabled = true) {
  const [data, setData] = useState<Directory>()
  const [failed, fail] = useState(false)
  const [revision, retry] = useState(0)
  useEffect(() => {
    if (!enabled) return
    let active = true
    fail(false)
    loadDirectory()
      .then((d) => {
        if (active) setData(d)
      })
      .catch(() => {
        if (active) fail(true)
      })
    return () => {
      active = false
    }
  }, [enabled, revision])
  return {
    data: enabled ? data : undefined,
    items: enabled && data ? data.items : noItems,
    failed: enabled && failed,
    loading: enabled && !data && !failed,
    reload: () => retry((v) => v + 1),
  }
}
