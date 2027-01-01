# The flooded citadel

![The original game design showing the title, play and hero selection](../art/source/concept.png)

The [working reference](../art/source/concept.png) is a 1536 × 1024 sheet with three 512 × 1024 panels. The moonlit aqueducts, hero's red scarf, brass corners and teal targeting marks carry from the title through the campaign. The palette uses midnight blue `#070c21`, ivory `#fff1ce`, gold `#ffdb72` and aqua `#52f4ff`.

## Art source and build

The original OpenAI image generation outputs are under [art/source](../art/source). Nothing in that directory ships directly. A clean build uses the prepared files in [site/art](../web/src/main/site/art) and [the atlas](../web/src/main/atlas/vault.png). To change the art, edit the source sheets and run `bash tools/pack-art.sh` at the repository root. The packing script was verified in a separate directory with ImageMagick 7.1.2-21 and cwebp 1.6.0.

| Input | Output | Use |
| --- | --- | --- |
| title, wide, wordmark | `title.webp`, `wide.webp`, `wordmark.webp` | Full-bleed portrait and landscape art with a separate logo |
| portraits | `hero0.webp` to `hero2.webp` | Hero selection, status and profile |
| crest | `icon-180.png`, `icon-192.png`, `icon-512.png` | Safari, browser and standalone icons |
| tiles, actors, props, icons, turns | `vault.png` | 8 × 10 grid of 64-pixel cells, in that order, sampled with nearest filtering |
| icons | `icons.png` | 4 × 4 UI icon sheet |

The first four source sheets are each 1254 pixels square. The packing script uses integer crop boundaries with documented column and row offsets in code for uneven gutters. It trims the transparent sprites and keeps terrain edge to edge. No generated UI text from the concept is baked into the game controls. Jersey 15 draws the headings, stats and buttons. System fonts cover longer instructions.

The 1448 × 1086 direction sheet adds front, profile, three-quarter rear and rear views for each hero in 362-pixel cells. The original three-quarter front frames complete the set. SpriteBatch uses mirrored regions for westward angles. Moving, striking and throwing turn the hero toward the target. A valid preview briefly looks toward the highlighted cell. Cancel restores the saved heading. Monsters turn toward their attack marker or the hero. These changes are cosmetic and apply in both modes.

## Review against the reference

| Screen | In the game |
| --- | --- |
| Title | Same portrait scene, order of actions and top wordmark. The wide painting moves controls away from the knight. A resumable slot adds a prominent Continue with mode, hero and floor. |
| Play | Health, focus and floor stay above a responsive camera. Four thumb actions remain below it. The generated layout and fog vary. Initial health reflects the selected class. The initial Vanguard prompt suggests Ram, then status and objective messages replace the concept's movement hint. Targeting changes the controls to Cancel and Use. |
| Selection | Centered panel, three portraits, active descriptions, gold selection, Begin and Cancel. On short landscape displays the choices sit side by side. The dialog body scrolls independently on shorter viewports. |
| Differences | Live tile transitions are more regular than the painted concept and the starting room has two foes. There are no decorative fake buttons. Extra markers identify clipped threats, projected damage, hazard landings and warnings. |

## Original prompt record

These are the original generation instructions, included for future art changes. The concept supplied the game's own visual reference for the production images. The final file names and transformations are listed above. Future generation may vary.

### [concept.png](../art/source/concept.png)

> Use case ui-mockup. Produce a crisp professional art direction sheet for the ORIGINAL mobile turn based roguelike "Pixel Dungeon Tactics". A wide 3:2 canvas of three tall equal phone screens straight on edge to edge flush together, no bezel, no annotations or peripheral whitespace. Production-quality indie console game art, lovingly crafted chunky 16-bit pixel art. A magical flooded moonlit citadel overgrown with blue teal moss and lit by amber fire, deep midnight indigo and peacock blue with bright copper-gold, vermilion, mint details. High contrast, bold pixel lettering in warm ivory, clean legible spacing, sparse little gold line details on dark navy control panels.
>
> LEFT screen: gorgeous title pixel illustration in portrait. Tall ruined twin stone aqueduct arches and waterfalls under pale golden moon, a tiny steel knight with a brilliant red scarf, back to viewer, at the edge of a ledge over a glowing lagoon with a tower far away. In the upper third boldly set "PIXEL DUNGEON" cream and larger gold "TACTICS" below in a bespoke bevelled stepped pixel title wordmark. Lower third ONE bold solid warm gold pixel cut-corner rectangular button with a small sword icon "Expedition", a second dark indigo button with fine brass trim "Classic", smaller text "How to play" and "Settings" at bottom. No web site or card frame.
>
> CENTER screen: actual in-game top down playable map fills the screen under a slim dark health row with tiny knight portrait, red heart and red bar "32 / 36", blue focus pips, gold stair icon "1 / 5" and menu button. Beautiful dense tile-based dungeon, regular square grid about 9 tiles wide, detailed but subtle dark blue-gray stone flagstone floor, blue stone block walls facing the camera, flickering torches, vines, inky black gaps, broken pillars, pools of luminous turquoise water; chunky original hero steel helm and red scarf holding round brass shield, bright cyan selection brackets underneath; a few cute large distinct monsters with tiny red health bars, violet bat, luminous green ooze, bone mask archer, a spiked trap and brass chest. Clear silhouettes. Bottom slim line of text "Tap a tile to move." and one row of four large pixel-art icon action buttons with short labels "Ram", "Wait", "Pack", "Look". No joystick.
>
> RIGHT screen: same exquisite dungeon darkened under a centered hero selection overlay with a teal slate fill, tiny brass corner trims. "Choose a hero" then 3 large horizontal dark rows each with big chunky distinct pixel avatar, name, short one line small sans serif active skill text. "Vanguard" with "Ram • Push a foe", "Ranger" with "Skewer • Pierce a line", "Weaver" with "Flare • Ignite an area". First highlighted gold. A gold "Begin" button then small "Cancel".
>
> Use code-native UI text and controls, visually separate production sprites, reusable elements, maintain 44px hit targets. No existing IP characters, no logos, no app marketing or additional words. All space intentionally used for game.

### [title.png](../art/source/title.png)

> Use case illustration-story. Make a standalone production pixel art BACKGROUND asset, focused on the LEFT illustration in this original concept. One single edge-to-edge full bleed PORTRAIT tall 2:3 poster. No text, no wordmark, no buttons, no UI, no collage. Lovingly crafted upscale chunky colorful 16-bit pixel art with crisp high contrast identical to reference. A solitary steel knight with a long bright red windswept scarf and sword, seen from behind looking into the distance, stands at the edge of a moss-covered stone ledge on the left, overlooking a luminous turquoise river leading to a fairytale tower citadel sparkling with gold windows; crumbling twin arched stone aqueducts carrying waterfalls, fires, vines on both sides, deep blue sky and distant stars and golden moon upper right. Match the left screen's composition. Crucial: knight's helmet at 47 percent of image height, feet at 61 percent; horizontal center of knight is at 35 percent so knight stays visible after horizontal crop. Citadel at 60 percent width. Top 28 percent of art mostly indigo negative sky with deep luminous clouds and moon ideal for separate title. Bottom quarter drops off into very dark navy with just some teal vines/rock at very edges, for placing controls later. No new objects, title or letters.

### [wide.png](../art/source/wide.png)

> Create one landscape 16:9 wide screen pixel art TITLE BACKGROUND ONLY variation of my attached original scene. Same gorgeous crisp 16-bit pixel art at sunset midnight. No text, UI, or logo. Keep the steel knight in a bright windswept red scarf standing on the edge of the mossy stone ledge looking out at a glittering turquoise pool, tall arched stone aqueducts carrying waterfalls, golden moon, royal tower in distance and firelight above. For the new widescreen composition, center the whole scene action in the left 55% with knight's center at 27% of width, knight feet at 80% height. The right 43% of image naturally frames a doorway of beautifully dark midnight indigo stone with only subtle brick details, hanging vines and firelight at outer edges. Keep the entire right half very dark, soft contrast, quiet negative space so a logo and menu may be placed over it separately in game. Keep high contrast and glorious lighting at left. No vertical divider, a seamless scene. Full bleed landscape illustration.

### [wordmark.png](../art/source/wordmark.png)

> A transparent game logo asset. Reproduce only the original pixel typographic wordmark from upper left panel of this supplied art direction sheet as a stand-alone wide horizontal 2:1 PNG with transparent alpha. Centered, high-end custom fantasy pixel lettering, two lines, verbatim "PIXEL DUNGEON" in uppercase chunky warm ivory small on top, and "TACTICS" large majestic bright golden beveled pixel serif title with deep caramel inner shading, sharp pixel tips and ornate thin gold horizontal dividers above and below with gold diamond motif in center. Exact words, echo supplied logo. Stepped retro sharp pixel edges. Near-black navy outline and short hard shadow, high contrast. Entire wordmark fully in frame and fills canvas with minimal margins, crisp and readable. Nothing else. No additional lettering or background, no scene or interface.

### [actors.png](../art/source/actors.png)

> Use case production game sprite sheet. TRANSPARENT background, square 1:1 sheet exactly 4 columns by 4 rows of individual full-body fantasy character sprites. Use the CENTRAL panel as ORIGINAL art direction source; a set of 16 distinct isolated sprites for an original roguelike. Impeccable high-contrast lovingly hand-pixelled 16-bit detailed but chunky 32x32 retro pixel characters, strong silhouettes, no smoothing. Saturated jewel color pops, dark midnight 2 pixel outlines, clear feet, idle side-facing front three quarter view, compact oversized heads and small legs. STRICT even identical 4x4 grid cells, all sprites centered in their own exact square grid cell, about 72% cell size, large even transparent margins in between. No ground or circles, no shadow, no boxes or lines, no FX outside sprites, no text, no weapons crossing cell borders.
>
> Row 1 looking right: (1) hero silver fully helmeted knight with black visor slits, vivid fluttering red scarf, round brass shield and short sword, (2) hero woodland archer in green hood, auburn hair, small bow, (3) hero silver haired mage in broad scarlet hat, fireball on staff, (4) red scarf steel shield knight doing attack lunge.
>
> Row 2 enemies looking LEFT: luminous apple green goo slime with two glowing eyes, violet bat wings wide, ivory skull skeleton archer in olive hood holding bow, heavy angry bronze living armor with giant hammer.
>
> Row 3 enemies looking LEFT: brilliant turquoise finned lizard spearman, vermilion red horned imp with pitchfork, floating lilac specter with glowing eyes, imposing navy undead royal guardian with huge gold crown and long sword glowing cyan as final boss.
>
> Row 4 looking right: silver helmet red scarf knight walking, green hood archer shooting, scarlet hat weaver casting, giant gold crowned undead guardian raising his blue sword to attack.

### [turns.png](../art/source/turns.png)

> Make a PRODUCTION character-turnaround sprite atlas for my original pixel-art game, using only the first three heroes from the top row of the supplied sprites. Transparent background PNG. Isolated full-body sprites, exactly FOUR equally spaced columns and THREE rows (twelve figures), rectangular 4:3 canvas. Each hero stands relaxed, viewed at the same fixed camera height and size as reference. Same charming retro 16-bit crisp chunky pixel clusters and thick dark midnight outlines. Like rotation frames in an RPG. Same exact colors, clothing, shapes, proportions, oversized head and equipment as my characters. Each character centered in their own evenly spaced square cell with generous TRANSPARENT margins around each, full body from head through feet, outfits fully visible with no overlap. No UI, boxes, lines, shadows, arrows or lettering.
>
> COLUMNS from left to right are the same character at four angles. 1. FRONT view looking straight towards viewer with both eyes visible (or knight visor seen head on), symmetrical. 2. Profile facing RIGHT, looking horizontally to right, one eye visible. 3. Three quarter BACK RIGHT view, facing diagonally northeast and away from viewer, looking right but back mostly visible, NO face. 4. Directly REAR view, looking away from the camera to north, only back of head and cape or quiver visible. No faces in two right columns. Keep them upright.
>
> Top row: my silver-helmeted knight with three black visor slits, fluttering red scarf, small round gold buckler, short sword. Smooth silver back of helmet with no slits in rear views.
>
> Middle row: my auburn-haired ranger in leaf-green hood and green cape with golden trim, bow and quiver full of white-feathered arrows slung diagonally on back. Green hood and quiver seen from behind on right half.
>
> Bottom row: my silver-haired mage in wide red pointed hat with gold buckle, purple robe, scarlet cape, carrying a staff with orange flame on top. Wide red hat and long silver hair seen from behind on right half.
>
> All twelve CHIBI pixel figures are identical size and slightly inset from their cells. Very clear silhouettes at 32 pixels. No enemies.

### [tiles.png](../art/source/tiles.png)

> One perfectly SQUARE full bleed 1:1 tilemap texture spritesheet exactly 4 columns and 4 rows of square individually seamless modular dungeon tiles, no gutters, no gap between tiles, all pixels filled. A raw game asset for ORIGINAL topdown orthographic 16-bit pixel art game. Study center panel of the reference for exact mood and colors. NO actors, no items, no UI, no text. Sharp chunky square pixels each tile about 32 by 32 pixel art style. Highly readable, interior blue indigo shadow, restrained textures, beautiful. Absolutely flat up-down grid, NOT isometric. Each tile edge touches the next neighboring tile edge with no margin, edge-to-edge texture atlas. All first eight floor tiles are the SAME VALUE, understated, cool muted dark steel blue flagstones (about #354866) and midnight blue thin dark grout. Avoid high contrast floor noise.
>
> Row 1: four subtle variants of flat worn large square blue stone paving slab - basic, tiny cracks, a chipped corner, a few tiny pebbles.
>
> Row 2: four variants of same dark blue flagstone floor - sprig of teal ivy on edge, dabs of moss, tiny scattered rubble, very faded geometric engraved diamond mandala.
>
> Row 3: four blue medieval brick dungeON wall tiles, each top third a row of thick bright blue copingstones, lower two thirds a front facing darker staggered stone brick wall in shadow. Plain brick, cracked brick, same brick with little hanging ivy, same brick with a dark arched niche.
>
> Row 4: turquoise dark lagoon water texture, same lagoon with lily pads, dark deep navy blue rocks in shadow, subterranean indigo void abyss texture.
>
> Every tile is a full square of texture edge-to-edge. No feature extending across tiles, no perspective, seamless, no separating grid lines apart from thin dark tile edge.

### [props.png](../art/source/props.png)

> Make a production game sprite atlas from the center panel of my art direction sheet. FULLY TRANSPARENT square PNG, EXACTLY 4 columns x 4 rows, 16 separate isolated props, no words. Each item exactly centered in its cell on an even square grid with generous transparent margins all around, 70% occupation, no overlap, no glow extending outside. Consistent high-contrast lovingly hand-drawn chunky pixel art dark outlines, 32px retro 16-bit look. A view from the front a little above for a top down dungeon crawler grid, axis aligned. No boxes or background or shadow. Shape and clarity at tiny sizes. Match original color palette.
>
> Row 1: closed gold-banded chest, opened gold-banded chest, square iron spike trap with big silver spike tips pointing up, stairs down cut into the floor surrounded by a golden square of stone with glowing gold down arrow above it.
>
> Row 2: tall fluted blue gray stone column with crumbled broken top, glowing orange wall-mounted torch brazier with bright flame, long trailing lush turquoise green vine draped down a wall, red and gold hanging banner with a golden star motif.
>
> Row 3: small bright teal waterfall flowing down, cluster of blue luminous crystals, stone altar with bright floating mint diamond above it, mossy ruined warrior statue holding a shield.
>
> Row 4: red healing potion, small brown bread loaf, gold star-shaped key, glowing blue magic rune on a small obelisk.
>
> All 16 objects must be distinct, fully within respective squares. No UI, no text.

### [icons.png](../art/source/icons.png)

> Create ONE perfectly square PNG with genuine transparent background, a 4 by 4 equally spaced grid of original 16 chunky retro pixel-art RPG game UI icon sprites matching the bottom toolbar icons in central panel of the reference. Clean simple bold silhouettes, jewel tones, thick near-black outlines, high readability at 24px. No text, boxes, drop shadow or borders around the items, ONLY the 16 separated individual objects, each exactly centered in its own equally sized cell at 70% occupancy, generous transparent padding, nothing overlaps. Precisely 4 columns 4 rows.
>
> Row 1: a silver shield dashing to right with yellow speed streaks, a golden hourglass, a warm brown leather backpack with a golden clasp, a wide white open eye with teal iris and three gold rays.
>
> Row 2: a sharpened arrow with emerald wind streaks shooting to right, a vivid orange flame, shiny red pixel art heart, brilliant cyan four-point magic crystal star.
>
> Row 3: a golden small stairway icon ascending to right, diagonal silver knight sword with gold hilt, verdant wooden bow, red wizard staff with a large gem.
>
> Row 4: crimson glass healing potion, blue diamond shield, gold sun with thin sharp spikes, engraved old parchment map.
>
> High contrast 16-bit playful console pixel art. No labels, no drop shadow, no background decoration.

### [crest.png](../art/source/crest.png)

> One single square mobile game app icon. Original illustrated pixel art emblem based on the silver knight portrait in the top central panel, a cute bold chibi steel helmet with distinct nearly black visor slits facing right and a glorious fluttering red scarf. Bold white highlights, indigo navy outline, small golden glints either side, at most two. Behind is uninterrupted deep midnight navy blue filled background with a soft teal halo behind the helmet, extending out to entire border. Iconic silhouette centered with 16% safety margin on all edges for circular masking. Graphic 16-bit chunky pixel sprite with visible large square blocks. No rounded edges, no border, no UI, no text, no lettering, no shoulders or body. Exactly one image.

### [portraits.png](../art/source/portraits.png)

> Produce 3 separate head and shoulders RPG pixel portraits lined up in a single horizontal row on a wide transparent PNG, exactly 3 equal width columns each centered. The original characters on the RIGHT panel of the style reference. They will be used in the game as their portraits in place of those. They look to the right. LEFT: silver armored knight wearing a closed silver helmet with black visor slits and fluttering red scarf; CENTER: human auburn-haired woodland female archer in leaf green hood and quiver; RIGHT: silver haired woman fire mage with a crimson wide brimmed witch hat trimmed with gold, fiery orb in hand. All three cut off neatly at horizontal line at chest height and are the same size. 16-bit sharp chunky pixel art matching image exactly. Floating individual portraits with dark outline, high contrast shading, tight crop, oversized heads, visible shoulders, equal visual weight. No UI, frame, background, words, or decorative elements. Clear transparent division between the 3.
