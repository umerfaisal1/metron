'use client'

import { useEffect, useRef } from 'react'
import * as echarts from 'echarts'
import { getTheme } from '@/lib/presentation/themes'
import { PresentationSlide, PresentationThemeId } from '@/lib/presentation/types'

interface SlideRendererProps {
  slide: PresentationSlide
  themeId: PresentationThemeId
  slideIndex: number
  totalSlides: number
  deckTitle: string
  compact?: boolean
}

function SlideChartCanvas({
  slide,
  themeId,
}: {
  slide: PresentationSlide
  themeId: PresentationThemeId
}) {
  const containerRef = useRef<HTMLDivElement>(null)
  const chartRef = useRef<echarts.ECharts | null>(null)
  const theme = getTheme(themeId)

  useEffect(() => {
    if (!containerRef.current || !slide.chart) return

    if (!chartRef.current) {
      chartRef.current = echarts.init(containerRef.current, undefined, { renderer: 'canvas' })
    }

    const chart = slide.chart
    let option: echarts.EChartsOption

    if (chart.echartsOption && Object.keys(chart.echartsOption).length > 0) {
      option = {
        ...(chart.echartsOption as echarts.EChartsOption),
        color: theme.chartPalette,
        backgroundColor: 'transparent',
      }
    } else if (chart.chartType === 'pie') {
      const firstSeries = chart.series[0]?.data || []
      option = {
        color: theme.chartPalette,
        tooltip: { trigger: 'item' },
        legend: {
          bottom: 0,
          textStyle: { color: theme.colors.textSecondary, fontSize: 11 },
        },
        series: [
          {
            name: chart.series[0]?.name || chart.title,
            type: 'pie',
            radius: ['38%', '68%'],
            center: ['50%', '45%'],
            label: { color: theme.colors.textPrimary, fontSize: 11 },
            data: chart.categories.map((cat, idx) => ({
              name: cat,
              value: firstSeries[idx] ?? 0,
            })),
          },
        ],
      }
    } else {
      option = {
        color: theme.chartPalette,
        tooltip: { trigger: 'axis' },
        legend: {
          bottom: 0,
          textStyle: { color: theme.colors.textSecondary, fontSize: 11 },
        },
        grid: { left: 48, right: 20, top: 20, bottom: 44 },
        xAxis: {
          type: 'category',
          data: chart.categories,
          axisLabel: { color: theme.colors.textSecondary, fontSize: 10 },
          axisLine: { lineStyle: { color: theme.colors.border } },
        },
        yAxis: {
          type: 'value',
          axisLabel: { color: theme.colors.textSecondary, fontSize: 10 },
          splitLine: { lineStyle: { color: theme.colors.border, type: 'dashed' } },
        },
        series: chart.series.map((s) => ({
          name: s.name,
          type: chart.chartType === 'area' ? 'line' : chart.chartType,
          areaStyle: chart.chartType === 'area' ? { opacity: 0.2 } : undefined,
          smooth: chart.chartType === 'line' || chart.chartType === 'area',
          data: s.data,
          barMaxWidth: 38,
        })),
      }
    }

    chartRef.current.setOption(option, true)
    chartRef.current.resize()

    const container = containerRef.current
    const ro = new ResizeObserver(() => chartRef.current?.resize())
    ro.observe(container)

    return () => {
      ro.disconnect()
      chartRef.current?.dispose()
      chartRef.current = null
    }
  }, [slide.chart, theme.chartPalette, theme.colors])

  return <div ref={containerRef} className="w-full h-full min-h-[180px]" />
}

export default function SlideRenderer({
  slide,
  themeId,
  slideIndex,
  totalSlides,
  deckTitle,
  compact = false,
}: SlideRendererProps) {
  const theme = getTheme(themeId)

  if (compact) {
    const isTitle = slide.layout === 'title'
    const accent = theme.colors.accent
    const renderMiniContent = () => {
      if (slide.layout === 'kpi_grid' && slide.metrics && slide.metrics.length > 0) {
        return (
          <div className="grid grid-cols-3 gap-1">
            {slide.metrics.slice(0, 3).map((m, i) => (
              <div
                key={i}
                className="rounded-[3px] border px-1 py-1 min-w-0"
                style={{ backgroundColor: theme.colors.surface, borderColor: theme.colors.border }}
              >
                <div className="text-[4px] uppercase tracking-wide truncate" style={{ color: theme.colors.textMuted }}>
                  {m.label}
                </div>
                <div className="text-[7px] font-bold truncate" style={{ color: theme.colors.primary }}>
                  {m.value}
                </div>
              </div>
            ))}
          </div>
        )
      }

      if (slide.layout === 'chart_focus' && slide.chart) {
        const series = slide.chart.series[0]?.data || []
        const max = Math.max(1, ...series.slice(0, 8).map((n) => Math.abs(Number(n) || 0)))
        return (
          <div className="h-full flex flex-col">
            <div
              className="flex-1 rounded-[3px] border px-1.5 pt-1 flex items-end gap-0.5 overflow-hidden"
              style={{ backgroundColor: theme.colors.surface, borderColor: theme.colors.border }}
            >
              {series.slice(0, 8).map((n, i) => (
                <div
                  key={i}
                  className="flex-1 rounded-t-[1px] min-h-[2px]"
                  style={{
                    height: `${Math.max(8, (Math.abs(Number(n) || 0) / max) * 100)}%`,
                    backgroundColor: theme.chartPalette[i % theme.chartPalette.length],
                    opacity: 0.9,
                  }}
                />
              ))}
            </div>
          </div>
        )
      }

      if (slide.layout === 'table' && slide.table) {
        return (
          <div className="rounded-[3px] border overflow-hidden" style={{ borderColor: theme.colors.border }}>
            <div className="flex gap-1 px-1 py-0.5" style={{ backgroundColor: theme.colors.primary }}>
              {slide.table.headers.slice(0, 4).map((h, i) => (
                <div key={i} className="flex-1 text-[4px] font-semibold truncate" style={{ color: theme.colors.titleSlideText }}>
                  {h}
                </div>
              ))}
            </div>
            {slide.table.rows.slice(0, 2).map((row, r) => (
              <div
                key={r}
                className="flex gap-1 px-1 py-0.5"
                style={{ borderTop: `1px solid ${theme.colors.border}`, backgroundColor: r % 2 ? theme.colors.surface : theme.colors.background }}
              >
                {row.slice(0, 4).map((cell, c) => (
                  <div key={c} className="flex-1 text-[4px] truncate" style={{ color: theme.colors.textSecondary }}>
                    {String(cell)}
                  </div>
                ))}
              </div>
            ))}
          </div>
        )
      }

      if ((slide.layout === 'two_column' || slide.layout === 'comparison') && (slide.bullets?.length || slide.rightColumnBullets?.length)) {
        return (
          <div className="grid grid-cols-2 gap-1 h-full">
            {[slide.bullets || [], slide.rightColumnBullets || []].map((items, col) => (
              <div
                key={col}
                className="rounded-[3px] border px-1 py-1 space-y-0.5 overflow-hidden"
                style={{
                  backgroundColor: col === 0 ? theme.colors.surface : theme.colors.surfaceAlt,
                  borderColor: theme.colors.border,
                }}
              >
                {items.slice(0, 2).map((b, i) => (
                  <div key={i} className="flex items-start gap-0.5">
                    <span className="w-0.5 h-0.5 rounded-full mt-[3px] flex-shrink-0" style={{ backgroundColor: accent }} />
                    <span className="text-[5px] leading-[1.25] line-clamp-2" style={{ color: theme.colors.textSecondary }}>
                      {b}
                    </span>
                  </div>
                ))}
              </div>
            ))}
          </div>
        )
      }

      if (slide.bullets && slide.bullets.length > 0) {
        return (
          <div className="space-y-1 overflow-hidden">
            {slide.bullets.slice(0, 3).map((b, i) => (
              <div key={i} className="flex items-start gap-1">
                <span className="w-0.5 h-0.5 rounded-full mt-[3px] flex-shrink-0" style={{ backgroundColor: theme.colors.secondary }} />
                <span className="text-[5px] leading-[1.3] line-clamp-1" style={{ color: theme.colors.textSecondary }}>
                  {b}
                </span>
              </div>
            ))}
          </div>
        )
      }

      if (slide.body) {
        return (
          <div
            className="rounded-[3px] border px-1.5 py-1 text-[5px] leading-[1.35] line-clamp-3"
            style={{ backgroundColor: theme.colors.surface, borderColor: theme.colors.border, color: theme.colors.textSecondary }}
          >
            {slide.body}
          </div>
        )
      }

      return null
    }

    return (
      <div
        className="w-full aspect-video rounded-lg overflow-hidden border flex flex-col select-none relative"
        style={{
          backgroundColor: isTitle ? theme.colors.titleSlideBg : theme.colors.background,
          borderColor: isTitle ? theme.colors.titleSlideBg : theme.colors.border,
          color: isTitle ? theme.colors.titleSlideText : theme.colors.textPrimary,
        }}
      >
        {!isTitle && (
          <div className="h-[3px] w-full flex-shrink-0" style={{ backgroundColor: theme.colors.secondary }} />
        )}

        {isTitle ? (
          <div className="flex-1 flex flex-col justify-center px-3 py-2">
            <div className="w-5 h-0.5 rounded-full mb-1.5" style={{ backgroundColor: accent }} />
            <div className="text-[9px] font-bold leading-tight line-clamp-2">{slide.title}</div>
            {slide.subtitle && (
              <div className="text-[5px] mt-1 leading-snug line-clamp-2 opacity-75">{slide.subtitle}</div>
            )}
          </div>
        ) : (
          <>
            <div className="px-2.5 pt-1.5 pb-1 flex-shrink-0">
              <div className="text-[8px] font-bold leading-tight line-clamp-1">{slide.title}</div>
              {slide.subtitle && (
                <div className="text-[5px] mt-0.5 line-clamp-1" style={{ color: theme.colors.textMuted }}>
                  {slide.subtitle}
                </div>
              )}
            </div>
            <div className="flex-1 px-2.5 pb-1 min-h-0 overflow-hidden">
              {renderMiniContent()}
            </div>
          </>
        )}

        <div
          className="px-2.5 pb-1 flex items-center justify-between text-[5px] flex-shrink-0"
          style={{ color: isTitle ? theme.colors.titleSlideText : theme.colors.textMuted, opacity: isTitle ? 0.65 : 0.85 }}
        >
          <span className="uppercase tracking-wider truncate max-w-[70%]">{slide.layout.replace(/_/g, ' ')}</span>
          <span>{slideIndex + 1}</span>
        </div>
      </div>
    )
  }

  if (slide.layout === 'title') {
    return (
      <div
        className="w-full aspect-video rounded-2xl shadow-xl border overflow-hidden flex flex-col justify-center px-12 sm:px-16 relative"
        style={{
          backgroundColor: theme.colors.titleSlideBg,
          borderColor: theme.colors.border,
          color: theme.colors.titleSlideText,
        }}
      >
        <div
          className="w-16 h-1.5 rounded-full mb-6"
          style={{ backgroundColor: theme.colors.accent }}
        />
        <h1 className="text-3xl sm:text-4xl lg:text-5xl font-bold tracking-tight leading-tight max-w-4xl">
          {slide.title}
        </h1>
        {slide.subtitle && (
          <p className="mt-4 text-base sm:text-lg opacity-85 max-w-3xl leading-relaxed">
            {slide.subtitle}
          </p>
        )}
        {slide.callout && (
          <div
            className="mt-8 inline-flex items-center px-4 py-2 rounded-xl text-xs sm:text-sm font-medium max-w-2xl"
            style={{
              backgroundColor: 'rgba(255,255,255,0.1)',
              color: theme.colors.accent,
            }}
          >
            {slide.callout}
          </div>
        )}
        <div className="absolute bottom-5 right-8 text-[11px] opacity-60">
          Metron AI Presentation Studio
        </div>
      </div>
    )
  }

  return (
    <div
      className="w-full aspect-video rounded-2xl shadow-xl border overflow-hidden flex flex-col relative"
      style={{
        backgroundColor: theme.colors.background,
        borderColor: theme.colors.border,
        color: theme.colors.textPrimary,
      }}
    >
      {/* Top accent bar */}
      <div className="h-1.5 w-full flex-shrink-0" style={{ backgroundColor: theme.colors.secondary }} />

      {/* Slide Header */}
      <div className="px-8 sm:px-10 pt-6 pb-3 flex-shrink-0">
        <h2 className="text-xl sm:text-2xl font-bold tracking-tight leading-snug">
          {slide.title}
        </h2>
        {slide.subtitle && (
          <p className="text-xs sm:text-sm mt-1" style={{ color: theme.colors.textMuted }}>
            {slide.subtitle}
          </p>
        )}
      </div>

      {/* Slide Body */}
      <div className="flex-1 px-8 sm:px-10 pb-8 overflow-y-auto flex flex-col justify-between gap-4">
        {/* KPI Grid */}
        {slide.layout === 'kpi_grid' && slide.metrics && slide.metrics.length > 0 && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
              {slide.metrics.slice(0, 4).map((m, idx) => (
                <div
                  key={idx}
                  className="rounded-xl p-4 border flex flex-col justify-between"
                  style={{
                    backgroundColor: theme.colors.surface,
                    borderColor: theme.colors.border,
                  }}
                >
                  <span
                    className="text-[10px] font-bold uppercase tracking-wider"
                    style={{ color: theme.colors.textMuted }}
                  >
                    {m.label}
                  </span>
                  <span
                    className="text-2xl font-bold mt-1.5 tracking-tight"
                    style={{ color: theme.colors.primary }}
                  >
                    {m.value}
                  </span>
                  {(m.delta || m.note) && (
                    <span
                      className="text-[11px] mt-1.5 leading-snug"
                      style={{ color: theme.colors.textSecondary }}
                    >
                      {m.delta || m.note}
                    </span>
                  )}
                </div>
              ))}
            </div>
            {slide.bullets && slide.bullets.length > 0 && (
              <ul className="space-y-1.5 text-sm" style={{ color: theme.colors.textSecondary }}>
                {slide.bullets.map((b, i) => (
                  <li key={i} className="flex items-start gap-2.5">
                    <span
                      className="w-1.5 h-1.5 rounded-full mt-2 flex-shrink-0"
                      style={{ backgroundColor: theme.colors.secondary }}
                    />
                    <span>{b}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}

        {/* Chart Focus */}
        {slide.layout === 'chart_focus' && !slide.chart && (
          <div
            className="flex-1 rounded-xl border border-dashed flex flex-col items-center justify-center p-6 text-center min-h-[220px]"
            style={{
              backgroundColor: theme.colors.surface,
              borderColor: theme.colors.border,
              color: theme.colors.textMuted,
            }}
          >
            <p className="text-sm font-semibold" style={{ color: theme.colors.textPrimary }}>
              No chart attached to this slide
            </p>
            <p className="text-xs mt-1 max-w-sm">
              Regenerate the presentation from a spreadsheet or dataset with numeric metrics to populate charts automatically.
            </p>
          </div>
        )}
        {slide.layout === 'chart_focus' && slide.chart && (
          <div className="flex-1 grid grid-cols-1 lg:grid-cols-12 gap-4 min-h-0">
            <div
              className={`${
                slide.body || (slide.bullets && slide.bullets.length > 0)
                  ? 'lg:col-span-8'
                  : 'lg:col-span-12'
              } rounded-xl border p-3 flex flex-col min-h-[220px]`}
              style={{
                backgroundColor: theme.colors.surface,
                borderColor: theme.colors.border,
              }}
            >
              <SlideChartCanvas slide={slide} themeId={themeId} />
            </div>

            {(slide.body || (slide.bullets && slide.bullets.length > 0)) && (
              <div
                className="lg:col-span-4 rounded-xl border p-4 flex flex-col justify-between"
                style={{
                  backgroundColor: theme.colors.surface,
                  borderColor: theme.colors.border,
                }}
              >
                <div>
                  <div
                    className="text-xs font-bold uppercase tracking-wider mb-2"
                    style={{ color: theme.colors.primary }}
                  >
                    Key Analytical Insight
                  </div>
                  {slide.body && (
                    <p
                      className="text-xs sm:text-sm leading-relaxed mb-3"
                      style={{ color: theme.colors.textSecondary }}
                    >
                      {slide.body}
                    </p>
                  )}
                  {slide.bullets && slide.bullets.length > 0 && (
                    <ul
                      className="space-y-1.5 text-xs"
                      style={{ color: theme.colors.textSecondary }}
                    >
                      {slide.bullets.map((b, i) => (
                        <li key={i} className="flex items-start gap-2">
                          <span
                            className="w-1.5 h-1.5 rounded-full mt-1.5 flex-shrink-0"
                            style={{ backgroundColor: theme.colors.secondary }}
                          />
                          <span>{b}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>
            )}
          </div>
        )}

        {/* Data Table */}
        {slide.layout === 'table' && slide.table && (
          <div
            className="rounded-xl border overflow-hidden"
            style={{ borderColor: theme.colors.border }}
          >
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr style={{ backgroundColor: theme.colors.primary, color: theme.colors.titleSlideText }}>
                  {slide.table.headers.map((h, i) => (
                    <th key={i} className="px-3.5 py-2.5 font-semibold">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {slide.table.rows.slice(0, 8).map((row, rIdx) => (
                  <tr
                    key={rIdx}
                    style={{
                      backgroundColor:
                        rIdx % 2 === 0 ? theme.colors.background : theme.colors.surface,
                      borderTop: `1px solid ${theme.colors.border}`,
                    }}
                  >
                    {row.map((cell, cIdx) => (
                      <td
                        key={cIdx}
                        className="px-3.5 py-2"
                        style={{ color: theme.colors.textPrimary }}
                      >
                        {cell}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* Two Column / Comparison */}
        {(slide.layout === 'two_column' || slide.layout === 'comparison') && (
          <div className="flex-1 grid grid-cols-1 md:grid-cols-2 gap-4">
            <div
              className="rounded-xl border p-5"
              style={{
                backgroundColor: theme.colors.surface,
                borderColor: theme.colors.border,
              }}
            >
              {slide.body && (
                <p className="text-sm mb-3" style={{ color: theme.colors.textPrimary }}>
                  {slide.body}
                </p>
              )}
              {slide.bullets && (
                <ul className="space-y-2 text-sm" style={{ color: theme.colors.textSecondary }}>
                  {slide.bullets.map((b, i) => (
                    <li key={i} className="flex items-start gap-2.5">
                      <span
                        className="w-1.5 h-1.5 rounded-full mt-2 flex-shrink-0"
                        style={{ backgroundColor: theme.colors.secondary }}
                      />
                      <span>{b}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
            <div
              className="rounded-xl border p-5"
              style={{
                backgroundColor: theme.colors.surfaceAlt,
                borderColor: theme.colors.border,
              }}
            >
              {slide.rightColumnTitle && (
                <h3
                  className="text-sm font-bold mb-3"
                  style={{ color: theme.colors.primary }}
                >
                  {slide.rightColumnTitle}
                </h3>
              )}
              {slide.rightColumnBullets && (
                <ul className="space-y-2 text-sm" style={{ color: theme.colors.textSecondary }}>
                  {slide.rightColumnBullets.map((b, i) => (
                    <li key={i} className="flex items-start gap-2.5">
                      <span
                        className="w-1.5 h-1.5 rounded-full mt-2 flex-shrink-0"
                        style={{ backgroundColor: theme.colors.accent }}
                      />
                      <span>{b}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        )}

        {/* Standard Narrative / Summary / Recommendations / Conclusion */}
        {['executive_summary', 'recommendations', 'conclusion'].includes(slide.layout) && (
          <div className="space-y-4">
            {slide.body && (
              <p
                className="text-sm sm:text-base leading-relaxed max-w-4xl"
                style={{ color: theme.colors.textPrimary }}
              >
                {slide.body}
              </p>
            )}
            {slide.bullets && slide.bullets.length > 0 && (
              <ul className="space-y-2.5 text-sm sm:text-base" style={{ color: theme.colors.textSecondary }}>
                {slide.bullets.map((b, i) => (
                  <li key={i} className="flex items-start gap-3">
                    <span
                      className="w-2 h-2 rounded-full mt-2 flex-shrink-0"
                      style={{ backgroundColor: theme.colors.secondary }}
                    />
                    <span>{b}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}

        {/* Bottom Callout */}
        {slide.callout && (
          <div
            className="rounded-xl px-4 py-3 border text-xs sm:text-sm font-medium mt-auto"
            style={{
              backgroundColor: theme.colors.surfaceAlt,
              borderColor: theme.colors.secondary,
              color: theme.colors.primary,
            }}
          >
            {slide.callout}
          </div>
        )}
      </div>

      {/* Footer */}
      <div
        className="px-8 py-2.5 border-t flex items-center justify-between text-[10px] flex-shrink-0"
        style={{
          borderColor: theme.colors.border,
          color: theme.colors.textMuted,
        }}
      >
        <span className="truncate max-w-md">
          {slide.sourceRefs && slide.sourceRefs.length > 0
            ? `Source: ${slide.sourceRefs.join(', ')}`
            : deckTitle}
        </span>
        <span>
          Slide {slideIndex + 1} of {totalSlides}
        </span>
      </div>
    </div>
  )
}
