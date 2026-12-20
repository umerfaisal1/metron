'use client'

import { useState, useEffect, useRef } from 'react'
import Image from 'next/image'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import SignOutButton from '@/components/SignOutButton'
import ImportModal from '@/components/dashboard/ImportModal'
import { parseSpreadsheetBuffer } from '@/lib/spreadsheet/fileParser'
import { ColumnDef } from '@/components/spreadsheet/ExcelSpreadsheet'
import { getTheme } from '@/lib/presentation/themes'
import { PresentationSlide, PresentationThemeId } from '@/lib/presentation/types'
import lottie from 'lottie-web'
import calculatorAnimation from '@/assets/animations/Modified Calculator & Graphs.json'
import {
  Sparkles,
  Table2,
  Presentation as PresentationIcon,
  ArrowRight,
  Paperclip,
  Plus,
  Upload,
  Trash2,
  Loader2,
  FileSpreadsheet,
} from 'lucide-react'

interface SpreadsheetSummary {
  id: string
  title: string
  prompt?: string | null
  columns?: ColumnDef[]
  data?: Array<Array<string | number | boolean>>
  created_at?: string
  updated_at?: string
  metadata?: {
    summary?: string
    notes?: string
    chartCount?: number
    hasCharts?: boolean
    [key: string]: unknown
  }
}

interface PresentationSummary {
  id: string
  title: string
  subtitle?: string
  themeId?: string
  slides?: PresentationSlide[]
  updatedAt?: string
  updated_at?: string
}

type DashboardTab = 'create' | 'spreadsheets' | 'presentations'

interface DashboardViewProps {
  userEmail?: string | null
  userName?: string
}

const PLAYFUL_GENERATION_MESSAGES = [
  'Making your spreadsheet…',
  'Crunching the numbers…',
  'Working harder…',
  'Teaching cells to behave…',
  'Polishing formulas & charts…',
  'Almost there…',
]

const formatDate = (value?: string) => {
  if (!value) return ''
  const d = new Date(value)
  if (Number.isNaN(d.getTime())) return ''
  return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })
}

function DeckThumbnail({ deck }: { deck: PresentationSummary }) {
  const theme = getTheme(deck.themeId as PresentationThemeId | undefined)
  const firstSlide = deck.slides?.[0]
  const isTitle = firstSlide?.layout === 'title'
  const layout = firstSlide?.layout || 'executive_summary'
  const title = firstSlide?.title || deck.title
  const subtitle = firstSlide?.subtitle || deck.subtitle
  const slideCount = Array.isArray(deck.slides) ? deck.slides.length : 0

  return (
    <div
      className="relative w-full aspect-video rounded-lg overflow-hidden border select-none"
      style={{
        backgroundColor: isTitle ? theme.colors.titleSlideBg : theme.colors.background,
        borderColor: isTitle ? theme.colors.titleSlideBg : theme.colors.border,
        color: isTitle ? theme.colors.titleSlideText : theme.colors.textPrimary,
      }}
    >
      {!isTitle && (
        <div className="h-[3px] w-full" style={{ backgroundColor: theme.colors.secondary }} />
      )}

      {isTitle ? (
        <div className="h-[calc(100%_-_3px)] flex flex-col justify-center px-4 py-3">
          <div
            className="w-7 h-1 rounded-full mb-2"
            style={{ backgroundColor: theme.colors.accent }}
          />
          <div className="text-xs font-bold leading-tight line-clamp-2">{title}</div>
          {subtitle && (
            <div className="text-[9px] mt-1 leading-snug line-clamp-2 opacity-75">
              {subtitle}
            </div>
          )}
        </div>
      ) : (
        <div className="p-3 flex flex-col gap-2 h-[calc(100%_-_3px)]">
          <div className="min-w-0">
            <div className="text-[11px] font-bold leading-tight line-clamp-1">{title}</div>
            {subtitle && (
              <div
                className="text-[8px] mt-0.5 line-clamp-1"
                style={{ color: theme.colors.textMuted }}
              >
                {subtitle}
              </div>
            )}
          </div>

          <div className="flex-1 min-h-0">
            {layout === 'kpi_grid' ? (
              <div className="grid grid-cols-3 gap-1.5">
                {[0, 1, 2].map((i) => (
                  <div
                    key={i}
                    className="rounded-md border px-1.5 py-1.5"
                    style={{
                      backgroundColor: theme.colors.surface,
                      borderColor: theme.colors.border,
                    }}
                  >
                    <div
                      className="h-1 w-2/3 rounded-full mb-1"
                      style={{ backgroundColor: theme.colors.border }}
                    />
                    <div
                      className="h-1.5 w-1/2 rounded-full"
                      style={{ backgroundColor: theme.colors.primary, opacity: 0.8 }}
                    />
                  </div>
                ))}
              </div>
            ) : layout === 'chart_focus' ? (
              <div
                className="h-full rounded-md border flex items-end gap-1 px-2 pb-1.5"
                style={{
                  backgroundColor: theme.colors.surface,
                  borderColor: theme.colors.border,
                }}
              >
                {[45, 72, 56, 88, 64, 95].map((h, i) => (
                  <span
                    key={i}
                    className="flex-1 rounded-t-sm"
                    style={{
                      height: `${h}%`,
                      backgroundColor: theme.chartPalette[i % theme.chartPalette.length],
                      opacity: 0.9,
                    }}
                  />
                ))}
              </div>
            ) : layout === 'table' ? (
              <div
                className="rounded-md border overflow-hidden"
                style={{ borderColor: theme.colors.border }}
              >
                <div className="h-2.5" style={{ backgroundColor: theme.colors.primary }} />
                {[0, 1].map((i) => (
                  <div
                    key={i}
                    className="flex gap-1 px-1.5 py-1"
                    style={{
                      backgroundColor: i % 2 ? theme.colors.surface : theme.colors.background,
                      borderTop: `1px solid ${theme.colors.border}`,
                    }}
                  >
                    {[0, 1, 2].map((c) => (
                      <span
                        key={c}
                        className="h-1 flex-1 rounded-full"
                        style={{ backgroundColor: theme.colors.border }}
                      />
                    ))}
                  </div>
                ))}
              </div>
            ) : layout === 'two_column' || layout === 'comparison' ? (
              <div className="grid grid-cols-2 gap-1.5 h-full">
                {[0, 1].map((i) => (
                  <div
                    key={i}
                    className="rounded-md border p-1.5 space-y-1"
                    style={{
                      backgroundColor:
                        i === 0 ? theme.colors.surface : theme.colors.surfaceAlt,
                      borderColor: theme.colors.border,
                    }}
                  >
                    {[0, 1, 2].map((l) => (
                      <div key={l} className="flex items-center gap-1">
                        <span
                          className="w-1 h-1 rounded-full flex-shrink-0"
                          style={{ backgroundColor: theme.colors.secondary }}
                        />
                        <span
                          className="h-1 rounded-full flex-1"
                          style={{ backgroundColor: theme.colors.border }}
                        />
                      </div>
                    ))}
                  </div>
                ))}
              </div>
            ) : (
              <div className="space-y-1.5">
                {(firstSlide?.bullets && firstSlide.bullets.length > 0
                  ? firstSlide.bullets.slice(0, 2)
                  : ['Key insight one', 'Key insight two']
                ).map((b, i) => (
                  <div key={i} className="flex items-center gap-1.5">
                    <span
                      className="w-1 h-1 rounded-full flex-shrink-0"
                      style={{ backgroundColor: theme.colors.secondary }}
                    />
                    <span
                      className="text-[8px] leading-none truncate"
                      style={{ color: theme.colors.textSecondary }}
                    >
                      {b}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {slideCount > 0 && (
        <span
          className="absolute bottom-1.5 right-1.5 text-[9px] font-semibold px-1.5 py-0.5 rounded-md"
          style={{
            backgroundColor: isTitle ? 'rgba(255,255,255,0.14)' : 'rgba(0,0,0,0.05)',
            color: isTitle ? theme.colors.titleSlideText : theme.colors.textMuted,
          }}
        >
          {slideCount} {slideCount === 1 ? 'slide' : 'slides'}
        </span>
      )}
    </div>
  )
}

export default function DashboardView({
  userEmail = null,
  userName,
}: DashboardViewProps) {
  const displayIdentity = userEmail || userName || 'Account'
  const router = useRouter()
  const fileInputRef = useRef<HTMLInputElement>(null)
  const createSectionRef = useRef<HTMLElement | null>(null)
  const lottieContainerRef = useRef<HTMLDivElement | null>(null)
  const lottieAnimRef = useRef<ReturnType<typeof lottie.loadAnimation> | null>(null)
  const [lottieTransform, setLottieTransform] = useState<{
    dx: number
    dy: number
    scale: number
    messageTop: number
  } | null>(null)
  const [messageIndex, setMessageIndex] = useState(0)
  const [activeTab, setActiveTab] = useState<DashboardTab>('create')
  const [promptInput, setPromptInput] = useState('')
  const [isGenerating, setIsGenerating] = useState(false)
  const [generateError, setGenerateError] = useState<string | null>(null)
  const [isUploading, setIsUploading] = useState(false)
  const [isCreatingBlank, setIsCreatingBlank] = useState(false)
  const [savedSheets, setSavedSheets] = useState<SpreadsheetSummary[]>([])
  const [loadingSheets, setLoadingSheets] = useState(true)
  const [savedPresentations, setSavedPresentations] = useState<PresentationSummary[]>([])
  const [loadingPresentations, setLoadingPresentations] = useState(true)
  const [isImportModalOpen, setIsImportModalOpen] = useState(false)

  // Lottie: paused on the create tab, plays once generation starts
  useEffect(() => {
    if (activeTab !== 'create') return
    const container = lottieContainerRef.current
    if (!container) return

    const anim = lottie.loadAnimation({
      container,
      renderer: 'svg',
      loop: true,
      autoplay: false,
      animationData: calculatorAnimation,
    })
    anim.goToAndStop(0, true)
    lottieAnimRef.current = anim

    return () => {
      anim.destroy()
      lottieAnimRef.current = null
    }
  }, [activeTab])

  useEffect(() => {
    const anim = lottieAnimRef.current
    if (!anim) return
    if (isGenerating) {
      anim.goToAndStop(0, true)
      anim.play()
    } else {
      anim.goToAndStop(0, true)
    }
  }, [isGenerating, activeTab])

  // Rotate playful status lines while generating
  useEffect(() => {
    if (!isGenerating) return
    const interval = setInterval(() => {
      setMessageIndex((prev) => (prev + 1) % PLAYFUL_GENERATION_MESSAGES.length)
    }, 2200)
    return () => clearInterval(interval)
  }, [isGenerating])

  const computeLottieTarget = () => {
    const section = createSectionRef.current
    const el = lottieContainerRef.current
    if (!section || !el) return

    const rect = el.getBoundingClientRect()
    const sectionRect = section.getBoundingClientRect()
    const targetSize = Math.min(Math.max(280, window.innerWidth * 0.52), 540)
    const scale = targetSize / rect.width
    const verticalOffset = Math.min(56, sectionRect.height * 0.08)
    const targetCenterY = sectionRect.height / 2 - verticalOffset
    const baseCenterY = rect.top - sectionRect.top + rect.height / 2
    const baseCenterX = rect.left - sectionRect.left + rect.width / 2
    const dx = sectionRect.width / 2 - baseCenterX
    const dy = targetCenterY - baseCenterY
    const messageTop =
      targetCenterY + (rect.height * scale) / 2 + Math.max(16, sectionRect.height * 0.025)

    setLottieTransform({ dx, dy, scale, messageTop })
  }

  // Fetch saved spreadsheets and presentations
  useEffect(() => {
    let isMounted = true

    const fetchWorkspace = async () => {
      const [sheetsRes, presentationsRes] = await Promise.allSettled([
        fetch('/api/spreadsheets'),
        fetch('/api/presentations'),
      ])

      if (!isMounted) return

      if (sheetsRes.status === 'fulfilled' && sheetsRes.value.ok) {
        try {
          const json = await sheetsRes.value.json()
          if (Array.isArray(json.spreadsheets)) {
            setSavedSheets(json.spreadsheets)
          }
        } catch (e) {
          console.warn('Could not parse spreadsheets response:', e)
        }
      }
      setLoadingSheets(false)

      if (presentationsRes.status === 'fulfilled' && presentationsRes.value.ok) {
        try {
          const json = await presentationsRes.value.json()
          if (Array.isArray(json.presentations)) {
            setSavedPresentations(json.presentations)
          }
        } catch (e) {
          console.warn('Could not parse presentations response:', e)
        }
      }
      setLoadingPresentations(false)
    }

    fetchWorkspace()
    return () => {
      isMounted = false
    }
  }, [])

  // Generate spreadsheet with Gemini and navigate to /sheets/[id]
  const handleGenerate = async (customPrompt?: string) => {
    const promptToUse = (customPrompt || promptInput).trim()
    if (!promptToUse) return

    computeLottieTarget()
    setMessageIndex(0)
    setIsGenerating(true)
    setGenerateError(null)

    try {
      const res = await fetch('/api/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt: promptToUse, saveToDb: true }),
      })

      const json = await res.json()

      if (!res.ok || json.error) {
        throw new Error(json.error || 'Failed to generate spreadsheet')
      }

      if (json.spreadsheet?.id) {
        router.push(`/sheets/${json.spreadsheet.id}`)
      }
    } catch (err: unknown) {
      console.error('Generation error:', err)
      setGenerateError(err instanceof Error ? err.message : 'Generation failed. Please try again.')
      setIsGenerating(false)
      setLottieTransform(null)
      setMessageIndex(0)
    }
  }

  // Create a blank sheet and navigate to /sheets/[id]
  const handleCreateBlank = async () => {
    if (isCreatingBlank) return
    setIsCreatingBlank(true)
    try {
      const res = await fetch('/api/spreadsheets', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: 'Blank Workbook',
          prompt: null,
          columns: [
            { title: 'A', type: 'text', width: 120 },
            { title: 'B', type: 'text', width: 120 },
            { title: 'C', type: 'text', width: 120 },
            { title: 'D', type: 'text', width: 120 },
            { title: 'E', type: 'text', width: 120 },
          ],
          data: [
            ['', '', '', '', ''],
            ['', '', '', '', ''],
            ['', '', '', '', ''],
            ['', '', '', '', ''],
            ['', '', '', '', ''],
          ],
          metadata: { summary: 'Blank spreadsheet grid with live cell editing and charts.' },
        }),
      })

      const json = await res.json()
      if (res.ok && json.spreadsheet?.id) {
        router.push(`/sheets/${json.spreadsheet.id}`)
      } else {
        setIsCreatingBlank(false)
      }
    } catch (e) {
      console.error(e)
      setIsCreatingBlank(false)
    }
  }

  // Handle Excel / CSV File Upload
  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return

    setIsUploading(true)
    try {
      const buffer = await file.arrayBuffer()
      const parsed = parseSpreadsheetBuffer(buffer, file.name)

      const res = await fetch('/api/spreadsheets', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: parsed.title,
          prompt: `Imported file: ${file.name}`,
          columns: parsed.activeSheet.columns,
          data: parsed.activeSheet.data,
          metadata: {
            filename: parsed.filename,
            summary: `Imported from ${file.name} (${parsed.activeSheet.data.length} rows, ${parsed.activeSheet.columns.length} columns).`,
          },
        }),
      })

      const json = await res.json()
      if (res.ok && json.spreadsheet?.id) {
        router.push(`/sheets/${json.spreadsheet.id}`)
      } else {
        throw new Error(json.error || 'Failed to save imported file')
      }
    } catch (err) {
      console.error('File import error:', err)
      alert(err instanceof Error ? err.message : 'Failed to import spreadsheet file.')
    } finally {
      setIsUploading(false)
      if (fileInputRef.current) fileInputRef.current.value = ''
    }
  }

  // Delete spreadsheet
  const handleDeleteSheet = async (e: React.MouseEvent, id: string) => {
    e.preventDefault()
    e.stopPropagation()
    if (!confirm('Are you sure you want to delete this spreadsheet?')) return

    try {
      await fetch(`/api/spreadsheets?id=${id}`, { method: 'DELETE' })
      setSavedSheets((prev) => prev.filter((s) => s.id !== id))
    } catch (err) {
      console.error('Delete error:', err)
    }
  }

  // Delete presentation
  const handleDeletePresentation = async (e: React.MouseEvent, id: string) => {
    e.preventDefault()
    e.stopPropagation()
    if (!confirm('Are you sure you want to delete this presentation?')) return

    try {
      const res = await fetch(`/api/presentations?id=${encodeURIComponent(id)}`, {
        method: 'DELETE',
      })
      if (res.ok) {
        setSavedPresentations((prev) => prev.filter((p) => p.id !== id))
      }
    } catch (err) {
      console.error('Delete presentation error:', err)
    }
  }

  const navItems = [
    { id: 'create' as const, label: 'Create', Icon: Sparkles, count: null as number | null },
    {
      id: 'spreadsheets' as const,
      label: 'Spreadsheets',
      Icon: Table2,
      count: loadingSheets ? null : savedSheets.length,
    },
    {
      id: 'presentations' as const,
      label: 'Presentations',
      Icon: PresentationIcon,
      count: loadingPresentations ? null : savedPresentations.length,
    },
  ]

  return (
    <div className="min-h-screen bg-[#F7F8F7] text-[#0D1F14] flex font-sans overflow-x-hidden">
      <input
        ref={fileInputRef}
        type="file"
        accept=".xlsx,.xls,.csv"
        onChange={handleFileUpload}
        className="hidden"
      />

      {/* ── Desktop Sidebar ─────────────────────────────────────────────── */}
      <aside
        aria-hidden={isGenerating}
        className={`hidden md:flex fixed inset-y-0 left-0 z-30 w-60 lg:w-64 flex-col bg-white border-r border-zinc-200 transition-[transform,opacity] duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] ${
          isGenerating ? '-translate-x-full opacity-0 pointer-events-none' : 'translate-x-0 opacity-100'
        }`}
      >
        <div className="h-16 px-5 flex items-center border-b border-zinc-100">
          <Link href="/dashboard" className="relative h-8 w-28">
            <Image
              src="/logo.png"
              alt="Metron Logo"
              fill
              priority
              className="object-contain object-left"
            />
          </Link>
        </div>

        <nav aria-label="Dashboard navigation" className="flex-1 px-3 py-4 space-y-1">
          {navItems.map(({ id, label, Icon, count }) => {
            const isActive = activeTab === id
            return (
              <button
                key={id}
                type="button"
                onClick={() => setActiveTab(id)}
                aria-current={isActive ? 'page' : undefined}
                className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm transition-colors cursor-pointer ${
                  isActive
                    ? 'bg-[#EAF5EE] text-[#0D361C] font-semibold'
                    : 'text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900 font-medium'
                }`}
              >
                <Icon className={`w-4 h-4 flex-shrink-0 ${isActive ? 'text-[#107C41]' : 'text-zinc-400'}`} />
                <span>{label}</span>
                {count !== null && (
                  <span
                    className={`ml-auto text-[11px] tabular-nums ${
                      isActive ? 'text-[#0D361C]/60' : 'text-zinc-400'
                    }`}
                  >
                    {count}
                  </span>
                )}
              </button>
            )
          })}
        </nav>

        <div className="p-3 border-t border-zinc-100 space-y-3">
          <div className="flex items-center gap-2.5 px-1 min-w-0">
            <div className="w-8 h-8 rounded-full bg-[#0D361C] text-white flex items-center justify-center font-bold text-xs flex-shrink-0">
              {displayIdentity.charAt(0).toUpperCase()}
            </div>
            <div className="min-w-0">
              <div
                className="text-xs font-semibold text-zinc-900 truncate"
                title={userEmail || undefined}
              >
                {displayIdentity}
              </div>
              <div className="text-[10px] text-zinc-400">Signed in</div>
            </div>
          </div>
          <SignOutButton className="w-full justify-center" />
        </div>
      </aside>

      {/* ── Main Column ─────────────────────────────────────────────────── */}
      <div
        className={`flex-1 flex flex-col min-h-screen min-w-0 transition-[padding] duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] ${
          isGenerating ? 'md:pl-0 lg:pl-0' : 'md:pl-60 lg:pl-64'
        }`}
      >
        {/* Mobile header */}
        <header
          className={`md:hidden sticky top-0 z-30 h-14 bg-white border-b border-zinc-200 px-4 flex items-center justify-between transition-all duration-500 ease-out ${
            isGenerating ? '-translate-y-full opacity-0 pointer-events-none' : 'translate-y-0 opacity-100'
          }`}
        >
          <Link href="/dashboard" className="relative h-7 w-24">
            <Image
              src="/logo.png"
              alt="Metron Logo"
              fill
              priority
              className="object-contain object-left"
            />
          </Link>
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 rounded-full bg-[#0D361C] text-white flex items-center justify-center font-bold text-xs">
              {displayIdentity.charAt(0).toUpperCase()}
            </div>
            <SignOutButton className="px-2 py-1.5 text-xs" />
          </div>
        </header>

        {/* Mobile tabs */}
        <div
          className={`md:hidden bg-white border-b border-zinc-200 px-2 flex transition-all duration-500 ease-out ${
            isGenerating ? '-translate-y-2 opacity-0 pointer-events-none' : 'translate-y-0 opacity-100'
          }`}
        >
          {navItems.map(({ id, label, Icon }) => {
            const isActive = activeTab === id
            return (
              <button
                key={id}
                type="button"
                onClick={() => setActiveTab(id)}
                className={`flex-1 inline-flex items-center justify-center gap-1.5 px-2 py-2.5 text-xs border-b-2 transition-colors cursor-pointer ${
                  isActive
                    ? 'text-[#107C41] border-[#107C41] font-semibold'
                    : 'text-zinc-500 border-transparent font-medium'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{label}</span>
              </button>
            )
          })}
        </div>

        <main className="flex-1 flex flex-col">
          {/* ── CREATE TAB ──────────────────────────────────────────────── */}
          {activeTab === 'create' && (
            <section
              ref={createSectionRef}
              className="relative flex-1 flex items-center justify-center px-5 sm:px-8 py-12 overflow-hidden"
            >
              <div className="w-full max-w-2xl flex flex-col items-center">
                {/* Lottie: paused above heading, then travels to center and plays */}
                <div
                  ref={lottieContainerRef}
                  aria-hidden="true"
                  className="w-32 h-32 sm:w-40 sm:h-40 relative z-10 select-none pointer-events-none transition-transform duration-[850ms] ease-[cubic-bezier(0.22,1,0.36,1)] will-change-transform"
                  style={
                    lottieTransform
                      ? {
                          transform: `translate(${lottieTransform.dx}px, ${lottieTransform.dy}px) scale(${lottieTransform.scale})`,
                        }
                      : undefined
                  }
                />

                <div
                  aria-hidden={isGenerating}
                  className={`w-full flex flex-col items-center transition-all duration-500 ease-out ${
                    isGenerating ? 'translate-y-28 opacity-0 pointer-events-none' : 'translate-y-0 opacity-100'
                  }`}
                >
                  <h1 className="text-3xl sm:text-4xl md:text-[44px] font-bold tracking-tight text-[#0D1F14] text-center leading-tight">
                    Soon to be your best work
                  </h1>

                  <form
                    onSubmit={(e) => {
                      e.preventDefault()
                      handleGenerate()
                    }}
                    className="mt-8 w-full"
                  >
                    <div className="metron-prompt-glow rounded-[20px] p-[2px] transition-shadow duration-300 focus-within:shadow-[0_14px_46px_-14px_rgba(16,124,65,0.5)]">
                      <div className="rounded-[18px] bg-white overflow-hidden shadow-sm">
                        <label htmlFor="dashboard-prompt" className="sr-only">
                          Describe the spreadsheet you want to create
                        </label>
                        <textarea
                          id="dashboard-prompt"
                          rows={4}
                          value={promptInput}
                          onChange={(e) => setPromptInput(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' && !e.shiftKey) {
                              e.preventDefault()
                              handleGenerate()
                            }
                          }}
                          disabled={isGenerating}
                          placeholder="Describe the spreadsheet you want to create…"
                          className="w-full resize-none bg-transparent px-5 pt-4 pb-2 text-sm text-zinc-900 placeholder:text-zinc-400 focus:outline-none leading-relaxed disabled:opacity-60"
                        />
                        <div className="flex items-center justify-between gap-3 px-3 py-2.5 border-t border-zinc-100">
                          <div className="flex items-center gap-1.5 min-w-0">
                            <button
                              type="button"
                              onClick={() => fileInputRef.current?.click()}
                              disabled={isUploading || isGenerating}
                              title="Upload .xlsx, .xls, or .csv"
                              aria-label="Upload a spreadsheet file"
                              className="inline-flex items-center justify-center w-8 h-8 rounded-lg text-zinc-500 hover:bg-zinc-100 hover:text-zinc-800 transition-colors cursor-pointer disabled:opacity-50"
                            >
                              {isUploading ? (
                                <Loader2 className="w-4 h-4 animate-spin" />
                              ) : (
                                <Paperclip className="w-4 h-4" />
                              )}
                            </button>
                            <span className="text-[11px] text-zinc-400 truncate">
                              {isUploading ? 'Uploading file…' : 'Attach a file (optional)'}
                            </span>
                          </div>

                          <button
                            type="submit"
                            disabled={isGenerating || isUploading || !promptInput.trim()}
                            className="inline-flex items-center justify-center gap-1.5 h-9 px-4 rounded-xl text-xs font-semibold text-white bg-[#0D361C] hover:bg-[#144D28] disabled:opacity-40 disabled:cursor-not-allowed shadow-xs transition-colors cursor-pointer whitespace-nowrap"
                          >
                            {isGenerating ? (
                              <>
                                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                <span>Generating…</span>
                              </>
                            ) : (
                              <>
                                <span>Generate</span>
                                <ArrowRight className="w-3.5 h-3.5" />
                              </>
                            )}
                          </button>
                        </div>
                      </div>
                    </div>
                  </form>

                  <div className="mt-5 flex items-center justify-center gap-3 w-full">
                    <span className="hidden sm:block h-px flex-1 max-w-24 bg-zinc-200/80" />
                    <button
                      type="button"
                      onClick={handleCreateBlank}
                      disabled={isGenerating || isUploading || isCreatingBlank}
                      className="inline-flex items-center gap-2 h-10 px-4 rounded-xl bg-white border border-zinc-200 hover:border-emerald-300 hover:bg-emerald-50/60 text-xs font-semibold text-zinc-700 hover:text-[#0D361C] shadow-2xs transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      {isCreatingBlank ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin text-[#107C41]" />
                      ) : (
                        <Table2 className="w-3.5 h-3.5 text-[#107C41]" />
                      )}
                      <span>{isCreatingBlank ? 'Opening blank spreadsheet…' : 'Blank spreadsheet'}</span>
                    </button>
                    <span className="hidden sm:block h-px flex-1 max-w-24 bg-zinc-200/80" />
                  </div>

                  {generateError && (
                    <div className="mt-4 w-full rounded-xl bg-red-50 border border-red-200 px-4 py-3 text-xs text-red-700">
                      {generateError}
                    </div>
                  )}
                </div>
              </div>

              {/* Generating overlay */}
              {isGenerating && lottieTransform && (
                <div
                  role="status"
                  aria-live="polite"
                  style={{ top: lottieTransform.messageTop }}
                  className="absolute inset-x-0 z-20 flex flex-col items-center px-6 text-center pointer-events-none"
                >
                  <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#EAF5EE] border border-emerald-200/80 text-[#0D361C] text-[11px] font-semibold shadow-2xs">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                    <span>Metron AI</span>
                  </div>
                  <h2
                    key={messageIndex}
                    className="metron-message-enter mt-3 text-xl sm:text-2xl font-extrabold tracking-tight text-[#0D1F14]"
                  >
                    {PLAYFUL_GENERATION_MESSAGES[messageIndex]}
                  </h2>
                  <p className="mt-1.5 text-xs sm:text-sm text-zinc-500 max-w-sm">
                    Hang tight — your spreadsheet will open automatically.
                  </p>
                </div>
              )}
            </section>
          )}

          {/* ── SPREADSHEETS TAB ────────────────────────────────────────── */}
          {activeTab === 'spreadsheets' && (
            <section className="w-full max-w-6xl mx-auto px-5 sm:px-8 py-8 sm:py-10">
              <div className="flex items-center justify-between gap-4 mb-6 flex-wrap">
                <div>
                  <h1 className="text-xl font-bold tracking-tight text-zinc-900">Spreadsheets</h1>
                  <p className="text-xs text-zinc-500 mt-0.5">
                    {loadingSheets
                      ? 'Loading…'
                      : `${savedSheets.length} ${savedSheets.length === 1 ? 'spreadsheet' : 'spreadsheets'}`}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleCreateBlank}
                    className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-xl text-xs font-semibold bg-white hover:bg-zinc-50 border border-zinc-200 text-zinc-700 transition-colors shadow-2xs cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Blank workbook
                  </button>
                  <button
                    type="button"
                    onClick={() => setIsImportModalOpen(true)}
                    className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-xl text-xs font-semibold bg-white hover:bg-zinc-50 border border-zinc-200 text-zinc-700 transition-colors shadow-2xs cursor-pointer"
                  >
                    <Upload className="w-3.5 h-3.5" />
                    Import
                  </button>
                </div>
              </div>

              {loadingSheets ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  {[0, 1, 2].map((i) => (
                    <div
                      key={i}
                      className="h-32 rounded-xl bg-white border border-zinc-200 animate-pulse"
                    />
                  ))}
                </div>
              ) : savedSheets.length === 0 ? (
                <div className="rounded-xl border border-dashed border-zinc-300 bg-white/60 px-6 py-16 text-center">
                  <div className="w-12 h-12 mx-auto rounded-xl bg-zinc-100 text-zinc-500 flex items-center justify-center mb-3">
                    <FileSpreadsheet className="w-5 h-5" />
                  </div>
                  <h2 className="text-sm font-semibold text-zinc-900">No spreadsheets yet</h2>
                  <p className="text-xs text-zinc-500 mt-1 max-w-sm mx-auto">
                    Create one from the Create tab, start a blank workbook, or import an existing file.
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  {savedSheets.map((sheet) => (
                    <div
                      key={sheet.id}
                      className="relative bg-white rounded-xl border border-zinc-200 hover:border-zinc-300 hover:shadow-sm transition-all"
                    >
                      <Link
                        href={`/sheets/${sheet.id}`}
                        className="block p-4 pr-10"
                      >
                        <div className="flex items-center gap-2 mb-2">
                          <span className="w-6 h-6 rounded-md bg-[#EAF5EE] text-[#107C41] flex items-center justify-center flex-shrink-0">
                            <Table2 className="w-3.5 h-3.5" />
                          </span>
                          <h3 className="text-sm font-semibold text-zinc-900 truncate">
                            {sheet.title}
                          </h3>
                        </div>

                        {sheet.prompt && (
                          <p className="text-xs text-zinc-500 line-clamp-2 mb-3">
                            &ldquo;{sheet.prompt}&rdquo;
                          </p>
                        )}

                        <div className="pt-3 border-t border-zinc-100 flex items-center justify-between gap-2 text-[11px] text-zinc-400">
                          <span className="truncate">
                            {Array.isArray(sheet.data) ? sheet.data.length : 0} rows •{' '}
                            {Array.isArray(sheet.columns) ? sheet.columns.length : 0} cols
                            {sheet.metadata?.chartCount
                              ? ` • ${sheet.metadata.chartCount} ${
                                  sheet.metadata.chartCount === 1 ? 'chart' : 'charts'
                                }`
                              : ''}
                          </span>
                          {sheet.updated_at && (
                            <span className="flex-shrink-0">{formatDate(sheet.updated_at)}</span>
                          )}
                        </div>
                      </Link>

                      <button
                        type="button"
                        onClick={(e) => handleDeleteSheet(e, sheet.id)}
                        className="absolute top-3 right-2.5 p-1.5 rounded-md text-zinc-300 hover:text-red-600 hover:bg-red-50 transition-colors cursor-pointer"
                        title="Delete spreadsheet"
                        aria-label={`Delete ${sheet.title}`}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </section>
          )}

          {/* ── PRESENTATIONS TAB ───────────────────────────────────────── */}
          {activeTab === 'presentations' && (
            <section className="w-full max-w-6xl mx-auto px-5 sm:px-8 py-8 sm:py-10">
              <div className="flex items-center justify-between gap-4 mb-6 flex-wrap">
                <div>
                  <h1 className="text-xl font-bold tracking-tight text-zinc-900">Presentations</h1>
                  <p className="text-xs text-zinc-500 mt-0.5">
                    {loadingPresentations
                      ? 'Loading…'
                      : `${savedPresentations.length} ${
                          savedPresentations.length === 1 ? 'presentation' : 'presentations'
                        } · turn data into decks and open them in the studio`}
                  </p>
                </div>
                <Link
                  href="/presentations"
                  className="inline-flex items-center gap-1.5 h-9 px-4 rounded-xl text-xs font-semibold text-white bg-[#0D361C] hover:bg-[#144D28] shadow-xs transition-colors"
                >
                  <Plus className="w-3.5 h-3.5" />
                  New presentation
                </Link>
              </div>

              {loadingPresentations ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  {[0, 1, 2].map((i) => (
                    <div
                      key={i}
                      className="h-60 rounded-2xl bg-white border border-zinc-200 animate-pulse"
                    />
                  ))}
                </div>
              ) : savedPresentations.length === 0 ? (
                <div className="rounded-xl border border-dashed border-zinc-300 bg-white/60 px-6 py-16 text-center">
                  <div className="w-12 h-12 mx-auto rounded-xl bg-zinc-100 text-zinc-500 flex items-center justify-center mb-3">
                    <PresentationIcon className="w-5 h-5" />
                  </div>
                  <h2 className="text-sm font-semibold text-zinc-900">No presentations yet</h2>
                  <p className="text-xs text-zinc-500 mt-1 max-w-sm mx-auto mb-4">
                    Turn a spreadsheet into a polished, editable slide deck.
                  </p>
                  <Link
                    href="/presentations"
                    className="inline-flex items-center gap-1.5 h-9 px-4 rounded-xl text-xs font-semibold text-white bg-[#0D361C] hover:bg-[#144D28] transition-colors"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    New presentation
                  </Link>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  {savedPresentations.map((deck) => {
                    const theme = getTheme(deck.themeId as PresentationThemeId | undefined)
                    return (
                      <div
                        key={deck.id}
                        className="group relative bg-white rounded-2xl border border-zinc-200 hover:border-emerald-300 hover:shadow-md transition-all overflow-hidden flex flex-col"
                      >
                        <Link
                          href={`/presentations/${deck.id}`}
                          className="block p-3 pb-0"
                          aria-label={`Open ${deck.title}`}
                        >
                          <DeckThumbnail deck={deck} />
                        </Link>

                        <div className="p-4 pt-3 flex-1 flex flex-col">
                          <Link href={`/presentations/${deck.id}`} className="block">
                            <h3 className="text-sm font-semibold text-zinc-900 truncate group-hover:text-[#0D361C] transition-colors">
                              {deck.title}
                            </h3>
                            {deck.subtitle && (
                              <p className="text-xs text-zinc-500 line-clamp-2 mt-1 leading-relaxed">
                                {deck.subtitle}
                              </p>
                            )}
                          </Link>

                          <div className="mt-3 pt-3 border-t border-zinc-100 flex items-center justify-between gap-2 text-[11px] text-zinc-400">
                            <span className="inline-flex items-center gap-1.5 min-w-0">
                              <span
                                className="w-2 h-2 rounded-full flex-shrink-0"
                                style={{ backgroundColor: theme.colors.titleSlideBg }}
                              />
                              <span className="truncate">
                                {Array.isArray(deck.slides) ? deck.slides.length : 0}{' '}
                                {Array.isArray(deck.slides) && deck.slides.length === 1
                                  ? 'slide'
                                  : 'slides'}{' '}
                                · {theme.name}
                              </span>
                            </span>
                            {(deck.updatedAt || deck.updated_at) && (
                              <span className="flex-shrink-0">
                                {formatDate(deck.updatedAt || deck.updated_at)}
                              </span>
                            )}
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={(e) => handleDeletePresentation(e, deck.id)}
                          className="absolute top-5 right-5 z-10 p-1.5 rounded-lg bg-white/90 backdrop-blur border border-zinc-200 text-zinc-400 opacity-0 group-hover:opacity-100 focus:opacity-100 hover:text-red-600 hover:border-red-200 transition-all cursor-pointer"
                          title="Delete presentation"
                          aria-label={`Delete ${deck.title}`}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )
                  })}
                </div>
              )}
            </section>
          )}
        </main>
      </div>

      {/* Dashboard Import Modal */}
      <ImportModal
        isOpen={isImportModalOpen}
        onClose={() => setIsImportModalOpen(false)}
      />
    </div>
  )
}
