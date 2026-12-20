'use client'

import { useEffect, useRef, useState } from 'react'
import lottie from 'lottie-web'
import financeAnimation from '@/assets/animations/finance.json'

const PLAYFUL_MESSAGES = [
  'Making your presentation…',
  'Crunching numbers & polishing charts…',
  'Turning insights into clean slides…',
  'Adding the finishing touches…',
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
    }, 2600)
    return () => clearInterval(interval)
  }, [])

  return (
    <div className="bg-white rounded-2xl border border-[#DCE5DF] shadow-xs px-6 py-12 sm:py-16 flex flex-col items-center justify-center text-center">
      <div
        ref={containerRef}
        className="w-full max-w-md aspect-video"
        aria-hidden="true"
      />

      <div className="mt-2 space-y-2 max-w-md">
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#EAF5EE] text-[#0D361C] text-[11px] font-semibold">
          <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
          <span>Metron AI</span>
        </div>

        <h2 className="text-xl sm:text-2xl font-extrabold tracking-tight text-[#0D1F14]">
          {PLAYFUL_MESSAGES[messageIndex]}
        </h2>

        <p className="text-xs sm:text-sm text-zinc-500">
          {stage || 'Hang tight — your slides and charts will open automatically.'}
        </p>
      </div>
    </div>
  )
}
