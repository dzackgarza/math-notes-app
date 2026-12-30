# COMPLAINTS.md

Yes. The causes are structural, not spot defects. Screenshots are in the scratchpad (`/tmp/claude-1000/-home-dzack-gitclones-math-notes-app/c1d7e838-14cb-4c16-9778-fc216174b8f1/scratchpad/0*.png`), taken from the deployment at iPad landscape (1366×1024) and portrait.

## 1. The UI font is Roboto wearing SF Pro's metrics

`CupertinoThemeData` is used with no text theme, so every label requests `CupertinoSystemText` (`.SF Pro Text`). The bundle ships no such font; CanvasKit resolves it to Roboto (65 references in `main.dart.js`). Cupertino's text styles carry SF Pro's negative tracking (−0.41 at 17 pt, tighter for bold titles). Applied to Roboto Bold, the letters collide: see "Algebraic Geometry" in `crop-title.png` and "Notebooks", "Niemeier lattices", "New Notebook". This one mismatch makes every screen read as "web page", because Roboto with cramped tracking is what a default Flutter web app looks like. The Noteful reference is SF Pro at generous size.

Fix direction: bundle one UI family designed for this role (Inter is the usual SF-compatible choice) and set a `CupertinoTextThemeData` with `letterSpacing: 0`.

## 2. Two neutral palettes on every screen

`theme.dart` defines navy chrome (`#151B2B`, `#1E2638`) and overrides four theme colors. Every surface the theme does not name comes from Flutter's dark Cupertino defaults, which are warm grays: the creation sheets (`#1E1E1E`), the menus (`#3A3A3A`), the page-overview sheet and Insert-text dialog (`#333`), and pitch-black `#000` text fields. So a sheet, menu, or dialog is always a different gray family from the app behind it (`02`, `12`, `15`, `17`). AAA apps have one neutral ramp.

## 3. No depth model

Nothing is elevated by shadow or blur. The modal dim is flat 50% gray with no blur (`15`, `17`). Menus are opaque `#3A3A3A` lists with hard 1 px full-width dividers and thick dark bands as section gaps, not the translucent grouped pull-down menus iOS users expect (`12`, `13`, `14`). The paper in the editor fills the viewport edge to edge with no page edge, margin, or shadow, so it reads as a background texture rather than a sheet (`08`). The notebook cover is a flat pastel rectangle with the title typed on it: no spine, thumbnail, or edge (`20`).

## 4. Type scale and sizes

| Measure | Value |
| --- | --- |
| Distinct `fontSize` values in `lib/` | 8 (12, 13, 14, 16, 18, 20, 22, default) |
| Uses of 12 px | 9 |

12 px appears on the sidebar "Tags" header, card metadata ("Modified 2026-10-01 14:47", a raw ISO timestamp), the helper line "You can move this notebook later.", the popover "Size" label and its five chip labels, and the "Page 1 of 1" menu header. Five-segment controls carry 12 px labels in 400 px ("Dot Paper | Grid Paper | Lined Paper | Plain Paper | Graph Paper", `06`). Noteful's popover uses one size, ~20 px.

## 5. Editor chrome stacks three bars

Tab strip (`#1E2638`), nav bar (darker), then a 740 px floating pill 15 px below it: about 160 px of chrome before the page, and the pill covers the first writing row (`08`). The pill holds 18 controls, including five saturated primary swatches (black, blue, red, green, yellow) beside the blue accent, so the toolbar is the most colorful object on screen. The single tab is a blue-tinted block with an "×", a browser-tab idiom, and the "+" sits alone at the far right. "Saved" is a bare text label among icons. Noteful uses one vertical rail, one accent, and one current-color dot.

## 6. Color used as decoration instead of state

Every sidebar row is accent blue, so the selected row (gray fill) and the four unselected rows (blue text) compete (`01`). iOS sidebars use label color for rows and the accent only for selection. "Math Notes" in the sidebar and "Notebooks" in the nav bar are two titles for one screen.

## 7. Layout residue in the sheets

The creation sheets are 900×800 with the right column ending at a "Notebook Details" block that repeats the form; the lower right quarter is empty (`02`, `06`). "Save as template" is gray text under a borderless "Settings name" field. The page-overview sheet is a near-full-screen `#333` box holding one thumbnail with a 2 px bright-blue border (`15`).

Item 1 and item 2 are each one change in `theme.dart`/`main.dart` and remove most of the "unpolished" impression; items 3 to 7 are per-screen work. Say which you want and I will start.

# Menu organization

Yes, and it is visible in the three menu screenshots alone.

**The three menus are not three categories.** The nav bar offers three unlabeled icons (grid, split, ellipsis). Opening them shows the same kinds of items in all three:

| Item | Where it is | Where the user looks |
| --- | --- | --- |
| Page overview, Previous page, Next page, Add page, Insert page before/after | Pages | Pages |
| Go to page, Select page, Clear page, Delete page, Paper for new pages | ⋯ | Pages |
| Fit width, Vertical/Horizontal scroll, Two pages | View | View |
| Toolbar at top/bottom, Hide tab bar, Split view | View | Settings or ⋯ |
| Bookmarks, Add bookmark, Layers | Pages | nowhere else, fine |
| Save, Share, Export PDF | ⋯ | document actions, fine |
| Draw with finger, Customize toolbar | ⋯ | Settings |
| Paste, Clippings | ⋯ | the selection / long-press on the page |
| Compare versions, Follow links | ⋯ | unknown; the names describe no visible object |

So "page" operations are split across two menus by no rule; "⋯" is a 15-item junk drawer holding document actions, destructive page actions, input settings, chrome settings, clipboard, and two mystery items; "View" mixes how the page is laid out with where the chrome sits.

**Within a menu there is no hierarchy.** Every item is the same 44 px row in the same white 16 px text. Separators are thick dark bands, so a group gap and a single divider look alike. "Delete page" is red but sits between "Clear page" and "Draw with finger". "Previous page" and "Next page" are disabled gray and still take two rows of a menu, for an action that is a swipe. "Layers" has a second line "Ink" in 12 px gray, the only two-line item anywhere. "Page 1 of 1" is a 12 px header on one menu only.

**Actions sit in menus; settings sit in menus; navigation sits in menus.** iOS separates them: actions in a pull-down or context menu, settings in a settings sheet, navigation by gesture or a page control. Here everything that was not a tool became a menu row, which is why the ⋯ menu is as long as the screen.

**The toolbar has the same problem.** The pill holds tools (pen to lasso), inserters (text, image, insert space, drawing mode), history (undo, redo), and five colors in one strip with one divider. Two of its icons (↕ and the curve) have no obvious meaning, and nothing in the strip says which group an icon belongs to.

**The nav bar gives no entry point.** "Saved" is a status word next to three icons without labels; the user has to open all three to learn what the app can do, and then finds that the answer is "anything, anywhere".

The fix is an information architecture pass, not a reshuffle: one object model (document / page / selection / view / settings), each action lives with its object, settings leave the menus, navigation leaves the menus, and each surface gets the Cupertino component for its kind.

# Audit against ui-ux-pro-max-skill

Guidance: `nextlevelbuilder/ui-ux-pro-max-skill` at `09170ee` (2026-09-27): `SKILL.md` priority table, `references/quick-reference.md` rule IDs, `references/pro-rules.md` (app polish), `data/products.csv` rows 93 and 128, and `scripts/search.py --design-system` for "handwriting notes stylus notebook drawing tablet dark mode". Evidence: screenshots `01`–`21` at 1366×1024 and portrait. Contrast ratios are computed from screenshot pixels with the WCAG 2.2 formula (glyph core vs. most common surrounding pixel).

## What the guidance prescribes for this product

| Source | Prescription | App |
| --- | --- | --- |
| Row 128 Drawing & Sketching Canvas | Minimalism & Swiss + Dark Mode; "neutral canvas + tool panel dark" | Conforms: dark navy chrome, cream paper |
| Row 93 Notes & Writing App | Minimalism & Swiss + Flat; "clean white/cream + minimal accent"; typography-first | Conforms on paper and accent count; fails on typography (below) |
| `--design-system` output | Inter; dark neutral palette with low-alpha borders; sharp shadows if any; no pure-white surfaces | Fails on font and on the pure-white pen/marker popovers (`09`, `10`) |
| `no-emoji-icons`, `icon-style-consistent` | SVG icons, one icon family | Conforms: one outline family in the toolbar |
| `system-controls` | Native/system controls | Conforms in kind (Cupertino menus, segmented controls, sheets); fails in theming (below) |

## Violations by priority

### 1. Accessibility (CRITICAL)

| Rule | Guidance | Observed |
| --- | --- | --- |
| `color-contrast`, `color-accessible-pairs` | 4.5:1 normal text, 3:1 large and non-text | 9 of 26 sampled text pairs fail 4.5:1; 4 fail 3:1 (table below) |
| `aria-labels` | Icon-only controls need an accessible name | Conforms: the accessibility tree names every control (Pages, View, More, Pen … Insert space, Drawing mode, Edit colors) and exposes "Saved" as a status |
| `icon-context` | Icon controls expose selected/pressed state | Fails: no toolbar button carries `aria-pressed` or `aria-selected`; the active tool is a visual fill only |
| `nav-label-icon` | Nav items need icon and visible text label | Nav bar: grid, split, ellipsis with no visible labels (`08`). Toolbar: ↕ ("Insert space") and the curve ("Drawing mode") have no visible meaning (`08`) |
| `keyboard-nav` | Tab order matches visual order; full keyboard support | Library: Tab goes Library → search field → All → Sort → New Notebook → Search → Recent …, interleaving the sidebar with the top bar. Editor: only the tab strip and "Open note" have `tabindex=0`; Pages, View, More, and all 18 toolbar controls are unreachable by keyboard |
| `focus-states` | Visible focus ring | Conforms: accent-blue ring on the focused control |
| `color-not-only`, `color-not-decorative-only` | Meaning never by color alone | "Delete page" is distinguished only by red, and that red measures 1.57:1 against the menu (`12`) |
| `escape-routes`, `modal-escape` | Cancel/back in modals | Conforms: Cancel on both creation sheets (`02`, `06`) |

Measured contrast (text on surface):

| Ratio | Sample | Screenshot | Threshold |
| --- | --- | --- | --- |
| 1.57 | "Delete page" red on menu gray | 12 | 4.5 fail |
| 2.09 | "Niemeier lattices" accent blue on blue-tinted tab | 08 | 4.5 fail |
| 2.23 | "Description" and "Text" placeholders on `#000` fields | 02, 17 | 4.5 fail |
| 2.45 | "Save as template" on sheet | 06 | 4.5 fail |
| 3.31 | Accent-blue sidebar links, "Cancel", "Save as Draft" on chrome/sheet | 01, 02, 06 | 4.5 fail |
| 3.44 | "Size" label on white popover | 09 | 4.5 fail |
| 3.56 | "Ink" sublabel in Pages menu | 14 | 4.5 fail |
| 4.31 | "Page 1 of 1" header | 14 | 4.5 fail |
| 5.05–5.97 | 12 px metadata, "Tags", helper line, placeholder in search field | 01, 02, 20 | pass |
| 9.4–21 | White item text, chip labels, page counter | 08, 12, 15, 17 | pass |

The accent `#2F6FEB` fails as text on every dark surface in the app (3.31:1 on `#1E2638`, 3.31:1 on `#252629`). The guidance's `color-dark-mode` rule says dark mode uses lighter tonal variants of the brand color; the app uses the same blue for fills and for text.

### 2. Touch & Interaction (CRITICAL)

| Rule | Guidance | Observed |
| --- | --- | --- |
| `touch-target-size`, `touch-spacing` | 44×44 pt targets, 8 px between them | Toolbar pill: 48 px tall, 44 px control pitch, 38 px visible selection box (`08`). Either the hit area is 38 px (fails size) or it fills the pitch (fails spacing); both cannot pass |
| `touch-density`, `no-precision-required` | Not cramped; no precision taps | 18 controls in 740 px; five 30 px color dots at 44 px pitch |
| `safe-area-awareness` | Primary targets away from screen edges | Tab "×" and "+" sit at the viewport edges (`08`) |

### 4. Style Selection (HIGH)

| Rule | Guidance | Observed |
| --- | --- | --- |
| `platform-adaptive`, `system-controls` | iOS idioms for navigation and controls | Opaque gray menus with hard full-width dividers and thick section bands (`12`–`14`); browser-tab strip with "×" (`08`); 50% flat scrim (`15`, `17`) |
| `effects-match-style`, `elevation-consistent` | One elevation scale matching the style | No elevation scale at all: no shadow or blur on popover, menu, sheet, or paper (`03`); the only "depth" is the scrim |
| `blur-purpose` | Blur marks a dismissable background | No blur under any modal |
| `consistency`, token-driven theming (pro-rules) | One theme, semantic tokens across all surfaces | Navy chrome vs. default warm-gray sheets `#1E1E1E`/`#333`/`#3A3A3A` and `#000` fields (`02`, `12`, `15`, `17`); white popovers in a dark app (`09`, `10`) |
| `primary-action` | One primary CTA per screen; secondary subordinate | Toolbar carries five saturated swatches plus the accent; every sidebar row is accent blue (`01`) |
| `state-clarity` | Selected/disabled states distinct and on-style | Selected sidebar row is a gray fill while unselected rows are blue text, inverting the iOS convention (`01`); disabled menu items at 3.85:1 look like enabled secondary text (`14`) |

### 5. Layout & Responsive (HIGH)

| Rule | Guidance | Observed |
| --- | --- | --- |
| `visual-hierarchy` | Hierarchy by size, spacing, contrast | Menus: every item the same 44 px row and 16 px white; the only hierarchy cue is a thick dark band (`12`) |
| `fixed-element-offset` | Fixed bars reserve space for content | Floating pill covers the first writing row of the page (`08`) |
| `spacing-scale`, pro-rules "8dp rhythm" | 4/8 pt increments | Three stacked bars totalling about 160 px with a 15 px pill offset (`08`) |
| `content-priority` | Core content first | 160 px of chrome precedes the paper in landscape; worse in portrait (`21`) |
| pro-rules "Readable text measure" | Keep sheet content width predictable | 900×800 sheets with an empty lower-right quadrant (`02`, `06`) |

### 6. Typography & Color (MEDIUM)

| Rule | Guidance | Observed |
| --- | --- | --- |
| `letter-spacing` | Respect platform default tracking | SF Pro negative tracking applied to Roboto: "Algebraic Geometry", "Notebooks", "New Notebook" collide (`crop-title.png`) |
| `text-styles-system` | Platform type styles (iOS Dynamic Type roles) | 8 ad-hoc `fontSize` values; 12 px used 9 times |
| `font-scale` | One consistent scale | 12, 13, 14, 16, 18, 20, 22 with no ratio |
| `readable-font-size` | 16 px minimum body on mobile | Segmented-control labels at 12 px in a 400 px control (`06`); popover chip labels 12 px (`09`) |
| `font-pairing` | Heading and body match | UI in Roboto, note text in Noto Sans: two neutral grotesques |
| `color-semantic` | Semantic tokens, no raw hex in components | Four theme overrides; everything else is default Cupertino gray |
| `number-tabular` and "Modified 2026-10-01 14:47" | Human-readable data formatting | Raw ISO timestamp as card metadata (`20`) |
| `whitespace-balance` | Whitespace groups related items | Toolbar groups separated by one hairline; sheets group nothing |

### 8. Forms & Feedback (MEDIUM)

| Rule | Guidance | Observed |
| --- | --- | --- |
| `input-labels` | Visible label per input, not placeholder-only | The creation sheets label every field. The Insert-text field has only the placeholder "Text" (`17`). The note sheet's "Starting Template" label sits over a field whose placeholder reads "Settings name" (`06`): the label and the field describe different things |
| `confirmation-dialogs`, `undo-support` | Confirm destructive actions; allow undo | Delete page removes the page at once with no confirmation and no undo toast; the toolbar Undo does restore it (1 / 2 → 1 / 1 → 1 / 2). With a single page the item is disabled but still listed |
| `sheet-dismiss-confirm` | Confirm before discarding unsaved input | Cancel on a creation sheet with a typed title discards it with no confirmation; Escape does nothing |
| `press-feedback` | Pressed feedback within 80–150 ms | Conforms: the pressed icon dims, then takes the selected fill (`live/press-row.png`) |
| hover state (`--design-system` output: 200–250 ms hover) | Subtle hover on interactive items | No hover state on sidebar rows or toolbar buttons: hover and idle captures are pixel-identical |
| `input-helper-text` | Persistent helper text below complex inputs | Conforms where present: "You can move this notebook later.", "Use 0 for the full text width." |
| `field-grouping` | Related fields grouped | Creation sheet repeats the form as a "Notebook Details" block instead of grouping it (`02`) |
| `progressive-disclosure` | Reveal complex options progressively | Cover style, paper, and template options all shown at once on a 900×800 sheet (`02`, `06`) |
| `empty-states` | Message plus action | Library empty state is one sentence with no action (`01`) |
| `destructive-emphasis` | Red and spatially separated from primary actions | "Delete page" is red but sits between "Clear page" and "Draw with finger" (`12`) |
| `disabled-states` | Reduced opacity, non-interactive | "Previous/Next page" are disabled rows that still occupy the menu (`14`) |

### 9. Navigation Patterns (HIGH)

| Rule | Guidance | Observed |
| --- | --- | --- |
| `nav-hierarchy` | Primary vs. secondary nav clearly separated | Page operations split across Pages and ⋯; View mixes layout with chrome placement (menu table in the previous section) |
| `overflow-menu` | Overflow holds what does not fit, not everything | ⋯ is a 15-item list holding document actions, destructive page actions, input settings, chrome settings, clipboard, and two unexplained items |
| `destructive-nav-separation` | Dangerous actions spatially separated | Delete page adjacent to Draw with finger |
| `drawer-usage` | Sidebar for secondary navigation | Conforms: library sidebar holds navigation only (`01`) |
| `nav-state-active` | Current location highlighted | Conforms in the sidebar (gray fill); fails on the tab strip, where the single tab's accent text measures 2.09:1 on its own fill |
| `avoid-mixed-patterns` | Do not mix tab + sidebar + bar at one level | Editor: tab strip, nav bar, and floating pill at one level (`08`) |
| `search-accessible` | Search reachable from the top bar | Conforms: search field in the library bar (`01`) |

## Live checks

Interaction rules were measured in the deployed app with Playwright (`scratchpad/tabs.mjs`, `live.mjs`, `live2.mjs`; captures in `scratchpad/live/`): the accessibility tree, Tab traversal, pointer press, hover, Escape and Cancel on a dirty sheet, Delete page with two pages, and Undo. The results are in the tables above.

Not measurable with this setup: `dynamic-type` (Chrome has no system text-size setting that reaches Flutter), `reduced-motion` and animation timing (§7) (a CanvasKit screenshot takes about 400 ms, longer than any transition), `form-autosave`.

## Totals

| Verdict | Rules |
| --- | --- |
| Violates | 39 |
| Conforms | 13 |
| Not measurable | 4 |

Every CRITICAL-tier failure traces to four root causes: the accent used as text on dark surfaces (contrast), icon controls with no visible label and no exposed state, the editor's nav bar and toolbar left out of the keyboard focus order, and the 18-control pill (targets). The HIGH-tier style failures trace to the four-color theme override and the absent elevation scale; the navigation failures trace to the missing object model.

# Live checks

Yes. The "Not inspected" list is now measured in the deployed app and the audit is updated (`5385a7b`). The Chrome extension dropped Tab key events and reported a 940×103 viewport, so the measurements came from Playwright against the same deployment.

What the live checks changed:

| Rule | Result |
| --- | --- |
| `aria-labels` | Conforms. Every control has a name: ↕ is "Insert space", the curve is "Drawing mode", "+" is "Edit colors", "Saved" is a status role |
| `icon-context` | Fails. No tool exposes `aria-pressed`/`aria-selected`; the active tool is a fill only |
| `keyboard-nav` | Fails. Library Tab order interleaves sidebar and top bar (Library → search field → All → Sort → New Notebook → Search → Recent). In the editor only the tab strip and "Open note" have `tabindex=0`; Pages, View, More and all 18 toolbar controls are unreachable by keyboard |
| `focus-states` | Conforms: accent ring on the focused control |
| `press-feedback` | Conforms: pressed icon dims, then takes the selected fill |
| Hover state | None: hover and idle captures are pixel-identical |
| `confirmation-dialogs` / `undo-support` | Delete page deletes at once with no confirmation or toast; toolbar Undo restores it (1/2 → 1/1 → 1/2) |
| `sheet-dismiss-confirm` | Cancel discards a typed title silently; Escape does nothing |
| `input-labels` | Corrected: the creation sheets do label every field. Only the Insert-text field is placeholder-only, and the note sheet's "Starting Template" label sits over a "Settings name" field |

Still not measurable here: `dynamic-type` (no system text-size setting reaches Flutter in Chrome), `reduced-motion` and animation timing (a CanvasKit screenshot takes ~400 ms, longer than any transition), `form-autosave`.

Totals: 39 violate, 13 conform, 4 not measurable.

# Audit against anthropics/skills `frontend-design`

Guidance: `anthropics/skills` at `8a1541c` (2026-09-28), `skills/frontend-design/SKILL.md`. It is a design-direction skill, not a rule list: it asks whether choices are specific to the subject or are defaults, and names the current tells of generated design. Evidence: the same screenshots `01`–`21` and live captures. The brief here is `docs/specs/tablet-ui.md`, which pins dark navy chrome, one blue accent `#2F6FEB`, warm off-white paper, Noteful-style popovers; per the skill, "the brief's own words always win" on those axes.

## Grounding in the subject matter

| Principle | Observed | Verdict |
| --- | --- | --- |
| "The subject's industry, materials, and vernacular are where distinctive visual choices come from" | The subject is handwritten mathematics on paper. The only subject-specific element on any screen is the dotted paper texture (`08`) and the dot-paper preview in the creation sheet (`02`). Chrome, sheets, menus, cards, and the notebook cover (a flat pastel rectangle with typed text, `20`) would serve a to-do app unchanged | Fails: the design is grounded in Flutter's defaults, not in paper, ink, or mathematics |
| "Open with the most characteristic thing in the subject's world" (first screen) | First screen: an empty dark panel with one centered sentence and a blue button (`01`) | Fails: nothing on the first screen says handwriting or mathematics |
| "Build with the brief's real content" | Tour content is real ("Niemeier lattices"), but the cover shows only a title; no page thumbnail, no ink preview | Partial |

## Typography

| Principle | Observed | Verdict |
| --- | --- | --- |
| "Choose your typefaces deliberately, not the default families" | UI face is Roboto by fallback, not by choice; it carries SF Pro's tracking | Fails |
| "One family or two, and if two, make them clearly distinct" | Roboto (UI) and Noto Sans (note text): two neutral grotesques that differ only in details | Fails |
| "A clear type scale … with intentional weights, widths, and spacing" | 12, 13, 14, 16, 18, 20, 22 with no ratio; weights are default Cupertino bold/regular only | Fails |
| "When type is a headline, use the treatment itself as part of the design" | "Notebooks", "Math Notes", "Lattices" are default bold labels; the notebook title on the cover is typed in the UI face | Fails |
| Line lengths under 80 characters | Helper text, menu items, and sheet labels are short; the empty-state sentence is 46 characters | Conforms |
| Avoid: accenting one word in a headline; all-caps labels | None observed | Conforms |
| Avoid: "unnecessary typographic labels above content" | "Preview" over the only preview; "Notebook Details" over a block that repeats the form; "Tags" over a single "New tag" row; "Pages" over one thumbnail (`02`, `01`, `15`) | Fails |

## Visual structure is information

| Principle | Observed | Verdict |
| --- | --- | --- |
| "Outlines, borders, dividers, labels encode useful information rather than decorate" | Menu dividers: thick dark bands serve as both group gap and single separator, so they encode nothing (`12`–`14`). Toolbar: one hairline between tools and history/colors, so three groups read as two (`08`). Page overview: a 2 px bright-blue border on the only thumbnail, marking "selected" among one (`15`). Tab strip: a blue block with "×" for a single open note (`08`) | Fails |
| Numbered markers only for real sequences | The page counter "1 / 1" is a real sequence; no decorative numbering | Conforms |

## Motion

| Principle | Observed | Verdict |
| --- | --- | --- |
| "Use non-user-triggered motion sparingly"; no fade-up entrances or hover transitions on every card | No entrance animation; no hover effects (hover and idle captures identical). Menus and sheets animate in response to taps | Conforms |

## Calibration: the generated-design tells

| Tell | Present | Note |
| --- | --- | --- |
| 1. Warm cream + serif display + terracotta accent | No | Paper is cream, but no serif and no clay accent |
| 2. Near-black background + one bright accent | Yes | `#151B2B` chrome with `#2F6FEB`. Pinned by the brief, so permitted; but the brief pins the hue, not the practice of using it for every sidebar row, every link, and the tab fill |
| 3. Broadsheet hairlines, zero radius | No | |
| 4. SaaS-card kit: identical rounded cards, one radius, one soft shadow, gradient washes | No | No shadows or gradients exist; the opposite problem, no depth at all |
| 5. Template chrome: all-caps eyebrows, middle dots, "WORD — fragment", tinted near-black for black, monospace data labels, "→" on buttons | Partly | None of the typographic tells. Tinted near-black does appear: `#1E1E1E`, `#333`, `#3A3A3A` sheets and menus, and pure `#000` text fields, all Flutter defaults rather than choices |

## Process: a token system with "4–6 named hex values" and type roles

| Principle | Observed | Verdict |
| --- | --- | --- |
| Compact palette of 4–6 named values | `theme.dart` names 4. The screens use at least 10 neutrals because every unnamed surface falls back to Cupertino defaults | Fails: the palette in use is not the palette that was designed |
| Named type roles | None; sizes are set per widget | Fails |
| Layout concept with alignment guidance | Sheets are a 900×800 box with a two-column form and an empty quadrant; nothing indicates an alignment system (`02`, `06`) | Fails |

## Restraint and quality floor

| Principle | Observed | Verdict |
| --- | --- | --- |
| "Spend your boldness in one place; let one element be the memorable thing" | The memorable element should be the page. The most colorful object on screen is the toolbar: five saturated swatches plus the accent (`08`). The page has no edge, margin, or shadow, so it reads as background | Fails |
| "Remove one accessory" | The tab strip for one note, the "Notebook Details" block, "Previous/Next page" as disabled menu rows, "Save as template" under an unexplained field | Fails |
| Quality floor: visible keyboard focus | Present (accent ring) | Conforms |
| Quality floor: visually accessible | 9 of 26 text pairs below 4.5:1; editor controls unreachable by keyboard | Fails |
| Quality floor: harmonious palette | Navy chrome against warm-gray sheets and menus | Fails |
| Quality floor: reduced motion | Not measurable here | — |
| Quality floor: responsive to mobile | Not a target (web in Chrome on Linux, iPad) | — |

## Writing

| Principle | Observed | Verdict |
| --- | --- | --- |
| "Name things by what users will understand, not how the system is built" | "Drawing mode" (the curve icon), "Insert space" (↕), "Clippings", "Compare versions", "Follow links", a "Settings name" placeholder under a "Starting Template" label, a "Notebook save Saved" status string | Fails |
| "A CTA says exactly what happens" | "Create Notebook", "Create Note", "Save as Draft", "Add tag" | Conforms |
| "An action keeps the same name through the whole flow" | Button "New Notebook" → sheet "New Notebook" → CTA "Create Notebook"; same for notes | Fails: two verbs for one action |
| "Sentence case" | Library and sheets use Title Case ("Notebook Title", "Cover Style", "Paper Style", "Save as Draft", "Notebook Details"); editor menus use sentence case ("Add bookmark", "Delete page", "Draw with finger") | Fails, and inconsistently |
| "An empty screen is an invitation to act" | "No notebooks. Tap New Notebook to make one." names the action; the action is 400 px away in the top-right corner, not in the empty state | Partial |
| "Errors explain what went wrong and how to fix it" | No error state was reached in the tour | Not measured |
| "Let each written element do exactly one job" | "Save as template" is gray text that is neither a label nor a visible control (`06`); the "Notebook Details" block restates three fields already on screen | Fails |

## Totals

| Verdict | Items |
| --- | --- |
| Fails | 20 |
| Conforms | 7 |
| Partial | 2 |
| Not measured | 3 |

The two audits agree on the cause and differ on the remedy. ui-ux-pro-max says the app breaks platform rules (contrast, targets, focus order, navigation hierarchy). frontend-design says that even with those fixed, nothing in the app was chosen for handwritten mathematics: the typeface, the neutrals, the sheets, the cover, and the empty state are all what the framework produced unprompted, and the one choice the brief did make (navy plus one blue) is spent on every row and link instead of on the page.

# iPad host: deviations from platform frameworks and established patterns (2026-10-09)

Here are the audit's findings, merged across the four agents with duplicates removed. Each item was checked against `docs/ARCHITECTURE.md`. Nearly every one is a deviation the docs don't record. The exceptions are the custom engine and canvas, the scroll-view-plus-Metal structure, MJRefresh, the custom library and tab strip (which `DocumentGroup` and the document browser can't express without changing the shared format), and the split divider (iPadOS has no native equivalent).

Separately, the batch run failed to compile the new engine trace (a C/C++ linkage error). That's fixed in `e520892`, which passes a local syntax check, and the batch is rerunning.

## Storage and documents (highest impact)

| # | Hand-built or deviating | Standard | What the standard prevents |
|---|---|---|---|
| S1 | The file presenter runs on the main queue, and coordinators are created without it | Give the presenter a private queue, and pass it to `NSFileCoordinator(filePresenter:)` | The app being notified of its own writes (each save triggers conflict recounts and library rescans), and a documented deadlock on the `.forDeleting` rollback paths |
| S2 | Saves, the per-stroke recovery checkpoint, library scans, `conflictCount`, cover rendering and PDF import all run on the main thread | Queue-based `coordinate(with:queue:byAccessor:)` behind an actor; `UIDocument` writes in the background | The watchdog kills in your reports, plus per-stroke jank. The batch moves only the cover, open-notebook and clipping reads off the main thread. |
| S3 | A hand-built document lifecycle: 1-second autosave, save status, base snapshots, recovery journal. No per-document presenter, so changes from the web host are never reloaded. | `UIDocument` per notebook. It can keep the folder-of-SVGs format with an incremental `writeContents` that writes only changed files, in place. | Autosave, background saving, document state, reloading on external change, and `savePresentedItemChanges` |
| S4 | Saving on backgrounding runs without `beginBackgroundTask` | A background-task assertion, which `UIDocument` takes for itself | Saves to Dropbox killed or cancelled on suspension |
| S5 | Library listings coordinate full reads | `.immediatelyAvailableMetadataOnly` | Likely forced downloads of the whole tree, and the slow library on Dropbox. Needs a device check. |
| S6 | No handling of undownloaded files | `ubiquitousItemDownloadingStatus` and `startDownloadingUbiquitousItem` | A bare spinner with no progress or cancel |
| S7 | `offMain` blocks Swift's cooperative thread pool | Queue-based coordination with a continuation | Pool starvation when many covers load at once |
| S8 | No state restoration | `@SceneStorage` or `NSUserActivity` | Open tabs and position lost when iOS kills the app |
| S9 | Bookmark, conflict-count and theme-color failures swallowed with `try?` or fallback values | Throw and report | Silent failures, which your no-fallback rule forbids |

## Editor and input

| # | Hand-built or deviating | Standard | What the standard prevents |
|---|---|---|---|
| E1 | The long-press menu reads pasteboard content to decide whether to offer Paste | `hasStrings`/`hasImages` checks, then read only in `paste(_:)` or through `UIPasteControl` | The "Allow Paste?" alert on every long-press |
| E2 | Undo bypasses `UndoManager`; 28 custom key commands; no menu builder | An `undoManager` adapter over the engine's history, the standard edit actions, and `UIMenuBuilder` | System three-finger undo/redo (which currently competes with the custom three-finger tap), shake to undo, the Edit menu, the menu bar and validated enabled states |
| E3 | Editor commands passed as SwiftUI state diffs plus 22 callbacks | A reference controller or model that calls the editor directly | "Modifying state during view update", and lost or reordered commands |
| E4 | Likely stroke-cancelling setup: a SwiftUI `TapGesture` over the canvas, `delaysTouchesEnded` left on for the pencil tap, a drag interaction over the whole canvas, recognizers toggled per stroke | Fixed `allowedTouchTypes`, no delay flags (as Write and SDL do), no SwiftUI gesture over the canvas, drag only on the selection | The lost-strokes class of bug |
| E5 | The render loop runs continuously while idle | Continuous updates only during strokes and animation | Battery drain and heat |
| E6 | A hand-built selection bar duplicates the edit menu | One `UIEditMenuInteraction` anchored to the selection | Positioning, accessibility and keyboard handling for two parallel UIs |
| E7 | The canvas exposes nothing to accessibility; the system "only draw with Pencil" setting is ignored | Accessibility elements per page with `.allowsDirectInteraction`; `prefersPencilOnlyDrawing` | Unusable with VoiceOver; behaves differently from system apps |
| E8 | Page reordering hand-built; page thumbnails rendered on the main thread | A collection view with reordering handlers | No insertion indicator, and jank |

## App structure and UI

| # | Hand-built or deviating | Standard |
|---|---|---|
| A1 | One `ContentView` holds about 60 state properties, 20 sheets and the storage calls | Feature models plus one presentation enum |
| A2 | Navigation is driven by opacity flags and a fixed sidebar | `NavigationSplitView` with `NavigationStack(path:)` |
| A3 | A single error-string slot, which can't show over an open sheet | Error alerts presented by the view that owns them, using `LocalizedError` |
| A4 | Fixed light-only colors, while system parts still switch to dark | Lock the app to light, or add dark variants. Your decision. |
| A5 | Fixed font sizes | Fonts declared `relativeTo:` a text style, and `@ScaledMetric` |
| A6 | Share sheet wrapped in `.sheet`; custom export, folder and PDF pickers | `ShareLink`, `.fileExporter`, `.fileImporter` |
| A7 | VoiceOver announces every autosave | Announce only meaningful changes |
| A8 | My stall watchdog has no stacks, and the input trace costs time on every touch | MetricKit hang diagnostics; the trace for diagnosis only |

## PDF, media and figures

| # | Hand-built or deviating | Standard |
|---|---|---|
| P1 | Image intake ignores EXIF orientation and doesn't downsample, and that logic is duplicated four times | ImageIO thumbnailing with the orientation transform, behind one `Transferable` type. A Photos picker is absent; your call. |
| P2 | The figure editor's message bridge and `file://` loading differ from the recorded decision (`callAsyncJavaScript` plus a scheme handler) | Implement the recorded decision. `file://` may block the editor's module workers, which is a candidate cause of the editor never starting. |
| P3 | TikZ generation runs in a hidden web view that never recovers if its process crashes | JavaScriptCore; the scripts don't use the DOM |
| P4 | PDF import reads files without coordination, swallows errors with `try?`, and renders on the main thread | Coordinated reads off the main thread; `PDFPage.thumbnail(of:for:)` |
| P5 | Copying or dragging a selection out gives other apps raw SVG text | Also offer PNG |
| P6 | Drag-and-drop errors dropped silently; fonts and the font fallback list stored twice | Report the errors; keep one source for fonts |

The docs also conflict on the figure editor: `tikz-drawing-mode.md` and `ARCHITECTURE.md` name different owners.

**Decisions only you can make:**
1. Adopt `UIDocument` per notebook (S3 and S4) instead of patching the hand-built lifecycle. Recommended. It needs your approval and a decision record.
2. Multiple windows instead of the custom split view.
3. Dark mode: lock to light or define dark colors.
4. A Photos picker for inserting images.

**Proposed order, after the current batch ships:**
1. S1, S4, E1 and E4, as targeted fixes.
2. S2, S5 and S7: move the remaining I/O off the main thread with metadata-only listings.
3. S3, E2 and E3 as framework adoptions, once you've decided.
4. The rest.

# iPad host: hand-built save lifecycle instead of UIDocument (2026-10-09)

I didn't claim that, and the reviewing agent didn't either. Your diagnosis is right in substance, though. Looking at the code:

- The save is debounced. scheduleAutosave cancels the previous save task and waits one second (OpenNotesState.swift:98-122).
- The recovery checkpoint is not debounced. It runs synchronously on every stroke commit, before the debounce, via onEditCommitted → scheduleNotebookSave → checkpointRecovery. Each time, it serializes every unsaved file and writes a recovery record on the main thread, inside the pencil-lift handler. That's the per-stroke coordinated write in your capture. It's I/O on the touch path that grows with how many pages you've changed since the last save.

What reference implementations do instead is let the framework own this. On iOS that's UIDocument:

- Change tracking: edits are recorded with updateChangeCount(.done), which is cheap and touches no files.
- Autosave: the system saves periodically and on backgrounding, writing in place.
- Background writes: data is captured on the main thread with contents(forType:), and the file write happens on a background queue.
- Coordination and conflicts: writes are file-coordinated, and conflicts are surfaced through NSFileVersion.
- Crash safety: comes from the autosave and atomic writes, not from a hand-built per-stroke recovery journal.

Our storage layer reimplements all of that by hand in NotebookStorage and OpenNotesState, on the main thread. That's the same class of mistake as the main-thread reads you hit at launch.

There are two ways to fix it:

1. Move document saving onto UIDocument, recommended. Each open notebook becomes a UIDocument subclass whose contents are its dirty files. Edits mark changes, and the system handles autosave, background writes, coordination and conflict versions. The hand-written save, autosave and recovery-checkpoint code is deleted. This changes the storage architecture, so AGENTS.md requires your explicit approval and a written decision before I build it.
2. Patch inside the current design. Fold the checkpoint into the existing one-second debounce and move its serialization and write off the main thread. It's smaller, but it keeps a hand-built save system that the framework already provides.

# Current interface compared with Goodnotes and Noteful

Yes. The useful lesson from Goodnotes and Noteful is how they make the next action clear, keep related controls together, and show the result in context. We should use those principles within Math Notes’ own visual style.

I compared the deployed library, editor, pen popup, and Pages menu with the iPad captures. The clearest gaps are:

| Priority | Current gap | Better direction |
| --- | --- | --- |
| 1 | **Pages opens a long action menu**, then a separate modal overview. This takes the user away from the page. | Use a collapsible left sidebar with Overview, Bookmarks, Outlines, and Layers. Put page actions beside the page they affect. |
| 2 | **“Add page” has no stated position** and sits beside “Insert page before/after.” | Make the add control offer Before, After, and At end. Show the chosen position before insertion. |
| 3 | **The pen popup is tidy but its icon-only tabs need interpretation.** The tool rail shows only one color; saved combinations are hidden inside it. | Give settings clear names, keep a live stroke preview, and make saved tool and color combinations quick to reach. |
| 4 | **The library’s empty state repeats notebook creation**, while creation is a text button at the far right. | Give creation one prominent **+** control with clear notebook and note choices. Use the empty state to explain the first step. |
| 5 | **The editor top bar has weak hierarchy.** The untitled page gets most of the space, while page navigation, add page, and document actions compete in a small right-hand cluster. | Give navigation a stable left edge and distinguish frequent page actions from document settings and sharing. |
| 6 | **Share and export still read as separate technical commands.** | Use one Share flow: choose content and format, then choose a destination such as download or print. |

The [Goodnotes pen popup](<docs/ui-reference/goodnotes/pen-popup.png>) also shows a caution: it is rich, but crowded. The [Noteful layer panel](<docs/ui-reference/noteful/layers.png>) is a stronger reference for grouping and placing controls beside the item they affect. These are findings from the inspected screens and an empty Math Notes document; they do not yet cover every populated state or interaction.

# Interaction and behavior complaints

Observed iPad defects affect tool selection, ink and image editing, figure editing and saving, navigation, visual layout, error reporting, and application stability.
