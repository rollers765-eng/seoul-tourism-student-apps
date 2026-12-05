CREATE SCHEMA IF NOT EXISTS arcade_sta;
REVOKE ALL ON SCHEMA arcade_sta FROM PUBLIC, anon, authenticated;
CREATE TABLE arcade_sta.weekly_scores (
 week text NOT NULL CHECK(week ~ '^[0-9]{4}-W[0-9]{2}$'),
 device uuid NOT NULL, entry_id uuid NOT NULL DEFAULT gen_random_uuid(),
 nickname text NOT NULL CHECK(char_length(nickname) BETWEEN 2 AND 10),
 score integer NOT NULL CHECK(score BETWEEN 0 AND 20000),
 achieved timestamptz NOT NULL DEFAULT now(), PRIMARY KEY(week,device)
);
ALTER TABLE arcade_sta.weekly_scores ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON arcade_sta.weekly_scores FROM PUBLIC, anon, authenticated;
CREATE INDEX sta_rank_order ON arcade_sta.weekly_scores(week,score DESC,achieved ASC,entry_id);
CREATE FUNCTION public.sta_read_v1(p_week text)
RETURNS TABLE(entry_id uuid,nickname text,score int)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
 SELECT t.entry_id,t.nickname,t.score FROM arcade_sta.weekly_scores t WHERE t.week=p_week ORDER BY t.score DESC,t.achieved,t.entry_id LIMIT 10;
$$;
CREATE FUNCTION public.sta_save_v1(p_week text,p_device uuid,p_nickname text,p_score int)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE eid uuid; changed boolean;
BEGIN
 INSERT INTO arcade_sta.weekly_scores(week,device,nickname,score)
 VALUES(p_week,p_device,p_nickname,p_score)
 ON CONFLICT(week,device) DO UPDATE SET nickname=EXCLUDED.nickname, score=EXCLUDED.score, achieved=now()
 WHERE EXCLUDED.score > weekly_scores.score
 RETURNING entry_id INTO eid;
 changed := FOUND;
 IF NOT changed THEN
  SELECT entry_id INTO eid FROM arcade_sta.weekly_scores WHERE week=p_week AND device=p_device;
 END IF;
 RETURN jsonb_build_object('saved',changed,'entry_id',eid);
END;
$$;
REVOKE ALL ON FUNCTION public.sta_read_v1(text), public.sta_save_v1(text,uuid,text,int) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.sta_read_v1(text), public.sta_save_v1(text,uuid,text,int) TO service_role;
