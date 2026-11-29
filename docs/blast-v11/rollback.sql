BEGIN;
DROP FUNCTION public.moa_blaster_submit(text, uuid, bigint, bigint, bigint, integer, integer);
DROP FUNCTION public.moa_blaster_leaderboard();
ALTER FUNCTION public.moa_blaster_leaderboard_v10() RENAME TO moa_blaster_leaderboard;
-- Keep total_score, best_stage and the event journal so rollback does not erase student records.
NOTIFY pgrst, 'reload schema';
COMMIT;
