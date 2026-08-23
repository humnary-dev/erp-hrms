-- Migration: 000076_mod02_roster_shift_core.down.sql
-- Rollback MOD-02 Roster & Shift Management Core Schema

DROP MATERIALIZED VIEW IF EXISTS ot_usage_summary;
DROP TABLE IF EXISTS holiday_swaps;
DROP TABLE IF EXISTS holiday_calendar;
DROP TABLE IF EXISTS shift_swap_requests;
DROP TABLE IF EXISTS roster_entries;
DROP TABLE IF EXISTS shift_types;
