import type { DerivedGeometry, DerivativeAxis, DomainPoint, Vector3Data } from '../types'

export const DOMAIN = Object.freeze({ minX: -3.3, maxX: 3.3, minY: -3.3, maxY: 3.3 })
export const PLANE_HALF_SIZE = 4.6
export const INITIAL_POINT: DomainPoint = Object.freeze({ x: 1.7, y: -1.4 })
export const CURVE_SAMPLES = 96
const TANGENT_HALF_LENGTH = 1.65

export function surfaceValue(x: number, y: number): number {
  return 4 - (x * x) / 4 - (y * y) / 6
}

export function partialDerivative(axis: DerivativeAxis, point: DomainPoint): number {
  return axis === 'x' ? -point.x / 2 : -point.y / 3
}

export interface DirectionalSlice {
  readonly intersectionCurve: readonly Vector3Data[]
  readonly planeCenter: DomainPoint
  readonly span: number
  readonly tangentLine: {
    readonly start: Vector3Data
    readonly end: Vector3Data
  }
}

export function deriveDirectionalSlice(point: DomainPoint, angle: number): DirectionalSlice {
  const bounded = clampPoint(point)
  const direction = { x: Math.cos(angle), y: -Math.sin(angle) }
  let minimumParameter = Number.NEGATIVE_INFINITY
  let maximumParameter = Number.POSITIVE_INFINITY

  const constraints = [
    { center: bounded.x, direction: direction.x, minimum: DOMAIN.minX, maximum: DOMAIN.maxX },
    { center: bounded.y, direction: direction.y, minimum: DOMAIN.minY, maximum: DOMAIN.maxY },
  ]

  for (const constraint of constraints) {
    if (Math.abs(constraint.direction) < 1e-10) continue
    const first = (constraint.minimum - constraint.center) / constraint.direction
    const second = (constraint.maximum - constraint.center) / constraint.direction
    minimumParameter = Math.max(minimumParameter, Math.min(first, second))
    maximumParameter = Math.min(maximumParameter, Math.max(first, second))
  }

  const intersectionCurve = Array.from({ length: CURVE_SAMPLES + 1 }, (_, index) => {
    const amount = index / CURVE_SAMPLES
    const parameter = minimumParameter + amount * (maximumParameter - minimumParameter)
    const x = bounded.x + parameter * direction.x
    const y = bounded.y + parameter * direction.y
    return { x, y, z: surfaceValue(x, y) }
  })

  const z = surfaceValue(bounded.x, bounded.y)
  const midpointParameter = (minimumParameter + maximumParameter) / 2
  const directionalSlope = (-bounded.x / 2) * direction.x + (-bounded.y / 3) * direction.y
  const tangentOffset = {
    x: TANGENT_HALF_LENGTH * direction.x,
    y: TANGENT_HALF_LENGTH * direction.y,
    z: TANGENT_HALF_LENGTH * directionalSlope,
  }

  return {
    intersectionCurve,
    planeCenter: {
      x: bounded.x + midpointParameter * direction.x,
      y: bounded.y + midpointParameter * direction.y,
    },
    span: maximumParameter - minimumParameter,
    tangentLine: {
      start: { x: bounded.x - tangentOffset.x, y: bounded.y - tangentOffset.y, z: z - tangentOffset.z },
      end: { x: bounded.x + tangentOffset.x, y: bounded.y + tangentOffset.y, z: z + tangentOffset.z },
    },
  }
}

export function clampPoint(point: DomainPoint): DomainPoint {
  return {
    x: Math.min(DOMAIN.maxX, Math.max(DOMAIN.minX, point.x)),
    y: Math.min(DOMAIN.maxY, Math.max(DOMAIN.minY, point.y)),
  }
}

function finiteVector(point: Vector3Data): boolean {
  return Number.isFinite(point.x) && Number.isFinite(point.y) && Number.isFinite(point.z)
}

export function deriveGeometry(point: DomainPoint, axis: DerivativeAxis): DerivedGeometry {
  const bounded = clampPoint(point)
  const z = surfaceValue(bounded.x, bounded.y)
  const basePoint = { x: bounded.x, y: bounded.y, z: 0 }
  const surfacePoint = { x: bounded.x, y: bounded.y, z }
  const slope = partialDerivative(axis, bounded)
  const intersectionCurve = Array.from({ length: CURVE_SAMPLES + 1 }, (_, index) => {
    const amount = index / CURVE_SAMPLES
    const value = axis === 'x'
      ? DOMAIN.minX + amount * (DOMAIN.maxX - DOMAIN.minX)
      : DOMAIN.minY + amount * (DOMAIN.maxY - DOMAIN.minY)
    const x = axis === 'x' ? value : bounded.x
    const y = axis === 'y' ? value : bounded.y
    return { x, y, z: surfaceValue(x, y) }
  })

  const tangentLine = axis === 'x'
    ? {
        start: { x: bounded.x - TANGENT_HALF_LENGTH, y: bounded.y, z: z - slope * TANGENT_HALF_LENGTH },
        end: { x: bounded.x + TANGENT_HALF_LENGTH, y: bounded.y, z: z + slope * TANGENT_HALF_LENGTH },
      }
    : {
        start: { x: bounded.x, y: bounded.y - TANGENT_HALF_LENGTH, z: z - slope * TANGENT_HALF_LENGTH },
        end: { x: bounded.x, y: bounded.y + TANGENT_HALF_LENGTH, z: z + slope * TANGENT_HALF_LENGTH },
      }

  const valid = Number.isFinite(slope)
    && finiteVector(basePoint)
    && finiteVector(surfacePoint)
    && finiteVector(tangentLine.start)
    && finiteVector(tangentLine.end)
    && intersectionCurve.every(finiteVector)

  return {
    basePoint,
    surfacePoint,
    connector: { start: basePoint, end: surfacePoint },
    intersectionCurve,
    tangentLine,
    slope,
    valid,
  }
}

export function formatNumber(value: number): string {
  const normalized = Math.abs(value) < 0.005 ? 0 : value
  return normalized.toFixed(2)
}
