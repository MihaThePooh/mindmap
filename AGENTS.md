# Mindmaps

- Source requirements: /workspace/materials/mindmaps. Read the transcript alongside the photograph and video frames.
- First prototype: isolated preview, synthetic welding graph, local persistence only. Never claim account sync exists.
- Mobile first; tap focuses a topic and reveals adjacent relations; long press offers editing without triggering a focus.
- Validate imports before replacing state; handle unavailable/quota-limited storage honestly; never overwrite saved state with defaults on load failure.
- Do not interpret example welding labels as expert technical guidance.
- Publish preview separately unless the user explicitly authorizes push and publication. Current initial import, hub integration and release were explicitly requested on 08.12.2026.

- Current reference is the two Photoshop video sketches sent on 08.12. Depth navigation supersedes flat camera panning: selected child grows into the center; its parent grows even larger into a clipped foreground circle opposite to the clicked child: top child → parent below; right child → parent left; left child → parent right. Derive headings from ancestry on reload too. Keep each topic’s child arrangement stable on return.
- Navigation has two phases: depth travel, then simultaneous reveal of new neighbors. All already-visible branches remain present through travel; moving to a parent neighborhood must not require Back to reveal its other children. Test positions before, during, and after, plus reverse navigation and saved browser data.
- Topics are circles; no standalone plus node. Add via the topic context menu.

- Connections are straight SVG segments in every animation frame. All tree and cross connections stay attached to their retained endpoints through forward/back travel and pan. Verify intermediate frames, not only the final screen.

- Return captions must fit inside the visible canvas, including diagonal/corner parents and 120-character titles. No line clamp on foreground titles. Keep captions clear of the active circle and bottom controls; test actual text rectangles, not just DOM presence.
- Header/menu follow the existing applications: compact bordered burger, title, actionable save status, top sheet with handle-only dismiss and native body scrolling. Local save status must not imply account synchronization.
- No breadcrumb row or on-canvas instructional hint (removed by user request).

- User clarified on09.12: a separate tiny overview is wrong. Keep the entire connected hierarchy in the same scene through ordinary depth navigation and one-finger pan. Pinch scales this scene modestly; never swap renderers or remove ancestor neighborhoods. No application zoom buttons. Drag/wheel pan the virtual field; repeated grid and all topic circles share the same displacement, including the foreground parent. Grid is unbounded and must move during focus travel too.
- Clip every visible straight connection to the radii of both endpoint circles in every animation frame; never draw center-to-center through semi-transparent nodes.
- Corner foreground circles expose approximately half the viewport width; title is printed directly on the circle, closer to the corner, without a separate plaque. If the circle is panned completely offscreen, its caption must leave too.

- Home must animate a pan reset even when the focused topic is already the root. Test this separately from changing depth.
- Freeze each caption's endpoint layout during travel, then interpolate position/scale. Never let animated circle widths reflow the visible title each frame; keep one continuously visible title layer with stable letterforms and word grouping; never fade a retained title through zero. Verify forward/back trajectories and actual intermediate screenshots as well as final geometry.

- Current travel/reveal durations are 468/312 ms (35% shorter). Canvas tools contain only Home; navigation up remains available on the parent circle.

- Caption geometry must use the same renderer in travel, reveal, idle and pan; no clone-to-original hand-off. Panning must move captions with their own circles and preserve node/text colors; the foreground parent and its neighborhood may change depth continuously as they approach the viewport center. Test the final animated frame against idle, not just visibility.
- Keep Home inside the visual viewport with safe-area spacing; test changing visual viewport height separately from layout viewport height.
- PWA scope/id and cache namespace must be separate from the hub. Never delete caches outside mindmap-v*. Verify an already-installed hub worker upgrade while this app is cached and controlled by its own worker. Native install prompting requires a tap; opening inside the hub PWA is not proof this app is installed.

- A short tap on the focused topic reads its note; a short tap must never open the action menu. Existing note data is the notebook text, rendered with textContent, not HTML. Show a reading shortcut when the focused topic has a note.
- Hold without movement opens circular actions. Movement after holding drags a topic; movement before holding pans the field. Suppress the synthetic click following a handled pointer release so it cannot select a newly appeared action. Pointer cancellation restores the pre-drag placement.
- Preserve optional per-map/per-view positions through navigation, reload and JSON round trips. Validate finite bounded coordinates and IDs; use own-property checks for imported identifiers.
- Dialog bounds and Save follow visualViewport while the keyboard is open. Re-layout the field when the visual viewport restores; test note and rename workflows through keyboard shrink/restore, not just modal appearance.

- User explicitly authorized pushing and deploying all pending work including these editor/reset fixes on 08.12.2026. Do not ask for publication approval again for this release.
- Clear edits the notebook draft; Save commits it. Keep Save right-aligned, textarea auto-sized with a capped scroll area, and backdrop dismissal free of implicit saves. Reset Placement affects only the selected topic in the current view. Test initial layout with the note shortcut on short viewports.

- Derive entry headings from saved relative placements (including a moved parent), falling back to automatic slots only when no override exists. Rotate cached automatic child angles when a heading changes; preserve manual placements. Test drag → enter → return → reload in all four quadrants, including revisiting an already cached child view.

- A manifest under an installed Hub scope cannot prove separate installation. The app lives on the bare-domain origin, outside the installed Hub origin. Test the authenticated cross-origin local-data handoff and preserve conflicting preview maps; leave the Hub source untouched. Never claim headless browser checks prove native Android installation.

- On pan towards the foreground parent, shrink it continuously to a normal readable circle; its other branches/edges remain present and directly clickable without a Back action. Reproduce root→Technology→pan to Welding→tap Process, and deep navigation back to root siblings. DOM presence alone is insufficient: inspect panned screenshots and edge geometry.

## Readable tree15 (09.12 user correction)

- The user rejected14: revealing every branch and changing parent/branch geometry during pan made the map unreadable. Supersede the old full-map/giant-foreground requirements above.
- Show root and its immediate topics first. Expand only focus and its ancestors. Closed sibling branches remain collapsed; retain each opened ancestor and its immediate siblings. Home returns to the compact root view.
- Automatic layout allocates disjoint subtree columns in level rows. No overlapping default circles or crossing default tree edges; inspect actual mobile screenshots at root/Tech/MMA/Electrodes.
- Pan is an exact rigid translation; pinch is uniform scaling of the same scene. Neither gesture may recompute the layout, resize one circle independently or expose closed branches.
- Use optional validated treePositions for new manual placements, retaining legacy positions verbatim. Dragging a node moves its visible descendants together. Reset is reversible within the current view; notes/import/export and old saves must remain compatible.

## Persistent directional branches16 (09.12 video12pgEcXS...)

- User approves15 rigid camera and controlled expansion, but explicitly wants opened branches to stay open when another branch is selected. Persist validated expanded IDs; Home changes camera/focus without collapsing. Collapse only via the explicit drawer action.
- Root topics surround the root in cardinal directions. Each root branch opens outward into its own sector, preserving earlier sectors world geometry when another opens. A root branch moved manually opens according to its actual direction. Default hierarchy edges must not cross, circles must not overlap.
- Preserve15 pan/zoom/notes/drag behavior. Native Android loading splash is distinct from the launcher icon: manifest now supplies one large any raster, with the approved maskable launcher asset retained. Do not claim the actual installed Android splash is verified from headless tests or hide it behind a fake web loading screen.

## Toggle/Home/forms17 (09.12 video1830)

- User now explicitly wants Home to return to the root and collapse all opened descendants (root + first-level topics remain). This supersedes16 Home-keeps-expanded.
- Short node tap toggles its descendants; a repeat tap never opens the notebook. Preserve unrelated expanded branches. Notebook opens from Hold→Конспект (and the existing explicit read shortcut). Context note action reads first, with Edit available.
- Label the context dismissal «Скрыть меню», hierarchy move «Перенести ветвь». Do not confuse hierarchy reparenting with free placement.
- Form control focus uses a single continuous rounded border, no external outline or nested shadow clipped by #fields. Test focused input, textarea and select with keyboard viewport.
- Free positions are global validated placements, not chosen per focused view. Retain legacy positions/treePositions verbatim; resolve old treePositions deterministically. Compare relative node-to-parent world vectors through selection/reload, not absolute screen coordinates after camera recentering.

## Branch drag/colors18 (09.12 video1923)

- Remove cross-link and hierarchy transfer forms from the UI; retain legacy links in exported data. Hold-drag tears a branch away past its parent-distance threshold; dropping away makes it standalone. Hover another topic previews attachment; releasing reparents the entire branch. Reject own descendants and main-root reparenting; cancellation restores placement. Validate detached roots and anchors on import.
- Arriving children animate from their moving parent's current frame, never its future centered location. Inspect intermediate parent-child distances. Context actions close back into their source circle with reverse animation, including outside dismissal.
- Topic colors support one topic or the whole map including the root; preserve notebooks and ensure contrasting text. Put the version as the last drawer item, using Filword's muted 12px footer spacing.

## Editor19 (09.12 video1951)

- Main root always remains expanded: label it «Главная тема», never «Свернуть». Remove the radial dismiss action; outside tap keeps its reverse dismissal animation. Add is «Новая тема» in the menu and «Добавить тему» on the form.
- Hold opens the menu at520ms. Intentional drag requires at least180ms after it appears and more than22px movement; small finger movement on release must leave the menu and placement intact. Test both jitter and deliberate movement.
- Color UI order: heading, scope selector, square saturation/value field plus vertical rainbow hue slider, reset, Save. No native OS color popup or palette presets. Test touch movements with realistic frame intervals (instantaneous CDP start/move/end can suppress the following click in Chromium). Preserve native Save behavior.
- Drawer exposes per-map Delete with confirmation. Cancel preserves all maps. Confirm preserves unrelated maps; deleting the last map creates one empty map, never reloads sample data. Persist a validated candidate before replacing in-memory data.

## Drawer/color preview20 (09.12 video2009)

- Drawer: remove close cross, duplicate Collapse All, installed/install row and browser-storage footer. Home remains the collapse action. Keep export/import and the version footer. Retain the actual Hub ?install=1 install flow; install.js must tolerate no menu item.
- «Твои карты:» toggles an indented map list plus Create, initially open. Rename/Delete use the same SVG pencil/bin as Tasks, with accessible names and mobile hit areas. Keep confirmation and transactional deletion behavior.
- Between scope and HSV picker show «Выбранный цвет» and a rounded preview field matching scope width. Its fill tracks hue, SV touch/keyboard and reset immediately, before Save; choosing a draft color must not mutate saved map data.

## Inline notebooks21 (09.12 video2026)

- Notebook replaces the former reading modal/top preview. Hold→Конспект or the small document badge on a circle's edge toggles a connected rounded canvas card. Its opening/closing scales from the badge. Multiple topic cards may be open.
- Keep existing node.note text untouched on startup. Optional validated noteCards stores side, dimensions, offset and open state. Default chooses nearby free viewport area, preferring clear left/right space with top edges aligned. A resize grip changes dimensions; preserve them through pan, zoom, reload and JSON.
- Cards and their short connection lines share every scene frame, pan and uniform zoom with their owner. Hide cards/badges with collapsed branches. Do not rebuild active textareas during scene renders. Text editing/scrolling/resizing must never trigger topic dragging or canvas panning.
- Auto-save edits, flush on blur/collapse/export/pagehide, retain draft in memory if storage fails. Preserve explicit Save/Clear. Keyboard viewport temporarily fits the focused card and keeps Save visible without overwriting stored dimensions. Test legacy note→inline toggle→edit→resize→pan/zoom→keyboard→reload→branch collapse.

## Notebook controls/layers22 (09.12 video2046)

- Remove the duplicate collapse button inside each note. The circle-edge document badge remains the toggle. Header tools are Move (hold350ms then drag), Delete (explicit Yes/No dialog), Resize. Move changes validated dx/dy card offsets, never topic placements/parent; preserve circle link through movement, pan, zoom and reload. Cancel restores offsets.
- Delete removes only node.note and its noteCards entry; preserve the topic and hierarchy. Cancel must preserve content; on storage failure restore data and show an error in the confirmation dialog.
- Opening or activating a card raises its complete unit (card, badge, connection) above older units. Persist validated order; opening order must not depend on map.nodes/DOM creation order. Test root→Docs→root, the overlap with Docs badge, activation of visible cards and reload.

## Notebook title/resize23 (09.12 attached video2124)

- Move icon must show four distinct arrowheads with gaps, not a joined diamond. Resize icon points bottom-left/top-right.
- Toolbar is its own top row, with the full-width title in the following block. Let multiline titles grow; derive a minimum rendered card height so title, editable area and footer fit even at minimum stored dimensions. Cache measurements by width/title, not every animation frame.
- Pointer and keyboard resize pull the left/bottom corner: left/down grows, right/up shrinks; preserve right/top edges for every side of the owner circle. Resize starts from actual rendered dimensions and Cancel restores the original stored dimensions/offsets. Topic geometry remains fixed.

## Notebook border/zones24 (09.12 attached video2142)

- Diagonal connections must hit the visible rounded contour, not an invisible bounding-box corner. Project the closest point onto the radius16 rounded rectangle and verify SVG endpoint against CSS border at different zoom levels.
- Compact toolbar/footer insets. Full-width border-colored separators below the top tools and above Clear/Save divide controls from content. Keep title below the toolbar; text retains its own padding. Update rendered minimum-height overhead when removing the old outer padding/gaps.

## Notebook color25 (09.12 voice)

- A topic's custom color also colors its notebook frame, both control dividers, circle-edge badge border and connector. Update already open/closed cards immediately on individual/all-topic color changes. Reset removes the custom color and restores the existing neutral border. Do not recolor the note text/paper or unrelated graph edges. Test existing colored saves, changing one/all colors, reload and reset.

## Neutral notebook borders26 (user reversal)

- User rejected25 colored notebook borders. Restore neutral frame/separators #aec5b6 and original connector/badge outline #8da99c regardless of topic color. Keep all earlier geometry, zone separators, compact insets and topic colors.

## Home/oversized notebook gestures27 (attached video2309)

- Home is the canvas escape hatch: keep it above notebook/card/badge/line stacking contexts and radial actions (tools z15, notebooks z6, header z20). Home cancels pending gestures, flushes text, dismisses context, closes every noteCard, collapses all branches to root+first-level, resets camera/zoom and persists closure.
- Two-finger pan/pinch must work over textareas/buttons/cards, even if a huge card covers every canvas pixel. Capture both pointers on the canvas; cancel pending card move/resize and node drags. Prevent native multi-touch gestures while preserving native one-finger text scrolling. Touch-event fallback takes over after native textarea scrolling cancels PointerEvents. Ctrl-wheel also zooms over cards.
- Minimum map zoom is now0.15 (max1.5) so a1600px note can fit mobile screens; captions are absolute, so circle padding must not impose a24px minimum size. Focus alone must not shrink a huge card: temporary fitting applies only when the keyboard reduces the visual viewport.
- Reproduce zoom-in covering the viewport→multi-step zoom-out over the editor→actual Home tap→reload. Check hit-testing, uniform card/node scale, browser visualViewport.scale unchanged, pending text saved and every card.closed. Also test one-finger native text scroll followed by adding a second finger.

- While Home resets camera zoom, closing cards must retain their last rendered scale/dimensions until the collapse finishes; otherwise a240px overview card flashes at1600px. Sample intermediate visible card bounds, not only final closed state. Keyboard/programmatic Home activation (detail0) must not be blocked by the synthetic touch-click guard.

## Account storage/export28 (10.12 explicit request)

- Supersede prototype-only local storage: use authenticated server snapshots and a persistent local outbox. Preserve all old maps/notes/geometry on first upload and installed27→28 upgrade. Never upload an old account's data to a newly authenticated account.
- CAS revisions prevent silent lost updates. Retain both concurrently edited maps with a clearly named copy; do not resurrect unchanged deleted maps. Flush drafts before merging, and defer canvas replacement while editing or gesturing. Auth/network/local-write failures must never say saved on server.
- API responses are no-store and excluded from SW caches. Only ID can supply account identity; validate map structure, Origin, size, account and revision server-side. Preview has its own synthetic process/database/browser keys; never feed production browser storage into its public API.
- Keep exact JSON backup/import. Markdown ZIP has a safe unique UTF-8 file per map with hierarchy, all notes and extra links. Verify with a real ZIP reader.
- Deploy server from this repo, and keep MihaThePooh/server recipe aware of new public modules and the service hook. Before production take and verify an extracted rollback; enable verified daily online SQLite backups.

## Map tools29 (10.12 voice request)

- Replace the bottom-left Home button with the same square three-dot trigger, 8px from safe-area edges. One tap reveals three labeled SVG actions upwards: Home, reset every topic color, reset all moved topic positions of the current map. Escape/outside tap dismisses; keyboard focus returns to the trigger. Keep the whole unit above huge notebooks and inside the visual viewport, scrolling actions when the keyboard leaves little height.
- Color reset removes all optional node.color values, including collapsed topics. Placement reset removes placements/positions/treePositions across every view; preserve hierarchy, detached tree origins, note text/card layout, other maps, and account syncing. Save a validated candidate before replacing active data. Home still closes every notebook and branch and resets the camera.
- The user approved the combined29 preview and explicitly requested push/deploy on10.12; publish both map tools and color clipboard together. Test three viewport widths, real default node geometry, cloud/reload, huge-note hit-testing, keyboard and short visual viewport.

- The approved29 release includes with a92px selected-color swatch (formerly46px), followed by Copy Color/Paste Color buttons. Copy the exact selected HEX into the system clipboard on explicit click; read only on explicit Paste, validate HEX/RGB and update the draft picker/preview, applying to the node only on Save. Reject arbitrary clipboard content without changing the draft. If clipboard access is denied, keep an in-app copied color for subsequent nodes and explain the fallback. Never upload/log raw clipboard text. Test copy→Save→another node→paste→Save→reload, native clipboard permissions and denied access.

## Notebook formatting30 (10.12 approved release)

- Replace the inline textarea with a safe contenteditable editor. Keep node.note plain and byte-compatible when untouched; optional validated noteBold contains sorted non-overlapping UTF-16 [start,end] ranges. Create strong/text nodes, never render stored HTML. Markdown export turns the ranges into bold markers. Validate the same optional field on the server; no database schema change.
- Put the bold Cyrillic «Ж» at the left of the existing top tool row; other controls stay right. Native word selection→B must format the selection and collapse it. Preserve selection on toolbar pointerdown, drafts/autosave/explicitSave and editor focus during camera frames. Remove selection listeners when records are destroyed.
- Typing dash+space at the line start produces tab+dash+space; Enter continues the list, Backspace removes the prefix one character at a time. Preserve native one-finger scrolling and canvas pinch over the editor; intercept mobile beforeinput Enter, preserve IME composition, and provide undo/redo for custom formatting/list operations.
- Do not interpret existing literal asterisks/HTML as formatting. Pasted/dropped HTML stays plain text. Test native double-click selection, bold/reload, lists/backspace, undo/redo, plain paste/XSS, mobile beforeinput, scroll→pinch, huge-editor Home and keyboard viewport. The user approved30 and explicitly requested push/deploy, with Cyrillic «Ж» replacing B; release30 must deploy the new module before scene/HTML and update only the mindmap backend for validation.

## Android keyboard31 regression (10.12 video1422)

- Confirmed30 bug: body height followed visualViewport.height but ignored offsetTop, leaving an unpainted strip and a scrolled-away header after caret reveal. The old notebook-fit logic also kept camera shifts after hiding the keyboard. A height-only test missed both.
- Fix the entire shell to visualViewport.offsetTop and height; lock document overflow. Keep the header, grid and three-dot tools on the same visible viewport. Track keyboard state against the normal viewport height, including resize-content mode where innerHeight also shrinks. Keep the active notebook fitted until the keyboard actually closes, even after toolbar focus.
- Keyboard fitting is temporary: remove only its own pan contribution on close/recenter, preserve user pan/zoom and stored card dimensions/positions. Freeze world layout height during keyboard sessions; use frame-coalesced resize AND viewport-scroll events, not competing delayed fit handlers. Clear temporary shifts before resetting camera or switching maps.
- Regression: open lower notebook→focus/type→multi-step keyboard shrink plus viewport pan→hide→reopen→tap three dots→hide→Home, checking header/grid/card/Save/tools during transitions and restoring exact camera/card bounds. Cover visual-only and layout resizing, installed30→31 with its cache and offline data. The old baseline must reproduce the gap; plain clean-profile focus or one fake resize is insufficient.

- User approved the keyboard behavior on their phone and requested fully automatic notebook saving in the same pending31 release. Remove notebook Save and success/typing labels; retain only global sync status (errors stay visible there). Commit locally after debounce, push while the editor is focused without merging remote DOM, and flush+sync immediately on a tap outside the card. Remote conflicts wait for a safe blur and preserve both versions. Keep account binding and old-account migration checks. Move the document badge to a nearby circle edge when it would cover the notebook toolbar; preserve the connector endpoint and keep resize reachable.

- The user approved the combined keyboard/autosave31 preview with «Ок» and authorized publication. Publish both changes together; backend/API/schema are unchanged, so do not restart the backend for this release.

## Attachments32 (10.12 request; approved release)

- Any topic can have file IDs in optional node.files; preserve them through JSON, conflict map copies and hierarchy changes. File bytes and authoritative metadata belong to the authenticated account, in the same SQLite for centralized backups. Never put bytes in browser storage/SW or public static directories.
- Uploads require same-origin writes and expected account matching ID; every metadata/download request checks ID. Use server type/signature/package limits, UUID keys, download-only octet-stream/CSP sandbox/nosniff/no-store. Never claim these checks are antivirus. Limits100MiB/file1000MiB/account2000files100references/node, two concurrent uploads.
- Paperclip is a separate circle-edge shortcut, away from notebooks/badges; explicitly set pointer-events:auto because #notebooks disables events by inheritance. Test actual elementFromPoint/tap at320/390/900 with an open notebook, not just badge presence.
- Unlink removes only the node reference; preserve bytes for other node/map/history references. No orphan GC yet; retained bytes count toward quota. JSON/Markdown are not portable file bundles. Say so in the file UI and docs.
- Preview32 must remain synthetic and separate on8112. Release requires explicit approval, verified backup, schema2-compatible backup.py,101MiB API proxy, new client module and own backend restart; preserve all production DB writes. Do not restart the old preview28 process or expose real account storage in preview.

- User approved32 preview on10.12 and explicitly requested push/deploy after replacing paperclip with a flat conventional wire outline and raising limits to100MiB/file1000MiB/account. Do not request approval again for this release. Large transfers need900s client/server/proxy timeouts.

## Attachment visibility/layers33 (11.12 approved release)

- Show a circle-edge paperclip only when node.files has at least one entry, including on the focused topic. Hold→Files is the way to add the first file, alongside Hold→Notebook. Opening/closing the empty panel or rejected upload must not create a badge. Removing the last reference hides the badge immediately and after reload, without affecting another topic sharing the same file. Backend and100/1000MiB limits unchanged. Test actual touch hold→Files→native file chooser→upload→reload→last unlink at320/390/900.

- User explicitly requested fixing button layers and push/deploy33. Reproduced old global paperclipz2147483640 above foreign card, and below own card when persisted order1e9 clamps CSS. Use bounded notebookLayers for complete unit(line/card/note/files); update all unit layers on card activation. Preserve saved order/data. Test actual hit maps before/after, own versus foreign cards, large orders, Home and toolbar, native file workflow, installed32→33. Releasefrontonly; no backend restart.

## Topic actions34 (15.12 video)

- Hold a topic near the edge. Pan the whole scene first, keeping the menu hidden until the last frame. Check that the menu and topic centers agree and every action is reachable above the bottom tools. The old menu-only clamp displaced the ring by 57px at x=55.
- Add shows the title and an empty accessible input without a relationship label or example. Verify the new child retains its parent after reload.

## Current map search35
- Search literal text in titles and notes of the selected map, including closed branches. Travel through the root and ancestors, then reveal, scroll and pulse the exact occurrence. Keep saved expansion, camera, note geometry and formatting untouched.
- Check multiple hits across bold runs and lines, symbols, duplicate text on another map, rapid navigation/cancel, keyboard and cached offline upgrades.

## Keep search results36 (16.12 video)
- Supersede the prior return on dismissal. On closing a completed result, keep its topic, expanded path, readable editable note and location. Home returns to the root. Preserve custom notebook sizes and the text. Do not commit partial travel.
- Compare actual element bounds with keyboard open and closed. The global input bottom margin previously raised the field 6px. Both clear and close use the same SVG.

## Stable branch layout38 (18.12 video)
- Reproduce manual sibling rearrangement at reduced zoom, toggle an adjacent multi-child topic twice, then reload. Compare centers relative to each other during and after transitions. Camera travel is allowed. Version37 incorrectly used visible leaf counts for manual placement origins.
