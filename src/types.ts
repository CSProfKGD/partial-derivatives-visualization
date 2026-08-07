export type DerivativeAxis = 'x' | 'y'
export type ColorTheme = 'dark' | 'light'

export interface DomainPoint {
  readonly x: number
  readonly y: number
}

export interface Vector3Data {
  readonly x: number
  readonly y: number
  readonly z: number
}

export interface LineData {
  readonly start: Vector3Data
  readonly end: Vector3Data
}

export interface DerivedGeometry {
  readonly basePoint: Vector3Data
  readonly surfacePoint: Vector3Data
  readonly connector: LineData
  readonly intersectionCurve: readonly Vector3Data[]
  readonly tangentLine: LineData
  readonly slope: number
  readonly valid: boolean
}
