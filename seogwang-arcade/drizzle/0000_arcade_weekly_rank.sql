CREATE TABLE player_claims (
  week TEXT NOT NULL, player TEXT NOT NULL, nickname_key TEXT NOT NULL, nickname TEXT NOT NULL,
  PRIMARY KEY (week,player), UNIQUE (week,nickname_key)
);
--> statement-breakpoint
CREATE TABLE weekly_scores (
  week TEXT NOT NULL, player TEXT NOT NULL, nickname TEXT NOT NULL, score INTEGER NOT NULL CHECK(score>0),
  floors INTEGER NOT NULL CHECK(floors>0), reached_at INTEGER NOT NULL,
  PRIMARY KEY (week,player)
);
--> statement-breakpoint
CREATE INDEX weekly_scores_order ON weekly_scores(week,score DESC,reached_at ASC,player ASC);
--> statement-breakpoint
CREATE TABLE arcade_rounds (
  player TEXT PRIMARY KEY, token TEXT NOT NULL, started_at INTEGER NOT NULL,
  week TEXT NOT NULL, nickname TEXT NOT NULL, used INTEGER NOT NULL DEFAULT 0
);
