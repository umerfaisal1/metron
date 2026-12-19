'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { loadLocalBackup, usePresentationStore } from '@/lib/store/usePresentationStore'
import { listThemes } from '@/lib/presentation/themes'
import { PresentationDeck, PresentationThemeId } from '@/lib/presentation/types'
import SlideRenderer from './SlideRenderer'
import SlideEditorPanel from './SlideEditorPanel'

interface PresentationStudioProps {
  presentationId: string
  initialDeck?: PresentationDeck | null
  currentUserId?: string | null
}

export default function PresentationStudio({
  presentationId,
  initialDeck = null,
  currentUserId = null,
}: PresentationStudioProps) {
  const {
    deck,
    selectedSlideId,
    isGenerating,
    isRevising,
    isSaving,
    isExporting,
    saveStatus,
    error,
    setDeck,
    selectSlide,
    updateDeckTitle,
    setTheme,
    updateSlide,
    addSlide,
    deleteSlide,
    moveSlide,
    generateDeck,
    reviseSlide,
    saveDeck,
    exportDeck,
    clearError,
  } = usePresentationStore()

  const [zoomScale, setZoomScale] = useState<'fit' | 'compact'>('fit')
  const [showNotes, setShowNotes] = useState(true)
  const themes = listThemes()

  useEffect(() => {
    if (initialDeck) {
      setDeck(initialDeck)
      return
    }
    const localDeck = loadLocalBackup(presentationId, currentUserId)
    if (localDeck) {
      setDeck(localDeck)
    }
  }, [presentationId, initialDeck, currentUserId, setDeck])

  if (!deck) {
    return (
      <div className="min-h-screen bg-[#F8FAF8] flex flex-col items-center justify-center p-6 text-center">
        <div className="max-w-md bg-white rounded-2xl border border-[#E2E8E4] p-8 shadow-sm">
          <h1 className="text-lg font-bold text-zinc-900">Presentation Not Found</h1>
          <p className="text-xs text-zinc-500 mt-2">
            This presentation could not be loaded from your workspace or local storage.
          </p>
          <Link
            href="/presentations"
            className="mt-5 inline-flex items-center px-4 py-2 rounded-xl bg-[#0D361C] text-white text-xs font-semibold hover:bg-[#144D28] transition-colors"
          >
            ← Back to Presentation Studio
          </Link>
        </div>
      </div>
    )
  }

  const currentIdx = Math.max(
    0,
    deck.slides.findIndex((s) => s.id === selectedSlideId)
  )
  const activeSlide = deck.slides[currentIdx] || deck.slides[0]

  const handlePrev = () => {
    if (currentIdx > 0) selectSlide(deck.slides[currentIdx - 1].id)
  }

  const handleNext = () => {
    if (currentIdx < deck.slides.length - 1) selectSlide(deck.slides[currentIdx + 1].id)
  }

  const handleRegenerateDeck = async () => {
    if (isGenerating) return
    const existingChartSpecs = deck.slides
      .map((s) => s.chart)
      .filter((c): c is NonNullable<typeof c> => Boolean(c))

    await generateDeck({
      prompt:
        deck.config.topic ||
        `Regenerate an executive presentation titled "${deck.title}"`,
      title: deck.title,
      spreadsheetId: deck.spreadsheetId || undefined,
      sourceSummary: deck.sourceSummary || undefined,
      existingChartSpecs: existingChartSpecs.length > 0 ? existingChartSpecs : undefined,
      preserveDeckId: deck.id,
      themeId: deck.themeId,
      config: deck.config,
      saveToDb: false,
    })
  }

  return (
    <div className="h-screen flex flex-col bg-[#F4F7F4] overflow-hidden">
      {/* Top Toolbar */}
      <header className="h-14 bg-white border-b border-[#E5EAE7] px-4 flex items-center justify-between gap-3 flex-shrink-0">
        <div className="flex items-center gap-3 min-w-0">
          <Link
            href="/presentations"
            className="px-2.5 py-1.5 rounded-lg text-xs font-semibold text-zinc-600 hover:text-zinc-950 hover:bg-zinc-100 transition-colors flex-shrink-0"
          >
            ← Studio
          </Link>
          <div className="h-4 w-px bg-zinc-200" />
          <input
            type="text"
            value={deck.title}
            onChange={(e) => updateDeckTitle(e.target.value)}
            className="text-sm font-bold text-zinc-900 bg-transparent hover:bg-zinc-50 focus:bg-white px-2 py-1 rounded-lg border border-transparent focus:border-[#107C41] focus:outline-none truncate max-w-xs sm:max-w-md"
          />
          <span className="hidden md:inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-[10px] font-medium text-emerald-800 flex-shrink-0">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
            {saveStatus}
          </span>
        </div>

        <div className="flex items-center gap-2 flex-shrink-0">
          {/* Theme Picker */}
          <select
            value={deck.themeId}
            onChange={(e) => setTheme(e.target.value as PresentationThemeId)}
            aria-label="Presentation Theme"
            className="px-2.5 py-1.5 rounded-lg border border-zinc-200 bg-white text-xs font-medium text-zinc-700 focus:outline-none focus:ring-1 focus:ring-[#107C41] cursor-pointer"
          >
            {themes.map((t) => (
              <option key={t.id} value={t.id}>
                Theme: {t.name}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={handleRegenerateDeck}
            disabled={isGenerating}
            className="hidden sm:inline-flex items-center px-3 py-1.5 rounded-lg border border-zinc-200 bg-white hover:bg-zinc-50 text-xs font-semibold text-zinc-700 disabled:opacity-50 cursor-pointer transition-colors"
          >
            {isGenerating ? 'Regenerating...' : 'Regenerate'}
          </button>

          <button
            type="button"
            onClick={() => saveDeck()}
            disabled={isSaving}
            className="px-3 py-1.5 rounded-lg border border-[#DCE5DF] bg-[#EAF5EE] hover:bg-[#D8EFE0] text-[#0D361C] text-xs font-semibold disabled:opacity-50 cursor-pointer transition-colors"
          >
            {isSaving ? 'Saving...' : 'Save'}
          </button>

          <button
            type="button"
            onClick={() => exportDeck('pptx')}
            disabled={isExporting}
            className="px-3 py-1.5 rounded-lg bg-[#0D361C] hover:bg-[#144D28] text-white text-xs font-semibold disabled:opacity-50 cursor-pointer transition-colors shadow-2xs"
          >
            {isExporting ? 'Exporting...' : 'Export PPTX'}
          </button>

          <button
            type="button"
            onClick={() => exportDeck('pdf')}
            disabled={isExporting}
            className="px-3 py-1.5 rounded-lg border border-zinc-200 bg-white hover:bg-zinc-50 text-zinc-800 text-xs font-semibold disabled:opacity-50 cursor-pointer transition-colors"
          >
            PDF
          </button>
        </div>
      </header>

      {/* Error Banner */}
      {error && (
        <div className="bg-red-50 border-b border-red-200 px-4 py-2 flex items-center justify-between text-xs text-red-700">
          <span>{error}</span>
          <button type="button" onClick={clearError} className="font-bold hover:underline cursor-pointer">
            Dismiss
          </button>
        </div>
      )}

      {/* Main 3-Pane Studio */}
      <div className="flex-1 flex min-h-0 overflow-hidden">
        {/* Left: Slide Filmstrip */}
        <aside className="w-52 bg-white border-r border-[#E5EAE7] flex flex-col flex-shrink-0">
          <div className="p-3 border-b border-[#EAEFEA] flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-zinc-500">
              Slides ({deck.slides.length})
            </span>
            <button
              type="button"
              onClick={() => addSlide()}
              className="text-[11px] font-semibold text-[#107C41] hover:underline cursor-pointer"
            >
              + Add
            </button>
          </div>

          <div className="flex-1 overflow-y-auto p-2.5 space-y-2.5">
            {deck.slides.map((s, idx) => {
              const isSelected = s.id === activeSlide?.id
              return (
                <div
                  key={s.id}
                  onClick={() => selectSlide(s.id)}
                  className={`group rounded-xl p-1.5 border transition-all cursor-pointer ${
                    isSelected
                      ? 'border-[#107C41] bg-[#EAF5EE]/60 ring-1 ring-[#107C41]'
                      : 'border-transparent hover:border-zinc-200 hover:bg-zinc-50'
                  }`}
                >
                  <SlideRenderer
                    slide={s}
                    themeId={deck.themeId}
                    slideIndex={idx}
                    totalSlides={deck.slides.length}
                    deckTitle={deck.title}
                    compact
                  />
                  <div className="mt-1.5 flex items-center justify-between px-1">
                    <span className="text-[10px] font-semibold text-zinc-500">#{idx + 1}</span>
                    <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation()
                          moveSlide(s.id, 'up')
                        }}
                        disabled={idx === 0}
                        className="px-1 text-[10px] text-zinc-500 hover:text-zinc-900 disabled:opacity-30 cursor-pointer"
                        title="Move up"
                      >
                        ↑
                      </button>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation()
                          moveSlide(s.id, 'down')
                        }}
                        disabled={idx === deck.slides.length - 1}
                        className="px-1 text-[10px] text-zinc-500 hover:text-zinc-900 disabled:opacity-30 cursor-pointer"
                        title="Move down"
                      >
                        ↓
                      </button>
                      {deck.slides.length > 1 && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation()
                            deleteSlide(s.id)
                          }}
                          className="px-1 text-[10px] text-zinc-400 hover:text-red-600 cursor-pointer"
                          title="Delete slide"
                        >
                          ×
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              )
            })}
          </div>
        </aside>

        {/* Center: Stage & Navigation */}
        <main className="flex-1 flex flex-col min-w-0 overflow-hidden">
          <div className="flex-1 overflow-y-auto p-6 sm:p-8 flex flex-col items-center justify-center">
            <div className={zoomScale === 'fit' ? 'w-full max-w-5xl' : 'w-full max-w-3xl'}>
              {activeSlide && (
                <SlideRenderer
                  slide={activeSlide}
                  themeId={deck.themeId}
                  slideIndex={currentIdx}
                  totalSlides={deck.slides.length}
                  deckTitle={deck.title}
                />
              )}
            </div>
          </div>

          {/* Bottom Stage Controls & Speaker Notes */}
          <div className="bg-white border-t border-[#E5EAE7] px-6 py-2.5 flex-shrink-0">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handlePrev}
                  disabled={currentIdx === 0}
                  className="px-2.5 py-1 rounded-lg border border-zinc-200 text-xs font-semibold text-zinc-700 hover:bg-zinc-50 disabled:opacity-40 cursor-pointer"
                >
                  ← Prev
                </button>
                <span className="text-xs font-medium text-zinc-600">
                  Slide {currentIdx + 1} of {deck.slides.length}
                </span>
                <button
                  type="button"
                  onClick={handleNext}
                  disabled={currentIdx >= deck.slides.length - 1}
                  className="px-2.5 py-1 rounded-lg border border-zinc-200 text-xs font-semibold text-zinc-700 hover:bg-zinc-50 disabled:opacity-40 cursor-pointer"
                >
                  Next →
                </button>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setZoomScale((z) => (z === 'fit' ? 'compact' : 'fit'))}
                  className="px-2.5 py-1 rounded-lg text-xs font-medium text-zinc-600 hover:bg-zinc-100 cursor-pointer"
                >
                  {zoomScale === 'fit' ? 'Compact View' : 'Fit Stage'}
                </button>
                <button
                  type="button"
                  onClick={() => setShowNotes((v) => !v)}
                  className="px-2.5 py-1 rounded-lg text-xs font-medium text-zinc-600 hover:bg-zinc-100 cursor-pointer"
                >
                  {showNotes ? 'Hide Notes' : 'Show Notes'}
                </button>
              </div>
            </div>

            {showNotes && activeSlide?.speakerNotes && (
              <div className="mt-2 pt-2 border-t border-zinc-100 text-xs text-zinc-600">
                <span className="font-semibold text-zinc-800 mr-1.5">Speaker Notes:</span>
                {activeSlide.speakerNotes}
              </div>
            )}
          </div>
        </main>

        {/* Right: Slide Editor & AI Revision */}
        <aside className="w-80 flex-shrink-0 hidden lg:block">
          {activeSlide && (
            <SlideEditorPanel
              slide={activeSlide}
              isRevising={isRevising}
              onUpdate={(patch) => updateSlide(activeSlide.id, patch)}
              onReviseWithAI={(instruction) => reviseSlide(activeSlide.id, instruction)}
            />
          )}
        </aside>
      </div>
    </div>
  )
}
