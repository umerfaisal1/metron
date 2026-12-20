'use client'

import { useState } from 'react'
import {
  AlignLeft,
  LayoutTemplate,
  List,
  Loader2,
  MessageSquareText,
  Plus,
  Quote,
  Sparkles,
  StickyNote,
  Trash2,
  Type,
  X,
} from 'lucide-react'
import { PresentationSlide, SlideLayoutType } from '@/lib/presentation/types'

interface SlideEditorPanelProps {
  slide: PresentationSlide
  isRevising: boolean
  slideIndex?: number
  totalSlides?: number
  onUpdate: (patch: Partial<PresentationSlide>) => void
  onReviseWithAI: (instruction: string) => Promise<void>
  onClose?: () => void
}

const LAYOUT_OPTIONS: Array<{ value: SlideLayoutType; label: string }> = [
  { value: 'title', label: 'Title Cover' },
  { value: 'executive_summary', label: 'Executive Summary' },
  { value: 'kpi_grid', label: 'KPI Metrics Grid' },
  { value: 'chart_focus', label: 'Chart Focus' },
  { value: 'table', label: 'Data Table' },
  { value: 'two_column', label: 'Two Column' },
  { value: 'comparison', label: 'Comparison' },
  { value: 'recommendations', label: 'Recommendations' },
  { value: 'conclusion', label: 'Conclusion' },
]

const QUICK_AI_PROMPTS = [
  'Make this more executive and concise',
  'Simplify the bullet points',
  'Improve storytelling and clarity',
  'Explain the key takeaway more clearly',
]

const INPUT_CLASS =
  'w-full px-3 py-2 rounded-lg border border-zinc-200 bg-white text-xs text-zinc-900 placeholder:text-zinc-400 focus:outline-none focus:border-[#107C41] focus:ring-2 focus:ring-[#107C41]/15 transition-shadow'

export default function SlideEditorPanel({
  slide,
  isRevising,
  slideIndex,
  totalSlides,
  onUpdate,
  onReviseWithAI,
  onClose,
}: SlideEditorPanelProps) {
  const [aiPrompt, setAiPrompt] = useState('')

  const handleBulletChange = (idx: number, value: string) => {
    const next = [...(slide.bullets || [])]
    next[idx] = value
    onUpdate({ bullets: next })
  }

  const handleAddBullet = () => {
    onUpdate({ bullets: [...(slide.bullets || []), 'New key insight'] })
  }

  const handleRemoveBullet = (idx: number) => {
    const next = (slide.bullets || []).filter((_, i) => i !== idx)
    onUpdate({ bullets: next })
  }

  const handleRunAI = async (instruction: string) => {
    const text = instruction.trim()
    if (!text || isRevising) return
    await onReviseWithAI(text)
    setAiPrompt('')
  }

  return (
    <div className="h-full flex flex-col bg-white overflow-hidden">
      {/* Panel Header */}
      <div className="h-12 px-4 border-b border-zinc-100 flex items-center justify-between flex-shrink-0 bg-white/95 backdrop-blur">
        <div className="flex items-center gap-2 min-w-0">
          <span className="text-xs font-bold text-zinc-900">Slide Inspector</span>
          {typeof slideIndex === 'number' && (
            <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded-md bg-zinc-100 text-zinc-500 tabular-nums">
              {slideIndex + 1}
              {typeof totalSlides === 'number' ? ` / ${totalSlides}` : ''}
            </span>
          )}
        </div>
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            aria-label="Close slide inspector"
            className="p-1.5 rounded-lg text-zinc-400 hover:text-zinc-700 hover:bg-zinc-100 transition-colors cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        )}
      </div>

      <div className="flex-1 overflow-y-auto">
        {/* AI Revision Box */}
        <div className="p-4 border-b border-zinc-100 bg-gradient-to-b from-[#F2F9F4] to-white">
          <div className="flex items-center justify-between mb-2.5">
            <span className="text-[11px] font-bold text-[#0D361C] flex items-center gap-1.5">
              <span className="w-5 h-5 rounded-md bg-[#EAF5EE] flex items-center justify-center">
                <Sparkles className="w-3 h-3 text-[#107C41]" />
              </span>
              AI Slide Assistant
            </span>
            <span className="text-[10px] text-zinc-400">Edits only this slide</span>
          </div>

          <div className="flex gap-1.5">
            <input
              type="text"
              value={aiPrompt}
              onChange={(e) => setAiPrompt(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault()
                  handleRunAI(aiPrompt)
                }
              }}
              placeholder="e.g., Make this more professional..."
              disabled={isRevising}
              className={`${INPUT_CLASS} flex-1 min-w-0`}
            />
            <button
              type="button"
              disabled={isRevising || !aiPrompt.trim()}
              onClick={() => handleRunAI(aiPrompt)}
              className="inline-flex items-center gap-1 px-3 py-2 rounded-lg bg-[#0D361C] hover:bg-[#144D28] text-white text-xs font-semibold disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer transition-colors flex-shrink-0"
            >
              {isRevising ? <Loader2 className="w-3 h-3 animate-spin" /> : <Sparkles className="w-3 h-3" />}
              <span>{isRevising ? 'Revising' : 'Revise'}</span>
            </button>
          </div>

          <div className="flex flex-wrap gap-1.5 mt-2.5">
            {QUICK_AI_PROMPTS.map((q) => (
              <button
                key={q}
                type="button"
                disabled={isRevising}
                onClick={() => handleRunAI(q)}
                className="text-[10px] px-2 py-1 rounded-md bg-white border border-zinc-200 text-zinc-600 hover:border-[#107C41]/50 hover:text-[#0D361C] hover:bg-[#F4FAF6] transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
              >
                {q}
              </button>
            ))}
          </div>
        </div>

        {/* Direct Content Editor */}
        <div className="p-4 space-y-5 text-xs">
          <div>
            <label className="flex items-center gap-1.5 text-[11px] font-semibold text-zinc-700 mb-1.5">
              <LayoutTemplate className="w-3.5 h-3.5 text-zinc-400" />
              Layout
            </label>
            <select
              value={slide.layout}
              onChange={(e) => onUpdate({ layout: e.target.value as SlideLayoutType })}
              className={`${INPUT_CLASS} cursor-pointer`}
            >
              {LAYOUT_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-3">
            <div>
              <label className="flex items-center gap-1.5 text-[11px] font-semibold text-zinc-700 mb-1.5">
                <Type className="w-3.5 h-3.5 text-zinc-400" />
                Slide Title
              </label>
              <input
                type="text"
                value={slide.title}
                onChange={(e) => onUpdate({ title: e.target.value })}
                className={INPUT_CLASS}
              />
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-zinc-700 mb-1.5">Subtitle</label>
              <input
                type="text"
                value={slide.subtitle || ''}
                onChange={(e) => onUpdate({ subtitle: e.target.value })}
                placeholder="Optional subtitle"
                className={INPUT_CLASS}
              />
            </div>

            <div>
              <label className="flex items-center gap-1.5 text-[11px] font-semibold text-zinc-700 mb-1.5">
                <AlignLeft className="w-3.5 h-3.5 text-zinc-400" />
                Main Narrative / Body
              </label>
              <textarea
                rows={3}
                value={slide.body || ''}
                onChange={(e) => onUpdate({ body: e.target.value })}
                placeholder="Concise summary or analytical insight..."
                className={`${INPUT_CLASS} resize-y leading-relaxed`}
              />
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="flex items-center gap-1.5 text-[11px] font-semibold text-zinc-700">
                <List className="w-3.5 h-3.5 text-zinc-400" />
                Bullet Points
              </label>
              <button
                type="button"
                onClick={handleAddBullet}
                className="inline-flex items-center gap-1 text-[10px] font-semibold text-[#107C41] hover:text-[#0D361C] cursor-pointer"
              >
                <Plus className="w-3 h-3" />
                Add bullet
              </button>
            </div>
            <div className="space-y-1.5">
              {(slide.bullets || []).length === 0 && (
                <p className="text-[10px] text-zinc-400 italic px-1">No bullet points on this slide.</p>
              )}
              {(slide.bullets || []).map((b, idx) => (
                <div key={idx} className="flex items-center gap-1.5 group">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#107C41]/70 flex-shrink-0" />
                  <input
                    type="text"
                    value={b}
                    onChange={(e) => handleBulletChange(idx, e.target.value)}
                    className={`${INPUT_CLASS} flex-1 min-w-0 px-2.5 py-1.5`}
                  />
                  <button
                    type="button"
                    onClick={() => handleRemoveBullet(idx)}
                    aria-label={`Remove bullet ${idx + 1}`}
                    title="Remove bullet"
                    className="p-1.5 rounded-md text-zinc-300 hover:text-red-600 hover:bg-red-50 cursor-pointer transition-colors"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </div>

          <div>
            <label className="flex items-center gap-1.5 text-[11px] font-semibold text-zinc-700 mb-1.5">
              <Quote className="w-3.5 h-3.5 text-zinc-400" />
              Callout / Key Takeaway
            </label>
            <input
              type="text"
              value={slide.callout || ''}
              onChange={(e) => onUpdate({ callout: e.target.value })}
              placeholder="Optional bottom callout banner"
              className={INPUT_CLASS}
            />
          </div>

          <div className="pt-4 border-t border-zinc-100">
            <label className="flex items-center gap-1.5 text-[11px] font-semibold text-zinc-700 mb-1.5">
              <StickyNote className="w-3.5 h-3.5 text-zinc-400" />
              Speaker Notes
            </label>
            <textarea
              rows={4}
              value={slide.speakerNotes || ''}
              onChange={(e) => onUpdate({ speakerNotes: e.target.value })}
              placeholder="Talking points for presenting..."
              className={`${INPUT_CLASS} resize-y leading-relaxed`}
            />
            <p className="mt-1.5 flex items-center gap-1 text-[10px] text-zinc-400">
              <MessageSquareText className="w-3 h-3" />
              Notes are visible in Presenter Mode and not printed on slides.
            </p>
          </div>
        </div>
      </div>
    </div>
  )
}
