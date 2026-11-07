-- Run as an administrator in the Supabase SQL Editor.
-- All day comparisons use the pilot reporting day in America/Los_Angeles.
WITH invitation_events AS (
  SELECT v.invitation_id, coalesce(e.user_id, v.user_id) AS account_id,
    e.id, e.event, e.step, e.operation, e.occurred_at, e.event_day
  FROM vitascheduler_private.pilot_visits v
  JOIN vitascheduler_private.pilot_events e ON e.visit_id = v.id OR e.user_id = v.user_id
  WHERE v.invitation_id IS NOT NULL
),
last_step AS (
  SELECT DISTINCT ON (invitation_id) invitation_id, step, occurred_at
  FROM invitation_events
  WHERE event = 'step_view'
  ORDER BY invitation_id, occurred_at DESC, id DESC
),
activation AS (
  SELECT invitation_id, account_id, min(event_day) AS activation_day
  FROM invitation_events
  WHERE event = 'routine_created'
  GROUP BY invitation_id, account_id
),
retention AS (
  SELECT a.invitation_id, a.account_id,
    coalesce(bool_or(e.event = 'session_started' AND e.event_day = a.activation_day + 1), false) AS returned_next_day,
    coalesce(bool_or(e.event = 'dose_logged' AND e.event_day = a.activation_day + 1), false) AS logged_next_day,
    coalesce(bool_or(e.event = 'dose_logged' AND e.event_day >= a.activation_day), false) AS logged_after_activation
  FROM activation a
  LEFT JOIN invitation_events e USING (invitation_id, account_id)
  GROUP BY a.invitation_id, a.account_id
),
outcomes AS (
  SELECT invitation_id, count(*) AS activated_accounts,
    count(*) FILTER (WHERE returned_next_day) AS next_day_returns,
    count(*) FILTER (WHERE logged_next_day) AS next_day_dose_loggers,
    count(*) FILTER (WHERE returned_next_day OR logged_next_day) AS next_day_active_accounts,
    count(*) FILTER (WHERE logged_after_activation) AS accounts_with_dose_log
  FROM retention
  GROUP BY invitation_id
),
funnel AS (
  SELECT invitation_id,
    min(occurred_at) FILTER (WHERE event = 'landing_view') AS landing_at,
    bool_or(event = 'onboarding_started') AS onboarding_started,
    count(DISTINCT account_id) FILTER (WHERE event = 'signup_completed') AS confirmed_signups,
    array_agg(DISTINCT operation ORDER BY operation) FILTER (WHERE event = 'operation_failed') AS known_failures
  FROM invitation_events
  GROUP BY invitation_id
)
SELECT i.cohort, i.campaign, i.ref,
  f.landing_at IS NOT NULL AS landing_seen,
  coalesce(f.onboarding_started, false) AS onboarding_started,
  coalesce(s.step, CASE WHEN f.landing_at IS NOT NULL THEN 'landing' END) AS last_step,
  coalesce(s.occurred_at, f.landing_at) AS last_step_at,
  coalesce(f.known_failures, ARRAY[]::text[]) AS known_failures,
  coalesce(f.confirmed_signups, 0) AS confirmed_signups,
  coalesce(o.activated_accounts, 0) AS activated_accounts,
  coalesce(o.next_day_returns, 0) AS next_day_returns,
  coalesce(o.next_day_dose_loggers, 0) AS next_day_dose_loggers,
  coalesce(o.next_day_active_accounts, 0) AS next_day_active_accounts,
  coalesce(o.accounts_with_dose_log, 0) AS accounts_with_dose_log
FROM vitascheduler_private.pilot_invitations i
LEFT JOIN funnel f ON f.invitation_id = i.id
LEFT JOIN last_step s ON s.invitation_id = i.id
LEFT JOIN outcomes o ON o.invitation_id = i.id
ORDER BY i.cohort, i.campaign, i.ref;
