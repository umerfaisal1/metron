-- Metron AI Presentation Studio: Presentations Persistence Schema
-- Safe, additive migration that does not modify existing tables.

create table if not exists public.presentations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete set null,
  spreadsheet_id uuid references public.spreadsheets(id) on delete set null,
  title text not null default 'Untitled Presentation',
  subtitle text,
  theme_id text not null default 'corporate',
  config jsonb not null default '{}'::jsonb,
  slides jsonb not null default '[]'::jsonb,
  source_summary jsonb,
  provider text not null default 'native-gemini',
  status text not null default 'ready',
  export_metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_presentations_user_id on public.presentations(user_id);
create index if not exists idx_presentations_spreadsheet_id on public.presentations(spreadsheet_id);
create index if not exists idx_presentations_updated_at on public.presentations(updated_at desc);

alter table public.presentations enable row level security;

-- Users can read their own presentations (or unowned workspace demo records)
create policy "presentations_select_own"
  on public.presentations
  for select
  using (auth.uid() = user_id or user_id is null);

-- Users can insert presentations owned by themselves (or unowned demo records)
create policy "presentations_insert_own"
  on public.presentations
  for insert
  with check (auth.uid() = user_id or user_id is null);

-- Users can update their own presentations
create policy "presentations_update_own"
  on public.presentations
  for update
  using (auth.uid() = user_id or user_id is null)
  with check (auth.uid() = user_id or user_id is null);

-- Users can delete their own presentations
create policy "presentations_delete_own"
  on public.presentations
  for delete
  using (auth.uid() = user_id or user_id is null);
