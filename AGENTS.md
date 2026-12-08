# Mindmaps

- Source requirements: /workspace/materials/mindmaps. Read the transcript alongside the photograph and video frames.
- First prototype: isolated preview, synthetic welding graph, local persistence only. Never claim account sync exists.
- Mobile first; tap focuses a topic and reveals adjacent relations; long press offers editing without triggering a focus.
- Validate imports before replacing state; handle unavailable/quota-limited storage honestly; never overwrite saved state with defaults on load failure.
- Do not interpret example welding labels as expert technical guidance.
- Publish preview separately unless the user explicitly authorizes push and publication. Current initial import, hub integration and release were explicitly requested on 08.12.2026.

- Current reference is the two Photoshop video sketches sent on 08.12. Depth navigation supersedes flat camera panning: selected child grows into the center; its parent grows even larger into a clipped foreground circle opposite to the clicked child: top child → parent below; right child → parent left; left child → parent right. Derive headings from ancestry on reload too. Keep each topic’s child arrangement stable on return.
- Navigation has two phases: depth travel, then simultaneous reveal of new neighbors. Forward children emerge from the centered topic; on return siblings gather from outside the viewport. Test positions before, during, and after, plus reverse navigation and saved browser data.
- Topics are circles; no standalone plus node. Add via the topic context menu.

- Connections are straight SVG segments in every animation frame. On return, outgoing descendants collapse into their own moving topic; returning siblings still gather from outside. Verify their relative distance decreases, rather than only checking the final screen.

- Return captions must fit inside the visible canvas, including diagonal/corner parents and 120-character titles. No line clamp on foreground titles. Keep captions clear of the active circle and bottom controls; test actual text rectangles, not just DOM presence.
- Header/menu follow the existing applications: compact bordered burger, title, actionable save status, top sheet with handle-only dismiss and native body scrolling. Local save status must not imply account synchronization.
- No breadcrumb row or on-canvas instructional hint (removed by user request).

- Pinch zoom opens a complete-map overview (explicit user request, 08.12). Keep all ancestors and branches present. No application zoom buttons. Drag/wheel pan the virtual field; repeated grid and all topic circles share the same displacement, including the foreground parent. Grid is unbounded and must move during focus travel too.
- Clip every visible straight connection to the radii of both endpoint circles in every animation frame; never draw center-to-center through semi-transparent nodes.
- Corner foreground circles expose approximately half the viewport width; title is printed directly on the circle, closer to the corner, without a separate plaque. If the circle is panned completely offscreen, its caption must leave too.

- Home must animate a pan reset even when the focused topic is already the root. Test this separately from changing depth.
- Freeze each caption's endpoint layout during travel, then interpolate position/scale. Never let animated circle widths reflow the visible title each frame; keep one continuously visible title layer with stable letterforms and word grouping; never fade a retained title through zero. Verify forward/back trajectories and actual intermediate screenshots as well as final geometry.

- Current travel/reveal durations are 468/312 ms (35% shorter). Canvas tools contain only Home; navigation up remains available on the parent circle.

- Caption geometry must use the same renderer in travel, reveal, idle and pan; no clone-to-original hand-off. Panning must translate every caption by exactly the field delta and preserve node/text colors. Test the final animated frame against idle, not just visibility.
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
