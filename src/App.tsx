import { useLayoutEffect, useMemo, useState } from 'react'
import { DerivativeScene } from './components/DerivativeScene'
import { MathExpression } from './components/MathExpression'
import { clampPoint, deriveGeometry, formatNumber, INITIAL_POINT } from './math/surface'
import type { ColorTheme, DerivativeAxis, DomainPoint } from './types'

export function App() {
  const [point, setPoint] = useState<DomainPoint>(INITIAL_POINT)
  const [axis, setAxis] = useState<DerivativeAxis>('x')
  const [theme, setTheme] = useState<ColorTheme>('dark')
  const [resetVersion, setResetVersion] = useState(0)
  const geometry = useMemo(() => deriveGeometry(point, axis), [point, axis])

  useLayoutEffect(() => {
    document.documentElement.dataset.theme = theme
    return () => {
      delete document.documentElement.dataset.theme
    }
  }, [theme])

  function handlePointChange(nextPoint: DomainPoint) {
    setPoint(clampPoint(nextPoint))
  }

  const x = formatNumber(point.x)
  const y = formatNumber(point.y)
  const z = formatNumber(geometry.surfacePoint.z)
  const slope = formatNumber(geometry.slope)
  return (
    <main className="lab-shell" data-theme={theme}>
      <header className="lab-header">
        <div>
          <p className="eyebrow">Multivariable calculus</p>
          <h1>Partial derivatives</h1>
          <p className="subtitle">Hold one variable constant. Follow the curve. Read the slope.</p>
        </div>
        <div className="header-actions">
          <button className="reset-button" type="button" onClick={() => setResetVersion((value) => value + 1)}>
            Reset view
          </button>
          <button
            className="theme-button"
            type="button"
            aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
            title={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
            onClick={() => setTheme((value) => value === 'dark' ? 'light' : 'dark')}
          >
            <span aria-hidden="true">{theme === 'dark' ? '☀' : '☾'}</span>
          </button>
        </div>
      </header>

      <section className="scene-stage" aria-label="Partial derivative visualization">
        <DerivativeScene
          point={point}
          axis={axis}
          theme={theme}
          resetVersion={resetVersion}
          onPointChange={handlePointChange}
        />
      </section>

      <aside className="control-dock" aria-label="Derivative controls">
        <fieldset className="axis-selector">
          <legend>Direction</legend>
          <label className={axis === 'x' ? 'axis-option is-selected' : 'axis-option'}>
            <input
              type="radio"
              name="derivative-axis"
              value="x"
              aria-label="Partial derivative with respect to x"
              checked={axis === 'x'}
              onChange={() => setAxis('x')}
            />
            <MathExpression expression={'\\partial f / \\partial x'} />
          </label>
          <label className={axis === 'y' ? 'axis-option is-selected' : 'axis-option'}>
            <input
              type="radio"
              name="derivative-axis"
              value="y"
              aria-label="Partial derivative with respect to y"
              checked={axis === 'y'}
              onChange={() => setAxis('y')}
            />
            <MathExpression expression={'\\partial f / \\partial y'} />
          </label>
        </fieldset>

      </aside>

      <p className="sr-only" role="status" aria-live="polite">
        Selected domain point ({x}, {y}). Surface point ({x}, {y}, {z}).
        {axis === 'x' ? 'Partial derivative with respect to x' : 'Partial derivative with respect to y'} is {slope}.
      </p>
    </main>
  )
}
