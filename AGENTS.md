# Project instructions

Read `context.md` before changing product behavior, mathematics, interaction, or visual design.

## Product contract

This repository implements a focused, client-only visualization of the partial derivatives of

\[
f(x,y)=4-\frac{x^2}{4}-\frac{y^2}{6}.
\]

Keep version 1 intentionally small: one fixed surface, one movable domain point, x/y partial-derivative modes, the active vertical slice, its intersection curve, and its tangent. Do not add a function editor, symbolic solver, presets, persistence, networking, accounts, or a server.

Update `context.md` in the same change whenever the audience, function, notation, mathematical model, interaction, visual language, or milestone scope changes.

## Stack and commands

- Use React, strict TypeScript, Vite, direct Three.js APIs, and KaTeX.
- Use pnpm only. Do not introduce another package manager or lockfile.
- Keep `pnpm dev`, `pnpm lint`, `pnpm test`, `pnpm build`, and `pnpm test:e2e` working.
- Avoid `any`, non-null assertions, hidden mutation, and duplicate rendering architectures.

## Architecture

- Keep surface evaluation, analytic partials, domain clamping, slice curves, and tangent geometry in renderer-independent utilities.
- The selected `(x0, y0)` and derivative axis are the only canonical mathematical state. Derive the base point, lifted point, connector, slice, curve, tangent, slope, and labels together.
- Keep Three.js scene objects out of the math layer. Rendering consumes derived data and never owns mathematical truth.
- Keep observer-camera navigation separate from mathematical state. Orbiting, panning, and zooming must never alter `(x0, y0)` or the selected derivative.
- Return explicit invalid states and never send non-finite values or stale geometry to Three.js or the DOM.

## Mathematics

- Use `f_x(x,y) = -x/2` and `f_y(x,y) = -y/3`; do not approximate the displayed slopes numerically.
- In x mode, hold `y = y0`, use the vertical plane parallel to x-z, and give the tangent direction `(1, 0, f_x(x0,y0))`.
- In y mode, hold `x = x0`, use the vertical plane parallel to y-z, and give the tangent direction `(0, 1, f_y(x0,y0))`.
- Keep the base point at `(x0,y0,0)` and the surface point at `(x0,y0,f(x0,y0))`.
- Clamp pointer and keyboard updates to the finite rendered x-y domain.

## Interaction and accessibility

- Clicking or dragging the x-y plane moves the point. The gesture owns its pointer and disables observer controls until release, cancellation, lost capture, blur, or unmount.
- Empty-space drag orbits, right-drag pans, and wheel/pinch zooms.
- Use native radio inputs for the x/y selection, visible keyboard focus, arrow-key point movement, and an accessible live status.
- Preserve usability from 320px through desktop sizes. Provide readable WebGL fallback content and respect reduced motion.

## Visual direction

- Support the compact light/dark theme switcher beside Reset view. Both themes use a solid neutral background with no scenery, gradient, or decorative grid backdrop.
- Keep the axes and x-y plane subdued; use a solid dome, a clearly visible translucent slice plane, a salient white intersection curve, distinct high-contrast markers, and a clearly differentiated tangent.
- Keep only the compact radio group at bottom left and the Reset/theme controls at top right. Avoid numeric readout panels, visible instruction legends, side panels, toolbars, unrelated controls, perpetual animation, and excessive glow.
- Do not communicate meaning through color alone.

## Verification

- Unit-test surface values, both analytic partials, clamping, slice membership, tangent-point membership, and tangent slope.
- Test pointer ownership, cancellation, keyboard movement, radio selection, observer-state isolation, reduced motion, WebGL fallback, and narrow layouts when those behaviors change.
- Before handoff, run lint, unit tests, a production build, and the focused Playwright suite. Check the scene at desktop and phone widths.
