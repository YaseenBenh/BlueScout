-- The two sources have different grains. Aggregate each BEFORE joining them.
WITH year_totals AS (
  SELECT season, player_id,
    COUNT(*) AS apps, COUNT(slot) AS starts,
    SUM(minsPlayed) AS mins, SUM(goals) AS goals, SUM(goalAssist) AS assists,
    SUM(goals - attPenGoal) AS np, SUM(ontargetScoringAtt) AS sot,
    SUM(totalScoringAtt) AS shots, SUM(touchesInOppBox) AS box,
    SUM(attHdTotal) AS headers, SUM(accurateLayoffs) AS layoffs,
    SUM(wonContest) AS drib, SUM(totalAttAssist) AS key,
    SUM(bigChanceCreated) AS big, SUM(accurateCrossNocorner) AS cross,
    SUM(accuratePass) AS passes, SUM(accurateLongBalls) AS long,
    SUM(finalThirdEntries) AS entry, SUM(ballRecovery) AS rec,
    SUM(interception) AS int, SUM(wonTackle) AS tack,
    SUM(totalClearance) AS clr, SUM(outfielderBlock) AS blocks,
    SUM(aerialWon) AS air, SUM(saves) AS stops,
    SUM(goalsConceded) AS conceded, SUM(goodHighClaim) AS claims,
    SUM(accurateKeeperSweeper) AS sweep,
    100.0 * SUM(accuratePass) / NULLIF(SUM(totalPass),0) AS accuracy,
    100.0 * SUM(duelWon) / NULLIF(SUM(duelWon + duelLost),0) AS duel,
    100.0 * SUM(saves) / NULLIF(SUM(saves + goalsConceded),0) AS save
  FROM games GROUP BY season,player_id
), estimates AS (
  SELECT season,player_id,SUM(npxg) AS xg,SUM(xa) AS xa
  FROM expected GROUP BY season,player_id
), recent AS (
  SELECT season,player_id,team_name AS club,competition AS league,
    ROW_NUMBER() OVER (PARTITION BY season,player_id ORDER BY match_date DESC,match_id DESC) AS rn
  FROM games
)
SELECT y.*, e.xg, e.xa, r.club, r.league, p.name, p.dob, p.foot,
       p.listed, p.fotmob, p.numeric, p.sofascore,
       m.errors, m.errors AS error_count, m.tm, m.eur, m.priced, m.price_age
FROM year_totals y
JOIN estimates e USING(season,player_id)
JOIN recent r USING(season,player_id)
JOIN players p USING(player_id)
JOIN recruitment m USING(season,player_id)
WHERE r.rn=1 AND m.verified_mins=y.mins
ORDER BY y.season DESC, y.player_id;
