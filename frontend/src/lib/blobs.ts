// Uploaded bytes for the demo live in the browser as data URLs. They are the
// only real file content the mock adapter has, so the viewer and the grid
// thumbnails both read from here.

import { useSyncExternalStore } from 'react'

const STORAGE_KEY = 'nimbus.uploaded.blobs'

let cache: Map<string, string> | null = null

function load(): Map<string, string> {
  if (cache) return cache
  cache = new Map()
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (raw) {
      const parsed = JSON.parse(raw) as Record<string, string>
      for (const [id, url] of Object.entries(parsed)) {
        if (typeof url === 'string') cache.set(id, url)
      }
    }
  } catch {
    // Corrupt or unavailable storage — the map simply stays empty.
  }
  return cache
}

function persist() {
  if (!cache) return
  try {
    const obj: Record<string, string> = {}
    for (const [id, url] of cache) obj[id] = url
    localStorage.setItem(STORAGE_KEY, JSON.stringify(obj))
  } catch {
    // Quota exceeded: the in-memory cache still serves this session.
  }
}

const listeners = new Set<() => void>()

function notify() {
  listeners.forEach((listener) => listener())
}

function subscribeToBlobs(onStoreChange: () => void) {
  listeners.add(onStoreChange)
  return () => {
    listeners.delete(onStoreChange)
  }
}

/** The data URL for a file uploaded in this browser, if its bytes were kept. */
export function getUploadedBlobUrl(fileId: string): string | null {
  return load().get(fileId) ?? null
}

/**
 * Reactive version of getUploadedBlobUrl: thumbnails and the viewer re-render
 * as soon as an upload's bytes land in the store, instead of waiting for an
 * unrelated re-render (query refetches can be structurally unchanged).
 */
export function useUploadedBlobUrl(fileId: string): string | null {
  return useSyncExternalStore(
    subscribeToBlobs,
    () => load().get(fileId) ?? null,
    () => null,
  )
}

export function registerUploadedBlob(fileId: string, url: string) {
  load().set(fileId, url)
  persist()
  notify()
}

export function removeUploadedBlob(fileId: string) {
  if (load().delete(fileId)) {
    persist()
    notify()
  }
}

export function clearUploadedBlobs() {
  load().clear()
  try {
    localStorage.removeItem(STORAGE_KEY)
  } catch {
    // ignore
  }
  notify()
}
