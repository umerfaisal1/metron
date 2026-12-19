# Metron AI — Presentation Studio Architecture

## 1. Overview
Metron Presentation Studio extends Metron's spreadsheet and analytics platform with an end-to-end, AI-powered presentation builder. Users can generate editable, data-grounded slide decks from:
- Natural-language prompts
- Uploaded `.csv`, `.xlsx`, and `.xls` datasets
- Existing Metron spreadsheets and their saved Apache ECharts visualizations

## 2. Core Architecture

### Provider-Agnostic Slide Model (`lib/presentation/types.ts`)
All slides are stored as validated JSON (`PresentationDeck` / `PresentationSlide`) independent of the AI generator and export format:
- **Layouts**: `title`, `executive_summary`, `kpi_grid`, `chart_focus`, `comparison`, `table`, `two_column`, `recommendations`, `conclusion`
- **Themes** (`lib/presentation/themes.ts`): `corporate`, `minimal`, `modern`, `academic`, `analytics`, `dark`, `light`

### Deterministic Data Analysis (`lib/presentation/dataAnalyzer.ts`)
Before calling any LLM, `analyzeDatasetForPresentation` reuses `analyzeSheet` and `evaluateGridFormulas` from `lib/charts/` to compute:
- Column types & roles (`temporal`, `categorical`, `quantitative`, `identifier`)
- Exact `min`, `max`, `sum`, `avg`, missing counts, and statistical outliers (>2 SD)
- Top category share and temporal half-over-half trends
- Portable `SlideChartSpec` extraction from existing `ProcessedChartData` (`extractChartSpecFromProcessedChart`)

Only this compact statistical summary + up to 5–8 sample rows is sent to the AI model, keeping token usage low and preventing fabricated statistics.

### AI Agent & Providers (`lib/presentation/aiAgent.ts`, `lib/presentation/providers/`)
- **`NativeGeminiPresentationProvider`** (default): Uses `@google/genai` function calling (`create_presentation_deck`, `revise_presentation_slide`) with `FREE_TIER_MODELS` and deterministic fallback when `GEMINI_API_KEY` is absent or rate-limited.
- **`GammaApiPresentationProvider`** (optional): Server-side adapter activated only when `GAMMA_API_KEY` is configured, with timeout handling and automatic fallback to the native engine.

### Export Pipeline (`lib/presentation/export/`)
- **PPTX (`pptxExporter.ts`)**: Uses `pptxgenjs` in Node.js to generate editable 16:9 PowerPoint decks with native shapes, KPI cards, tables, native PowerPoint charts (`bar`, `line`, `pie`, `area`), and speaker notes.
- **PDF (`pdfExporter.ts`)**: Uses `jspdf` in pure JS (Vercel serverless-compatible, no Chromium or LibreOffice required) to render 16:9 landscape slides with vector charts, tables, and wrapped typography.

## 3. Database & API Routes

### Supabase Schema (`supabase/migrations/20261219_create_presentations.sql`)
- Table: `public.presentations` (`id`, `user_id`, `spreadsheet_id`, `title`, `subtitle`, `theme_id`, `config`, `slides`, `source_summary`, `provider`, `status`, `export_metadata`, `created_at`, `updated_at`)
- Row Level Security policies enforce `auth.uid() = user_id` (plus `user_id is null` for unowned workspace demos).

### API Endpoints
| Route | Method(s) | Purpose |
| :--- | :--- | :--- |
| `/api/presentations` | `GET`, `POST`, `DELETE` | List, fetch, save/update, and delete presentations |
| `/api/presentations/generate` | `POST` | Generate a presentation from prompt, multipart CSV/Excel upload, or `spreadsheetId` + charts |
| `/api/presentations/revise` | `POST` | AI-revise a single slide without regenerating unrelated slides |
| `/api/presentations/export` | `POST` | Generate and download `.pptx` or `.pdf` binary |

## 4. Environment Variables
| Variable | Required | Purpose |
| :--- | :--- | :--- |
| `NEXT_PUBLIC_SUPABASE_URL` | Yes | Supabase project URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Yes | Supabase anon/publishable key |
| `GEMINI_API_KEY` | Recommended | Enables Gemini function calling for AI slide planning & revision (falls back deterministically if unset) |
| `GAMMA_API_KEY` | Optional | Enables optional server-side `GammaApiPresentationProvider` |
| `GAMMA_API_URL` | Optional | Custom Gamma API endpoint override |
