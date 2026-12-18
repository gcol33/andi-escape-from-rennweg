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
