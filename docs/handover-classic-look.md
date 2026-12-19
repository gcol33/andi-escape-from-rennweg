# Andi classic look

## Direction agreed on 2026-12-18

“I meant mainly the same look not 1:1, you can improve it from now on.”

I keep the black page, title, framed picture, reading controls, text box, buttons, battle panels, proportions, colours and typefaces. I use readability and touch usability to judge adjustments to spacing and timing. I treat the tiny phone MENU and cropped subjects as live bugs. The comparison tables below describe earlier builds.

## Phone layout and story pages

I use the full safe area on phones. The host tracks 100dvh and the stage observes the host after safe-area insets. The title and reset control share a 48 CSS pixel row, which contracts on short portrait screens. Landscape phones put the picture beside the reading and combat controls. Files uses the full width of the virtual screen. The desktop frame keeps its dimensions. Desktop reading controls round up to a whole pixel at 80% of story size. Secondary figures on the Stats tab use 14 px. I check desktop type at 1280 × 720 and 1920 × 1080 in desktop-scale.spec.ts.

I set STORY_LINES in classic.ts to 3. The text box reserves all three lines on every page. Phone text uses 20 CSS pixels. printGeometry reconstructs the line count and metrics for saves that contain only a page number. Those saves have no record of the original viewport, so I use the current one. New saves record the source span. A height change preserves the reveal when the span stays the same.

I set phoneUI in classic.ts. The phone inset is 16 CSS pixels inside the safe area. Landscape applies the inset inside each column. The picture fills its column. Reading rows have 8 px gaps that contract to 6 px on short portrait screens. I reserve two rows unless exactly three choices are available at scene entry. SceneWeaver passes that count to the layout for the whole visit. A single action sits in the centre. Two choices use some of the space between text lines for wrapped labels. The picture edge and toolbar stay aligned with the standard battle layout. At 390 × 664 the standard picture is 355 px tall and the three-choice picture is 285 px tall. The portrait crop limit protects faces and objects on taller phones.

The story size sets the scale. I balance two-line choices by fitting each label to its narrowest whole-word wrap. The landscape stairwell choices keep 16 px labels at 667 × 375. Secondary labels use 70%, controls and health figures 80%, body text 85%, and messages up to 90%. The title uses up to 130%. I expose these values to CSS in main.ts. Files uses the inverse stage scale so a 16 px label keeps its size when the virtual stage shrinks.

In the comparison repo I run spacing.py before with the previous build directory and spacing.py after with the staged build directory. The captures and gallery are in out/improvements. I run phone-audit.py with ANDI_BUILD_DIR pointing at the build and a report name to check rendered type against story size.

## Phone actions and battle details

I enumerate flag changes and item and skill requirements in tests/support/choice-sets.ts. The largest story menu has three options. The four commands in each fight use the combat layout. The five return routes after Karl and Johannes share one active flag at a time.

I centre Continue in the fixed area below the story. Its 16 px label has 18 px of padding on each side. Continue is 38 px high. I size the whole column to the longest label. One line takes 38 px and two take 48 px, contracting to 44 px on short screens. Below 664 px of usable portrait height the title row and vertical padding around the health panels contract to keep faces clear. I measure the glyphs and outlines against all four inner edges in clearance.spec.ts. Reading tools, reset, menu tabs and close are 32 px high. Battle commands and Back are 36 px high. I reserve at least 44 px for taps with centred hit areas in classic.css. I count the 3 px right and bottom shadows in the space for Continue, choices and battle commands. The outer edges of grouped actions stay 16 px inside the safe area.

I dim the picture behind announcements and centre the words between the health panels. In the skills and tiled item lists I centre the name and cost or effect together. The landscape password row has six equal squares and 12 px gaps. I check these in spacing.spec.ts and the face clearances in geometry.test.ts and framing.spec.ts.

In the comparison repo I set ANDI_BUILD_DIR to the corresponding build and run details.py with old, before or after. I call improvements.gallery() to assemble out/improvements/index.html. The gallery compares the live export, the preceding preview and the build with these adjustments at 390 × 664, 390 × 745, 412 × 839 and 844 × 390. I checked both sides of the same turn with a forced roll of 20 and a base damage roll of 4.

In the comparison repo I run compact.py with ANDI_BUILD_DIR set to the build. It checks WebKit touch controls and restores two-line-save.json from the two-line preview. The phone and desktop screenshots and measurements go to out/compact.

## Phone controls and picture framing

I classified the tiny MENU and cropped people as “live bug, fixed”. On phones MENU uses 16 px bold Courier Prime, a 2 px border and the same 44 px height as the neighbouring controls. The desktop header retains its own sizing. The Files overlay hides the inactive game controls underneath it. It uses the full virtual stage. SceneWeaver suspends the picture crop until Files closes.

I mark the subject in source pixels in subjects.json. The classic layout computes the range of covering scales that keep those bounds inside the picture, above the story and clear of the status panels, ending banner and sprites. Pictures shared by several scenes keep one crop. I allow equal black bars when the outside faces of the D&D group, the dancing group, the rooftop party or the credits collage would be cut. I use the full height of the page for the credits. The source files are unchanged.

## Battle corners

I anchor the opponent at the upper right of the picture and Andi at the lower left. I reserve a 28 px high area for damage beside each health panel. Both amounts use 24 px text with a 12 px gap from the panel. The amount fades in place. The crop allows overlap at the hairline of Johannes, Anna, Stefan and Manu. Their eyes, noses and mouths stay clear. I check the marked rectangles against both panels and both damage areas. The geometry test also samples all source pictures at each height from 583 through 844 CSS pixels at width 390.

## Phone playability

I use a two-row menu in portrait and a single row in landscape. Story pages prefer sentence boundaries and keep a short tail with the preceding line. A gold outline marks the acting panel. HP and MP have larger figures in their own columns. I keep damage clear of those columns. A tap during a rolling or typed message finishes that line on the game clock and stops at its hold. The tap cannot select a command. Short landscape screens give each tarot reading a third of the frame.

I pin SceneWeaver at 0fc0321f2f138df28612fd033e0f8718436c3185. In the comparison repo I point ANDI_BUILD_DIR at a staged game and editor build. I check touch targets with phone-audit.py and tests/e2e/spacing.spec.ts. The scan covers 139 scenes at nine phone sizes, including 13,197 page and screen samples. Player text uses a 70% floor and player buttons use 80%. The hidden developer tools retain their separate 10 px check. I run phone-art.py on the staged copy to check subjects and save out/framing-*.jpg. It temporarily adds unused pictures to that copy. The credits collage uses its own full-frame screen. I run journey.py for the six touch routes. I run improvements.py before and improvements.py after with the corresponding builds for out/improvements/index.html. The landscape tarot pair isolates the column adjustment within the phone frame.

### Battle and option text sizes

I size both battle messages once per viewport in the classic layout. Courier Prime has a fixed advance. I measure the columns needed for a two-digit critical roll with confusion, burn and stun, and choose the largest fit across two to four lines. Both places use 18 px at 390 × 664, 412 × 839 and 839 × 412. They use 20.48 px at 1280 × 720. The previous message keeps the same size as the running message.

I use one size within a choice group, including the third row that Break Room Snacks unlocks in Jen’s scene. Skill names, costs and locked entries share the size of the tightest row. Item labels can wrap to two lines. Manu’s longer dialogue uses more of the available bubble width.

### Delivery C battle messages

I reserve two places between the picture and the commands. Battle announcements use the free band between the two health panels. A long item list switches to a grid to leave the health panels clear. The running message uses the lower place. The previous result appears above it in #bcbcbc on #171717 (9.44:1 contrast). The reducer advances this history when a message starts, including chained enemy replies. A tap completes the active message. A live region announces each completion once. Reduced motion keeps the die value steady.

I fit each message before revealing its glyphs. If the upper roll would fall below 10 CSS px, its result comes from the roll data. A critical multiplier that reaches the first line’s edge can use the second line before its text appears. Speech bubbles cover the log and leave the commands clear.

I use tests/e2e/battle-log.spec.ts for complete turns at 390 × 664, 412 × 839, 839 × 412 and 1280 × 720, critical rolls across all 13 encounters, and mid-message restoration. I run battle-log.py in the comparison repo with ANDI_BUILD_DIR set to a complete build. It reads out/dist-delivery-b for the before pictures and adds recordings to out/improvements/index.html.

I inspected the four recorded turns. All six touch journeys passed on the staged release. SceneWeaver passed 342 unit tests and 231 browser tests per browser. Andi passed 105 unit tests and 385 browser tests per browser. I ran Chromium, Firefox and WebKit. Both repositories passed TypeScript, ESLint and build checks. The browser test checks additions to the live region. I did not run VoiceOver.

### Delivery B checks

I reviewed all 127 picture states on each of the four phone sheets. The audit found no text under 10 CSS px or targets under 32 px across 862 states at 390 × 664, 854 at 412 × 839 and 1,059 at 839 × 412. All six touch journeys passed. I tested the iPhone 13 and Pixel 7 browser profiles and desktop.

SceneWeaver passed 339 unit tests and 231 browser tests per browser. Andi passed 105 unit tests. I ran 380 Andi checks per browser. Chromium and WebKit each found one failure on the earlier CSS, a slanted tarot line crossing the edge by a fraction of a pixel. I applied the slant to each line separately and repeated 30 checks per browser on the release build. All 90 passed. The combined results in out/b-browser-results.json contain 1,140 distinct passing checks. I used Chromium, Firefox and WebKit. Both TypeScript checks, ESLint runs and builds passed.

### Earlier phone checks

I checked 980 screen states at 390 × 664, 974 at 412 × 839 and 802 at 839 × 412. The final scan recorded no small labels or undersized targets. Larger landscape type adds pages. The four picture sheets cover 84 source images, 13 battles, three additional phase images, five cat sprites and 22 endings each.

I ran 338 engine and 97 game unit tests. I checked the engine in eight browser tests per browser. In Andi I ran 62 tests per browser during development and repeated the affected checks in a final set of 24 per browser, including Files coverage and its Close button. All six touch journeys passed on the staged release.

## Whole fights and developer themes

I used SceneWeaver 29a8d393f0d98ab3caaeb34cd1e3a8ed634e092a for the earlier whole-fight checks. I kept the served preview intact during verification. The developer chord is q+w+e+r+t. Andi reads the live andi_vn_theme key. A theme set only through an earlier preview defaults to manga. A valid live preference persists.

I compared the default battles with scripted rolls through the outcome. The action traces in out/look/fights.json include extra enemy replies during lost turns. A normal guard in the live facade drops its 0.5 multiplier before ordinary moves. The block-control run supplies that one missing value to the live engine. The main guard runs retain the original behavior for comparison.

The six strategies without guard match on 633 decisions and 55 intervening turns. The 13 guard controls match on 126 decisions and 14 intervening turns. In the untouched guard runs the extra damage changes the result against Anna without coffee. I checked the 1,456 opening attacks and 2,600 normal-grade skill attacks separately. The complete default traces include five special enemy moves, five phase IDs and both sides' effects. They do not exhaust all random sequences or timing grades.

I compared the 254 original rows in out/look/closure.json. All are paired. 177 are clear on mapped checks. The other 77 have documented differences only. These include the fitted landscape phone panels, stacked notices where live covers Coffee Mug, moved speech where live covers health, tarot prompts outside the frame, the earlier quiz decisions and fitted questions and choices. Across all 195 pill pairs the largest relative rectangle difference is 0.01 CSS px. Item and skill artwork is listed in out/look/icons.json. The two desktop choice groups match and the desktop quiz question boxes differ by at most 0.02 px.

The five critical-hit pairs show the modifier at 7,400 ms and damage at 8,550 ms. On the short landscape phone the live damage covers the enemy panel. The amount and label now share a line below it. The other four placements differ by at most 1.41 CSS px. The direct knockout delay keeps Anna's original sprite for the impact. Stefan's intent uses the same scripted preparation in both captures.

The complete review has 3,982 rows, including ten critical-hit frames. There are 2,517 rows clear on mapped checks, 883 with accepted findings only, 582 excluded and no open comparable rows. Exclusions stay visible with their individual reasons. The story readback agrees with the 139 archived compiled scenes. I replayed the quiz failure, Agnes defeat and early exit by touch on Pixel 7 Chromium and iPhone 13 WebKit. Early exit includes wins over Agnes and Manu and the tarot.

## Clock and combat review at c29658e

The candidate uses SceneWeaver c29658e93e47fe5d5c3056fd4d9f8d53cc83369c. The staged build is in ../andi-compare-2026/out/look/preview. The served dist is unchanged. Earlier verification notes below describe their respective builds.

The player and enemy each have a separate message and impact. The ordinary log runs at 25 characters per second. BattleDiceUI schedules the next character every 25 milliseconds, starting immediately. All 65 live D&D fumble samples show “Andi rolled 1 FUM” at 3,480 ms. The candidate reproduces that frame. The layout engine anchors the full block of landscape log lines to the bottom of its slot. A single line uses the second row. Longer text can use both rows. A CSS offset moved the displayed glyphs 36.9 px away from their measured coordinates. The block alignment is part of the shaped layout. The dice result stays on screen for 500 ms after typing. Ordinary messages stay for 1,200 ms. The 300 ms shake starts at damage, within that hold. The Aspirin check goes through the item menu at 4/42 HP. The live dice style rolls 6, displays HEALED! and sets a five-turn cooldown. The two other styles only look up BattleData skills. Short Rest and the five consumable skills defined on the character are disabled there. BattleCore.checkBattleEnd checks enemy HP first. A simultaneous knockout from recoil is a win. Anna and Stefan stay in the opening phase through healing in their coffee encounters. Enemy damage checks the phase threshold and selects the corresponding damage die.

The opening attack probes cover 13 encounters across three styles. The normal-grade D&D skill probes cover five moves. I also compare both-zero results, skill availability and configured destinations. I keep samples with different health, phase, or roll states out of the matched count. See out/look/balance.md, state-review.json, panel-ink.json and index.html in the comparison repo.

The heading check covers 21 ending panels at five sizes and verifies both crosses and the width of every line. The final credits screen has its own caption. The 43 displaced headings avoid 16 isolated crosses and 27 live text panel overlaps.

Manga uses the viewport provider in classic.ts. The comparison lives in ../andi-compare-2026/out/look. The accepted slice covers the gate, opening, cat, Charly and Agnes commands. The upright serif preserves Gelasio advances. Phone gate edges intentionally fit inside the panel.

Set ANDI_BUILD_DIR to an absolute staging path for npm run build and npm run test:e2e. Both game and editor share that directory. Keep the existing preview intact until checks pass.

Additional screens and the 839 × 412 viewport are under review. The other themes keep the engine layout.

Menu measurements come from atlas.py old. The live tab strip contains Items, Skills, Stats and Journal. Settings and Saves follow those tabs in the horizontal overflow to keep engine functions accessible. The empty live Abilities list and missing items come from unloaded game data. Keep functional inventory and skills. Reset uses the same native confirmation string.

The same layout provider now sizes the quiz, tarot, memory, final titles, credits and combat slots. The phone quiz overflows at both ends in the reference. Tarot text overlaps later cards. Use bounded rows for both. At 839 × 412 the reference player panel starts above the frame and the 352 px submenu exceeds the 303 px frame. Keep both inside. Verify the atlas and battle feedback before promoting the candidate build.

First browser pass uses SceneWeaver 23dabbd. The phone tests start at the gate and use the rendered controls. Atlas data and device captures live under out/look. The old export enters 133 named scenes directly and redirects six immediately. Keep visual exceptions in atlas.json separate from the archived text results. The matrix serves out/stage-game. Separate visual captures use out/look/preview.

SceneWeaver 37ace78 carries prior health across submenu rebuilds and has a static bold instance of UprightSerif. Heading sizes use shaped word advances and the live horizontal margins. The classic provider passes durations from old/js/tuning.js for intro, dice, dialogue and damage. Combat actions resolve together. The live staggered enemy action and typewritten log timing still differ. The first run exposed a missing hit flash on newly charged Overdrive and overlap between the hero name slot and armour slot. The corrected engine keeps the flash through control changes.

SceneWeaver 065bb2f holds quiz selections through feedback and recalculates the footer when the tarot action changes. Portrait cards reserve a column for the flavour text. Desktop shows face-down cards. Quiz heights follow the question and answer line counts, compressed together if they would overflow the frame. The touch test checks selection, the next prompt and all three card bottoms.

The inspection build passed 331 engine tests, 92 game tests, TypeScript, lint and both builds. Browser runs and visual acceptance are separate gates. The original dist remains in service.

The first integrated inspection used SceneWeaver 5bd3f5cea6466661568ea058416229f59caba791. The battle model clears the current log when opening a submenu. The tarot footer accepts taps after the last hint. Three journey.py routes through the gate, quiz failure, defeat and early exit passed on both phone profiles. The early exit path wins against Agnes and Manu and reads two spreads. Use out/look/preview for the static candidate. At 839 × 412 the reference crops the outside password cells and the top 23 px of the player panel. Keep both fixes in the visual exception list.

The five opening comparisons cover all viewports. Lockout, result and tarot sizing follow the running reference. The broader atlas includes individual encounter styles and scripted outcome fixtures. Inspect atlas.json and the linked sheets before promotion. The timing panels use the live bar, label and countdown sizes. The grade clears before the battle result appears. The longest word sets an upper bound on the ending title size to keep it whole on WebKit.

Engine browser checks passed 231 cases each in Chromium, Firefox and WebKit. The Andi matrix started against b60f2fc in out/stage-game. Further changes to the lockout, tarot, timing prompts, ending type and dev controls are in out/look/preview. Chromium showed a Theme combobox in the accessibility tree. The exact label query found zero elements. The test now selects the combobox by its accessible name. Rerun the affected checks against the final build. Compare the 139 compiled scene definitions to the archive using atlas_verify.py compile. The content report retains the historical browser captures and its original build IDs.

### Final verification

The staged comparison used game 708d80a and engine c29658e. The 139 compiled scene definitions match the content archive. I ran 336 engine unit tests, 95 game unit tests and both projects' type checks, lint and builds. Chromium, Firefox and WebKit each passed 231 engine and 366 game tests. The landscape group defeat path checked 2,418,898 rectangles per browser after block alignment moved into the layout engine. The three tap paths passed on both phone profiles. All 195 measured dice log rows are within 0.03 CSS px of live.

The visual report has 3,972 rows. It separates 2,341 rows clear on mapped checks, 795 with only accepted differences, 582 exclusions and 254 comparable rows with findings. Of the 290 previously mismatched states, 120 have counterparts and 170 have individual reasons for exclusion. The 254 include 195 drawings of the item capsule. Other findings include alternate-style phase art and speech, notices, developer controls, reset backgrounds, two desktop choice groups, quiz question bounds, one hyphenated answer and tarot hints. The 412 px ink ratios range from 0.967 to 1.044. Fitted quiz text has less ink on shorter phones.

The combat tests compare 1,456 opening attacks and 2,600 normal-grade timed skill attacks. I checked debits, available skills and knockout priority. Later enemy decisions, stacked effects and other timing grades still need equivalent traces. The candidate uses fixed positions during critical damage, including cases where live animates a multiplier into the number. The live arrangement of floating numbers, bubbles and phase changes is still visible in some side-by-side pairs. I kept the served build unchanged.

## Earlier Manga candidate

Andi 76382a3 uses SceneWeaver 2caaf9e3181f63668afede711dd53da47f6daae6. The packaged game now fills the black background at fractional WebKit frame widths. The earlier black SVG left a one-pixel seam at 1280 × 720. The inspection checks both black and white underneath the full viewport.

Battle controls accept multiple shaped fields inside one accessible button. The name and benefit of a stocked item have separate anchors. Skill costs occupy the lower line. In desktop speech the bubble ends level with the player panel if there is horizontal clearance. Phone speech stays clear of the health text. The 390 px victory heading measures 268.7 px against 268.8 px in the live export. The three-browser command-field test covers both menus and all five viewports.

The atlas captures all 13 encounters in three styles. The running export only offered the four story commands even with charge set. Extra commands in the candidate and the separate Settings, Saves and Files panels have no matching live capture. The old ink and frame positions for the alternative styles are measured with BattleEngine.getStyleName checked. The turn examples can resolve at different times. Use the screen-state filter before interpreting the other differences. The staged build is separate from the served dist. Keep it separate while the visual checks have unresolved differences.

## Verification on the staged build

Andi d5aa84e includes the downward bubble tail and suppresses player numbers under the portrait result text. The game and editor were built together under out/look/preview. SceneWeaver 2caaf9e3181f63668afede711dd53da47f6daae6 passed 331 unit tests and 231 tests per browser. Andi passed 92 unit tests and 366 tests per browser. Both TypeScript checks, ESLint runs and builds passed. The browser projects were Chromium, Firefox and WebKit. All six seeded phone journeys passed. The complete logs are out/engine-fields.log and out/andi-fields-final.log in the comparison repository.

The visual checks still fail. Of 3,937 pairs, 793 have a mapped rectangle outside the 4 px tolerance and 2,392 have at least one flag. The latter count includes 290 pairs showing different screen states and the live module bugs. Another 490 captures are one-sided. At 839 × 412, 457 pairs show the 23 px shift needed to keep the player panel in frame. The story artwork and sprite checks raised no flags in 1,205 paired reading, choice, ending and credits rows. Use out/look/index.html for the grouped pairs and out/look/findings.md for details. The accepted slice remains in the served dist.

## Live command and timing pass

The archived engine renders story choices in js/engine.js at renderBattleChoices. No encounter supplies a finisher or summon command. Andi opts into story commands only. The ending and phone routes now use those commands. The no-charcoal route spends Charcoal on Coal Dust in the Michi fight. Timing and fixed-roll review are in progress. The preview remains separate.

### Roll and interface checks

Andi pins the engine locally for the full check. The clock stages the attack prefix, attack roll and hold, verdict, damage roll and hold, impact, log and reply. The main command keeps its name through the result. The default theme uses a 600 ms tarot flip, a 400 ms pause on the last card, and a 300 ms hint lead-in with 45 ms per character. Last-page choices appear on reveal. Quiz success includes a 500 ms flash on the final answer. The click prompt pulses on the acquisition clock with the previous picture behind it.

The fixed-roll script covers opening basic attacks for all 13 encounters across three styles. Its 1,456 samples include minimum and maximum damage dice, every d20 face and all Pokémon variance and critical combinations. Coffee reduces initial health and leaves the maximum intact. The skill cost comparison includes Coal Dust even though Andi consumes Charcoal. See out/look/balance.md and balance.json. These results cover opening attacks, costs and destination data. Longer fights need separate checks of skill effects, timing grades, status ticks and enemy behaviour.


### Verification of the clocked build

The earlier timing check used 77a3191459f993a6fbab5159af5206cf9bd83632. The 1,800 ms spin budget advances by 70 ms per draw. The live delay between draws doubles above 70% of the budget and triples above 90%, giving 2,590 ms of elapsed time. The 500 ms die hold follows. The classic test checks 2,589 ms and the following millisecond. Quiz feedback uses the same paused animation clock as the result and acquisition panels.

SceneWeaver passed 331 unit tests and Andi passed 92. Both builds, both TypeScript checks and both ESLint runs passed. The earlier capture code finished paused fades and hid the result. The atlas now leaves paused animations on the requested clock frame. The served build stays in place during review.


### Live skill checks

BattleData takes precedence over the skill list for attack resolution. The live menu prints 3 MP for Focused Strike and deducts 4. Both the debit and the label are 4 here. Short Rest is disabled at full MP. The story path uses the timed skill rules, with base stats and guaranteed status application on hit. The ending paths now spend mana before resting. The timed skill probes use the normal grade and run both damage endpoints for all 20 rolls, for five moves in 13 fights. All 2,600 results match the archived D&D calls. All 1,456 opening basic attacks also match. See the side-by-side tables in out/look/balance.md. Andi passed 93 unit tests.
