'use client'

import { useEffect, useState, useRef } from 'react'
import Image from 'next/image'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import SignOutButton from '@/components/SignOutButton'
import { listThemes } from '@/lib/presentation/themes'
import {
  PresentationDeck,
  PresentationStyle,
  PresentationThemeId,
  PresentationTone,
} from '@/lib/presentation/types'
import { usePresentationStore } from '@/lib/store/usePresentationStore'
import PresentationGeneratingState from './PresentationGeneratingState'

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

  const displayIdentity = userEmail || userName || 'Account'

  const [sourceMode, setSourceMode] = useState<'spreadsheet' | 'upload'>('spreadsheet')
  const [focusNote, setFocusNote] = useState('')
  const [showAdvanced, setShowAdvanced] = useState(false)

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

  const canSubmit =
    !isGenerating &&
    ((sourceMode === 'spreadsheet' && Boolean(selectedSpreadsheetId)) ||
      (sourceMode === 'upload' && Boolean(selectedFile)))

  return (
    <div className="min-h-screen bg-[#F8FAF8] text-[#0D1F14] flex flex-col font-sans">
      {/* Clean Top Header */}
      <header className="sticky top-0 z-30 h-16 bg-white/95 backdrop-blur border-b border-[#E5EAE7] px-4 sm:px-8 flex items-center justify-between">
        <div className="flex items-center gap-4">
          <Link href="/dashboard" className="flex items-center gap-2">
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
          <span className="hidden sm:inline-block h-4 w-px bg-zinc-200" />
          <span className="hidden sm:inline-block text-xs font-semibold text-zinc-600">
            Presentations
          </span>
        </div>

        <div className="flex items-center gap-3">
          <Link
            href="/dashboard"
            className="text-xs font-semibold text-zinc-600 hover:text-[#0D361C] px-3 py-1.5 rounded-xl hover:bg-[#F2F6F3] transition-colors"
          >
            ← Back to Dashboard
          </Link>

          <div className="hidden sm:flex items-center gap-2 pl-3 border-l border-[#E5EAE7]">
            <div className="w-7 h-7 rounded-full bg-[#0D361C] text-white flex items-center justify-center font-bold text-xs">
              {displayIdentity.charAt(0).toUpperCase()}
            </div>
            <span className="text-xs font-medium text-zinc-700 max-w-[140px] truncate" title={userEmail || undefined}>
              {displayIdentity}
            </span>
            <SignOutButton className="p-1 border-0 hover:bg-red-50 text-zinc-400 hover:text-red-600 rounded-lg text-xs" />
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-4xl w-full mx-auto px-4 sm:px-6 py-8 sm:py-10 space-y-10">
        {/* Intro */}
        <div className="space-y-1.5">
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[#0D1F14]">
            Create a Presentation
          </h1>
          <p className="text-xs sm:text-sm text-zinc-500">
            Pick one of your spreadsheets or upload an Excel/CSV file. Metron turns your data and charts into an editable slide deck.
          </p>
        </div>

        {/* Focused Creation Card */}
        {isGenerating ? (
          <PresentationGeneratingState stage={generationStage} />
        ) : (
        <form
          onSubmit={handleGenerate}
          className="bg-white rounded-2xl border border-[#DCE5DF] shadow-xs p-5 sm:p-7 space-y-6"
        >
          {/* Source Switcher */}
          <div className="flex items-center justify-between gap-3 flex-wrap">
            <span className="text-xs font-bold text-zinc-800 uppercase tracking-wider">
              1. Choose Data Source
            </span>

            <div className="inline-flex rounded-xl bg-[#F4F7F4] p-1 border border-[#E2E8E4]">
              <button
                type="button"
                onClick={() => setSourceMode('spreadsheet')}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                  sourceMode === 'spreadsheet'
                    ? 'bg-[#0D361C] text-white shadow-2xs'
                    : 'text-zinc-600 hover:text-zinc-900'
                }`}
              >
                From Metron Sheet
              </button>
              <button
                type="button"
                onClick={() => setSourceMode('upload')}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                  sourceMode === 'upload'
                    ? 'bg-[#0D361C] text-white shadow-2xs'
                    : 'text-zinc-600 hover:text-zinc-900'
                }`}
              >
                Upload CSV / Excel
              </button>
            </div>
          </div>

          {error && (
            <div className="rounded-xl bg-red-50 border border-red-200 px-4 py-3 text-xs text-red-700">
              {error}
            </div>
          )}

          {/* Source Picker */}
          {sourceMode === 'spreadsheet' ? (
            <div>
              {loadingSheets ? (
                <div className="px-4 py-3 rounded-xl border border-zinc-200 bg-zinc-50 text-xs text-zinc-500">
                  Loading your spreadsheets…
                </div>
              ) : spreadsheets.length === 0 ? (
                <div className="p-4 rounded-xl border border-dashed border-zinc-300 bg-[#FAFBF9] flex items-center justify-between gap-4">
                  <div className="text-xs text-zinc-600">
                    You don&apos;t have any saved spreadsheets yet. Create one on the dashboard or upload a CSV/Excel file.
                  </div>
                  <Link
                    href="/dashboard"
                    className="px-3 py-1.5 rounded-lg bg-[#0D361C] text-white text-xs font-semibold whitespace-nowrap"
                  >
                    Go to Dashboard
                  </Link>
                </div>
              ) : (
                <select
                  value={selectedSpreadsheetId}
                  onChange={(e) => setSelectedSpreadsheetId(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-zinc-200 text-xs sm:text-sm text-zinc-900 bg-white focus:outline-none focus:ring-2 focus:ring-[#107C41]/25 focus:border-[#107C41]"
                >
                  {spreadsheets.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.title}
                      {s.metadata?.chartCount ? ` (${s.metadata.chartCount} charts)` : ''}
                    </option>
                  ))}
                </select>
              )}
            </div>
          ) : (
            <div
              onClick={() => fileInputRef.current?.click()}
              className="border-2 border-dashed border-[#D3E0D7] hover:border-[#107C41] rounded-xl p-6 text-center cursor-pointer bg-[#FAFBF9] transition-colors"
            >
              <input
                ref={fileInputRef}
                type="file"
                accept=".csv,.xlsx,.xls"
                className="hidden"
                onChange={(e) => setSelectedFile(e.target.files?.[0] || null)}
              />
              <div className="text-xs sm:text-sm font-semibold text-zinc-800">
                {selectedFile ? `Selected: ${selectedFile.name}` : 'Click to upload a .csv or .xlsx file'}
              </div>
              <div className="text-[11px] text-zinc-500 mt-1">
                Metron analyzes your data automatically and builds slides with charts.
              </div>
            </div>
          )}

          {/* Optional Focus Input */}
          <div>
            <label className="block text-xs font-semibold text-zinc-700 mb-1.5">
              2. What should this presentation highlight?{' '}
              <span className="font-normal text-zinc-400">(Optional)</span>
            </label>
            <input
              type="text"
              value={focusNote}
              onChange={(e) => setFocusNote(e.target.value)}
              placeholder="Leave blank for an automatic executive summary, or add a focus (e.g. Q4 revenue growth)"
              className="w-full px-3.5 py-2.5 rounded-xl border border-zinc-200 text-xs sm:text-sm text-zinc-900 placeholder:text-zinc-400 focus:outline-none focus:ring-2 focus:ring-[#107C41]/25 focus:border-[#107C41]"
            />
          </div>

          {/* Theme Selector */}
          <div>
            <label className="block text-xs font-semibold text-zinc-700 mb-2">
              3. Theme
            </label>
            <div className="flex flex-wrap gap-2">
              {themes.map((t) => {
                const selected = themeId === t.id
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setThemeId(t.id)}
                    className={`inline-flex items-center gap-2 px-3 py-2 rounded-xl border text-xs font-semibold transition-all cursor-pointer ${
                      selected
                        ? 'border-[#107C41] ring-2 ring-[#107C41]/20 bg-[#EAF5EE]/60 text-[#0D361C]'
                        : 'border-zinc-200 hover:border-zinc-300 bg-white text-zinc-700'
                    }`}
                  >
                    <span
                      className="w-3 h-3 rounded-full border border-black/10 flex-shrink-0"
                      style={{ backgroundColor: t.colors.titleSlideBg }}
                    />
                    <span>{t.name}</span>
                  </button>
                )
              })}
            </div>
          </div>

          {/* Collapsible Advanced Options */}
          <div className="pt-1 border-t border-[#EEF2EF]">
            <button
              type="button"
              onClick={() => setShowAdvanced((v) => !v)}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-zinc-500 hover:text-zinc-800 cursor-pointer py-1"
            >
              <span>{showAdvanced ? '▾' : '▸'}</span>
              <span>Customize slides &amp; tone (optional)</span>
            </button>

            {showAdvanced && (
              <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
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
                  <label className="block font-semibold text-zinc-700 mb-1">Audience</label>
                  <input
                    type="text"
                    value={audience}
                    onChange={(e) => setAudience(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-zinc-200 text-zinc-900"
                  />
                </div>
              </div>
            )}
          </div>

          {/* Primary Action */}
          <div className="flex items-center justify-between gap-4 pt-2">
            <div className="text-xs text-zinc-500">
              {isGenerating ? generationStage : 'Includes editable slides, charts, and PPTX/PDF export.'}
            </div>
            <button
              type="submit"
              disabled={!canSubmit}
              className="px-5 py-2.5 rounded-xl bg-[#0D361C] hover:bg-[#144D28] text-white text-xs sm:text-sm font-bold shadow-xs disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer transition-colors whitespace-nowrap"
            >
              {isGenerating ? 'Creating Presentation…' : 'Create Presentation →'}
            </button>
          </div>
        </form>
        )}

        {/* Saved Presentations */}
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-zinc-900">Saved Presentations</h2>
            {recentDecks.length > 0 && (
              <span className="text-[11px] text-zinc-400">{recentDecks.length} total</span>
            )}
          </div>

          {loadingDecks ? (
            <div className="text-xs text-zinc-500">Loading saved presentations…</div>
          ) : recentDecks.length === 0 ? (
            <div className="bg-white rounded-2xl border border-[#E2E8E4] p-6 text-xs text-zinc-500">
              No presentations saved yet. Select a spreadsheet above to create your first deck.
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {recentDecks.map((d) => (
                <div
                  key={d.id}
                  className="bg-white rounded-2xl border border-[#E2E8E4] p-4 flex flex-col justify-between hover:border-[#107C41]/50 hover:shadow-sm transition-all"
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
  )
}
