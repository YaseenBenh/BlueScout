"""Transparent scouting hypotheses. Weights sum to 100 for each role."""

# key: label, short column, description. Rates use 90 minutes of league play.
METRICS = {
    "errors": (
        "Errors leading to goals",
        "Errors",
        "Mistakes that directly led to a goal against the team. Fewer is better. Players with zero share the lowest error percentile",
    ),
    "np": ("Non-penalty goals", "NPG", "Goals excluding penalties"),
    "xg": (
        "Non-penalty xG",
        "npxG",
        "Adds up how likely each shot was to go in. Two shots with a 25% chance each add up to 0.50 expected goals. Penalties are excluded",
    ),
    "sot": (
        "Shots on target",
        "On target",
        "Shots that scored or would have scored without a save or last-line block",
    ),
    "shots": ("Shots", "Shots", "All shooting attempts"),
    "box": (
        "Box touches",
        "Box touches",
        "Times the player touched the ball in the penalty area near the other team’s goal",
    ),
    "headers": ("Headed shots", "Headers", "Attempts on goal with the head"),
    "layoffs": (
        "Completed layoffs",
        "Layoffs",
        "Short passes back or sideways to a nearby teammate after receiving the ball",
    ),
    "drib": (
        "Take-ons won",
        "Take-ons",
        "Successful attempts to beat an opponent with the ball",
    ),
    "key": (
        "Chances created",
        "Chances",
        "Passes directly leading to shots, including assists",
    ),
    "xa": (
        "Expected assists",
        "xA",
        "Estimates how many goals a player’s passes were expected to set up, even if teammates missed",
    ),
    "big": (
        "Big chances created",
        "Big chances",
        "Passes that set up a teammate with a clear chance to score",
    ),
    "cross": (
        "Crosses completed",
        "Crosses",
        "Passes from wide areas that reached a teammate, excluding corner kicks",
    ),
    "accuracy": (
        "Pass accuracy",
        "Pass %",
        "Completed passes divided by attempted passes",
    ),
    "passes": ("Passes completed", "Passes", "Successful passes"),
    "long": (
        "Long balls completed",
        "Long balls",
        "Long passes that reached a teammate",
    ),
    "entry": (
        "Final-third entries",
        "Entries",
        "Times a player moved the ball into the third of the field closest to the other team’s goal",
    ),
    "rec": ("Ball recoveries", "Recoveries", "Times the player recovered possession"),
    "int": (
        "Interceptions",
        "Intercept.",
        "Opponent passes cut out before they reach a teammate",
    ),
    "tack": ("Tackles won", "Tackles", "Successful tackles with possession won"),
    "clr": ("Clearances", "Clearances", "Defensive clearances"),
    "blocks": (
        "Shots blocked",
        "Blocks",
        "Shots stopped by a player other than the goalkeeper",
    ),
    "air": (
        "Aerials won",
        "Aerials",
        "Times the player beat an opponent to a ball in the air",
    ),
    "duel": (
        "Duels won",
        "Duel %",
        "Share of one-on-one contests won, on the ground or in the air",
    ),
    "save": (
        "Save rate",
        "Save %",
        "Saves divided by saves plus goals conceded, an approximation",
    ),
    "stops": (
        "Saves",
        "Saves",
        "Shots saved. High totals can reflect more shots faced",
    ),
    "claims": (
        "High claims",
        "Claims",
        "High balls caught by the goalkeeper before an attacker can get to them",
    ),
    "sweep": (
        "Sweeper actions",
        "Sweeps",
        "Times the keeper successfully came off the line to clear danger behind defenders",
    ),
}
PERCENT = ["save", "accuracy", "duel"]
PROFILES = {}


def role(name, positions, weights, review):
    assert sum(weights.values()) == 100 and set(weights) <= METRICS.keys()
    PROFILES[name] = dict(slots=positions.split(), weights=weights, review=review)


role(
    "Striker",
    "ST",
    dict(xg=30, np=25, sot=20, box=15, layoffs=10),
    "Does he create separation before the cross, or rely on a teammate to find him unmarked?",
)
role(
    "Second Striker",
    "ST SS AM",
    dict(xa=25, np=25, key=20, box=15, layoffs=15),
    "Watch the timing of runs off the main striker and combinations around the box.",
)
role(
    "Target Man",
    "ST",
    dict(air=35, layoffs=25, headers=15, box=15, np=10),
    "Check how often his aerial wins and layoffs actually keep the attack alive.",
)
role(
    "False Nine",
    "ST SS AM",
    dict(xa=30, layoffs=25, key=20, drib=15, xg=10),
    "Look for movements that pull a center back out and release a runner beyond him.",
)
role(
    "Right Winger",
    "RW",
    dict(drib=30, xa=25, cross=20, key=15, box=10),
    "Can he beat a full-back outside and still find a teammate with the cutback?",
)
role(
    "Left Winger",
    "LW",
    dict(drib=30, xa=25, cross=20, key=15, box=10),
    "Watch left-side combinations and delivery after beating the first defender.",
)
role(
    "Winger",
    "LW RW",
    dict(drib=30, cross=25, xa=20, key=15, box=10),
    "Check the quality of delivery under pressure from both flanks.",
)
role(
    "Inside Forward",
    "LW RW",
    dict(xg=30, np=25, box=20, drib=15, sot=10),
    "Does he attack the far post and arrive in the box when the ball is on the opposite side?",
)
role(
    "Inverted Winger",
    "LW RW",
    dict(drib=30, xa=25, key=20, xg=15, box=10),
    "Opposite-foot flank required. Check whether cutting inside opens passing lanes.",
)
role(
    "Roaming Winger",
    "LW RW AM",
    dict(key=25, drib=25, entry=20, xa=20, box=10),
    "Check movement across channels on video. Event totals cannot verify roaming.",
)
role(
    "Attacking Midfielder",
    "AM SS",
    dict(xa=30, key=25, big=15, drib=15, xg=15),
    "Check for passes between the lines in open play, apart from set pieces.",
)
role(
    "Central Midfielder",
    "CM",
    dict(entry=25, accuracy=20, rec=20, passes=20, key=15),
    "Does he receive on the turn under pressure and progress play through midfield?",
)
role(
    "Defensive Midfielder",
    "DM CM",
    dict(int=25, rec=25, tack=20, duel=15, accuracy=15),
    "Review positioning in transition. A busy defender may be covering for a weak midfield.",
)
role(
    "Box-to-Box Midfielder",
    "CM DM AM",
    dict(rec=25, entry=20, box=20, tack=20, key=15),
    "Watch the recovery run after a late arrival into the penalty area.",
)
role(
    "Holding Midfielder",
    "DM CM",
    dict(accuracy=25, int=25, rec=20, duel=20, passes=10),
    "Does he protect the center when both full-backs advance?",
)
role(
    "Deep-Lying Playmaker",
    "DM CM",
    dict(entry=30, long=25, passes=20, accuracy=15, xa=10),
    "Review switches of play and forward passing when opponents press aggressively.",
)
role(
    "Right Back",
    "RB RWB",
    dict(tack=25, cross=20, rec=20, entry=20, duel=15),
    "Check defensive recovery after right-side overlaps and one-on-one defending.",
)
role(
    "Left Back",
    "LB LWB",
    dict(tack=25, cross=20, rec=20, entry=20, duel=15),
    "Check defensive recovery after left-side overlaps and one-on-one defending.",
)
role(
    "Center Back",
    "CB",
    dict(duel=25, air=25, int=20, blocks=15, accuracy=15),
    "Watch positioning against runs in behind and how he builds under pressure.",
)
role(
    "Full-Back",
    "RB LB RWB LWB",
    dict(duel=25, tack=20, rec=20, entry=20, cross=15),
    "Look for balance between supporting the attack and protecting the back post.",
)
role(
    "Wing-Back",
    "RWB LWB LB RB",
    dict(cross=25, xa=20, entry=20, drib=20, rec=15),
    "Check repeated runs up the touchline and recovery behind the ball.",
)
role(
    "Sweeper",
    "CB",
    dict(int=30, rec=25, accuracy=20, long=15, clr=10),
    "Check whether he reads danger early and covers behind a high defensive line.",
)
role(
    "Goalkeeper",
    "GK",
    dict(save=35, claims=20, sweep=20, accuracy=15, stops=10),
    "Review shot difficulty, handling and decisions off the line. Save volume depends on the defense.",
)


# A scout can screen on extra measures without altering the five scoring weights.
for profile in PROFILES.values():
    slots = set(profile["slots"])
    if "GK" in slots:
        extra = ["errors"]
    elif slots.intersection({"CB", "RB", "LB", "RWB", "LWB", "DM"}):
        extra = ["errors", "duel", "accuracy", "tack", "int"]
    else:
        extra = ["np", "xg", "xa", "key", "drib"]
    profile["screen"] = list(dict.fromkeys([*profile["weights"], *extra]))


# Additional lenses in the player report only. Existing search roles stay stable.
SPECIALISTS = {
    "Sweeper Keeper": dict(
        slots=["GK"],
        weights=dict(sweep=35, accuracy=20, passes=20, claims=15, save=10),
        review="Check decisions outside the box and the quality of passes under pressure.",
    ),
    "Shot Stopper": dict(
        slots=["GK"],
        weights=dict(save=45, stops=25, claims=15, accuracy=10, sweep=5),
        review="Check shot quality and rebound control. A busy goalkeeper has more save opportunities.",
    ),
    "Poacher": dict(
        slots=["ST"],
        weights=dict(np=30, xg=25, sot=20, box=15, shots=10),
        review="Check movement between center backs and timing on rebounds.",
    ),
    "Advanced Playmaker": dict(
        slots=["AM", "CM"],
        weights=dict(key=30, xa=25, big=15, entry=15, passes=15),
        review="Watch for passes into the box under pressure between the lines.",
    ),
    "Inverted Fullback": dict(
        slots=["LB", "RB"],
        weights=dict(entry=25, passes=20, accuracy=20, rec=20, int=15),
        review="Confirm movement into midfield on video. Passing volume alone cannot locate a player.",
    ),
}
for profile in SPECIALISTS.values():
    profile["screen"] = list(profile["weights"])
