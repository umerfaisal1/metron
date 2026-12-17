'use client'

import { useEffect, useRef } from 'react'

interface FindReplacePanelProps {
  isOpen: boolean
  onClose: () => void
  findQuery: string
  replaceText: string
  caseSensitive: boolean
  wholeCell: boolean
  matchCount: number
  activeMatchIndex: number
  onFindQueryChange: (value: string) => void
  onReplaceTextChange: (value: string) => void
  onCaseSensitiveChange: (value: boolean) => void
  onWholeCellChange: (value: boolean) => void
  onNextMatch: () => void
  onPrevMatch: () => void
  onReplaceCurrent: () => void
  onReplaceAll: () => void
}

export default function FindReplacePanel({
  isOpen,
  onClose,
  findQuery,
  replaceText,
  caseSensitive,
  wholeCell,
  matchCount,
  activeMatchIndex,
  onFindQueryChange,
  onReplaceTextChange,
  onCaseSensitiveChange,
  onWholeCellChange,
  onNextMatch,
  onPrevMatch,
  onReplaceCurrent,
  onReplaceAll,
}: FindReplacePanelProps) {
  const findInputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (isOpen) {
      setTimeout(() => {
        findInputRef.current?.focus()
        findInputRef.current?.select()
      }, 20)
    }
  }, [isOpen])

  if (!isOpen) return null

  const hasQuery = findQuery.length > 0
  const hasMatches = matchCount > 0

  return (
    <div
      role="dialog"
      aria-label="Find and Replace"
      className="absolute top-3 right-4 z-30 w-80 sm:w-96 bg-white rounded-xl border border-zinc-200 shadow-xl ring-1 ring-black/5 p-3.5 text-xs text-zinc-800 space-y-2.5"
      onKeyDown={(e) => {
        if (e.key === 'Escape') {
          e.stopPropagation()
          onClose()
        }
      }}
    >
      <div className="flex items-center justify-between">
        <h3 className="font-bold text-zinc-900 text-xs flex items-center gap-1.5">
          <svg className="w-3.5 h-3.5 text-[#107C41]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
          </svg>
          <span>Find &amp; Replace</span>
        </h3>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close Find and Replace panel"
          className="w-6 h-6 rounded-md flex items-center justify-center text-zinc-400 hover:text-zinc-700 hover:bg-zinc-100 cursor-pointer"
        >
          ✕
        </button>
      </div>

      {/* Find input row */}
      <div className="space-y-1">
        <label htmlFor="metron-find-input" className="block text-[11px] font-semibold text-zinc-600">
          Find
        </label>
        <div className="flex items-center gap-1.5">
          <input
            id="metron-find-input"
            ref={findInputRef}
            type="text"
            value={findQuery}
            onChange={(e) => onFindQueryChange(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault()
                if (e.shiftKey) onPrevMatch()
                else onNextMatch()
              }
            }}
            placeholder="Search in sheet…"
            className="flex-1 px-2.5 py-1.5 rounded-lg border border-zinc-300 bg-white text-xs text-zinc-900 focus:outline-none focus:border-[#107C41] focus:ring-1 focus:ring-[#107C41]"
          />
          <button
            type="button"
            onClick={onPrevMatch}
            disabled={!hasMatches}
            aria-label="Previous match"
            title="Previous match (Shift+Enter)"
            className="px-2 py-1.5 rounded-lg border border-zinc-200 bg-zinc-50 hover:bg-zinc-100 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer font-semibold"
          >
            ↑
          </button>
          <button
            type="button"
            onClick={onNextMatch}
            disabled={!hasMatches}
            aria-label="Next match"
            title="Next match (Enter)"
            className="px-2 py-1.5 rounded-lg border border-zinc-200 bg-zinc-50 hover:bg-zinc-100 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer font-semibold"
          >
            ↓
          </button>
        </div>
      </div>

      {/* Replace input row */}
      <div className="space-y-1">
        <label htmlFor="metron-replace-input" className="block text-[11px] font-semibold text-zinc-600">
          Replace with
        </label>
        <input
          id="metron-replace-input"
          type="text"
          value={replaceText}
          onChange={(e) => onReplaceTextChange(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault()
              onReplaceCurrent()
            }
          }}
          placeholder="Replacement value…"
          className="w-full px-2.5 py-1.5 rounded-lg border border-zinc-300 bg-white text-xs text-zinc-900 focus:outline-none focus:border-[#107C41] focus:ring-1 focus:ring-[#107C41]"
        />
      </div>

      {/* Options */}
      <div className="flex items-center gap-3 pt-0.5">
        <label className="inline-flex items-center gap-1.5 cursor-pointer select-none text-[11px] text-zinc-700">
          <input
            type="checkbox"
            checked={caseSensitive}
            onChange={(e) => onCaseSensitiveChange(e.target.checked)}
            className="rounded border-zinc-300 text-[#107C41] focus:ring-[#107C41]"
          />
          <span>Match case</span>
        </label>
        <label className="inline-flex items-center gap-1.5 cursor-pointer select-none text-[11px] text-zinc-700">
          <input
            type="checkbox"
            checked={wholeCell}
            onChange={(e) => onWholeCellChange(e.target.checked)}
            className="rounded border-zinc-300 text-[#107C41] focus:ring-[#107C41]"
          />
          <span>Match entire cell</span>
        </label>
      </div>

      {/* Status + Actions */}
      <div className="flex items-center justify-between gap-2 pt-1.5 border-t border-zinc-100">
        <div role="status" aria-live="polite" className="text-[11px] font-medium">
          {!hasQuery ? (
            <span className="text-zinc-400">Type to search</span>
          ) : hasMatches ? (
            <span className="text-[#107C41] font-semibold">
              {activeMatchIndex + 1} of {matchCount} {matchCount === 1 ? 'match' : 'matches'}
            </span>
          ) : (
            <span className="text-amber-700 font-semibold">No matches found</span>
          )}
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={onReplaceCurrent}
            disabled={!hasMatches}
            aria-label="Replace current match"
            className="px-2.5 py-1 rounded-lg border border-zinc-200 bg-white hover:bg-zinc-100 text-zinc-700 font-semibold disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
          >
            Replace
          </button>
          <button
            type="button"
            onClick={onReplaceAll}
            disabled={!hasMatches}
            aria-label="Replace all matches"
            className="px-2.5 py-1 rounded-lg bg-[#107C41] hover:bg-[#0D6234] text-white font-semibold disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
          >
            Replace All
          </button>
        </div>
      </div>
    </div>
  )
}
