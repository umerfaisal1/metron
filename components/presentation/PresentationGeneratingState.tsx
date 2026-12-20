'use client'

import { useEffect, useRef, useState } from 'react'
import lottie from 'lottie-web'
import financeAnimation from '@/assets/animations/finance.json'

const PLAYFUL_MESSAGES = [
  'Making your presentation…',
  'Crunching numbers & polishing charts…',
  'Finding the story in your data…',
  'Turning insights into clean slides…',
  'Adding the finishing touches…',
  'Almost ready to present…',
]

interface PresentationGeneratingStateProps {
  stage?: string | null
}

export default function PresentationGeneratingState({
  stage,
}: PresentationGeneratingStateProps) {
  const containerRef = useRef<HTMLDivElement>(null)
  const [messageIndex, setMessageIndex] = useState(0)

  useEffect(() => {
    const container = containerRef.current
    if (!container) return

    const anim = lottie.loadAnimation({
      container,
      renderer: 'svg',
      loop: true,
      autoplay: true,
      animationData: financeAnimation,
    })

    return () => {
      anim.destroy()
    }
  }, [])

  useEffect(() => {
    const interval = setInterval(() => {
      setMessageIndex((prev) => (prev + 1) % PLAYFUL_MESSAGES.length)
    }, 2400)
    return () => clearInterval(interval)
  }, [])

  return (
    <div className="relative overflow-hidden rounded-2xl border border-[#DCE5DF] bg-white shadow-xs px-6 py-14 sm:py-20 flex flex-col items-center justify-center text-center">
      {/* Soft ambient background */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-24 -right-16 w-72 h-72 rounded-full bg-emerald-100/50 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-24 -left-16 w-72 h-72 rounded-full bg-teal-100/40 blur-3xl"
      />

      <div
        ref={containerRef}
        className="relative w-full max-w-xs sm:max-w-sm aspect-video"
        aria-hidden="true"
      />

      <div className="relative mt-2 space-y-2.5 max-w-md">
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#EAF5EE] border border-emerald-200/70 text-[#0D361C] text-[11px] font-semibold">
          <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
          <span>Metron AI</span>
        </div>

        <h2
          key={messageIndex}
          className="metron-message-enter text-xl sm:text-2xl font-extrabold tracking-tight text-[#0D1F14] min-h-[2.25rem] flex items-center justify-center"
        >
          {PLAYFUL_MESSAGES[messageIndex]}
        </h2>

        <p className="text-xs sm:text-sm text-zinc-500 min-h-[1.25rem]">
          {stage || 'Hang tight — your slides and charts will open automatically.'}
        </p>

        <div className="flex items-center justify-center gap-1.5 pt-2.5">
          {PLAYFUL_MESSAGES.map((_, idx) => (
            <span
              key={idx}
              className={`h-1.5 rounded-full transition-all duration-300 ${
                idx === messageIndex ? 'w-5 bg-[#107C41]' : 'w-1.5 bg-zinc-200'
              }`}
            />
          ))}
        </div>

        <p className="text-[10px] text-zinc-400 pt-1">
          The presentation studio will open as soon as your deck is ready.
        </p>
      </div>
    </div>
  )
}
