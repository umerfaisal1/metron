# Metron AI — Presentation Studio Implementation Plan

## 1. Repository Audit Findings

### Current Git State
- **Active Branch**: `presentation`
- **Working Tree**: Clean prior to implementation (`nothing to commit, working tree clean`).
- **Collaboration Boundary**: Other developers are actively working on spreadsheets, toolbar features, sharing, and charts (`components/spreadsheet/ExcelSpreadsheet.tsx`, `lib/charts/*`, `components/charts/*`). All presentation code will live in isolated modules (`lib/presentation/*`, `components/presentation/*`, `app/presentations/*`, `app/api/presentations/*`) with minimal, non-disruptive integration points in `Sidebar.tsx`, `DashboardView.tsx`, and `ExcelSpreadsheet.tsx`.

### Existing Architecture & Reusable Services
| Capability | Existing Module | Reuse Strategy |
| :--- | :--- | :--- |
| **Framework & Routing** | Next.js 16.4.0 (App Router), React 19, TypeScript 5 | Add `/presentations` and `/presentations/[id]` App Router pages + `/api/presentations/*` route handlers |
| **AI Provider** | `@google/genai` (`GEMINI_API_KEY`) in `lib/agent/metronAgent.ts` | Reuse `GoogleGenAI` with free-tier Flash model fallback chain + deterministic offline fallback |
| **Dataset Parsing** | `lib/spreadsheet/fileParser.ts` (`parseSpreadsheetBuffer`) | Reuse for uploaded `.csv`, `.xlsx`, `.xls` datasets |
| **Data Analysis** | `lib/charts/analysisEngine.ts` (`analyzeWorkbook`, `analyzeSheet`, `parseNumericValue`) | Reuse to compute column types, roles, min/max/sum/avg, summary row detection, and statistical summaries without sending raw large datasets to Gemini |
| **Charts & Persistence** | `lib/charts/types.ts` (`ProcessedChartData`), `lib/charts/chartPersistence.ts`, `public.charts` table | Fetch existing workspace charts from `public.charts` and `spreadsheets.metadata.charts`; preserve labels, series, and ECharts configs |
| **Database & Auth** | `@supabase/ssr` (`lib/supabase/server.ts`), `spreadsheets` & `charts` tables | Add `presentations` table with RLS policies (`user_id = auth.uid()` or workspace-compatible ownership) and optional `presentation-exports` storage bucket |
| **UI & Styling** | Tailwind CSS v4, `lucide-react`, Metron forest-green palette (`#0D361C`, `#107C41`, `#F8FAF8`) | Match Dashboard & Gamma-style slide card aesthetics |

---

## 2. Proposed Architecture

### Provider-Agnostic Internal Slide Model
The source of truth is a validated TypeScript JSON schema (`PresentationDeck`), completely decoupled from both the AI generation provider and the export engine:
- `PresentationDeck`: `id`, `title`, `subtitle`, `themeId`, `config`, `sourceSummary`, `slides[]`, `status`, `provider`, `createdAt`, `updatedAt`
- `PresentationSlide`: `id`, `order`, `layout` (`title` | `executive_summary` | `kpi_grid` | `chart_focus` | `comparison` | `table` | `two_column` | `recommendations` | `conclusion`), `title`, `subtitle`, `body`, `bullets[]`, `metrics[]`, `table`, `chartRef` (linked `ProcessedChartData` or synthesized chart spec), `callout`, `speakerNotes`, `sourceRefs[]`

### Generation Providers (`lib/presentation/providers/`)
1. **`NativeGeminiPresentationProvider` (Primary / Default)**:
   - Runs a 3-step structured pipeline:
     1. **Deterministic Data Analysis**: Summarizes uploaded CSV/Excel or linked Metron spreadsheet using `analyzeSheet()` + statistical aggregations (totals, averages, top/bottom categories, trends, missing counts) so all numbers are grounded in actual data.
     2. **Narrative & Outline Planning**: Uses Gemini structured JSON / function calling to plan a logical slide sequence (`title` -> `executive_summary` -> `kpi_grid` -> `chart_focus` -> `comparison` / `table` -> `recommendations` -> `conclusion`).
     3. **Slide Content & Revision**: Generates concise, non-generic slide copy with traceable source references, and supports single-slide AI revision (`reviseSlide`) without regenerating the whole deck.
   - Includes deterministic fallback generation when `GEMINI_API_KEY` is unavailable or rate-limited.
2. **`GammaApiPresentationProvider` (Optional Adapter)**:
   - Server-side only; activates only if `GAMMA_API_KEY` is configured.
   - Implements the same `PresentationProvider` interface with async job polling, timeout, and automatic fallback to `NativeGeminiPresentationProvider`.

### Export Strategy (Vercel-Compatible, Zero Native Binaries)
- **PPTX (`pptxgenjs`)**: Generates native, editable `.pptx` files on the server (16:9 widescreen, themed backgrounds, typography, KPI cards, native PowerPoint tables, and native PowerPoint bar/line/pie/area charts derived from `ProcessedChartData` / `echartsOption`, plus speaker notes).
- **PDF (`jspdf`)**: Generates crisp 16:9 vector/text/table/chart-rendered `.pdf` documents in pure JS without requiring headless Chrome or LibreOffice.

---

## 3. Planned Files

### New Files
- `docs/presentation-implementation-plan.md` (this plan)
- `docs/presentation-architecture.md` (final technical documentation)
- `supabase/migrations/20261219_create_presentations.sql` (SQL migration for `presentations` table & RLS)
- `lib/presentation/types.ts` (core schemas, request/response types, runtime validators)
- `lib/presentation/themes.ts` (curated themes: Corporate, Minimal, Modern, Academic, Business Analytics, Dark, Light)
- `lib/presentation/dataAnalyzer.ts` (deterministic statistical analyzer building on `lib/charts/analysisEngine.ts`)
- `lib/presentation/aiAgent.ts` (AI narrative, outline, slide generation, and single-slide revision)
- `lib/presentation/providers/types.ts` & `nativeProvider.ts` & `gammaProvider.ts`
- `lib/presentation/export/pptxExporter.ts` (PptxGenJS generator)
- `lib/presentation/export/pdfExporter.ts` (jsPDF generator)
- `lib/store/usePresentationStore.ts` (Zustand store for Presentation Studio)
- `app/api/presentations/route.ts` (GET list/single, POST create/save, PATCH update, DELETE)
- `app/api/presentations/generate/route.ts` (POST generate from prompt / CSV / Excel / spreadsheet / charts)
- `app/api/presentations/revise/route.ts` (POST AI-revise single slide or regenerate)
- `app/api/presentations/export/route.ts` (POST export PPTX or PDF binary download)
- `app/presentations/page.tsx` (Presentation Studio hub & creator)
- `app/presentations/[id]/page.tsx` (Presentation Studio editor & previewer)
- `components/presentation/PresentationCreatorModal.tsx`
- `components/presentation/PresentationStudio.tsx`
- `components/presentation/SlideRenderer.tsx`
- `components/presentation/SlideEditorPanel.tsx`
- `tests/presentation.test.ts`

### Minimal Modifications to Existing Files
- `package.json`: Add `pptxgenjs` and `jspdf`.
- `components/dashboard/Sidebar.tsx`: Link `Presentations` nav item from `#presentations` to `/presentations` and highlight when active.
- `components/dashboard/DashboardView.tsx`: Add a clean "Create Presentation" quick-action card/button linking to `/presentations`.
- `components/spreadsheet/ExcelSpreadsheet.tsx`: Add a compact "Present" button in the top action bar to launch Presentation Studio pre-linked to the current spreadsheet and its charts.

---

## 4. Database Changes
New table `public.presentations`:
- `id` (`uuid primary key default gen_random_uuid()`)
- `user_id` (`uuid references auth.users(id) on delete set null`)
- `spreadsheet_id` (`uuid references public.spreadsheets(id) on delete set null`)
- `title` (`text not null`)
- `theme_id` (`text not null default 'corporate'`)
- `config` (`jsonb not null default '{}'::jsonb`)
- `slides` (`jsonb not null default '[]'::jsonb`)
- `source_summary` (`jsonb not null default '{}'::jsonb`)
- `provider` (`text not null default 'native-gemini'`)
- `status` (`text not null default 'ready'`)
- `export_metadata` (`jsonb not null default '{}'::jsonb`)
- `created_at` (`timestamptz not null default now()`)
- `updated_at` (`timestamptz not null default now()`)

RLS policies will enforce `auth.uid() = user_id` for authenticated users (and allow null-owner demo records only when `user_id is null`, matching `spreadsheets` pattern).

---

## 5. Testing & Verification Strategy
- Unit tests in `tests/presentation.test.ts` covering:
  - Deterministic dataset statistical analysis (CSV/Excel/spreadsheet rows, missing values, trends, KPIs).
  - Presentation schema validation & sanitization.
  - AI agent outline & slide generation (including offline fallback).
  - Single-slide AI revision preserving unrelated slides.
  - PPTX export buffer generation & ZIP/XML structural validation.
  - PDF export buffer generation & `%PDF-` header/page validation.
- Run `npm test`, `npx tsc --noEmit`, `npm run lint`, and `npm run build`.
