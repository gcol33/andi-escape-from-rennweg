# Andi classic look

Manga uses the viewport provider in classic.ts. The comparison lives in ../andi-compare-2026/out/look. The accepted slice covers the gate, opening, cat, Charly and Agnes commands. The upright serif preserves Gelasio advances. Phone gate edges intentionally fit inside the panel.

Set ANDI_BUILD_DIR to an absolute staging path for npm run build and npm run test:e2e. Both game and editor share that directory. Keep the existing preview intact until checks pass.

Additional screens and the 839 × 412 viewport are under review. The other themes keep the engine layout.

Menu measurements come from atlas.py old. The live tab strip contains Items, Skills, Stats and Journal. Settings and Saves follow those tabs in the horizontal overflow to keep engine functions accessible. The empty live Abilities list and missing items come from unloaded game data. Keep functional inventory and skills. Reset uses the same native confirmation string.

The same layout provider now sizes the quiz, tarot, memory, final titles, credits and combat slots. The phone quiz overflows at both ends in the reference. Tarot text overlaps later cards. Use bounded rows for both. At 839 × 412 the reference player panel starts above the frame and the 352 px submenu exceeds the 303 px frame. Keep both inside. Verify the atlas and battle feedback before promoting the candidate build.

First browser pass uses SceneWeaver 23dabbd. The phone tests start at the gate and use the rendered controls. Atlas data and device captures live under out/look. The old export enters 133 named scenes directly and redirects six immediately. Keep visual exceptions in atlas.json separate from the archived text results. The matrix serves out/stage-game. Separate visual captures use out/inspection.

SceneWeaver 37ace78 carries prior health across submenu rebuilds and has a static bold instance of UprightSerif. Heading sizes use shaped word advances and the live horizontal margins. The classic provider passes durations from old/js/tuning.js for intro, dice, dialogue and damage. Combat actions resolve together. The live staggered enemy action and typewritten log timing still differ. The first run exposed a missing hit flash on newly charged Overdrive and overlap between the hero name slot and armour slot. The corrected engine keeps the flash through control changes.

SceneWeaver 065bb2f holds quiz selections through feedback and recalculates the footer when the tarot action changes. Portrait cards reserve a column for the flavour text. Desktop shows face-down cards. Quiz heights follow the question and answer line counts, compressed together if they would overflow the frame. The touch test checks selection, the next prompt and all three card bottoms.

The inspection build passed 331 engine tests, 92 game tests, TypeScript, lint and both builds. Browser runs and visual acceptance are separate gates. The original dist remains in service.

Andi pins SceneWeaver 5bd3f5cea6466661568ea058416229f59caba791. The battle model clears the current log when opening a submenu. The tarot footer accepts taps after the last hint. Three journey.py routes through the gate, quiz failure, defeat and early exit passed on both phone profiles. The early exit path wins against Agnes and Manu and reads two spreads. Use out/look/preview for the static candidate. At 839 × 412 the reference crops the outside password cells and the top 23 px of the player panel. Keep both fixes in the visual exception list.

The five opening comparisons cover all viewports. Lockout, result and tarot sizing follow the running reference. The broader atlas includes individual encounter styles and scripted outcome fixtures. Inspect atlas.json and the linked sheets before promotion. The timing panels use the live bar, label and countdown sizes. The grade clears before the battle result appears. The longest word sets an upper bound on the ending title size to keep it whole on WebKit.

Engine browser checks passed 231 cases each in Chromium, Firefox and WebKit. The Andi matrix started against b60f2fc in out/stage-game. Further changes to the lockout, tarot, timing prompts, ending type and dev controls are in out/look/preview. Chromium showed a Theme combobox in the accessibility tree. The exact label query found zero elements. The test now selects the combobox by its accessible name. Rerun the affected checks against the final build. Compare the 139 compiled scene definitions to the archive using atlas_verify.py compile. The content report retains the historical browser captures and its original build IDs.
