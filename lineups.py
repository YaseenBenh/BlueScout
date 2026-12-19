"""Shared formation and position scores for the website and transfer analysis."""

from decimal import Decimal, ROUND_HALF_UP

import pandas as pd

# Each string is one line of the formation, starting with the attack.
FORMATIONS = {
    "4-3-3": ["LW ST RW", "CM DM CM", "LB CB CB RB", "GK"],
    "4-2-3-1": ["ST", "LW AM RW", "DM DM", "LB CB CB RB", "GK"],
    "4-4-2": ["ST ST", "LW CM CM RW", "LB CB CB RB", "GK"],
    "3-4-3": ["LW ST RW", "LWB CM CM RWB", "CB CB CB", "GK"],
    "3-5-2": ["ST ST", "AM", "LWB CM CM RWB", "CB CB CB", "GK"],
    "4-1-2-1-2": ["ST ST", "AM", "CM CM", "DM", "LB CB CB RB", "GK"],
}
PITCH_ROLES = {
    "GK": "Goalkeeper",
    "LB": "Left Back",
    "RB": "Right Back",
    "CB": "Center Back",
    "LWB": "Wing-Back",
    "RWB": "Wing-Back",
    "CM": "Central Midfielder",
    "DM": "Defensive Midfielder",
    "AM": "Attacking Midfielder",
    "LW": "Left Winger",
    "RW": "Right Winger",
    "ST": "Striker",
}
COVER_FROM = {
    "GK": [],
    "LB": ["RB", "CB", "LW"],
    "RB": ["LB", "CB", "RW"],
    "CB": ["LB", "RB", "DM"],
    "LWB": ["LW", "LB"],
    "RWB": ["RW", "RB"],
    "DM": ["CM", "CB"],
    "CM": ["AM", "DM"],
    "AM": ["CM", "LW", "RW", "ST"],
    "LW": ["RW", "AM", "ST", "LWB"],
    "RW": ["LW", "AM", "ST", "RWB"],
    "ST": ["AM", "RW", "LW"],
}
COVER_WEIGHT = 0.70


def with_cover(direct):
    """Map each position to (fit, source position), or None for a small sample.

    Missing keys mean the player cannot fill the position. Only directly rated
    positions can provide cover, so an estimate can never feed another estimate.
    """
    fits = {k: (v, k) if v is not None else None for k, v in direct.items()}
    for slot, alternatives in COVER_FROM.items():
        if direct.get(slot) is not None:
            continue
        options = [k for k in alternatives if direct.get(k) is not None]
        if options:
            source = max(options, key=direct.get)
            # Preserve the dashboard's toFixed(1) rounding of the binary product.
            value = Decimal.from_float(direct[source] * COVER_WEIGHT)
            fits[slot] = (
                float(value.quantize(Decimal("0.1"), rounding=ROUND_HALF_UP)),
                source,
            )
    return fits


def position_fits(players, ranks):
    """Build one sparse position map per player-season, in dashboard row order."""
    if not players.index.equals(pd.RangeIndex(len(players))):
        raise ValueError("The score rows must use consecutive player indices")
    direct = [{} for _ in range(len(players))]
    slots = players.slot.str.split().tolist()
    for season in ranks.values():
        for slot, role in PITCH_ROLES.items():
            for i, value, *_ in season.get(role, {}).get("rows", []):
                # The wing-back profile combines sides. Enforce the player's flank.
                if slot in ("LWB", "RWB") and not {slot, slot[0] + "B"}.intersection(
                    slots[i]
                ):
                    continue
                direct[i][slot] = value
    return [with_cover(row) for row in direct]
