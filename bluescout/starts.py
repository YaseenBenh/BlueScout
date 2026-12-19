"""Starting-position evidence. Match logs include starting slots, not tracking data."""

# Recognise only unambiguous, complete XI patterns. We cannot observe in-game changes.
SHAPES = {
    "AM CB CB DM DM GK LB LW RB RW ST": "4-2-3-1",
    "AM AM CB CB CB CM CM GK LWB RWB ST": "3-4-2-1",
    "CB CB CM CM CM GK LB LW RB RW ST": "4-3-3",
    "CB CB CM CM DM GK LB LW RB RW ST": "4-3-3",
    "CB CB CB CM CM CM GK LWB RWB ST ST": "3-5-2",
    "CB CB CM CM GK LB LW RB RW ST ST": "4-4-2",
    "CB CB CB CM CM GK LW LWB RW RWB ST": "3-4-3",
    "AM CB CB CB CM CM GK LWB RWB ST ST": "3-4-1-2",
}


def starting_evidence(games):
    """Keep raw counts for pooling across seasons without averaging rates."""
    team_game = ["season", "match_id", "team_id"]
    primary = ["season", "player_id"]
    starters = games.dropna(subset=["slot"]).copy()
    lineups = starters.groupby(team_game).slot.agg(lambda s: " ".join(sorted(s)))
    shapes = lineups.map(SHAPES)
    if "team_formation" in starters:
        # Future imports retain the provider formation. Ignore conflicting or
        # malformed labels, and never infer a system from fewer than 11 slots.
        reported = starters.groupby(team_game).team_formation.agg(["first", "nunique"])
        codes = reported["first"].astype(str).str.extract(r"^([1-5]{3,5})(?:d|\.0)?$")[0]
        valid = codes.notna() & reported["nunique"].eq(1)
        normalized = codes[valid].map(lambda s: "-".join(s) if sum(map(int, s)) == 10 else None)
        shapes = normalized.reindex(shapes.index).fillna(shapes)
    starters = starters.join(shapes.fillna("Other").rename("shape"), on=team_game)
    starters["ball_wins"] = starters.wonTackle + starters.interception
    grouped = starters.groupby(primary + ["slot", "shape"]).agg(
        starts=("match_id", "size"),
        minutes=("minsPlayed", "sum"),
        goals=("goals", "sum"),
        assists=("goalAssist", "sum"),
        completed=("accuratePass", "sum"),
        attempts=("totalPass", "sum"),
        wins=("ball_wins", "sum"),
        chances=("totalAttAssist", "sum"),
        saves=("saves", "sum"),
        conceded=("goalsConceded", "sum"),
    )
    detail = grouped.reset_index(["slot", "shape"])
    # Use named fields so the browser never needs to guess column order.
    detail["record"] = detail.to_dict("records")
    return detail.record.groupby(level=primary).agg(list).rename("usage")
