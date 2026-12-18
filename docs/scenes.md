# Scene decisions

References use game revision 9b366be, before removing the JavaScript. I checked the scene sources, generated js/story.js and the history of the flag names in scenes and scripts.

| Diagnostic | Evidence and decision |
|---|---|
| agnes_battle | scenes/agnes_battle.md:2 and AGNES.md:20 use AGNES_battle. Match the filename to the identifier. |
| cat_seen_1 through cat_seen_5 | a96f082 introduced five separate encounters. cat_scene_1.md through cat_scene_5.md:7 only write the respective markers (story.js:804,3394,670,3287,3196). Scene links determine the sequence. Remove all five writes. |
| has_beer | 16d7345 used the flag for tarot. eaaff7e changed the check to inventory (engine.js:912). Keep the Beer key item in dnd_group_victory.md:5–7 and the Beer requirement in bbq2.md:20–21 and tarot. Drop the redundant write at line 9. |
| met_franz | f16ce49 deliberately removed the meeting shortcut on both floors. before_elevator0_gate.md and before_elevator1_gate.md:3–17 check readiness on each visit. Keep those gates. Remove FRANZ_1.md:5 and FRANZ_before_elevator0.md and FRANZ_before_elevator1.md:6. |
| jk_seen_3 | a96f082 added writes in johannes_battle.md and karl_battle.md:7 (story.js:511,2411). jk_r5.md:18–19 uses jk_battle_done. Remove both unused writes. |
| quiz_moritz_complete | c35f28b added quiz_excursion_win.md:5 (story.js:1310). Only the Flora Book at lines 6–8 is required downstream (before_elevator0_gate.md:11). Keep the book. |
| jk_return_dnd | 3072bc9 removed jk_r6.md:4–10. Restore its mutually exclusive destination flags at cellar.md:3 and send Investigate at line 18 through jk_return.md:19–24 (f1e787d). Preserve the direct basement visit from f9703f7 without another random encounter. |
| dnd_group_defeated | b730d1a marked wins, f9703f7 removed that mark. Both dnd_group_battle*.md files target victory or defeat at lines 8–10. Set a key flag on victory alone so the champion dialogue in dnd_group_rematch.md:6 survives replay like MICHI_victory.md:5. |
| Coffee | Restore the mug choice removed from dnd_group.md:16 by f9703f7, using c35f28b syntax as in AGNES.md:21. dnd_group_battle_coffee.md:8 halves health. |
| Ending fields | engine.js:3642 stores the title. The choices branch at 4464 bypasses the ending overlay at 4564–4590. Remove title and no_restart from win_screen.md:5–6 and no_restart from victory_screen.md:5. Keep credits.md:5 as the terminal screen. |

The d2 threshold in jk_r5_roll.md now records the playable value of 1 directly, as in the SceneWeaver adapter at 807a605. This keeps both Karl and Johannes reachable.

## Live bugs fixed in NEW

On 2026-12-18 I decided to keep the fixes in all seven scenes.

- In `DIDI`, `squirrel_garden_transition` and `wake_up`, render emphasis on PLING and the Latin names. The live game displays the asterisks literally.
- In `memory_start`, show earned memories before waking up. The live game leaves the inventory manager unloaded, so the empty queue sends the player straight to `wake_up`.
- In `FRANZ_tarot`, `quiz_excursion` and `quiz_excursion2`, keep the ending overlay and Play Again hidden during the encounter. The live game shows them behind the cards or questions.
