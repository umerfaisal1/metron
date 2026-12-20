'use client'

import { useEffect, useState, useSyncExternalStore } from 'react'
import Link from 'next/link'
import {
  ArrowLeft,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Copy,
  Download,
  FileText,
  Loader2,
  Maximize2,
  Minimize2,
  MonitorPlay,
  PanelRightClose,
  PanelRightOpen,
  Palette,
  Play,
  Plus,
  Presentation as PresentationIcon,
  RefreshCw,
  Save,
  StickyNote,
  Trash2,
  X,
} from 'lucide-react'
import { loadLocalBackup, usePresentationStore } from '@/lib/store/usePresentationStore'
import { listThemes } from '@/lib/presentation/themes'
import { PresentationDeck, PresentationThemeId, SlideLayoutType } from '@/lib/presentation/types'
import SlideRenderer from './SlideRenderer'
import SlideEditorPanel from './SlideEditorPanel'

interface PresentationStudioProps {
  presentationId: string
  initialDeck?: PresentationDeck | null
  currentUserId?: string | null
}

const ADD_LAYOUTS: Array<{ value: SlideLayoutType; label: string }> = [
  { value: 'executive_summary', label: 'Executive Summary' },
  { value: 'kpi_grid', label: 'KPI Metrics' },
  { value: 'chart_focus', label: 'Chart Focus' },
  { value: 'table', label: 'Data Table' },
  { value: 'two_column', label: 'Two Column' },
  { value: 'comparison', label: 'Comparison' },
  { value: 'recommendations', label: 'Recommendations' },
  { value: 'conclusion', label: 'Conclusion' },
]

const LAYOUT_SHORT: Record<SlideLayoutType, string> = {
  title: 'Title cover',
  executive_summary: 'Summary',
  kpi_grid: 'KPI grid',
  chart_focus: 'Chart focus',
  comparison: 'Comparison',
  table: 'Data table',
  two_column: 'Two column',
  recommendations: 'Actions',
  conclusion: 'Conclusion',
}

const DESKTOP_QUERY = '(min-width: 1024px)'

function subscribeViewport(onChange: () => void) {
  const media = window.matchMedia(DESKTOP_QUERY)
  media.addEventListener('change', onChange)
  return () => media.removeEventListener('change', onChange)
}

function getIsDesktopSnapshot() {
  return window.matchMedia(DESKTOP_QUERY).matches
}

function getIsDesktopServerSnapshot() {
  return true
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
    duplicateSlide,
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
  const [showInspector, setShowInspector] = useState(true)
  const [mobileInspectorOpen, setMobileInspectorOpen] = useState(false)
  const isDesktop = useSyncExternalStore(
    subscribeViewport,
    getIsDesktopSnapshot,
    getIsDesktopServerSnapshot
  )
  const [isAddMenuOpen, setIsAddMenuOpen] = useState(false)
  const [isExportMenuOpen, setIsExportMenuOpen] = useState(false)
  const [isPresenting, setIsPresenting] = useState(false)
  const [presentIndex, setPresentIndex] = useState(0)
  const [presenterNotesOpen, setPresenterNotesOpen] = useState(false)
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

  // Keyboard navigation between slides (outside inputs and presenter mode)
  useEffect(() => {
    if (isPresenting || !deck) return
    const handleKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return
      const target = e.target as HTMLElement | null
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return
      }
      const idx = deck.slides.findIndex((s) => s.id === selectedSlideId)
      if (idx < 0) return
      if (e.key === 'ArrowRight' && idx < deck.slides.length - 1) {
        e.preventDefault()
        selectSlide(deck.slides[idx + 1].id)
      } else if (e.key === 'ArrowLeft' && idx > 0) {
        e.preventDefault()
        selectSlide(deck.slides[idx - 1].id)
      }
    }
    window.addEventListener('keydown', handleKey)
    return () => window.removeEventListener('keydown', handleKey)
  }, [deck, selectedSlideId, isPresenting, selectSlide])

  // Presenter mode keyboard controls
  useEffect(() => {
    if (!isPresenting) return
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsPresenting(false)
        return
      }
      if (!deck) return
      if (e.key === 'ArrowRight' || e.key === 'ArrowDown' || e.key === ' ' || e.key === 'PageDown') {
        e.preventDefault()
        setPresentIndex((i) => {
          const next = Math.min(deck.slides.length - 1, i + 1)
          return next
        })
      } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp' || e.key === 'PageUp') {
        e.preventDefault()
        setPresentIndex((i) => Math.max(0, i - 1))
      }
    }
    window.addEventListener('keydown', handleKey)
    return () => window.removeEventListener('keydown', handleKey)
  }, [isPresenting, deck])

  if (!deck) {
    return (
      <div className="min-h-screen bg-[#F4F6F3] flex flex-col items-center justify-center p-6 text-center">
        <div className="max-w-md bg-white rounded-2xl border border-zinc-200 p-8 shadow-sm">
          <div className="w-12 h-12 mx-auto rounded-xl bg-[#EAF5EE] text-[#107C41] flex items-center justify-center mb-4">
            <PresentationIcon className="w-5 h-5" />
          </div>
          <h1 className="text-lg font-bold text-zinc-900">Presentation Not Found</h1>
          <p className="text-xs text-zinc-500 mt-2 leading-relaxed">
            This presentation could not be loaded from your workspace or local storage.
          </p>
          <Link
            href="/dashboard"
            className="mt-5 inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#0D361C] text-white text-xs font-semibold hover:bg-[#144D28] transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Back to Dashboard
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
  const inspectorVisible = isDesktop ? showInspector : mobileInspectorOpen
  const toggleInspector = () => {
    if (isDesktop) setShowInspector((v) => !v)
    else setMobileInspectorOpen((v) => !v)
  }
  const safePresentIdx = Math.min(presentIndex, Math.max(0, deck.slides.length - 1))
  const presentingSlide = deck.slides[safePresentIdx]

  const handlePrev = () => {
    if (currentIdx > 0) selectSlide(deck.slides[currentIdx - 1].id)
  }

  const handleNext = () => {
    if (currentIdx < deck.slides.length - 1) selectSlide(deck.slides[currentIdx + 1].id)
  }

  const startPresenting = () => {
    setPresentIndex(currentIdx)
    setPresenterNotesOpen(false)
    setIsPresenting(true)
  }

  const exitPresenting = () => {
    setIsPresenting(false)
    const slide = deck.slides[safePresentIdx]
    if (slide) selectSlide(slide.id)
  }

  const goToPresentSlide = (nextIdx: number) => {
    const clamped = Math.max(0, Math.min(deck.slides.length - 1, nextIdx))
    setPresentIndex(clamped)
    const slide = deck.slides[clamped]
    if (slide) selectSlide(slide.id)
  }

  const handleRegenerateDeck = async () => {
    if (isGenerating) return
    const existingChartSpecs = deck.slides
      .map((s) => s.chart)
      .filter((c): c is NonNullable<typeof c> => Boolean(c))

    await generateDeck({
      prompt:
        deck.config.topic || `Regenerate an executive presentation titled "${deck.title}"`,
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

  const statusTone = saveStatus.toLowerCase().includes('unsaved')
    ? 'bg-amber-50 border-amber-200 text-amber-800'
    : saveStatus.toLowerCase().includes('saving')
      ? 'bg-sky-50 border-sky-200 text-sky-800'
      : 'bg-emerald-50 border-emerald-200 text-emerald-800'
  const statusDot = saveStatus.toLowerCase().includes('unsaved')
    ? 'bg-amber-500'
    : saveStatus.toLowerCase().includes('saving')
      ? 'bg-sky-500 animate-pulse'
      : 'bg-emerald-500'

  return (
    <div className="h-screen flex flex-col bg-[#F1F4F0] overflow-hidden">
      {/* Top Toolbar */}
      <header className="h-14 bg-white border-b border-zinc-200/80 px-3 sm:px-4 flex items-center justify-between gap-2 flex-shrink-0 z-30">
        <div className="flex items-center gap-1.5 sm:gap-2.5 min-w-0">
          <Link
            href="/dashboard"
            className="inline-flex items-center justify-center w-8 h-8 rounded-lg text-zinc-500 hover:text-zinc-900 hover:bg-zinc-100 transition-colors flex-shrink-0"
            title="Back to Dashboard"
            aria-label="Back to Dashboard"
          >
            <ArrowLeft className="w-4 h-4" />
          </Link>
          <span className="hidden sm:block h-5 w-px bg-zinc-200 flex-shrink-0" />
          <Link
            href="/presentations"
            className="hidden md:inline-flex items-center gap-1.5 px-2 py-1 rounded-lg text-[11px] font-semibold text-zinc-500 hover:text-zinc-900 hover:bg-zinc-100 transition-colors flex-shrink-0"
          >
            <PresentationIcon className="w-3.5 h-3.5" />
            Presentations
          </Link>
          <span className="hidden md:block text-zinc-300">/</span>
          <input
            type="text"
            value={deck.title}
            onChange={(e) => updateDeckTitle(e.target.value)}
            aria-label="Presentation title"
            className="text-xs sm:text-sm font-bold text-zinc-900 bg-transparent hover:bg-zinc-50 focus:bg-white px-2 py-1.5 rounded-lg border border-transparent focus:border-[#107C41] focus:ring-2 focus:ring-[#107C41]/15 focus:outline-none truncate w-36 sm:w-56 md:w-64 transition-colors"
          />
          <span
            className={`hidden sm:inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full border text-[10px] font-medium flex-shrink-0 ${statusTone}`}
          >
            <span className={`w-1.5 h-1.5 rounded-full ${statusDot}`} />
            {saveStatus}
          </span>
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2 flex-shrink-0">
          {/* Theme Picker */}
          <div className="relative hidden md:block">
            <Palette className="w-3.5 h-3.5 text-zinc-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <select
              value={deck.themeId}
              onChange={(e) => setTheme(e.target.value as PresentationThemeId)}
              aria-label="Presentation Theme"
              className="appearance-none pl-8 pr-7 h-8 rounded-lg border border-zinc-200 bg-white text-[11px] font-semibold text-zinc-700 hover:border-zinc-300 focus:outline-none focus:ring-2 focus:ring-[#107C41]/20 focus:border-[#107C41] cursor-pointer max-w-[170px] truncate"
            >
              {themes.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </select>
            <ChevronDown className="w-3 h-3 text-zinc-400 absolute right-2 top-1/2 -translate-y-1/2 pointer-events-none" />
          </div>

          <button
            type="button"
            onClick={handleRegenerateDeck}
            disabled={isGenerating}
            title="Regenerate deck with AI"
            className="hidden lg:inline-flex items-center gap-1.5 h-8 px-3 rounded-lg border border-zinc-200 bg-white hover:bg-zinc-50 text-[11px] font-semibold text-zinc-700 disabled:opacity-50 cursor-pointer transition-colors"
          >
            {isGenerating ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <RefreshCw className="w-3.5 h-3.5" />
            )}
            <span>{isGenerating ? 'Regenerating…' : 'Regenerate'}</span>
          </button>

          <button
            type="button"
            onClick={() => saveDeck()}
            disabled={isSaving}
            title="Save presentation"
            className="inline-flex items-center gap-1.5 h-8 px-2.5 sm:px-3 rounded-lg border border-[#CFE3D5] bg-[#EAF5EE] hover:bg-[#DCEFE3] text-[#0D361C] text-[11px] font-semibold disabled:opacity-50 cursor-pointer transition-colors"
          >
            {isSaving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
            <span className="hidden sm:inline">{isSaving ? 'Saving…' : 'Save'}</span>
          </button>

          {/* Export Menu */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setIsExportMenuOpen((v) => !v)}
              disabled={isExporting}
              title="Export presentation"
              className="inline-flex items-center gap-1.5 h-8 px-2.5 sm:px-3 rounded-lg border border-zinc-200 bg-white hover:bg-zinc-50 text-[11px] font-semibold text-zinc-700 disabled:opacity-50 cursor-pointer transition-colors"
            >
              {isExporting ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Download className="w-3.5 h-3.5" />
              )}
              <span className="hidden sm:inline">{isExporting ? 'Exporting…' : 'Export'}</span>
              <ChevronDown className="w-3 h-3 text-zinc-400" />
            </button>
            {isExportMenuOpen && (
              <>
                <div
                  className="fixed inset-0 z-40"
                  onClick={() => setIsExportMenuOpen(false)}
                  aria-hidden="true"
                />
                <div className="absolute right-0 mt-1.5 w-52 rounded-xl border border-zinc-200 bg-white shadow-xl p-1.5 z-50">
                  <button
                    type="button"
                    disabled={isExporting}
                    onClick={() => {
                      setIsExportMenuOpen(false)
                      exportDeck('pptx')
                    }}
                    className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-left hover:bg-[#F2F8F4] transition-colors cursor-pointer disabled:opacity-50"
                  >
                    <span className="w-7 h-7 rounded-md bg-[#EAF5EE] text-[#107C41] flex items-center justify-center flex-shrink-0">
                      <PresentationIcon className="w-3.5 h-3.5" />
                    </span>
                    <span>
                      <span className="block text-xs font-semibold text-zinc-900">PowerPoint</span>
                      <span className="block text-[10px] text-zinc-400">Editable .pptx deck</span>
                    </span>
                  </button>
                  <button
                    type="button"
                    disabled={isExporting}
                    onClick={() => {
                      setIsExportMenuOpen(false)
                      exportDeck('pdf')
                    }}
                    className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-left hover:bg-[#F2F8F4] transition-colors cursor-pointer disabled:opacity-50"
                  >
                    <span className="w-7 h-7 rounded-md bg-zinc-100 text-zinc-600 flex items-center justify-center flex-shrink-0">
                      <FileText className="w-3.5 h-3.5" />
                    </span>
                    <span>
                      <span className="block text-xs font-semibold text-zinc-900">PDF Document</span>
                      <span className="block text-[10px] text-zinc-400">Share-ready .pdf</span>
                    </span>
                  </button>
                </div>
              </>
            )}
          </div>

          <button
            type="button"
            onClick={startPresenting}
            title="Present slideshow"
            className="inline-flex items-center gap-1.5 h-8 px-2.5 sm:px-3.5 rounded-lg bg-[#0D361C] hover:bg-[#144D28] text-white text-[11px] font-semibold cursor-pointer transition-colors shadow-2xs"
          >
            <Play className="w-3.5 h-3.5 fill-current" />
            <span className="hidden sm:inline">Present</span>
          </button>
        </div>
      </header>

      {/* Error Banner */}
      {error && (
        <div className="bg-red-50 border-b border-red-200 px-4 py-2 flex items-center justify-between gap-3 text-xs text-red-700 flex-shrink-0">
          <span className="truncate">{error}</span>
          <button
            type="button"
            onClick={clearError}
            className="font-semibold hover:underline cursor-pointer flex-shrink-0"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Main 3-Pane Studio */}
      <div className="flex-1 flex min-h-0 overflow-hidden">
        {/* Left: Slide Filmstrip */}
        <aside className="hidden md:flex w-52 xl:w-60 bg-white border-r border-zinc-200/80 flex-col flex-shrink-0">
          <div className="h-11 px-3 border-b border-zinc-100 flex items-center justify-between flex-shrink-0">
            <span className="text-[11px] font-bold uppercase tracking-wider text-zinc-500">
              Slides <span className="text-zinc-400 font-semibold tabular-nums">({deck.slides.length})</span>
            </span>
            <div className="relative">
              <button
                type="button"
                onClick={() => setIsAddMenuOpen((v) => !v)}
                className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-semibold text-[#107C41] hover:bg-[#EAF5EE] transition-colors cursor-pointer"
              >
                <Plus className="w-3 h-3" />
                Add
              </button>
              {isAddMenuOpen && (
                <>
                  <div
                    className="fixed inset-0 z-40"
                    onClick={() => setIsAddMenuOpen(false)}
                    aria-hidden="true"
                  />
                  <div className="absolute right-0 mt-1.5 w-48 rounded-xl border border-zinc-200 bg-white shadow-xl p-1.5 z-50">
                    <div className="px-2 py-1 text-[10px] font-bold uppercase tracking-wider text-zinc-400">
                      Add slide
                    </div>
                    {ADD_LAYOUTS.map((opt) => (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() => {
                          addSlide(opt.value)
                          setIsAddMenuOpen(false)
                        }}
                        className="w-full text-left px-2.5 py-1.5 rounded-lg text-[11px] font-medium text-zinc-700 hover:bg-[#F2F8F4] hover:text-[#0D361C] transition-colors cursor-pointer"
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </>
              )}
            </div>
          </div>

          <div className="flex-1 overflow-y-auto p-2.5 space-y-2.5">
            {deck.slides.map((s, idx) => {
              const isSelected = s.id === activeSlide?.id
              return (
                <div
                  key={s.id}
                  className={`group rounded-xl border p-1.5 transition-all ${
                    isSelected
                      ? 'border-[#107C41] bg-[#F1F9F4] ring-1 ring-[#107C41]/70 shadow-2xs'
                      : 'border-transparent hover:border-zinc-200 hover:bg-zinc-50'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => selectSlide(s.id)}
                    aria-label={`Select slide ${idx + 1}: ${s.title}`}
                    aria-current={isSelected ? 'true' : undefined}
                    className="block w-full text-left relative cursor-pointer rounded-lg focus:outline-none focus-visible:ring-2 focus-visible:ring-[#107C41]"
                  >
                    <SlideRenderer
                      slide={s}
                      themeId={deck.themeId}
                      slideIndex={idx}
                      totalSlides={deck.slides.length}
                      deckTitle={deck.title}
                      compact
                    />
                    <span
                      className={`absolute top-1 left-1 min-w-[18px] h-[18px] px-1 rounded-md text-[9px] font-bold flex items-center justify-center shadow-xs ${
                        isSelected
                          ? 'bg-[#107C41] text-white'
                          : 'bg-white/90 text-zinc-600 border border-zinc-200'
                      }`}
                    >
                      {idx + 1}
                    </span>
                  </button>
                  <div className="mt-1 flex items-center justify-between gap-1 px-0.5 h-5">
                    <span className="text-[9px] font-medium text-zinc-400 truncate">
                      {LAYOUT_SHORT[s.layout] || s.layout}
                    </span>
                    <div
                      className={`flex items-center gap-0.5 transition-opacity ${
                        isSelected ? 'opacity-100' : 'opacity-0 group-hover:opacity-100 group-focus-within:opacity-100'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation()
                          moveSlide(s.id, 'up')
                        }}
                        disabled={idx === 0}
                        className="p-0.5 rounded text-zinc-400 hover:text-zinc-900 hover:bg-white disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer"
                        title="Move slide up"
                        aria-label={`Move slide ${idx + 1} up`}
                      >
                        <ChevronUp className="w-3 h-3" />
                      </button>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation()
                          moveSlide(s.id, 'down')
                        }}
                        disabled={idx === deck.slides.length - 1}
                        className="p-0.5 rounded text-zinc-400 hover:text-zinc-900 hover:bg-white disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer"
                        title="Move slide down"
                        aria-label={`Move slide ${idx + 1} down`}
                      >
                        <ChevronDown className="w-3 h-3" />
                      </button>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation()
                          duplicateSlide(s.id)
                        }}
                        className="p-0.5 rounded text-zinc-400 hover:text-zinc-900 hover:bg-white cursor-pointer"
                        title="Duplicate slide"
                        aria-label={`Duplicate slide ${idx + 1}`}
                      >
                        <Copy className="w-3 h-3" />
                      </button>
                      {deck.slides.length > 1 && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation()
                            deleteSlide(s.id)
                          }}
                          className="p-0.5 rounded text-zinc-400 hover:text-red-600 hover:bg-white cursor-pointer"
                          title="Delete slide"
                          aria-label={`Delete slide ${idx + 1}`}
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              )
            })}
          </div>

          <div className="p-2.5 border-t border-zinc-100 flex-shrink-0">
            <button
              type="button"
              onClick={() => addSlide('executive_summary')}
              className="w-full inline-flex items-center justify-center gap-1.5 h-8 rounded-lg border border-dashed border-zinc-300 text-[11px] font-semibold text-zinc-600 hover:border-[#107C41] hover:text-[#0D361C] hover:bg-[#F4FAF6] transition-colors cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              New slide
            </button>
          </div>
        </aside>

        {/* Center: Stage & Navigation */}
        <main className="flex-1 flex flex-col min-w-0 overflow-hidden">
          <div className="flex-1 relative overflow-hidden">
            <div className="absolute inset-0 overflow-y-auto p-4 sm:p-8 lg:p-10 flex items-center justify-center">
              <div
                className={`w-full transition-[max-width] duration-300 ${
                  zoomScale === 'fit' ? 'max-w-5xl' : 'max-w-3xl'
                }`}
              >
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

            {/* Stage side navigation */}
            <button
              type="button"
              onClick={handlePrev}
              disabled={currentIdx === 0}
              aria-label="Previous slide"
              title="Previous slide (←)"
              className="hidden sm:inline-flex items-center justify-center absolute left-3 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-white/90 backdrop-blur border border-zinc-200 text-zinc-600 hover:text-zinc-900 hover:bg-white shadow-sm disabled:opacity-0 disabled:pointer-events-none transition-all cursor-pointer z-10"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={handleNext}
              disabled={currentIdx >= deck.slides.length - 1}
              aria-label="Next slide"
              title="Next slide (→)"
              className="hidden sm:inline-flex items-center justify-center absolute right-3 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-white/90 backdrop-blur border border-zinc-200 text-zinc-600 hover:text-zinc-900 hover:bg-white shadow-sm disabled:opacity-0 disabled:pointer-events-none transition-all cursor-pointer z-10"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          {/* Bottom Stage Controls & Speaker Notes */}
          <div className="bg-white border-t border-zinc-200/80 flex-shrink-0">
            {/* Slide progress line */}
            <div className="h-0.5 w-full bg-zinc-100 overflow-hidden">
              <div
                className="h-full bg-[#107C41] transition-[width] duration-300"
                style={{ width: `${((currentIdx + 1) / deck.slides.length) * 100}%` }}
              />
            </div>

            {showNotes && activeSlide?.speakerNotes && (
              <div className="px-4 sm:px-6 py-2.5 border-b border-zinc-100 bg-[#FAFBF9] max-h-24 overflow-y-auto">
                <div className="flex items-start gap-2 text-[11px] text-zinc-600 leading-relaxed">
                  <StickyNote className="w-3.5 h-3.5 text-[#107C41] mt-0.5 flex-shrink-0" />
                  <div>
                    <span className="font-semibold text-zinc-800 mr-1.5">Speaker Notes:</span>
                    {activeSlide.speakerNotes}
                  </div>
                </div>
              </div>
            )}

            <div className="h-12 px-3 sm:px-5 flex items-center justify-between gap-3">
              <div className="flex items-center gap-1.5 sm:gap-2 min-w-0">
                <button
                  type="button"
                  onClick={handlePrev}
                  disabled={currentIdx === 0}
                  className="inline-flex items-center gap-1 h-8 px-2 sm:px-2.5 rounded-lg border border-zinc-200 bg-white hover:bg-zinc-50 text-[11px] font-semibold text-zinc-700 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer transition-colors"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Prev</span>
                </button>
                <div className="px-2 text-[11px] font-medium text-zinc-600 tabular-nums whitespace-nowrap">
                  Slide {currentIdx + 1} of {deck.slides.length}
                </div>
                <button
                  type="button"
                  onClick={handleNext}
                  disabled={currentIdx >= deck.slides.length - 1}
                  className="inline-flex items-center gap-1 h-8 px-2 sm:px-2.5 rounded-lg border border-zinc-200 bg-white hover:bg-zinc-50 text-[11px] font-semibold text-zinc-700 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer transition-colors"
                >
                  <span className="hidden sm:inline">Next</span>
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>

              <div className="flex items-center gap-1 sm:gap-1.5 flex-shrink-0">
                <button
                  type="button"
                  onClick={startPresenting}
                  className="sm:hidden inline-flex items-center gap-1 h-8 px-2.5 rounded-lg bg-[#0D361C] text-white text-[11px] font-semibold cursor-pointer"
                >
                  <Play className="w-3 h-3 fill-current" />
                  Present
                </button>
                <button
                  type="button"
                  onClick={() => setZoomScale((z) => (z === 'fit' ? 'compact' : 'fit'))}
                  className="inline-flex items-center gap-1.5 h-8 px-2 sm:px-2.5 rounded-lg text-[11px] font-medium text-zinc-600 hover:text-zinc-900 hover:bg-zinc-100 cursor-pointer transition-colors"
                  title={zoomScale === 'fit' ? 'Switch to compact stage view' : 'Fit slide to stage'}
                >
                  {zoomScale === 'fit' ? (
                    <Minimize2 className="w-3.5 h-3.5" />
                  ) : (
                    <Maximize2 className="w-3.5 h-3.5" />
                  )}
                  <span className="hidden sm:inline">{zoomScale === 'fit' ? 'Compact' : 'Fit Stage'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setShowNotes((v) => !v)}
                  className={`inline-flex items-center gap-1.5 h-8 px-2 sm:px-2.5 rounded-lg text-[11px] font-medium cursor-pointer transition-colors ${
                    showNotes
                      ? 'text-[#0D361C] bg-[#EAF5EE]'
                      : 'text-zinc-600 hover:text-zinc-900 hover:bg-zinc-100'
                  }`}
                  title="Toggle speaker notes"
                >
                  <StickyNote className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Notes</span>
                </button>
                <button
                  type="button"
                  onClick={toggleInspector}
                  className={`inline-flex items-center gap-1.5 h-8 px-2 sm:px-2.5 rounded-lg text-[11px] font-medium cursor-pointer transition-colors ${
                    inspectorVisible
                      ? 'text-[#0D361C] bg-[#EAF5EE]'
                      : 'text-zinc-600 hover:text-zinc-900 hover:bg-zinc-100'
                  }`}
                  title="Toggle slide inspector"
                  aria-expanded={inspectorVisible}
                >
                  {inspectorVisible ? (
                    <PanelRightClose className="w-3.5 h-3.5" />
                  ) : (
                    <PanelRightOpen className="w-3.5 h-3.5" />
                  )}
                  <span className="hidden sm:inline">Inspector</span>
                </button>
              </div>
            </div>
          </div>
        </main>

        {/* Right: Slide Editor & AI Revision */}
        {activeSlide && isDesktop && showInspector && (
          <aside className="w-80 xl:w-[340px] flex-shrink-0 border-l border-zinc-200/80 flex flex-col">
            <SlideEditorPanel
              slide={activeSlide}
              isRevising={isRevising}
              slideIndex={currentIdx}
              totalSlides={deck.slides.length}
              onUpdate={(patch) => updateSlide(activeSlide.id, patch)}
              onReviseWithAI={(instruction) => reviseSlide(activeSlide.id, instruction)}
              onClose={() => setShowInspector(false)}
            />
          </aside>
        )}

        {activeSlide && !isDesktop && mobileInspectorOpen && (
          <>
            <div
              className="fixed inset-0 bg-black/30 backdrop-blur-[1px] z-40"
              onClick={() => setMobileInspectorOpen(false)}
              aria-hidden="true"
            />
            <aside className="fixed inset-y-0 right-0 z-50 w-80 max-w-[90vw] bg-white shadow-2xl flex flex-col">
              <SlideEditorPanel
                slide={activeSlide}
                isRevising={isRevising}
                slideIndex={currentIdx}
                totalSlides={deck.slides.length}
                onUpdate={(patch) => updateSlide(activeSlide.id, patch)}
                onReviseWithAI={(instruction) => reviseSlide(activeSlide.id, instruction)}
                onClose={() => setMobileInspectorOpen(false)}
              />
            </aside>
          </>
        )}
      </div>

      {/* Presenter Mode Overlay */}
      {isPresenting && presentingSlide && (
        <div
          className="fixed inset-0 z-[100] bg-[#050907] flex flex-col select-none"
          role="dialog"
          aria-modal="true"
          aria-label="Presenter mode"
        >
          <div className="h-12 px-4 sm:px-6 flex items-center justify-between text-white/80 flex-shrink-0">
            <div className="flex items-center gap-2.5 min-w-0">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/10 text-[11px] font-semibold text-white">
                <MonitorPlay className="w-3.5 h-3.5" />
                Presenting
              </span>
              <span className="text-xs font-medium text-white/60 truncate">
                {deck.title}
              </span>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-xs font-semibold tabular-nums text-white/70">
                {safePresentIdx + 1} / {deck.slides.length}
              </span>
              <button
                type="button"
                onClick={() => setPresenterNotesOpen((v) => !v)}
                className={`inline-flex items-center gap-1.5 h-8 px-2.5 rounded-lg text-[11px] font-semibold cursor-pointer transition-colors ${
                  presenterNotesOpen ? 'bg-white/20 text-white' : 'bg-white/10 text-white/70 hover:bg-white/15 hover:text-white'
                }`}
              >
                <StickyNote className="w-3.5 h-3.5" />
                Notes
              </button>
              <button
                type="button"
                onClick={exitPresenting}
                className="inline-flex items-center gap-1.5 h-8 px-2.5 rounded-lg bg-white/10 hover:bg-white/20 text-white text-[11px] font-semibold cursor-pointer transition-colors"
              >
                <X className="w-3.5 h-3.5" />
                Exit
              </button>
            </div>
          </div>

          <div className="flex-1 relative flex items-center justify-center min-h-0 px-4 sm:px-8 pb-4">
            <button
              type="button"
              onClick={() => goToPresentSlide(safePresentIdx - 1)}
              disabled={safePresentIdx === 0}
              aria-label="Previous slide"
              className="absolute left-2 sm:left-5 top-1/2 -translate-y-1/2 w-10 h-10 sm:w-12 sm:h-12 rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center justify-center disabled:opacity-0 disabled:pointer-events-none transition-all cursor-pointer z-10 backdrop-blur"
            >
              <ChevronLeft className="w-5 h-5 sm:w-6 sm:h-6" />
            </button>

            <div
              style={{ width: 'min(92vw, 146vh, 1180px)' }}
              className="max-h-full flex items-center justify-center"
            >
              <SlideRenderer
                slide={presentingSlide}
                themeId={deck.themeId}
                slideIndex={safePresentIdx}
                totalSlides={deck.slides.length}
                deckTitle={deck.title}
              />
            </div>

            <button
              type="button"
              onClick={() => goToPresentSlide(safePresentIdx + 1)}
              disabled={safePresentIdx >= deck.slides.length - 1}
              aria-label="Next slide"
              className="absolute right-2 sm:right-5 top-1/2 -translate-y-1/2 w-10 h-10 sm:w-12 sm:h-12 rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center justify-center disabled:opacity-0 disabled:pointer-events-none transition-all cursor-pointer z-10 backdrop-blur"
            >
              <ChevronRight className="w-5 h-5 sm:w-6 sm:h-6" />
            </button>
          </div>

          {presenterNotesOpen && (
            <div className="flex-shrink-0 mx-auto mb-4 w-[min(92vw,900px)] max-h-36 overflow-y-auto rounded-xl bg-white/10 border border-white/10 backdrop-blur px-4 py-3 text-xs sm:text-sm text-white/80 leading-relaxed">
              <span className="font-semibold text-white mr-1.5">Speaker Notes:</span>
              {presentingSlide.speakerNotes || 'No speaker notes for this slide.'}
            </div>
          )}

          <div className="h-10 flex items-center justify-center gap-1.5 flex-shrink-0">
            {deck.slides.map((s, idx) => (
              <button
                key={s.id}
                type="button"
                onClick={() => goToPresentSlide(idx)}
                aria-label={`Go to slide ${idx + 1}`}
                aria-current={idx === safePresentIdx ? 'true' : undefined}
                className={`rounded-full transition-all cursor-pointer ${
                  idx === safePresentIdx ? 'w-5 h-1.5 bg-[#20B26B]' : 'w-1.5 h-1.5 bg-white/25 hover:bg-white/50'
                }`}
              />
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
