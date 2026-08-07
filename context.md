# Interactive Partial Derivative Visualization

## Purpose

This student-facing demo builds geometric intuition for partial derivatives. It connects a selected domain point `(x0,y0)` to its lifted point on a two-variable surface, the vertical curve produced by holding one variable constant, and the tangent slope at that point.

The supplied textbook diagram is the conceptual reference. The result is a polished, directly manipulable 3D construction on a solid neutral background with coordinated light and dark themes, not a pixel-for-pixel reproduction.

## First experience

Version 1 uses the fixed anisotropic elliptic paraboloid

\[
f(x,y)=4-\frac{x^2}{4}-\frac{y^2}{6}.
\]

The initial scene presents an off-axis point with the x partial selected so the starting slope is nonzero. It contains neutral coordinate axes, a finite x-y plane, the translucent surface, a base marker at `(x0,y0,0)`, a lifted marker at `(x0,y0,f(x0,y0))`, and a vertical connector between them.

The selected derivative adds a clearly visible translucent vertical slice, the complete in-domain surface-slice intersection curve, and a distinct tangent through the lifted marker. The slice plane is centered on the bounded intersection with equal margins beyond both curve endpoints. A compact native radio group sits at bottom left without additional readouts or instructions. Reset and light/dark theme controls sit together at top right. Theme changes fade between their coordinated palettes with a short ease-in/ease-out transition; reduced-motion mode switches immediately.

## Mathematical behavior

The analytic partial derivatives are

\[
f_x(x,y)=-\frac{x}{2},\qquad f_y(x,y)=-\frac{y}{3}.
\]

In x mode, the visualization holds `y = y0`. The active plane is parallel to x-z, the curve is

\[
z=f(x,y_0)=4-\frac{x^2}{4}-\frac{y_0^2}{6},
\]

and the tangent direction is `(1,0,f_x(x0,y0))`.

In y mode, the visualization holds `x = x0`. The active plane is parallel to y-z, the curve is

\[
z=f(x_0,y)=4-\frac{x_0^2}{4}-\frac{y^2}{6},
\]

and the tangent direction is `(0,1,f_y(x0,y0))`.

The complete intersection curve and local tangent are different objects and remain visually distinguishable. Switching modes changes the slice, curve, tangent, slope, and formula without moving the selected point or observer camera. The slice plane rotates about the selected point between its x and y configurations with a short ease-in/ease-out transition. The true surface-plane intersection and its tangent are recomputed throughout the rotation so they animate with the plane; reduced-motion mode switches immediately.

## State and invariants

Only the domain point and selected derivative axis are canonical mathematical state:

```ts
type DemoState = {
  point: { x: number; y: number };
  derivativeAxis: "x" | "y";
};
```

All scene geometry and readouts are derived together from that state. For every valid state:

- The lifted point evaluates the fixed function at the selected domain point.
- The base and lifted markers are vertically aligned.
- Every intersection-curve sample lies in both the surface and selected slice plane.
- The tangent passes through the lifted point and has the selected analytic partial as its slope.
- When the selected surface point is occluded by the solid dome from the observer's view, both the lifted marker and its tangent are hidden; they reappear together when the point becomes visible.
- Orbit, pan, and zoom change presentation only.

Point movement is clamped to the finite rendered domain. Invalid or non-finite construction hides affected geometry and produces accessible status instead of leaving stale values visible.

## Interaction

- Click or drag the x-y plane to place and move `(x0,y0)` continuously.
- A point drag captures its pointer and temporarily disables observer navigation.
- Drag empty scene space to orbit, right-drag to pan, and wheel or pinch to zoom.
- Choose `partial f / partial x` or `partial f / partial y` through the bottom-left native radio group.
- Focus the point movement control and use arrow keys to change x and y; hold Shift for larger steps.
- Announce the current domain point, lifted point, selected derivative, and slope to assistive technology.

## Visual direction

Use a full-screen solid neutral background in both dark and light modes. Keep the coordinate plane and axes quiet but legible in each theme, render the elliptic dome as a softly lit solid surface, and make the active slice plane clearly visible. The intersection curve is a salient white continuous outline drawn over the surface; the tangent has a separate warm treatment; the base and lifted markers are high contrast and distinct by size and position.

Render notation with KaTeX. Keep chrome restrained, controls touch-friendly, keyboard focus visible, and the layout usable down to 320px without horizontal scrolling or clipped math.

## Acceptance criteria

- Dragging the plane updates both markers, connector, slice, curve, tangent, slope, and formula in the same interaction cycle.
- X mode shows `y=y0` with slope `-x0/2`; y mode shows `x=x0` with slope `-y0/3`.
- Navigation never modifies mathematical state, and point dragging never accidentally navigates the observer.
- Pointer, touch, keyboard, boundary, cancellation, reduced-motion, and WebGL-fallback behavior remain understandable.
- Both derivative modes and both color themes are clear at desktop and phone widths on a solid background.
- Lint, tests, production build, and the focused Playwright suite pass.

## Deferred from version 1

Do not add editable functions, function presets, symbolic differentiation, arbitrary directional derivatives, gradient vectors, tangent planes, multiple points, saved state, sharing, accounts, networking, servers, themes, or guided lessons.
