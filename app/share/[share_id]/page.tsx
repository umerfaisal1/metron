import Link from 'next/link'
import ExcelSpreadsheet from '@/components/spreadsheet/ExcelSpreadsheet'
import { createClient } from '@/lib/supabase/server'
import { mapRowToProcessedChart } from '@/lib/charts/chartPersistence'
import { ProcessedChartData } from '@/lib/charts/types'

export const instant = false

interface SharePageProps {
  params: Promise<{ share_id: string }>
}

export default async function SharedSheetPage({ params }: SharePageProps) {
  const { share_id } = await params

  const supabase = await createClient()
  const { data: record, error } = await supabase
    .from('spreadsheets')
    .select('id, title, prompt, columns, data, metadata, is_public, share_id')
    .eq('share_id', share_id)
    .eq('is_public', true)
    .single()

  if (error || !record) {
    return (
      <div className="min-h-screen bg-[#FAF9F7] flex items-center justify-center px-4">
        <div className="max-w-md w-full bg-white rounded-2xl border border-zinc-200 shadow-sm p-8 text-center space-y-4">
          <div className="w-12 h-12 rounded-xl bg-zinc-100 text-zinc-500 flex items-center justify-center mx-auto">
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={1.8}
                d="M13.828 10.172a4 4 0 00-5.656 0l-4 4a4 4 0 105.656 5.656l1.102-1.101m-.758-4.899a4 4 0 005.656 0l4-4a4 4 0 00-5.656-5.656l-1.1 1.1"
              />
            </svg>
          </div>
          <h1 className="text-lg font-bold text-zinc-900">Shared spreadsheet unavailable</h1>
          <p className="text-sm text-zinc-600">
            This link may have expired, been disabled by the owner, or does not exist.
          </p>
          <div className="pt-2">
            <Link
              href="/"
              className="inline-flex items-center justify-center px-4 py-2 rounded-lg bg-[#107C41] hover:bg-[#0D6234] text-white text-xs font-semibold transition-colors"
            >
              Go to Metron
            </Link>
          </div>
        </div>
      </div>
    )
  }

  let initialCharts: ProcessedChartData[] = []
  try {
    const { data: chartRows } = await supabase
      .from('charts')
      .select('*')
      .eq('spreadsheet_id', record.id)
      .order('created_at', { ascending: true })

    if (chartRows && chartRows.length > 0) {
      initialCharts = chartRows.map(mapRowToProcessedChart)
    } else if (Array.isArray(record.metadata?.charts)) {
      initialCharts = record.metadata.charts
    }
  } catch (e) {
    console.warn('Could not fetch shared charts from Supabase:', e)
    if (Array.isArray(record.metadata?.charts)) {
      initialCharts = record.metadata.charts
    }
  }

  return (
    <ExcelSpreadsheet
      sheetId={record.id}
      initialTitle={record.title || 'Shared Spreadsheet'}
      initialColumns={Array.isArray(record.columns) ? record.columns : []}
      initialData={Array.isArray(record.data) ? record.data : []}
      initialPrompt={record.prompt ?? null}
      initialMetadata={record.metadata || {}}
      initialCharts={initialCharts}
      initialIsPublic={Boolean(record.is_public)}
      initialShareId={record.share_id ?? null}
      readOnly={true}
    />
  )
}
