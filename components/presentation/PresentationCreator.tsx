'use client'

import { useEffect, useState, useRef } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import Sidebar from '@/components/dashboard/Sidebar'
import { listThemes } from '@/lib/presentation/themes'
import {
  PresentationDeck,
  PresentationStyle,
  PresentationThemeId,
  PresentationTone,
} from '@/lib/presentation/types'
import { usePresentationStore } from '@/lib/store/usePresentationStore'

interface SpreadsheetOption {
  id: string
  title: string
  updated_at?: string
  metadata?: { chartCount?: number }
}

interface PresentationCreatorProps {
  userEmail?: string | null
  userName?: string
  initialSpreadsheetId?: string
}

export default function PresentationCreator({
  userEmail = null,
  userName,
  initialSpreadsheetId,
}: PresentationCreatorProps) {
  const router = useRouter()
  const fileInputRef = useRef<HTMLInputElement>(null)
  const { generateDeck, isGenerating, generationStage, error, clearError } =
    usePresentationStore()

  const [mobileOpen, setMobileOpen] = useState(false)
  const [sourceMode, setSourceMode] = useState<'prompt' | 'spreadsheet' | 'upload'>(
    initialSpreadsheetId ? 'spreadsheet' : 'prompt'
  )

  const [prompt, setPrompt] = useState('')
  const [title, setTitle] = useState('')
  const [audience, setAudience] = useState('Executive & Stakeholders')
  const [purpose, setPurpose] = useState('Data-driven insights and decision support')
  const [slideCount, setSlideCount] = useState(7)
  const [tone, setTone] = useState<PresentationTone>('executive')
  const [style, setStyle] = useState<PresentationStyle>('data-driven')
  const [language, setLanguage] = useState('English')
  const [themeId, setThemeId] = useState<PresentationThemeId>('corporate')
  const [additionalInstructions, setAdditionalInstructions] = useState('')

  const [selectedFile, setSelectedFile] = useState<File | null>(null)
  const [spreadsheets, setSpreadsheets] = useState<SpreadsheetOption[]>([])
  const [selectedSpreadsheetId, setSelectedSpreadsheetId] = useState(
    initialSpreadsheetId || ''
  )
  const [recentDecks, setRecentDecks] = useState<PresentationDeck[]>([])
  const [loadingDecks, setLoadingDecks] = useState(true)

  const themes = listThemes()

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
        if (active) setLoadingDecks(false)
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

    if (sourceMode === 'upload') {
      if (!selectedFile) return
      const formData = new FormData()
      formData.append('file', selectedFile)
      formData.append(
        'prompt',
        prompt.trim() || `Analyze ${selectedFile.name} and build an executive presentation`
      )
      if (title.trim()) formData.append('title', title.trim())
      formData.append('themeId', themeId)
      formData.append(
        'config',
        JSON.stringify({
          audience,
          purpose,
          slideCount,
          tone,
          style,
          language,
          additionalInstructions: additionalInstructions.trim() || undefined,
        })
      )
      created = await generateDeck(formData)
    } else {
      created = await generateDeck({
        prompt:
          prompt.trim() ||
          (sourceMode === 'spreadsheet'
            ? 'Analyze this Metron spreadsheet and its charts into a clear executive presentation'
            : ''),
        title: title.trim() || undefined,
        spreadsheetId: sourceMode === 'spreadsheet' ? selectedSpreadsheetId : undefined,
        themeId,
        config: {
          audience,
          purpose,
          slideCount,
          tone,
          style,
          language,
          additionalInstructions: additionalInstructions.trim() || undefined,
        },
      })
    }

    if (created) {
      router.push(`/presentations/${created.id}`)
    }
  }

  const handleDeleteDeck = async (id: string) => {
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

  return (
    <div className="min-h-screen bg-[#F8FAF8] flex">
      <Sidebar
        userEmail={userEmail}
        userName={userName}
        mobileOpen={mobileOpen}
        onCloseMobile={() => setMobileOpen(false)}
      />

      <div className="flex-1 lg:pl-64 flex flex-col min-w-0">
        {/* Top Header */}
        <header className="h-16 bg-white/90 backdrop-blur-md border-b border-[#E5EAE7] px-6 flex items-center justify-between sticky top-0 z-30">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="lg:hidden p-2 rounded-lg text-zinc-600 hover:bg-zinc-100 cursor-pointer"
              aria-label="Open menu"
            >
              ☰
            </button>
            <div>
              <h1 className="text-sm font-bold text-zinc-900">AI Presentation Studio</h1>
              <p className="text-[11px] text-zinc-500">
                Transform prompts, CSV/Excel datasets, and Metron charts into editable decks
              </p>
            </div>
          </div>

          <Link
            href="/dashboard"
            className="text-xs font-semibold text-zinc-600 hover:text-[#0D361C] px-3 py-1.5 rounded-lg hover:bg-[#F2F6F3] transition-colors"
          >
            ← Back to Dashboard
          </Link>
        </header>

        <main className="p-6 max-w-6xl w-full mx-auto space-y-8">
          {/* Creation Card */}
          <form
            onSubmit={handleGenerate}
            className="bg-white rounded-2xl border border-[#E2E8E4] shadow-xs p-6 space-y-6"
          >
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#EAEFEA] pb-4">
              <div>
                <h2 className="text-base font-bold text-zinc-900">Create New Presentation</h2>
                <p className="text-xs text-zinc-500 mt-0.5">
                  Choose your data source, configure narrative & theme, and generate editable slides.
                </p>
              </div>

              {/* Source Mode Tabs */}
              <div className="inline-flex rounded-xl bg-[#F4F7F4] p-1 border border-[#E2E8E4]">
                {[
                  { id: 'prompt', label: 'Prompt' },
                  { id: 'spreadsheet', label: 'Metron Sheet & Charts' },
                  { id: 'upload', label: 'Upload CSV / Excel' },
                ].map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setSourceMode(tab.id as 'prompt' | 'spreadsheet' | 'upload')}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                      sourceMode === tab.id
                        ? 'bg-[#0D361C] text-white shadow-2xs'
                        : 'text-zinc-600 hover:text-zinc-900'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>

            {error && (
              <div className="rounded-xl bg-red-50 border border-red-200 px-4 py-3 text-xs text-red-700">
                {error}
              </div>
            )}

            {/* Source-specific input */}
            {sourceMode === 'spreadsheet' && (
              <div>
                <label className="block text-xs font-semibold text-zinc-700 mb-1.5">
                  Select Metron Spreadsheet (automatically includes saved charts)
                </label>
                <select
                  value={selectedSpreadsheetId}
                  onChange={(e) => setSelectedSpreadsheetId(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-zinc-200 text-xs text-zinc-900 bg-white focus:outline-none focus:ring-2 focus:ring-[#107C41]/30"
                >
                  {spreadsheets.length === 0 && <option value="">No saved spreadsheets found</option>}
                  {spreadsheets.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.title}
                      {s.metadata?.chartCount ? ` (${s.metadata.chartCount} charts)` : ''}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {sourceMode === 'upload' && (
              <div>
                <label className="block text-xs font-semibold text-zinc-700 mb-1.5">
                  Upload CSV or Excel Workbook (.csv, .xlsx, .xls)
                </label>
                <div
                  onClick={() => fileInputRef.current?.click()}
                  className="border-2 border-dashed border-[#DCE5DF] hover:border-[#107C41] rounded-xl p-5 text-center cursor-pointer bg-[#FAFBF9] transition-colors"
                >
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept=".csv,.xlsx,.xls"
                    className="hidden"
                    onChange={(e) => setSelectedFile(e.target.files?.[0] || null)}
                  />
                  <div className="text-xs font-semibold text-zinc-800">
                    {selectedFile ? `Selected: ${selectedFile.name}` : 'Click to choose a CSV or Excel file'}
                  </div>
                  <div className="text-[11px] text-zinc-500 mt-1">
                    Metron deterministically analyzes columns, totals, trends, and outliers before generating slides.
                  </div>
                </div>
              </div>
            )}

            {/* Prompt */}
            <div>
              <label className="block text-xs font-semibold text-zinc-700 mb-1.5">
                Presentation Goal / Prompt
              </label>
              <textarea
                rows={3}
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                required={sourceMode === 'prompt'}
                placeholder="e.g., Create a Q4 executive performance review highlighting top revenue drivers, regional comparisons, and 3 actionable recommendations..."
                className="w-full px-3.5 py-2.5 rounded-xl border border-zinc-200 text-xs text-zinc-900 focus:outline-none focus:ring-2 focus:ring-[#107C41]/30"
              />
            </div>

            {/* Configuration Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 text-xs">
              <div>
                <label className="block font-semibold text-zinc-700 mb-1">Deck Title (Optional)</label>
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Auto-generated if blank"
                  className="w-full px-3 py-2 rounded-xl border border-zinc-200 text-zinc-900"
                />
              </div>

              <div>
                <label className="block font-semibold text-zinc-700 mb-1">Target Audience</label>
                <input
                  type="text"
                  value={audience}
                  onChange={(e) => setAudience(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-zinc-200 text-zinc-900"
                />
              </div>

              <div>
                <label className="block font-semibold text-zinc-700 mb-1">Tone</label>
                <select
                  value={tone}
                  onChange={(e) => setTone(e.target.value as PresentationTone)}
                  className="w-full px-3 py-2 rounded-xl border border-zinc-200 bg-white text-zinc-900"
                >
                  <option value="executive">Executive</option>
                  <option value="analytical">Analytical</option>
                  <option value="persuasive">Persuasive</option>
                  <option value="educational">Educational</option>
                  <option value="concise">Concise</option>
                </select>
              </div>

              <div>
                <label className="block font-semibold text-zinc-700 mb-1">
                  Slides ({slideCount})
                </label>
                <input
                  type="range"
                  min={4}
                  max={12}
                  value={slideCount}
                  onChange={(e) => setSlideCount(Number(e.target.value))}
                  className="w-full accent-[#107C41] mt-2"
                />
              </div>

              <div>
                <label className="block font-semibold text-zinc-700 mb-1">Style</label>
                <select
                  value={style}
                  onChange={(e) => setStyle(e.target.value as PresentationStyle)}
                  className="w-full px-3 py-2 rounded-xl border border-zinc-200 bg-white text-zinc-900"
                >
                  <option value="data-driven">Data-Driven</option>
                  <option value="storytelling">Storytelling</option>
                  <option value="minimal">Minimalist</option>
                </select>
              </div>

              <div>
                <label className="block font-semibold text-zinc-700 mb-1">Language</label>
                <input
                  type="text"
                  value={language}
                  onChange={(e) => setLanguage(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-zinc-200 text-zinc-900"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block font-semibold text-zinc-700 mb-1">
                  Purpose / Additional Instructions
                </label>
                <input
                  type="text"
                  value={additionalInstructions || purpose}
                  onChange={(e) => {
                    setPurpose(e.target.value)
                    setAdditionalInstructions(e.target.value)
                  }}
                  className="w-full px-3 py-2 rounded-xl border border-zinc-200 text-zinc-900"
                />
              </div>
            </div>

            {/* Theme Swatches */}
            <div>
              <label className="block text-xs font-semibold text-zinc-700 mb-2">
                Presentation Theme
              </label>
              <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2.5">
                {themes.map((t) => {
                  const selected = themeId === t.id
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setThemeId(t.id)}
                      className={`p-2.5 rounded-xl border text-left transition-all cursor-pointer ${
                        selected
                          ? 'border-[#107C41] ring-2 ring-[#107C41]/20 bg-[#EAF5EE]/40'
                          : 'border-zinc-200 hover:border-zinc-300 bg-white'
                      }`}
                    >
                      <div className="flex items-center gap-1.5 mb-1.5">
                        <span
                          className="w-3.5 h-3.5 rounded-full border border-black/10"
                          style={{ backgroundColor: t.colors.titleSlideBg }}
                        />
                        <span
                          className="w-3.5 h-3.5 rounded-full border border-black/10"
                          style={{ backgroundColor: t.colors.secondary }}
                        />
                        <span
                          className="w-3.5 h-3.5 rounded-full border border-black/10"
                          style={{ backgroundColor: t.colors.background }}
                        />
                      </div>
                      <div className="text-[11px] font-bold text-zinc-900 truncate">{t.name}</div>
                    </button>
                  )
                })}
              </div>
            </div>

            {/* Submit */}
            <div className="flex items-center justify-between pt-2">
              <div className="text-xs text-zinc-500">
                {isGenerating ? generationStage : 'Generates editable JSON slides + PPTX & PDF export.'}
              </div>
              <button
                type="submit"
                disabled={
                  isGenerating ||
                  (sourceMode === 'upload' && !selectedFile) ||
                  (sourceMode === 'spreadsheet' && !selectedSpreadsheetId)
                }
                className="px-5 py-2.5 rounded-xl bg-[#0D361C] hover:bg-[#144D28] text-white text-xs font-bold shadow-xs disabled:opacity-50 cursor-pointer transition-colors"
              >
                {isGenerating ? 'Generating Presentation...' : 'Generate Presentation →'}
              </button>
            </div>
          </form>

          {/* Recent Presentations */}
          <section className="space-y-3">
            <h2 className="text-sm font-bold text-zinc-900">Saved Presentations</h2>
            {loadingDecks ? (
              <div className="text-xs text-zinc-500">Loading saved presentations...</div>
            ) : recentDecks.length === 0 ? (
              <div className="bg-white rounded-2xl border border-[#E2E8E4] p-6 text-xs text-zinc-500">
                No presentations saved yet. Create your first deck above!
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {recentDecks.map((d) => (
                  <div
                    key={d.id}
                    className="bg-white rounded-2xl border border-[#E2E8E4] p-4 flex flex-col justify-between hover:shadow-md transition-shadow"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2 mb-1.5">
                        <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-md bg-[#EAF5EE] text-[#0D361C]">
                          {d.themeId}
                        </span>
                        <span className="text-[10px] text-zinc-400">
                          {d.slides.length} slides
                        </span>
                      </div>
                      <h3 className="text-sm font-bold text-zinc-900 line-clamp-1">{d.title}</h3>
                      {d.subtitle && (
                        <p className="text-xs text-zinc-500 mt-1 line-clamp-2">{d.subtitle}</p>
                      )}
                    </div>

                    <div className="mt-4 pt-3 border-t border-zinc-100 flex items-center justify-between">
                      <Link
                        href={`/presentations/${d.id}`}
                        className="text-xs font-bold text-[#107C41] hover:underline"
                      >
                        Open Studio →
                      </Link>
                      <button
                        type="button"
                        onClick={() => handleDeleteDeck(d.id)}
                        className="text-[11px] text-zinc-400 hover:text-red-600 cursor-pointer"
                      >
                        Delete
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </main>
      </div>
    </div>
  )
}
