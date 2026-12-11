-- =============================================================================
-- BANHA — Optional CSV Import for Raw Assessment Scores (additive & safe)
-- =============================================================================
-- Run AFTER 01_schema.sql, 02_activity_log.sql, 06_feature_update.sql,
-- 08_assessment_workflow_update.sql, and 09_grouping_rules_update.sql.
-- Safe to re-run (idempotent).
--
-- * Creates a separate `public.assessment_raw_scores` table linked to
--   `public.assessments(id)` via ON DELETE CASCADE.
-- * Enforces non-empty Student Code, non-negative Raw Score, and uniqueness
--   of Student Code (case-insensitive, trimmed) per assessment.
-- * Adds atomic RPCs `import_assessment_raw_scores` and
--   `delete_assessment_raw_scores` for authenticated users.
-- * NEVER alters, truncates, resets, or modifies existing `assessments`,
--   `recordings`, or `environmental_readings` rows.
-- =============================================================================


-- =============================================================================
-- 1. TABLE: assessment_raw_scores
-- =============================================================================

create table if not exists public.assessment_raw_scores (
  id uuid primary key default uuid_generate_v4(),

  assessment_id uuid not null
    references public.assessments(id)
    on delete cascade,

  student_code text not null
    check (char_length(trim(student_code)) > 0),

  raw_score numeric(8, 2) not null
    check (raw_score >= 0),

  created_at timestamptz not null default now()
);

create index if not exists idx_assessment_raw_scores_assessment
on public.assessment_raw_scores(assessment_id);

create unique index if not exists uq_assessment_raw_scores_student
on public.assessment_raw_scores(assessment_id, lower(trim(student_code)));


-- =============================================================================
-- 2. ROW LEVEL SECURITY
-- =============================================================================

alter table public.assessment_raw_scores
enable row level security;

drop policy if exists "Authenticated users can manage assessment raw scores"
on public.assessment_raw_scores;

create policy "Authenticated users can manage assessment raw scores"
on public.assessment_raw_scores
for all
to authenticated
using (true)
with check (true);


-- =============================================================================
-- 3. ATOMIC IMPORT & REMOVAL RPCS
-- =============================================================================

drop function if exists public.import_assessment_raw_scores(uuid, jsonb);

create or replace function public.import_assessment_raw_scores(
  p_assessment_id uuid,
  p_rows jsonb
)
returns integer
language plpgsql
set search_path = public
as $$
declare
  v_assessment public.assessments%rowtype;
  v_count integer;
  v_label text;
begin
  select * into v_assessment
  from public.assessments
  where id = p_assessment_id;

  if not found then
    raise exception 'Assessment not found.';
  end if;

  if p_rows is null
     or jsonb_typeof(p_rows) <> 'array'
     or jsonb_array_length(p_rows) = 0
  then
    raise exception 'At least one student raw score row is required.';
  end if;

  if exists (
    select 1
    from jsonb_to_recordset(p_rows) as x(student_code text, raw_score numeric)
    where x.student_code is null
       or char_length(trim(x.student_code)) = 0
       or x.raw_score is null
       or x.raw_score < 0
  ) then
    raise exception 'Every row must include a non-empty Student Code and a non-negative Raw Score.';
  end if;

  if v_assessment.total_possible_score is not null and exists (
    select 1
    from jsonb_to_recordset(p_rows) as x(student_code text, raw_score numeric)
    where x.raw_score > v_assessment.total_possible_score
  ) then
    raise exception 'One or more raw scores exceed the Total Possible Score (%).', v_assessment.total_possible_score;
  end if;

  -- Runs inside this function's single transaction: any constraint error
  -- (including duplicate student codes) rolls back both DELETE and INSERT.
  delete from public.assessment_raw_scores
  where assessment_id = p_assessment_id;

  begin
    insert into public.assessment_raw_scores (
      assessment_id,
      student_code,
      raw_score
    )
    select
      p_assessment_id,
      trim(x.student_code),
      round(x.raw_score, 2)
    from jsonb_to_recordset(p_rows) as x(student_code text, raw_score numeric);
  exception when unique_violation then
    raise exception 'Duplicate student codes are not allowed within the same assessment.';
  end;

  get diagnostics v_count = row_count;

  if to_regprocedure('public.log_activity(text,text,text)') is not null then
    v_label := coalesce(
      nullif(
        concat_ws(
          ' — ',
          v_assessment.subject,
          nullif(concat_ws(' #', v_assessment.assessment_type, v_assessment.assessment_number::text), '')
        ),
        ''
      ),
      'Assessment details'
    ) || ' (' || v_count || ' scores)';

    perform public.log_activity('raw_scores_imported', 'assessment', v_label);
  end if;

  return v_count;
end;
$$;


drop function if exists public.delete_assessment_raw_scores(uuid);

create or replace function public.delete_assessment_raw_scores(
  p_assessment_id uuid
)
returns integer
language plpgsql
set search_path = public
as $$
declare
  v_assessment public.assessments%rowtype;
  v_count integer;
  v_label text;
begin
  select * into v_assessment
  from public.assessments
  where id = p_assessment_id;

  delete from public.assessment_raw_scores
  where assessment_id = p_assessment_id;

  get diagnostics v_count = row_count;

  if v_count > 0 and v_assessment.id is not null and to_regprocedure('public.log_activity(text,text,text)') is not null then
    v_label := coalesce(
      nullif(
        concat_ws(
          ' — ',
          v_assessment.subject,
          nullif(concat_ws(' #', v_assessment.assessment_type, v_assessment.assessment_number::text), '')
        ),
        ''
      ),
      'Assessment details'
    );

    perform public.log_activity('raw_scores_removed', 'assessment', v_label);
  end if;

  return v_count;
end;
$$;

grant execute on function public.import_assessment_raw_scores(uuid, jsonb) to authenticated;
grant execute on function public.delete_assessment_raw_scores(uuid) to authenticated;


-- =============================================================================
-- 4. REALTIME
-- =============================================================================

do $$
begin
  begin
    alter publication supabase_realtime add table public.assessment_raw_scores;
  exception when duplicate_object then null;
  end;
end $$;
