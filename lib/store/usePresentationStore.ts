import { create } from 'zustand'
import {
  GeneratePresentationInput,
  PresentationDeck,
  PresentationSlide,
  PresentationThemeId,
  SlideLayoutType,
} from '@/lib/presentation/types'

interface PresentationState {
  deck: PresentationDeck | null
  selectedSlideId: string | null
  isGenerating: boolean
  isRevising: boolean
  isSaving: boolean
  isExporting: boolean
  saveStatus: string
  error: string | null
  generationStage: string | null

  setDeck: (deck: PresentationDeck | null) => void
  selectSlide: (slideId: string) => void
  updateDeckTitle: (title: string) => void
  setTheme: (themeId: PresentationThemeId) => void
  updateSlide: (slideId: string, patch: Partial<PresentationSlide>) => void
  addSlide: (layout?: SlideLayoutType) => void
  duplicateSlide: (slideId: string) => void
  deleteSlide: (slideId: string) => void
  moveSlide: (slideId: string, direction: 'up' | 'down') => void
  generateDeck: (input: GeneratePresentationInput | FormData) => Promise<PresentationDeck | null>
  reviseSlide: (slideId: string, instruction: string) => Promise<void>
  saveDeck: () => Promise<PresentationDeck | null>
  exportDeck: (format: 'pptx' | 'pdf') => Promise<void>
  clearError: () => void
}

export function getPresentationStorageKey(presentationId: string, userId?: string | null): string {
  return `metron-presentation-${userId || 'anon'}-${presentationId}`
}

export function saveLocalBackup(deck: PresentationDeck) {
  if (typeof window === 'undefined') return
  try {
    localStorage.setItem(getPresentationStorageKey(deck.id, deck.userId), JSON.stringify(deck))
  } catch {
    // ignore storage quota errors
  }
}

export function loadLocalBackup(
  presentationId: string,
  currentUserId?: string | null
): PresentationDeck | null {
  if (typeof window === 'undefined') return null
  try {
    const raw =
      localStorage.getItem(getPresentationStorageKey(presentationId, currentUserId)) ||
      (!currentUserId ? localStorage.getItem(`metron-presentation-${presentationId}`) : null)
    if (!raw) return null
    const parsed = JSON.parse(raw) as PresentationDeck
    // Enforce user isolation: never load another user's cached deck
    if (parsed.userId && parsed.userId !== currentUserId) {
      return null
    }
    return parsed
  } catch {
    return null
  }
}

export const usePresentationStore = create<PresentationState>((set, get) => ({
  deck: null,
  selectedSlideId: null,
  isGenerating: false,
  isRevising: false,
  isSaving: false,
  isExporting: false,
  saveStatus: 'Saved',
  error: null,
  generationStage: null,

  setDeck: (deck) => {
    set({
      deck,
      selectedSlideId: deck?.slides?.[0]?.id ?? null,
      saveStatus: 'Saved',
      error: null,
    })
  },

  selectSlide: (slideId) => set({ selectedSlideId: slideId }),

  updateDeckTitle: (title) =>
    set((state) => {
      if (!state.deck) return state
      const updated = { ...state.deck, title, updatedAt: new Date().toISOString() }
      saveLocalBackup(updated)
      return { deck: updated, saveStatus: 'Unsaved changes' }
    }),

  setTheme: (themeId) =>
    set((state) => {
      if (!state.deck) return state
      const updated = { ...state.deck, themeId, updatedAt: new Date().toISOString() }
      saveLocalBackup(updated)
      return { deck: updated, saveStatus: 'Unsaved changes' }
    }),

  updateSlide: (slideId, patch) =>
    set((state) => {
      if (!state.deck) return state
      const slides = state.deck.slides.map((s) => (s.id === slideId ? { ...s, ...patch } : s))
      const updated = { ...state.deck, slides, updatedAt: new Date().toISOString() }
      saveLocalBackup(updated)
      return { deck: updated, saveStatus: 'Unsaved changes' }
    }),

  addSlide: (layout = 'executive_summary') =>
    set((state) => {
      if (!state.deck) return state
      const newSlide: PresentationSlide = {
        id: `slide-${Date.now()}`,
        order: state.deck.slides.length,
        layout,
        title: 'New Slide',
        subtitle: 'Add a concise subtitle',
        bullets: ['Key point one', 'Key point two', 'Key point three'],
        speakerNotes: '',
      }
      const slides = [...state.deck.slides, newSlide].map((s, idx) => ({ ...s, order: idx }))
      const updated = { ...state.deck, slides, updatedAt: new Date().toISOString() }
      saveLocalBackup(updated)
      return {
        deck: updated,
        selectedSlideId: newSlide.id,
        saveStatus: 'Unsaved changes',
      }
    }),

  duplicateSlide: (slideId) =>
    set((state) => {
      if (!state.deck) return state
      const sourceIdx = state.deck.slides.findIndex((s) => s.id === slideId)
      if (sourceIdx < 0) return state
      const source = state.deck.slides[sourceIdx]
      const clone: PresentationSlide = {
        ...source,
        id: `slide-${Date.now()}`,
        order: sourceIdx + 1,
        title: source.title ? `${source.title} (Copy)` : 'Copy',
        bullets: source.bullets ? [...source.bullets] : undefined,
        rightColumnBullets: source.rightColumnBullets ? [...source.rightColumnBullets] : undefined,
        metrics: source.metrics ? source.metrics.map((m) => ({ ...m })) : undefined,
        table: source.table
          ? { ...source.table, headers: [...source.table.headers], rows: source.table.rows.map((r) => [...r]) }
          : undefined,
        chart: source.chart
          ? {
              ...source.chart,
              categories: [...source.chart.categories],
              series: source.chart.series.map((sr) => ({ ...sr, data: [...sr.data] })),
            }
          : undefined,
      }
      const slides = [...state.deck.slides]
      slides.splice(sourceIdx + 1, 0, clone)
      const reordered = slides.map((s, idx) => ({ ...s, order: idx }))
      const updated = { ...state.deck, slides: reordered, updatedAt: new Date().toISOString() }
      saveLocalBackup(updated)
      return {
        deck: updated,
        selectedSlideId: clone.id,
        saveStatus: 'Unsaved changes',
      }
    }),

  deleteSlide: (slideId) =>
    set((state) => {
      if (!state.deck || state.deck.slides.length <= 1) return state
      const remaining = state.deck.slides
        .filter((s) => s.id !== slideId)
        .map((s, idx) => ({ ...s, order: idx }))
      const nextSelected =
        state.selectedSlideId === slideId ? remaining[0]?.id ?? null : state.selectedSlideId
      const updated = { ...state.deck, slides: remaining, updatedAt: new Date().toISOString() }
      saveLocalBackup(updated)
      return {
        deck: updated,
        selectedSlideId: nextSelected,
        saveStatus: 'Unsaved changes',
      }
    }),

  moveSlide: (slideId, direction) =>
    set((state) => {
      if (!state.deck) return state
      const idx = state.deck.slides.findIndex((s) => s.id === slideId)
      if (idx < 0) return state
      const targetIdx = direction === 'up' ? idx - 1 : idx + 1
      if (targetIdx < 0 || targetIdx >= state.deck.slides.length) return state

      const copy = [...state.deck.slides]
      const [moved] = copy.splice(idx, 1)
      copy.splice(targetIdx, 0, moved)
      const reordered = copy.map((s, i) => ({ ...s, order: i }))
      const updated = { ...state.deck, slides: reordered, updatedAt: new Date().toISOString() }
      saveLocalBackup(updated)
      return { deck: updated, saveStatus: 'Unsaved changes' }
    }),

  generateDeck: async (input) => {
    set({
      isGenerating: true,
      error: null,
      generationStage: 'Analyzing dataset & planning presentation narrative...',
    })
    try {
      const isFormData = typeof FormData !== 'undefined' && input instanceof FormData
      const res = await fetch('/api/presentations/generate', {
        method: 'POST',
        ...(isFormData
          ? { body: input }
          : {
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify(input),
            }),
      })
      const json = await res.json()
      if (!res.ok || json.error) {
        throw new Error(json.error || 'Presentation generation failed')
      }

      const generated = json.presentation as PresentationDeck
      saveLocalBackup(generated)
      set({
        deck: generated,
        selectedSlideId: generated.slides?.[0]?.id ?? null,
        isGenerating: false,
        generationStage: null,
        saveStatus: json.persisted ? 'Saved to Cloud' : 'Saved Locally',
      })
      return generated
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Presentation generation failed'
      set({ isGenerating: false, generationStage: null, error: message })
      return null
    }
  },

  reviseSlide: async (slideId, instruction) => {
    const currentDeck = get().deck
    if (!currentDeck || !instruction.trim()) return

    set({ isRevising: true, error: null })
    try {
      const res = await fetch('/api/presentations/revise', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          deck: currentDeck,
          slideId,
          instruction: instruction.trim(),
        }),
      })
      const json = await res.json()
      if (!res.ok || json.error) {
        throw new Error(json.error || 'Slide revision failed')
      }
      const updatedDeck = json.presentation as PresentationDeck
      saveLocalBackup(updatedDeck)
      set({
        deck: updatedDeck,
        isRevising: false,
        saveStatus: 'Unsaved changes',
      })
    } catch (err: unknown) {
      set({
        isRevising: false,
        error: err instanceof Error ? err.message : 'Failed to revise slide',
      })
    }
  },

  saveDeck: async () => {
    const currentDeck = get().deck
    if (!currentDeck) return null

    set({ isSaving: true, error: null, saveStatus: 'Saving...' })
    saveLocalBackup(currentDeck)

    try {
      const res = await fetch('/api/presentations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(currentDeck),
      })
      const json = await res.json()
      if (!res.ok || json.error) {
        throw new Error(json.error || 'Could not save presentation to Supabase')
      }
      const saved = json.presentation as PresentationDeck
      saveLocalBackup(saved)
      set({
        deck: saved,
        isSaving: false,
        saveStatus: 'Saved to Cloud',
      })
      return saved
    } catch (err: unknown) {
      set({
        isSaving: false,
        saveStatus: 'Saved Locally',
        error: err instanceof Error ? err.message : 'Cloud save failed; preserved locally.',
      })
      return currentDeck
    }
  },

  exportDeck: async (format) => {
    const currentDeck = get().deck
    if (!currentDeck) return

    set({ isExporting: true, error: null })
    try {
      const res = await fetch('/api/presentations/export', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ deck: currentDeck, format }),
      })

      if (!res.ok) {
        const errJson = await res.json().catch(() => ({}))
        throw new Error(errJson.error || `Failed to export ${format.toUpperCase()}`)
      }

      const blob = await res.blob()
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      const safeName =
        currentDeck.title
          .replace(/[^a-z0-9\-_\s]/gi, '')
          .trim()
          .replace(/\s+/g, '_') || 'Metron_Presentation'
      a.href = url
      a.download = `${safeName}.${format}`
      document.body.appendChild(a)
      a.click()
      a.remove()
      URL.revokeObjectURL(url)
      set({ isExporting: false })
    } catch (err: unknown) {
      set({
        isExporting: false,
        error: err instanceof Error ? err.message : 'Export failed',
      })
    }
  },

  clearError: () => set({ error: null }),
}))
