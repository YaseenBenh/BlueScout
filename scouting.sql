-- Summarize matches first. Joining every valuation to every match would
-- multiply each player's goals by the number of valuation updates.
WITH performance AS (
    SELECT player_id, COUNT(*) AS games, SUM(minutes_played) AS minutes,
           SUM(goals) AS goals, SUM(assists) AS assists
    FROM appearances
    GROUP BY player_id
),
club_history AS (
    SELECT DISTINCT a.player_id, c.name
    FROM appearances a JOIN clubs c ON a.player_club_id = c.club_id
),
teams AS (
    SELECT player_id, GROUP_CONCAT(name, ' / ') AS club
    FROM club_history GROUP BY player_id
),
prices AS (
    SELECT *, ROW_NUMBER() OVER (PARTITION BY player_id ORDER BY date DESC) AS recency
    FROM valuations
    WHERE date <= '2025-06-30'
)
SELECT p.player_id, p.name, p.sub_position AS position, p.age, t.club,
       s.games, s.minutes, s.goals, s.assists,
       90.0 * (s.goals + s.assists) / NULLIF(s.minutes, 0) AS ga90,
       v.market_value_in_eur / 1000000.0 AS value_m, v.date AS valued_on
FROM performance s
JOIN players p ON p.player_id = s.player_id
JOIN teams t ON t.player_id = s.player_id
LEFT JOIN prices v ON v.player_id = s.player_id AND v.recency = 1
ORDER BY ga90 DESC, minutes DESC, p.name;
