import { describe, expect, it } from 'vitest'
import {
  CURVE_SAMPLES,
  DOMAIN,
  clampPoint,
  deriveDirectionalSlice,
  deriveGeometry,
  partialDerivative,
  surfaceValue,
} from './surface'

describe('surface mathematics', () => {
  it('evaluates the fixed anisotropic dome', () => {
    expect(surfaceValue(0, 0)).toBe(4)
    expect(surfaceValue(2, 3)).toBe(1.5)
  })

  it('evaluates both analytic partial derivatives', () => {
    const point = { x: 2, y: -3 }
    expect(partialDerivative('x', point)).toBe(-1)
    expect(partialDerivative('y', point)).toBe(1)
  })

  it('clamps domain points to the rendered plane', () => {
    expect(clampPoint({ x: -20, y: 8 })).toEqual({ x: DOMAIN.minX, y: DOMAIN.maxY })
  })
})

describe('derived slice geometry', () => {
  it('keeps an intermediate rotating slice on the surface and vertical plane', () => {
    const point = { x: 1.5, y: -1.2 }
    const angle = Math.PI / 4
    const slice = deriveDirectionalSlice(point, angle)
    const normal = { x: Math.sin(angle), y: Math.cos(angle) }

    for (const sample of slice.intersectionCurve) {
      expect(sample.z).toBeCloseTo(surfaceValue(sample.x, sample.y), 10)
      const planeDistance = (sample.x - point.x) * normal.x + (sample.y - point.y) * normal.y
      expect(planeDistance).toBeCloseTo(0, 10)
    }

    const first = slice.intersectionCurve[0]
    const last = slice.intersectionCurve[slice.intersectionCurve.length - 1]
    const firstDistance = Math.hypot(first.x - slice.planeCenter.x, first.y - slice.planeCenter.y)
    const lastDistance = Math.hypot(last.x - slice.planeCenter.x, last.y - slice.planeCenter.y)
    expect(firstDistance).toBeCloseTo(slice.span / 2, 10)
    expect(lastDistance).toBeCloseTo(slice.span / 2, 10)
  })

  it.each(['x', 'y'] as const)('keeps the %s curve on the surface and active slice', (axis) => {
    const point = { x: 1.5, y: -1.2 }
    const geometry = deriveGeometry(point, axis)

    expect(geometry.valid).toBe(true)
    expect(geometry.intersectionCurve).toHaveLength(CURVE_SAMPLES + 1)
    for (const sample of geometry.intersectionCurve) {
      expect(sample.z).toBeCloseTo(surfaceValue(sample.x, sample.y), 10)
      expect(axis === 'x' ? sample.y : sample.x).toBeCloseTo(axis === 'x' ? point.y : point.x, 10)
    }
  })

  it.each(['x', 'y'] as const)('builds the %s tangent through the lifted point with the analytic slope', (axis) => {
    const point = { x: 1.5, y: -1.2 }
    const geometry = deriveGeometry(point, axis)
    const { start, end } = geometry.tangentLine
    const horizontalChange = axis === 'x' ? end.x - start.x : end.y - start.y

    expect((end.z - start.z) / horizontalChange).toBeCloseTo(partialDerivative(axis, point), 10)
    expect((start.z + end.z) / 2).toBeCloseTo(geometry.surfacePoint.z, 10)
  })
})
