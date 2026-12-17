-- Stats are Premier League season totals, including FPL-defined assists.
SELECT p.id, p.code, p.name, t.club, p.position, p.age, p.minutes, p.goals_scored AS goals,
       p.assists, p.expected_goals AS xG, p.expected_assists AS xA,
       90.0 * (p.goals_scored + p.assists) / p.minutes AS ga90,
       90.0 * (p.expected_goals + p.expected_assists) / p.minutes AS xgi90,
       p.now_cost / 10.0 AS fantasy_price, p.status
FROM fpl p JOIN teams t ON p.team = t.team
WHERE p.minutes > 0
ORDER BY ga90 DESC, p.minutes DESC, p.id;
