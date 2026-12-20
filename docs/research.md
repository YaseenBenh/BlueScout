# BlueScout design and data notes

Reviewed December 19, 2026. The app works from a fixed snapshot and needs no account or data service to score a player.

## What informed the design

| Reference | Design decision |
| --- | --- |
| [FotMob player profile](https://www.fotmob.com/players/493165/james-maddison) and [Sofascore player widgets](https://corporate.sofascore.com/widgets) | Keep identity, season and the leading metrics close together. Show the pitch only when reviewing starts. A dot represents a starting slot. |
| [FBref player tables](https://fbref.com/en/comps/Big5/2025-2026/stats/players/2025-2026-Big-5-European-Leagues-Stats) | Keep minutes next to performance measures and distinguish totals from rates per 90. |
| [Transfermarkt valuation methodology](https://www.transfermarkt.com/navigation/mwdefinition) | Show the valuation date, the estimated price and the effect on the remaining budget separately. |
| [DataMB scouting tools](https://datamb.football/guide/) and [Wyscout](https://www.hudl.com/products/wyscout) | Make it possible to move from a filtered list into an individual profile and identify a question for video review. |

The Scout Eye mark frames a football with two curved lines. The same mark appears in the browser tab. Shared menus show a check for the chosen option. The budget categories use both words and color.

## Where additional data could come from

| Provider | What is accessible | Decision |
| --- | --- | --- |
| [Pannadata](https://github.com/peteowen1/pannadata) | The existing match log contains player appearances, starting positions and event counts. Expected metrics are aggregated separately. | Use the matched snapshot. The importer retains the formation code for future downloads. |
| [FotMob](https://www.fotmob.com/) | Player pages show historical detail and touch maps. The site sets restrictions on automated use. I could not verify a public license for systematic extraction. | Leave ratings and touch locations out. No scraping or unofficial endpoint dependency. |
| [Sofascore](https://www.sofascore.com/terms-and-conditions) | Public widgets and player pages exist. Automated collection and republication require a separate permissions review. | Use no statistical feed from these pages. |
| [StatsBomb Open Data](https://github.com/hudl/open-data) | The competition list identifies available seasons. Match files include events and lineups, with 360 data for selected games. | A useful source to prototype event maps for covered fixtures. Partial coverage and different IDs prevent a direct join across this entire snapshot. |
| [API-Football](https://www.api-football.com/pricing) and [documentation](https://www.api-football.com/documentation-v3) | Account plans list lineups and player statistics. Season coverage, quotas, field availability and redistribution terms need checking before use. | A potential source for matched fixture ratings after verifying coverage. No API key is embedded. |

Club badges and player portraits still load from their existing external URLs when available. The scouting calculations work offline. See [source credits and usage terms](guide.md#scope-and-sources) before reusing the data or images.

## How to read the analysis

- A player can fit more than one style. The role weights describe scouting hypotheses. The player’s starting slots establish eligibility. An opposite-foot winger can qualify for the inverted role. Passing and ball recoveries are proxies for a fullback’s potential midfield contribution. Only tracking or video could show that he actually moved inside.
- The role model includes substitutes in season totals. The Starts tab instead pools raw counts only for games started in the selected position. It keeps counts and denominators together and separates different starting shapes. A substitution or tactical switch can change a player’s job during the game.
- Of 8,412 team lineups, 7,974 match one of seven shape templates. The remaining 438 stay in Other. A player needs 450 starting minutes in each of two recognized shapes at the same position for a rate comparison. Keepers also need at least 20 saves plus goals conceded in each shape. This proxy cannot adjust for shot quality.
- Each shape comparison uses one transparent measure. Forwards and wide attackers use goals plus assists. Central and attacking midfielders use chances created. Defensive midfielders and defenders use tackles won plus interceptions. Counts are per 90. Keepers use save percentage. Higher defensive volume may also reflect time spent defending.
- An estimated price is compared with the median of at least five other players scoring within five points in the same role and season. Both the player and peers need at least 450 minutes and recent prices. Teams, age and contract terms can explain large differences. Use the comparison to decide which price to investigate.

## Do the rankings carry over?

Run `python -m bluescout.validate_roles` to reproduce the check. For each profile, take returning players with at least 900 minutes in each consecutive season and four measured inputs. Match on player ID and role, rank tied scores with average ranks and calculate Spearman’s correlation. A role needs 20 pairs. The app shows only comparisons available by the selected season.

| Score | 2024/25 to 2025/26 | 2025/26 to partial 2026/27 |
| --- | ---: | ---: |
| Median across 28 profiles | 0.670 | 0.590 |
| Deep-Lying Playmaker | 0.825 (238 players) | 0.824 (105 players) |
| Poacher | 0.591 (113 players) | 0.577 (46 players) |
| Shot Stopper | 0.235 (79 players) | 0.097 (64 players) |

Deep-lying playmaker rankings were more consistent in these samples. The shot-stopper score changed considerably, so check the difficulty of shots faced on video. Players can qualify for several roles. Returning players with enough minutes are a selected group and the latest season is incomplete. This check measures rank stability. It cannot establish tactical instructions, success after a transfer or a causal effect of a formation.
