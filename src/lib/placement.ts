// The shared deterministic engine replaces the old default-on-failure placement.
// Both browser scheduling and tests use this implementation; no LLM chooses times.
export { planSchedule, matchesIdentity, type Plan, type PlanningItem } from '@intelligence/scheduler';
