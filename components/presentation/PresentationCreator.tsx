'use client'

import { useEffect, useRef, useState } from 'react'
import Image from 'next/image'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import {
  ArrowRight,
  BarChart3,
  Check,
  CheckCircle2,
  Clock,
  FileSpreadsheet,
  FileText,
  LayoutTemplate,
  Palette,
  Presentation as PresentationIcon,
  Sparkles,
  Trash2,
  Upload,
  X,
} from 'lucide-react'
import SignOutButton from '@/components/SignOutButton'
import { getTheme, listThemes } from '@/lib/presentation/themes'
import {
  PresentationDeck,
  PresentationSlide,
  PresentationStyle,
  PresentationThemeId,
  PresentationTone,
} from '@/lib/presentation/types'
import { usePresentationStore } from '@/lib/store/usePresentationStore'
import PresentationGeneratingState from './PresentationGeneratingState'
import SlideRenderer from './SlideRenderer'

interface SpreadsheetOption {
  id: string
  title: string
  updated_at?: string
  columns?: Array<{ title: string }>
  data?: Array<Array<unknown>>
  metadata?: { chartCount?: number }
}

interface PresentationCreatorProps {
  userEmail?: string | null
  userName?: string
  initialSpreadsheetId?: string
}

const PREVIEW_SLIDE: PresentationSlide = {
  id: 'theme-preview',
  order: 0,
  layout: 'kpi_grid',
  title: 'Q4 Revenue Momentum',
  subtitle: 'Strong enterprise growth with improving retention',
  metrics: [
    { label: 'Revenue', value: '$4.8M', delta: '+24%', trend: 'up' },
    { label: 'Retention', value: '118%', delta: '+6 pts', trend: 'up' },
    { label: 'Margin', value: '21.4%', delta: '+3.2 pts', trend: 'up' },
  ],
  bullets: [
    'Enterprise ARR grew 24% quarter over quarter',
    'Net revenue retention reached 118%',
  ],
  callout: 'Momentum supports an aggressive FY27 growth plan.',
}

const formatDate = (value?: string) => {
  if (!value) return ''
  const d = new Date(value)
  if (Number.isNaN(d.getTime())) return ''
  return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })
}

const formatBytes = (bytes: number) => {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

const INPUT_CLASS =
  'w-full px-3.5 py-2.5 rounded-xl border border-zinc-200 bg-white text-xs sm:text-sm text-zinc-900 placeholder:text-zinc-400 focus:outline-none focus:border-[#107C41] focus:ring-2 focus:ring-[#107C41]/15 transition-shadow'

export default function PresentationCreator({
  userEmail = null,
  userName,
  initialSpreadsheetId,
}: PresentationCreatorProps) {
  const router = useRouter()
  const fileInputRef = useRef<HTMLInputElement>(null)
  const { generateDeck, isGenerating, generationStage, error, clearError } =
    usePresentationStore()

  const displayIdentity = userEmail || userName || 'Account'

  const [sourceMode, setSourceMode] = useState<'spreadsheet' | 'upload'>('spreadsheet')
  const [focusNote, setFocusNote] = useState('')
  const [showAdvanced, setShowAdvanced] = useState(false)
  const [isDragging, setIsDragging] = useState(false)

  const [audience, setAudience] = useState('Executive & Stakeholders')
  const [slideCount, setSlideCount] = useState(7)
  const [tone, setTone] = useState<PresentationTone>('executive')
  const [style, setStyle] = useState<PresentationStyle>('data-driven')
  const [themeId, setThemeId] = useState<PresentationThemeId>('corporate')

  const [selectedFile, setSelectedFile] = useState<File | null>(null)
  const [spreadsheets, setSpreadsheets] = useState<SpreadsheetOption[]>([])
  const [loadingSheets, setLoadingSheets] = useState(true)
  const [selectedSpreadsheetId, setSelectedSpreadsheetId] = useState(
    initialSpreadsheetId || ''
  )
  const [recentDecks, setRecentDecks] = useState<PresentationDeck[]>([])
  const [loadingDecks, setLoadingDecks] = useState(true)

  const themes = listThemes()
  const selectedTheme = getTheme(themeId)
  const selectedSheet = spreadsheets.find((s) => s.id === selectedSpreadsheetId)

  useEffect(() => {
    let active = true
    const loadWorkspaceData = async () => {
      try {
        const [sheetsRes, presRes] = await Promise.all([
          fetch('/api/spreadsheets'),
          fetch('/api/presentations'),
        ])
        if (active && sheetsRes.ok) {
          const sj = await sheetsRes.json()
          if (Array.isArray(sj.spreadsheets)) {
            setSpreadsheets(sj.spreadsheets)
            if (!initialSpreadsheetId && sj.spreadsheets.length > 0) {
              setSelectedSpreadsheetId(sj.spreadsheets[0].id)
            }
          }
        }
        if (active && presRes.ok) {
          const pj = await presRes.json()
          if (Array.isArray(pj.presentations)) {
            setRecentDecks(pj.presentations)
          }
        }
      } catch (e) {
        console.warn('Could not load workspace data for presentations:', e)
      } finally {
        if (active) {
          setLoadingSheets(false)
          setLoadingDecks(false)
        }
      }
    }
    loadWorkspaceData()
    return () => {
      active = false
    }
  }, [initialSpreadsheetId])

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault()
    clearError()

    let created: PresentationDeck | null = null
    const config = {
      audience: audience.trim() || 'Executive & Stakeholders',
      purpose: 'Data-driven insights and decision support',
      slideCount,
      tone,
      style,
      language: 'English',
    }

    if (sourceMode === 'upload') {
      if (!selectedFile) return
      const formData = new FormData()
      formData.append('file', selectedFile)
      formData.append(
        'prompt',
        focusNote.trim() || `Analyze ${selectedFile.name} and build an executive presentation`
      )
      formData.append('themeId', themeId)
      formData.append('config', JSON.stringify(config))
      created = await generateDeck(formData)
    } else {
      if (!selectedSpreadsheetId) return
      created = await generateDeck({
        prompt:
          focusNote.trim() ||
          'Analyze this Metron spreadsheet and its charts into a clear executive presentation',
        spreadsheetId: selectedSpreadsheetId,
        themeId,
        config,
      })
    }

    if (created) {
      router.push(`/presentations/${created.id}`)
    }
  }

  const handleDeleteDeck = async (id: string) => {
    if (!window.confirm('Are you sure you want to delete this presentation?')) return
    try {
      const res = await fetch(`/api/presentations?id=${encodeURIComponent(id)}`, {
        method: 'DELETE',
      })
      if (res.ok) {
        setRecentDecks((prev) => prev.filter((d) => d.id !== id))
      }
    } catch (e) {
      console.warn('Delete failed:', e)
    }
  }

  const handlePickFile = (file: File | null | undefined) => {
    if (!file) return
    const lower = file.name.toLowerCase()
    if (
      !lower.endsWith('.csv') &&
      !lower.endsWith('.xlsx') &&
      !lower.endsWith('.xls')
    ) {
      return
    }
    setSelectedFile(file)
  }

  const canSubmit =
    !isGenerating &&
    ((sourceMode === 'spreadsheet' && Boolean(selectedSpreadsheetId)) ||
      (sourceMode === 'upload' && Boolean(selectedFile)))

  return (
    <div className="min-h-screen bg-[#F6F7F5] text-[#0D1F14] flex flex-col font-sans">
      {/* Top Header */}
      <header className="sticky top-0 z-30 h-16 bg-white/95 backdrop-blur border-b border-zinc-200/80 px-4 sm:px-8 flex items-center justify-between flex-shrink-0">
        <div className="flex items-center gap-3 sm:gap-4 min-w-0">
          <Link href="/dashboard" className="flex items-center gap-2 flex-shrink-0">
            <div className="relative h-8 w-28">
              <Image
                src="/logo.png"
                alt="Metron Logo"
                fill
                priority
                className="object-contain object-left"
              />
            </div>
          </Link>
          <span className="hidden sm:block h-5 w-px bg-zinc-200" />
          <div className="hidden sm:flex items-center gap-1.5 text-xs font-semibold text-zinc-500">
            <PresentationIcon className="w-3.5 h-3.5 text-[#107C41]" />
            <span>Presentations Studio</span>
          </div>
        </div>

        <div className="flex items-center gap-2 sm:gap-3 flex-shrink-0">
          <Link
            href="/dashboard"
            className="text-[11px] sm:text-xs font-semibold text-zinc-600 hover:text-[#0D361C] px-2.5 sm:px-3 py-1.5 rounded-xl hover:bg-zinc-100 transition-colors"
          >
            ← Dashboard
          </Link>

          <div className="hidden sm:flex items-center gap-2 pl-3 border-l border-zinc-200">
            <div className="w-7 h-7 rounded-full bg-[#0D361C] text-white flex items-center justify-center font-bold text-xs">
              {displayIdentity.charAt(0).toUpperCase()}
            </div>
            <span
              className="text-xs font-medium text-zinc-700 max-w-[140px] truncate"
              title={userEmail || undefined}
            >
              {displayIdentity}
            </span>
            <SignOutButton className="p-1 border-0 hover:bg-red-50 text-zinc-400 hover:text-red-600 rounded-lg text-xs" />
          </div>
        </div>
      </header>

      <main className="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10 space-y-8">
        {/* Hero */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div className="max-w-2xl">
            <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#EAF5EE] border border-emerald-200/70 text-[#0D361C] text-[11px] font-semibold mb-3">
              <Sparkles className="w-3 h-3 text-[#107C41]" />
              Metron AI Presentations
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[#0D1F14]">
              Turn your data into a deck you can present
            </h1>
            <p className="text-xs sm:text-sm text-zinc-500 mt-2 leading-relaxed">
              Choose a Metron spreadsheet or upload a file. Metron structures the story, builds
              charts from your data, and opens an editable slide studio.
            </p>
          </div>
          {recentDecks.length > 0 && !isGenerating && (
            <div className="hidden sm:flex items-center gap-1.5 text-[11px] font-medium text-zinc-500 flex-shrink-0">
              <Clock className="w-3.5 h-3.5" />
              {recentDecks.length} saved {recentDecks.length === 1 ? 'deck' : 'decks'}
            </div>
          )}
        </div>

        {isGenerating ? (
          <PresentationGeneratingState stage={generationStage} />
        ) : (
          <>
            <form onSubmit={handleGenerate} className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              {/* Main Form Column */}
              <div className="lg:col-span-7 xl:col-span-8 space-y-5">
                <div className="bg-white rounded-2xl border border-zinc-200/80 shadow-xs p-5 sm:p-6 space-y-7">
                  {error && (
                    <div className="rounded-xl bg-red-50 border border-red-200 px-4 py-3 text-xs text-red-700 flex items-start justify-between gap-3">
                      <span>{error}</span>
                      <button
                        type="button"
                        onClick={clearError}
                        className="font-semibold hover:underline cursor-pointer flex-shrink-0"
                      >
                        Dismiss
                      </button>
                    </div>
                  )}

                  {/* Step 1: Data Source */}
                  <section className="space-y-3.5">
                    <div className="flex items-center justify-between gap-3 flex-wrap">
                      <div className="flex items-center gap-2.5">
                        <span className="w-6 h-6 rounded-lg bg-[#0D361C] text-white text-[11px] font-bold flex items-center justify-center">
                          1
                        </span>
                        <div>
                          <h2 className="text-sm font-bold text-zinc-900">Choose your data source</h2>
                          <p className="text-[11px] text-zinc-500">
                            Build from a saved spreadsheet or upload a file.
                          </p>
                        </div>
                      </div>

                      <div className="inline-flex rounded-xl bg-zinc-100 p-1 border border-zinc-200/70">
                        <button
                          type="button"
                          onClick={() => setSourceMode('spreadsheet')}
                          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[11px] font-semibold transition-all cursor-pointer ${
                            sourceMode === 'spreadsheet'
                              ? 'bg-white text-[#0D361C] shadow-2xs'
                              : 'text-zinc-500 hover:text-zinc-900'
                          }`}
                        >
                          <FileSpreadsheet className="w-3.5 h-3.5" />
                          Metron Sheet
                        </button>
                        <button
                          type="button"
                          onClick={() => setSourceMode('upload')}
                          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[11px] font-semibold transition-all cursor-pointer ${
                            sourceMode === 'upload'
                              ? 'bg-white text-[#0D361C] shadow-2xs'
                              : 'text-zinc-500 hover:text-zinc-900'
                          }`}
                        >
                          <Upload className="w-3.5 h-3.5" />
                          Upload File
                        </button>
                      </div>
                    </div>

                    {sourceMode === 'spreadsheet' ? (
                      loadingSheets ? (
                        <div className="space-y-2">
                          {[0, 1].map((i) => (
                            <div
                              key={i}
                              className="h-14 rounded-xl bg-zinc-50 border border-zinc-200 animate-pulse"
                            />
                          ))}
                        </div>
                      ) : spreadsheets.length === 0 ? (
                        <div className="p-4 rounded-xl border border-dashed border-zinc-300 bg-[#FAFBF9] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                          <div className="flex items-start gap-2.5">
                            <span className="w-8 h-8 rounded-lg bg-zinc-100 text-zinc-500 flex items-center justify-center flex-shrink-0">
                              <FileSpreadsheet className="w-4 h-4" />
                            </span>
                            <div className="text-xs text-zinc-600 leading-relaxed">
                              You don&apos;t have any saved spreadsheets yet. Create one on the
                              dashboard, or switch to Upload File to use a CSV or Excel file.
                            </div>
                          </div>
                          <Link
                            href="/dashboard"
                            className="inline-flex items-center justify-center px-3.5 py-2 rounded-lg bg-[#0D361C] text-white text-[11px] font-semibold whitespace-nowrap hover:bg-[#144D28] transition-colors"
                          >
                            Create a spreadsheet
                          </Link>
                        </div>
                      ) : (
                        <div className="max-h-60 overflow-y-auto rounded-xl border border-zinc-200 divide-y divide-zinc-100 bg-white">
                          {spreadsheets.map((s) => {
                            const isSelected = selectedSpreadsheetId === s.id
                            const shape =
                              s.data && s.columns
                                ? `${s.data.length} rows · ${s.columns.length} cols`
                                : s.metadata?.chartCount
                                  ? `${s.metadata.chartCount} ${s.metadata.chartCount === 1 ? 'chart' : 'charts'}`
                                  : 'Spreadsheet'
                            return (
                              <button
                                key={s.id}
                                type="button"
                                onClick={() => setSelectedSpreadsheetId(s.id)}
                                className={`w-full flex items-center gap-3 px-3.5 py-3 text-left transition-colors cursor-pointer ${
                                  isSelected ? 'bg-[#F2F9F4]' : 'hover:bg-zinc-50'
                                }`}
                              >
                                <span
                                  className={`w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0 transition-colors ${
                                    isSelected
                                      ? 'bg-[#107C41] text-white'
                                      : 'bg-[#EAF5EE] text-[#107C41]'
                                  }`}
                                >
                                  <FileSpreadsheet className="w-4 h-4" />
                                </span>
                                <span className="flex-1 min-w-0">
                                  <span className="block text-xs font-semibold text-zinc-900 truncate">
                                    {s.title}
                                  </span>
                                  <span className="block text-[10px] text-zinc-400 mt-0.5">
                                    {shape}
                                    {s.updated_at ? ` · ${formatDate(s.updated_at)}` : ''}
                                  </span>
                                </span>
                                <span
                                  className={`w-5 h-5 rounded-full border flex items-center justify-center flex-shrink-0 transition-colors ${
                                    isSelected
                                      ? 'bg-[#107C41] border-[#107C41] text-white'
                                      : 'border-zinc-300 text-transparent'
                                  }`}
                                >
                                  <Check className="w-3 h-3" />
                                </span>
                              </button>
                            )
                          })}
                        </div>
                      )
                    ) : (
                      <div
                        onClick={() => fileInputRef.current?.click()}
                        onDragOver={(e) => {
                          e.preventDefault()
                          setIsDragging(true)
                        }}
                        onDragLeave={() => setIsDragging(false)}
                        onDrop={(e) => {
                          e.preventDefault()
                          setIsDragging(false)
                          handlePickFile(e.dataTransfer.files?.[0])
                        }}
                        className={`rounded-xl border-2 border-dashed p-6 text-center cursor-pointer transition-all ${
                          isDragging
                            ? 'border-[#107C41] bg-[#F1F9F4]'
                            : 'border-zinc-300 hover:border-[#107C41]/60 bg-[#FAFBF9] hover:bg-[#F4FAF6]'
                        }`}
                      >
                        <input
                          ref={fileInputRef}
                          type="file"
                          accept=".csv,.xlsx,.xls"
                          className="hidden"
                          onChange={(e) => {
                            handlePickFile(e.target.files?.[0])
                            e.target.value = ''
                          }}
                        />
                        {selectedFile ? (
                          <div className="flex items-center justify-center gap-3">
                            <span className="w-10 h-10 rounded-xl bg-[#EAF5EE] text-[#107C41] flex items-center justify-center flex-shrink-0">
                              <FileSpreadsheet className="w-5 h-5" />
                            </span>
                            <div className="text-left min-w-0">
                              <div className="text-xs font-semibold text-zinc-900 truncate max-w-[220px] sm:max-w-xs">
                                {selectedFile.name}
                              </div>
                              <div className="text-[10px] text-zinc-500 mt-0.5">
                                {formatBytes(selectedFile.size)} · Click to replace
                              </div>
                            </div>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation()
                                setSelectedFile(null)
                              }}
                              aria-label="Remove selected file"
                              className="p-1.5 rounded-lg text-zinc-400 hover:text-red-600 hover:bg-red-50 cursor-pointer transition-colors"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        ) : (
                          <>
                            <span className="w-10 h-10 mx-auto rounded-xl bg-white border border-zinc-200 text-[#107C41] flex items-center justify-center mb-2.5 shadow-2xs">
                              <Upload className="w-4 h-4" />
                            </span>
                            <div className="text-xs sm:text-sm font-semibold text-zinc-800">
                              Drop a file here or click to browse
                            </div>
                            <div className="text-[11px] text-zinc-500 mt-1">
                              Supports .csv, .xlsx, and .xls — Metron builds slides and charts from
                              your data automatically.
                            </div>
                          </>
                        )}
                      </div>
                    )}
                  </section>

                  <div className="h-px bg-zinc-100" />

                  {/* Step 2: Focus */}
                  <section className="space-y-3">
                    <div className="flex items-center gap-2.5">
                      <span className="w-6 h-6 rounded-lg bg-[#0D361C] text-white text-[11px] font-bold flex items-center justify-center">
                        2
                      </span>
                      <div>
                        <h2 className="text-sm font-bold text-zinc-900">
                          What should the presentation highlight?
                        </h2>
                        <p className="text-[11px] text-zinc-500">
                          Optional — add a focus, question, or angle for the deck.
                        </p>
                      </div>
                    </div>
                    <div className="metron-prompt-glow rounded-2xl p-[1.5px]">
                      <div className="rounded-[14px] bg-white overflow-hidden">
                        <label htmlFor="presentation-focus" className="sr-only">
                          Presentation focus or prompt
                        </label>
                        <textarea
                          id="presentation-focus"
                          rows={3}
                          value={focusNote}
                          onChange={(e) => setFocusNote(e.target.value)}
                          placeholder="Leave blank for an automatic executive summary, or add a focus like “Q4 revenue growth and cost drivers”…"
                          className="w-full resize-none bg-transparent px-4 py-3 text-xs sm:text-sm text-zinc-900 placeholder:text-zinc-400 focus:outline-none leading-relaxed"
                        />
                        <div className="px-4 py-2 border-t border-zinc-100 flex items-center gap-1.5 text-[10px] text-zinc-400">
                          <Sparkles className="w-3 h-3 text-[#107C41]" />
                          {sourceMode === 'spreadsheet' && selectedSheet
                            ? `Grounded in “${selectedSheet.title}”`
                            : selectedFile
                              ? `Grounded in “${selectedFile.name}”`
                              : 'Pick a source above to get started'}
                        </div>
                      </div>
                    </div>
                  </section>

                  <div className="h-px bg-zinc-100" />

                  {/* Step 3: Theme */}
                  <section className="space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2.5">
                        <span className="w-6 h-6 rounded-lg bg-[#0D361C] text-white text-[11px] font-bold flex items-center justify-center">
                          3
                        </span>
                        <div>
                          <h2 className="text-sm font-bold text-zinc-900">Pick a visual theme</h2>
                          <p className="text-[11px] text-zinc-500">
                            Applies to every slide — you can switch it later in the studio.
                          </p>
                        </div>
                      </div>
                      <Palette className="w-4 h-4 text-zinc-300 hidden sm:block" />
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                      {themes.map((t) => {
                        const selected = themeId === t.id
                        return (
                          <button
                            key={t.id}
                            type="button"
                            onClick={() => setThemeId(t.id)}
                            aria-pressed={selected}
                            className={`rounded-xl border p-2 text-left transition-all cursor-pointer ${
                              selected
                                ? 'border-[#107C41] ring-2 ring-[#107C41]/20 bg-[#F5FBF7]'
                                : 'border-zinc-200 hover:border-zinc-300 bg-white hover:bg-zinc-50'
                            }`}
                          >
                            <div
                              className="h-14 rounded-lg border overflow-hidden relative p-2"
                              style={{
                                background: t.colors.titleSlideBg,
                                borderColor: t.colors.border,
                              }}
                            >
                              <div
                                className="w-5 h-0.5 rounded-full mb-1.5"
                                style={{ background: t.colors.accent }}
                              />
                              <div
                                className="h-1.5 w-3/4 rounded-full mb-1"
                                style={{ background: t.colors.titleSlideText, opacity: 0.9 }}
                              />
                              <div
                                className="h-1 w-1/2 rounded-full"
                                style={{ background: t.colors.titleSlideText, opacity: 0.45 }}
                              />
                              <div className="absolute bottom-1.5 right-2 flex gap-0.5">
                                {t.chartPalette.slice(0, 4).map((c, i) => (
                                  <span
                                    key={i}
                                    className="w-1.5 h-1.5 rounded-full"
                                    style={{ background: c }}
                                  />
                                ))}
                              </div>
                            </div>
                            <div className="mt-1.5 flex items-center justify-between gap-1 px-0.5">
                              <span className="text-[11px] font-semibold text-zinc-800 truncate">
                                {t.name}
                              </span>
                              {selected && (
                                <CheckCircle2 className="w-3.5 h-3.5 text-[#107C41] flex-shrink-0" />
                              )}
                            </div>
                          </button>
                        )
                      })}
                    </div>
                  </section>

                  {/* Advanced Options */}
                  <div className="pt-1 border-t border-zinc-100">
                    <button
                      type="button"
                      onClick={() => setShowAdvanced((v) => !v)}
                      className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-zinc-500 hover:text-zinc-900 cursor-pointer py-1"
                    >
                      <span
                        className={`inline-block transition-transform ${showAdvanced ? 'rotate-90' : ''}`}
                      >
                        ›
                      </span>
                      <span>Customize slides, tone &amp; audience</span>
                    </button>

                    {showAdvanced && (
                      <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs bg-zinc-50/70 border border-zinc-200/70 rounded-xl p-4">
                        <div>
                          <label className="flex items-center justify-between font-semibold text-zinc-700 mb-2">
                            <span>Number of slides</span>
                            <span className="text-[11px] font-bold text-[#107C41] tabular-nums">
                              {slideCount}
                            </span>
                          </label>
                          <input
                            type="range"
                            min={4}
                            max={12}
                            value={slideCount}
                            onChange={(e) => setSlideCount(Number(e.target.value))}
                            className="w-full accent-[#107C41]"
                          />
                          <div className="flex justify-between text-[10px] text-zinc-400 mt-1">
                            <span>4 · concise</span>
                            <span>12 · detailed</span>
                          </div>
                        </div>

                        <div>
                          <label className="block font-semibold text-zinc-700 mb-1.5">Tone</label>
                          <select
                            value={tone}
                            onChange={(e) => setTone(e.target.value as PresentationTone)}
                            className={INPUT_CLASS}
                          >
                            <option value="executive">Executive</option>
                            <option value="analytical">Analytical</option>
                            <option value="persuasive">Persuasive</option>
                            <option value="educational">Educational</option>
                            <option value="concise">Concise</option>
                          </select>
                        </div>

                        <div>
                          <label className="block font-semibold text-zinc-700 mb-1.5">Style</label>
                          <select
                            value={style}
                            onChange={(e) => setStyle(e.target.value as PresentationStyle)}
                            className={INPUT_CLASS}
                          >
                            <option value="data-driven">Data-Driven</option>
                            <option value="storytelling">Storytelling</option>
                            <option value="minimal">Minimalist</option>
                          </select>
                        </div>

                        <div>
                          <label className="block font-semibold text-zinc-700 mb-1.5">
                            Audience
                          </label>
                          <input
                            type="text"
                            value={audience}
                            onChange={(e) => setAudience(e.target.value)}
                            className={INPUT_CLASS}
                          />
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Submit */}
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-3 border-t border-zinc-100">
                    <div className="text-[11px] text-zinc-500">
                      Includes editable slides, charts, speaker notes, and PPTX/PDF export.
                    </div>
                    <button
                      type="submit"
                      disabled={!canSubmit}
                      className="inline-flex items-center justify-center gap-2 h-10 px-5 rounded-xl bg-[#0D361C] hover:bg-[#144D28] text-white text-xs sm:text-sm font-bold shadow-xs disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer transition-colors whitespace-nowrap"
                    >
                      <Sparkles className="w-4 h-4" />
                      <span>Create Presentation</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>

              {/* Right Preview Column */}
              <aside className="lg:col-span-5 xl:col-span-4 space-y-4 lg:sticky lg:top-24">
                <div className="bg-white rounded-2xl border border-zinc-200/80 shadow-xs p-4 sm:p-5">
                  <div className="flex items-center justify-between gap-2 mb-3">
                    <div className="flex items-center gap-2">
                      <span className="w-6 h-6 rounded-lg bg-[#EAF5EE] text-[#107C41] flex items-center justify-center">
                        <LayoutTemplate className="w-3.5 h-3.5" />
                      </span>
                      <span className="text-xs font-bold text-zinc-900">Live theme preview</span>
                    </div>
                    <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-zinc-100 text-zinc-600">
                      {selectedTheme.name}
                    </span>
                  </div>
                  <div className="rounded-xl overflow-hidden shadow-sm">
                    <SlideRenderer
                      slide={PREVIEW_SLIDE}
                      themeId={themeId}
                      slideIndex={0}
                      totalSlides={7}
                      deckTitle="Preview"
                      compact
                    />
                  </div>
                  <p className="text-[10px] text-zinc-500 mt-3 leading-relaxed">
                    {selectedTheme.description}
                  </p>
                </div>

                <div className="bg-white rounded-2xl border border-zinc-200/80 shadow-xs p-4 sm:p-5">
                  <div className="text-xs font-bold text-zinc-900 mb-3 flex items-center gap-2">
                    <Sparkles className="w-3.5 h-3.5 text-[#107C41]" />
                    What you&apos;ll get
                  </div>
                  <ul className="space-y-2.5 text-[11px] text-zinc-600">
                    {[
                      {
                        icon: LayoutTemplate,
                        text: 'Editable layouts: KPIs, charts, tables, comparisons & takeaways',
                      },
                      {
                        icon: BarChart3,
                        text: 'Charts generated directly from your spreadsheet or file',
                      },
                      {
                        icon: Sparkles,
                        text: 'AI slide revisions plus speaker notes and presenter mode',
                      },
                      {
                        icon: FileText,
                        text: 'One-click export to PowerPoint (.pptx) and PDF',
                      },
                    ].map(({ icon: Icon, text }) => (
                      <li key={text} className="flex items-start gap-2.5">
                        <span className="w-5 h-5 rounded-md bg-[#F1F7F3] text-[#107C41] flex items-center justify-center flex-shrink-0 mt-0.5">
                          <Icon className="w-3 h-3" />
                        </span>
                        <span className="leading-snug">{text}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </aside>
            </form>

            {/* Saved Presentations */}
            <section className="space-y-4 pt-2">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <h2 className="text-sm sm:text-base font-bold text-zinc-900">
                    Your presentations
                  </h2>
                  <p className="text-[11px] text-zinc-500 mt-0.5">
                    Open a deck to edit slides, switch themes, or present.
                  </p>
                </div>
                {recentDecks.length > 0 && (
                  <span className="text-[11px] font-medium text-zinc-400 flex-shrink-0">
                    {recentDecks.length} total
                  </span>
                )}
              </div>

              {loadingDecks ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  {[0, 1, 2].map((i) => (
                    <div
                      key={i}
                      className="h-52 rounded-2xl bg-white border border-zinc-200 animate-pulse"
                    />
                  ))}
                </div>
              ) : recentDecks.length === 0 ? (
                <div className="bg-white rounded-2xl border border-dashed border-zinc-300 p-8 text-center">
                  <div className="w-11 h-11 mx-auto rounded-xl bg-zinc-100 text-zinc-500 flex items-center justify-center mb-3">
                    <PresentationIcon className="w-5 h-5" />
                  </div>
                  <h3 className="text-sm font-semibold text-zinc-900">No presentations yet</h3>
                  <p className="text-xs text-zinc-500 mt-1 max-w-sm mx-auto">
                    Pick a spreadsheet above and create your first deck — it will appear here as an
                    editable presentation.
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  {recentDecks.map((d) => {
                    const firstSlide = d.slides?.[0]
                    const theme = getTheme(d.themeId)
                    return (
                      <div
                        key={d.id}
                        className="group relative bg-white rounded-2xl border border-zinc-200 hover:border-emerald-300 hover:shadow-md transition-all overflow-hidden flex flex-col"
                      >
                        <Link
                          href={`/presentations/${d.id}`}
                          className="block p-3 pb-0"
                          aria-label={`Open ${d.title}`}
                        >
                          {firstSlide ? (
                            <SlideRenderer
                              slide={firstSlide}
                              themeId={d.themeId}
                              slideIndex={0}
                              totalSlides={d.slides.length}
                              deckTitle={d.title}
                              compact
                            />
                          ) : (
                            <div
                              className="w-full aspect-video rounded-lg flex items-center justify-center"
                              style={{ backgroundColor: theme.colors.surfaceAlt }}
                            >
                              <PresentationIcon
                                className="w-6 h-6"
                                style={{ color: theme.colors.primary }}
                              />
                            </div>
                          )}
                        </Link>

                        <button
                          type="button"
                          onClick={() => handleDeleteDeck(d.id)}
                          aria-label={`Delete ${d.title}`}
                          title="Delete presentation"
                          className="absolute top-4 right-4 p-1.5 rounded-lg bg-white/90 backdrop-blur border border-zinc-200 text-zinc-400 hover:text-red-600 hover:border-red-200 opacity-0 group-hover:opacity-100 focus:opacity-100 transition-all cursor-pointer z-10"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>

                        <div className="p-4 pt-3 flex-1 flex flex-col">
                          <div className="flex items-start justify-between gap-2">
                            <h3 className="text-sm font-bold text-zinc-900 line-clamp-1">
                              {d.title}
                            </h3>
                          </div>
                          {d.subtitle && (
                            <p className="text-[11px] text-zinc-500 mt-1 line-clamp-2 leading-relaxed">
                              {d.subtitle}
                            </p>
                          )}

                          <div className="mt-3 pt-3 border-t border-zinc-100 flex items-center justify-between gap-2 text-[10px] text-zinc-400">
                            <span className="inline-flex items-center gap-1.5 min-w-0">
                              <span
                                className="w-2 h-2 rounded-full flex-shrink-0"
                                style={{ backgroundColor: theme.colors.titleSlideBg }}
                              />
                              <span className="truncate">
                                {d.slides?.length || 0}{' '}
                                {d.slides?.length === 1 ? 'slide' : 'slides'} · {theme.name}
                              </span>
                            </span>
                            <Link
                              href={`/presentations/${d.id}`}
                              className="inline-flex items-center gap-1 text-[11px] font-bold text-[#107C41] hover:text-[#0D361C] flex-shrink-0"
                            >
                              Open Studio
                              <ArrowRight className="w-3 h-3" />
                            </Link>
                          </div>
                        </div>
                      </div>
                    )
                  })}
                </div>
              )}
            </section>
          </>
        )}
      </main>
    </div>
  )
}
