'use client'

import { useState } from 'react'
import { PresentationSlide, SlideLayoutType } from '@/lib/presentation/types'

interface SlideEditorPanelProps {
  slide: PresentationSlide
  isRevising: boolean
  onUpdate: (patch: Partial<PresentationSlide>) => void
  onReviseWithAI: (instruction: string) => Promise<void>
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
  'Make this slide more executive and concise',
  'Simplify the bullet points',
  'Improve storytelling and clarity',
  'Explain the key takeaway more clearly',
]

export default function SlideEditorPanel({
  slide,
  isRevising,
  onUpdate,
  onReviseWithAI,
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
    if (!instruction.trim() || isRevising) return
    await onReviseWithAI(instruction)
    setAiPrompt('')
  }

  return (
    <div className="h-full flex flex-col bg-white border-l border-[#E5EAE7] overflow-y-auto">
      {/* AI Revision Box */}
      <div className="p-4 border-b border-[#EAEFEA] bg-[#F4F7F4]">
        <div className="flex items-center justify-between mb-2">
          <span className="text-xs font-bold text-[#0D361C] flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-emerald-500" />
            AI Slide Assistant
          </span>
          <span className="text-[10px] text-zinc-500">Edits only this slide</span>
        </div>

        <div className="flex gap-1.5">
          <input
            type="text"
            value={aiPrompt}
            onChange={(e) => setAiPrompt(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') handleRunAI(aiPrompt)
            }}
            placeholder="e.g., Make this more professional..."
            disabled={isRevising}
            className="flex-1 px-2.5 py-1.5 rounded-lg bg-white border border-[#DCE5DF] text-xs text-zinc-900 focus:outline-none focus:ring-1 focus:ring-[#107C41]"
          />
          <button
            type="button"
            disabled={isRevising || !aiPrompt.trim()}
            onClick={() => handleRunAI(aiPrompt)}
            className="px-3 py-1.5 rounded-lg bg-[#0D361C] hover:bg-[#144D28] text-white text-xs font-semibold disabled:opacity-50 cursor-pointer transition-colors"
          >
            {isRevising ? '...' : 'Revise'}
          </button>
        </div>

        <div className="flex flex-wrap gap-1.5 mt-2.5">
          {QUICK_AI_PROMPTS.map((q) => (
            <button
              key={q}
              type="button"
              disabled={isRevising}
              onClick={() => handleRunAI(q)}
              className="text-[10px] px-2 py-1 rounded-md bg-white border border-[#DCE5DF] text-zinc-700 hover:border-[#107C41] hover:text-[#107C41] transition-colors cursor-pointer disabled:opacity-50"
            >
              {q}
            </button>
          ))}
        </div>
      </div>

      {/* Direct Content Editor */}
      <div className="p-4 space-y-4 text-xs">
        <div>
          <label className="block font-semibold text-zinc-700 mb-1">Layout</label>
          <select
            value={slide.layout}
            onChange={(e) => onUpdate({ layout: e.target.value as SlideLayoutType })}
            className="w-full px-2.5 py-1.5 rounded-lg border border-zinc-200 bg-white text-zinc-900 focus:outline-none focus:ring-1 focus:ring-[#107C41]"
          >
            {LAYOUT_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block font-semibold text-zinc-700 mb-1">Slide Title</label>
          <input
            type="text"
            value={slide.title}
            onChange={(e) => onUpdate({ title: e.target.value })}
            className="w-full px-2.5 py-1.5 rounded-lg border border-zinc-200 text-zinc-900 focus:outline-none focus:ring-1 focus:ring-[#107C41]"
          />
        </div>

        <div>
          <label className="block font-semibold text-zinc-700 mb-1">Subtitle</label>
          <input
            type="text"
            value={slide.subtitle || ''}
            onChange={(e) => onUpdate({ subtitle: e.target.value })}
            placeholder="Optional subtitle"
            className="w-full px-2.5 py-1.5 rounded-lg border border-zinc-200 text-zinc-900 focus:outline-none focus:ring-1 focus:ring-[#107C41]"
          />
        </div>

        <div>
          <label className="block font-semibold text-zinc-700 mb-1">Main Narrative / Body</label>
          <textarea
            rows={3}
            value={slide.body || ''}
            onChange={(e) => onUpdate({ body: e.target.value })}
            placeholder="Concise summary or analytical insight..."
            className="w-full px-2.5 py-1.5 rounded-lg border border-zinc-200 text-zinc-900 focus:outline-none focus:ring-1 focus:ring-[#107C41]"
          />
        </div>

        <div>
          <div className="flex items-center justify-between mb-1.5">
            <label className="font-semibold text-zinc-700">Bullet Points</label>
            <button
              type="button"
              onClick={handleAddBullet}
              className="text-[11px] font-semibold text-[#107C41] hover:underline cursor-pointer"
            >
              + Add Bullet
            </button>
          </div>
          <div className="space-y-1.5">
            {(slide.bullets || []).map((b, idx) => (
              <div key={idx} className="flex items-center gap-1.5">
                <input
                  type="text"
                  value={b}
                  onChange={(e) => handleBulletChange(idx, e.target.value)}
                  className="flex-1 px-2.5 py-1.5 rounded-lg border border-zinc-200 text-zinc-900 focus:outline-none focus:ring-1 focus:ring-[#107C41]"
                />
                <button
                  type="button"
                  onClick={() => handleRemoveBullet(idx)}
                  className="p-1.5 text-zinc-400 hover:text-red-600 cursor-pointer"
                  title="Remove bullet"
                >
                  ×
                </button>
              </div>
            ))}
          </div>
        </div>

        <div>
          <label className="block font-semibold text-zinc-700 mb-1">Callout / Key Takeaway</label>
          <input
            type="text"
            value={slide.callout || ''}
            onChange={(e) => onUpdate({ callout: e.target.value })}
            placeholder="Optional bottom callout banner"
            className="w-full px-2.5 py-1.5 rounded-lg border border-zinc-200 text-zinc-900 focus:outline-none focus:ring-1 focus:ring-[#107C41]"
          />
        </div>

        <div>
          <label className="block font-semibold text-zinc-700 mb-1">Speaker Notes</label>
          <textarea
            rows={3}
            value={slide.speakerNotes || ''}
            onChange={(e) => onUpdate({ speakerNotes: e.target.value })}
            placeholder="Talking points for presenting..."
            className="w-full px-2.5 py-1.5 rounded-lg border border-zinc-200 text-zinc-900 focus:outline-none focus:ring-1 focus:ring-[#107C41]"
          />
        </div>
      </div>
    </div>
  )
}
