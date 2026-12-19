import { jsPDF } from 'jspdf'
import { getTheme } from '../themes'
import { PresentationDeck, PresentationSlide } from '../types'

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace(/^#/, '')
  const num = parseInt(clean.length === 3 ? clean.replace(/(.)/g, '$1$1') : clean, 16)
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255]
}

function drawVectorChart(
  doc: jsPDF,
  s: PresentationSlide,
  theme: ReturnType<typeof getTheme>,
  box: { x: number; y: number; w: number; h: number }
) {
  if (!s.chart || s.chart.categories.length === 0 || s.chart.series.length === 0) return

  const [surfR, surfG, surfB] = hexToRgb(theme.colors.surface)
  const [borderR, borderG, borderB] = hexToRgb(theme.colors.border)
  const [textR, textG, textB] = hexToRgb(theme.colors.textSecondary)

  doc.setFillColor(surfR, surfG, surfB)
  doc.setDrawColor(borderR, borderG, borderB)
  doc.roundedRect(box.x, box.y, box.w, box.h, 8, 8, 'FD')

  const categories = s.chart.categories.slice(0, 12)
  const firstSeries = s.chart.series[0].data.slice(0, 12)
  const maxVal = Math.max(...firstSeries.map((v) => Math.abs(v)), 1)

  const padL = 44
  const padR = 20
  const padT = 24
  const padB = 40
  const plotX = box.x + padL
  const plotY = box.y + padT
  const plotW = box.w - padL - padR
  const plotH = box.h - padT - padB

  // Axes
  doc.setDrawColor(borderR, borderG, borderB)
  doc.line(plotX, plotY, plotX, plotY + plotH)
  doc.line(plotX, plotY + plotH, plotX + plotW, plotY + plotH)

  const stepW = plotW / Math.max(categories.length, 1)

  if (s.chart.chartType === 'line' || s.chart.chartType === 'area') {
    const [r, g, b] = hexToRgb(theme.chartPalette[0])
    doc.setDrawColor(r, g, b)
    doc.setLineWidth(2)
    for (let i = 0; i < firstSeries.length - 1; i++) {
      const x1 = plotX + stepW * i + stepW / 2
      const y1 = plotY + plotH - (Math.max(0, firstSeries[i]) / maxVal) * plotH
      const x2 = plotX + stepW * (i + 1) + stepW / 2
      const y2 = plotY + plotH - (Math.max(0, firstSeries[i + 1]) / maxVal) * plotH
      doc.line(x1, y1, x2, y2)
    }
    doc.setLineWidth(1)
  } else {
    // Bar / Pie fallback as clean horizontal/vertical bars
    const barW = Math.max(8, Math.min(34, stepW * 0.62))
    firstSeries.forEach((val, i) => {
      const colorHex =
        s.chart!.chartType === 'pie'
          ? theme.chartPalette[i % theme.chartPalette.length]
          : theme.chartPalette[0]
      const [r, g, b] = hexToRgb(colorHex)
      const barH = (Math.max(0, val) / maxVal) * plotH
      const bx = plotX + stepW * i + (stepW - barW) / 2
      const by = plotY + plotH - barH
      doc.setFillColor(r, g, b)
      doc.rect(bx, by, barW, barH, 'F')
    })
  }

  // Category labels
  doc.setFontSize(7.5)
  doc.setTextColor(textR, textG, textB)
  categories.forEach((cat, i) => {
    const lx = plotX + stepW * i + stepW / 2
    const label = cat.length > 10 ? cat.slice(0, 9) + '…' : cat
    doc.text(label, lx, plotY + plotH + 14, { align: 'center' })
  })
}

/**
 * Generates a 16:9 widescreen PDF document using pure JS (jsPDF).
 * Works cleanly on Vercel serverless without Chromium or LibreOffice binaries.
 */
export function exportPresentationToPdf(deck: PresentationDeck): Uint8Array {
  const doc = new jsPDF({
    orientation: 'landscape',
    unit: 'pt',
    format: [960, 540],
  })

  const theme = getTheme(deck.themeId)
  const total = deck.slides.length

  deck.slides.forEach((s, index) => {
    if (index > 0) doc.addPage([960, 540], 'landscape')

    if (s.layout === 'title') {
      const [bgR, bgG, bgB] = hexToRgb(theme.colors.titleSlideBg)
      const [txtR, txtG, txtB] = hexToRgb(theme.colors.titleSlideText)
      const [accR, accG, accB] = hexToRgb(theme.colors.accent)

      doc.setFillColor(bgR, bgG, bgB)
      doc.rect(0, 0, 960, 540, 'F')

      doc.setFillColor(accR, accG, accB)
      doc.rect(64, 150, 80, 6, 'F')

      doc.setTextColor(txtR, txtG, txtB)
      doc.setFont('helvetica', 'bold')
      doc.setFontSize(34)
      const titleLines = doc.splitTextToSize(s.title, 820)
      doc.text(titleLines, 64, 195)

      if (s.subtitle) {
        doc.setFont('helvetica', 'normal')
        doc.setFontSize(16)
        const subLines = doc.splitTextToSize(s.subtitle, 820)
        doc.text(subLines, 64, 290)
      }
      return
    }

    const [bgR, bgG, bgB] = hexToRgb(theme.colors.background)
    const [secR, secG, secB] = hexToRgb(theme.colors.secondary)
    const [tpR, tpG, tpB] = hexToRgb(theme.colors.textPrimary)
    const [tsR, tsG, tsB] = hexToRgb(theme.colors.textSecondary)
    const [tmR, tmG, tmB] = hexToRgb(theme.colors.textMuted)
    const [surfR, surfG, surfB] = hexToRgb(theme.colors.surface)
    const [borderR, borderG, borderB] = hexToRgb(theme.colors.border)
    const [primR, primG, primB] = hexToRgb(theme.colors.primary)

    doc.setFillColor(bgR, bgG, bgB)
    doc.rect(0, 0, 960, 540, 'F')

    // Top accent bar
    doc.setFillColor(secR, secG, secB)
    doc.rect(0, 0, 960, 7, 'F')

    // Header
    doc.setTextColor(tpR, tpG, tpB)
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(22)
    doc.text(s.title, 48, 48)

    let cursorY = 68
    if (s.subtitle) {
      doc.setTextColor(tmR, tmG, tmB)
      doc.setFont('helvetica', 'normal')
      doc.setFontSize(11.5)
      doc.text(s.subtitle, 48, 68)
      cursorY = 96
    }

    if (s.layout === 'kpi_grid' && s.metrics && s.metrics.length > 0) {
      const count = Math.min(s.metrics.length, 4)
      const gap = 18
      const cardW = (864 - gap * (count - 1)) / count

      s.metrics.slice(0, 4).forEach((m, i) => {
        const cx = 48 + i * (cardW + gap)
        doc.setFillColor(surfR, surfG, surfB)
        doc.setDrawColor(borderR, borderG, borderB)
        doc.roundedRect(cx, cursorY, cardW, 130, 8, 8, 'FD')

        doc.setTextColor(tmR, tmG, tmB)
        doc.setFont('helvetica', 'bold')
        doc.setFontSize(9)
        doc.text(m.label.toUpperCase(), cx + 14, cursorY + 24)

        doc.setTextColor(primR, primG, primB)
        doc.setFontSize(22)
        doc.text(m.value, cx + 14, cursorY + 62)

        if (m.note || m.delta) {
          doc.setTextColor(tsR, tsG, tsB)
          doc.setFont('helvetica', 'normal')
          doc.setFontSize(9)
          const lines = doc.splitTextToSize(m.delta || m.note || '', cardW - 28)
          doc.text(lines, cx + 14, cursorY + 92)
        }
      })

      cursorY += 160
    } else if (s.layout === 'chart_focus' && s.chart) {
      const hasNotes = Boolean(s.body || (s.bullets && s.bullets.length > 0))
      drawVectorChart(doc, s, theme, {
        x: 48,
        y: cursorY,
        w: hasNotes ? 580 : 864,
        h: 360,
      })

      if (hasNotes) {
        doc.setFillColor(surfR, surfG, surfB)
        doc.setDrawColor(borderR, borderG, borderB)
        doc.roundedRect(646, cursorY, 266, 360, 8, 8, 'FD')

        doc.setTextColor(primR, primG, primB)
        doc.setFont('helvetica', 'bold')
        doc.setFontSize(12)
        doc.text('Key Insight', 664, cursorY + 28)

        doc.setTextColor(tsR, tsG, tsB)
        doc.setFont('helvetica', 'normal')
        doc.setFontSize(10.5)
        const text = s.body || s.bullets?.join('\n\n') || ''
        const lines = doc.splitTextToSize(text, 230)
        doc.text(lines, 664, cursorY + 54)
      }
      cursorY = 490
    } else if (s.layout === 'two_column' || s.layout === 'comparison') {
      const [altR, altG, altB] = hexToRgb(theme.colors.surfaceAlt)
      // Left card
      doc.setFillColor(surfR, surfG, surfB)
      doc.setDrawColor(borderR, borderG, borderB)
      doc.roundedRect(48, cursorY, 420, 355, 8, 8, 'FD')

      let leftY = cursorY + 28
      if (s.body) {
        doc.setTextColor(tpR, tpG, tpB)
        doc.setFont('helvetica', 'normal')
        doc.setFontSize(11.5)
        const lines = doc.splitTextToSize(s.body, 384)
        doc.text(lines, 66, leftY)
        leftY += lines.length * 16 + 10
      }
      if (s.bullets && s.bullets.length > 0) {
        doc.setTextColor(tsR, tsG, tsB)
        doc.setFontSize(11.5)
        s.bullets.forEach((b) => {
          if (leftY > cursorY + 330) return
          const lines = doc.splitTextToSize(`•  ${b}`, 384)
          doc.text(lines, 66, leftY)
          leftY += lines.length * 16 + 6
        })
      }

      // Right card
      doc.setFillColor(altR, altG, altB)
      doc.setDrawColor(borderR, borderG, borderB)
      doc.roundedRect(492, cursorY, 420, 355, 8, 8, 'FD')

      let rightY = cursorY + 28
      if (s.rightColumnTitle) {
        doc.setTextColor(primR, primG, primB)
        doc.setFont('helvetica', 'bold')
        doc.setFontSize(13)
        doc.text(s.rightColumnTitle, 510, rightY)
        rightY += 24
      }
      if (s.rightColumnBullets && s.rightColumnBullets.length > 0) {
        doc.setTextColor(tsR, tsG, tsB)
        doc.setFont('helvetica', 'normal')
        doc.setFontSize(11.5)
        s.rightColumnBullets.forEach((b) => {
          if (rightY > cursorY + 330) return
          const lines = doc.splitTextToSize(`•  ${b}`, 384)
          doc.text(lines, 510, rightY)
          rightY += lines.length * 16 + 6
        })
      }
      cursorY = 490
    } else if (s.layout === 'table' && s.table) {
      const colCount = Math.max(s.table.headers.length, 1)
      const colW = 864 / colCount
      const rowH = 30

      // Table Header
      doc.setFillColor(primR, primG, primB)
      doc.rect(48, cursorY, 864, rowH, 'F')
      doc.setTextColor(255, 255, 255)
      doc.setFont('helvetica', 'bold')
      doc.setFontSize(10)
      s.table.headers.forEach((h, cIdx) => {
        doc.text(String(h).slice(0, 22), 56 + cIdx * colW, cursorY + 19)
      })
      cursorY += rowH

      // Rows
      doc.setFont('helvetica', 'normal')
      doc.setFontSize(9.5)
      s.table.rows.slice(0, 10).forEach((row, rIdx) => {
        if (rIdx % 2 === 1) {
          doc.setFillColor(surfR, surfG, surfB)
          doc.rect(48, cursorY, 864, rowH, 'F')
        }
        doc.setDrawColor(borderR, borderG, borderB)
        doc.line(48, cursorY + rowH, 912, cursorY + rowH)
        doc.setTextColor(tpR, tpG, tpB)
        row.forEach((cell, cIdx) => {
          doc.text(String(cell ?? '').slice(0, 22), 56 + cIdx * colW, cursorY + 19)
        })
        cursorY += rowH
      })
      cursorY = 490
    }

    // Body + Bullets for standard / kpi_grid bottom
    if (cursorY < 450) {
      if (s.body && s.layout !== 'chart_focus') {
        doc.setTextColor(tpR, tpG, tpB)
        doc.setFont('helvetica', 'normal')
        doc.setFontSize(13)
        const bodyLines = doc.splitTextToSize(s.body, 864)
        doc.text(bodyLines, 48, cursorY + 14)
        cursorY += bodyLines.length * 18 + 18
      }

      if (s.bullets && s.bullets.length > 0 && s.layout !== 'chart_focus') {
        doc.setTextColor(tsR, tsG, tsB)
        doc.setFont('helvetica', 'normal')
        doc.setFontSize(12.5)
        s.bullets.forEach((b) => {
          if (cursorY > 455) return
          const bulletLines = doc.splitTextToSize(`•  ${b}`, 850)
          doc.text(bulletLines, 54, cursorY + 10)
          cursorY += bulletLines.length * 17 + 8
        })
      }
    }

    // Footer
    doc.setTextColor(tmR, tmG, tmB)
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(8.5)
    doc.text(`${deck.title}  •  Slide ${index + 1} of ${total}`, 912, 520, { align: 'right' })
  })

  return new Uint8Array(doc.output('arraybuffer'))
}
