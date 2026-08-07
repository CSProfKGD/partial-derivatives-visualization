import { useEffect, useRef, useState } from 'react'
import type { KeyboardEvent } from 'react'
import * as THREE from 'three'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import { Line2 } from 'three/examples/jsm/lines/Line2.js'
import { LineGeometry } from 'three/examples/jsm/lines/LineGeometry.js'
import { LineMaterial } from 'three/examples/jsm/lines/LineMaterial.js'
import { DOMAIN, PLANE_HALF_SIZE, deriveDirectionalSlice, deriveGeometry } from '../math/surface'
import type { ColorTheme, DerivativeAxis, DomainPoint, Vector3Data } from '../types'

interface DerivativeSceneProps {
  readonly point: DomainPoint
  readonly axis: DerivativeAxis
  readonly theme: ColorTheme
  readonly resetVersion: number
  readonly onPointChange: (point: DomainPoint) => void
}

interface DynamicHandles {
  readonly baseMarker: THREE.Mesh
  readonly surfaceMarker: THREE.Mesh
  readonly connector: THREE.Line
  readonly slicePlane: THREE.Mesh
  readonly curve: THREE.Mesh
  readonly tangent: Line2
}

interface SceneHandles {
  readonly camera: THREE.PerspectiveCamera
  readonly controls: OrbitControls
  readonly renderer: THREE.WebGLRenderer
  readonly dynamic: DynamicHandles
  resetView: () => void
  setTheme: (theme: ColorTheme) => void
  setSliceTransform: (
    axis: DerivativeAxis,
    point: DomainPoint,
    curve: readonly Vector3Data[],
    tangent: readonly [Vector3Data, Vector3Data],
    animate: boolean,
  ) => void
}

interface CameraAnimation {
  readonly fromPosition: THREE.Vector3
  readonly fromTarget: THREE.Vector3
  elapsed: number
  readonly duration: number
}

interface SliceAnimation {
  readonly point: DomainPoint
  readonly fromAngle: number
  readonly toAngle: number
  readonly toCurve: readonly Vector3Data[]
  readonly toTangent: readonly [Vector3Data, Vector3Data]
  elapsed: number
  readonly duration: number
}

interface ThemePalette {
  readonly background: number
  readonly plane: number
  readonly planeOpacity: number
  readonly surface: number
  readonly surfaceWire: number
  readonly tangent: number
  readonly gridMajor: number
  readonly gridMinor: number
  readonly axis: number
  readonly label: number
}

interface ThemeAnimation {
  readonly from: ThemePalette
  readonly to: ThemePalette
  elapsed: number
  readonly duration: number
}

const SURFACE_SEGMENTS = 56
const DEFAULT_CAMERA = new THREE.Vector3(12.4, 8.35, 13.35)
const CAMERA_TARGET = new THREE.Vector3(0, 1.1, 0)
const SLICE_PLANE_WIDTH = 14
const SLICE_PLANE_MARGIN = 0.8
const KEYBOARD_STEP = 0.1
const LARGE_KEYBOARD_STEP = 0.5
const THEME_PALETTES: Record<ColorTheme, ThemePalette> = {
  dark: {
    background: 0x000000,
    plane: 0x53606f,
    planeOpacity: 0.22,
    surface: 0x4158b8,
    surfaceWire: 0xaebcff,
    tangent: 0xffc353,
    gridMajor: 0x8994a2,
    gridMinor: 0x4a5563,
    axis: 0xb8c0ca,
    label: 0xedf3ff,
  },
  light: {
    background: 0xf4f1ea,
    plane: 0x7d8793,
    planeOpacity: 0.16,
    surface: 0x4b63bf,
    surfaceWire: 0xffffff,
    tangent: 0x9b5b00,
    gridMajor: 0x56616e,
    gridMinor: 0xa9b0ba,
    axis: 0x3f4854,
    label: 0x20262f,
  },
}

function easeInOutCubic(value: number): number {
  return value < 0.5
    ? 4 * value * value * value
    : 1 - Math.pow(-2 * value + 2, 3) / 2
}

function mixHex(from: number, to: number, progress: number): number {
  return new THREE.Color(from).lerp(new THREE.Color(to), progress).getHex()
}

function mixThemePalette(from: ThemePalette, to: ThemePalette, progress: number): ThemePalette {
  return {
    background: mixHex(from.background, to.background, progress),
    plane: mixHex(from.plane, to.plane, progress),
    planeOpacity: THREE.MathUtils.lerp(from.planeOpacity, to.planeOpacity, progress),
    surface: mixHex(from.surface, to.surface, progress),
    surfaceWire: mixHex(from.surfaceWire, to.surfaceWire, progress),
    tangent: mixHex(from.tangent, to.tangent, progress),
    gridMajor: mixHex(from.gridMajor, to.gridMajor, progress),
    gridMinor: mixHex(from.gridMinor, to.gridMinor, progress),
    axis: mixHex(from.axis, to.axis, progress),
    label: mixHex(from.label, to.label, progress),
  }
}

function worldPoint(point: Vector3Data): THREE.Vector3 {
  return new THREE.Vector3(point.x, point.z, point.y)
}

function createSurfaceGeometry(): THREE.BufferGeometry {
  const positions: number[] = []
  const indices: number[] = []
  const width = SURFACE_SEGMENTS + 1

  for (let row = 0; row <= SURFACE_SEGMENTS; row += 1) {
    const y = DOMAIN.minY + (row / SURFACE_SEGMENTS) * (DOMAIN.maxY - DOMAIN.minY)
    for (let column = 0; column <= SURFACE_SEGMENTS; column += 1) {
      const x = DOMAIN.minX + (column / SURFACE_SEGMENTS) * (DOMAIN.maxX - DOMAIN.minX)
      const z = 4 - (x * x) / 4 - (y * y) / 6
      positions.push(x, z, y)
    }
  }

  for (let row = 0; row < SURFACE_SEGMENTS; row += 1) {
    for (let column = 0; column < SURFACE_SEGMENTS; column += 1) {
      const a = row * width + column
      const b = a + 1
      const c = a + width
      const d = c + 1
      indices.push(a, c, b, b, c, d)
    }
  }

  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  geometry.setIndex(indices)
  geometry.computeVertexNormals()
  return geometry
}

function createScreenLine(color: number, width: number, opacity = 1): Line2 {
  const geometry = new LineGeometry()
  geometry.setPositions([0, 0, 0, 0, 0, 0])
  const material = new LineMaterial({
    color,
    linewidth: width,
    transparent: opacity < 1,
    opacity,
    depthTest: true,
    depthWrite: false,
    worldUnits: false,
  })
  const line = new Line2(geometry, material)
  line.computeLineDistances()
  line.renderOrder = 8
  return line
}

function updateScreenLine(line: Line2, points: readonly Vector3Data[]) {
  const positions = points.flatMap((point) => worldPoint(point).toArray())
  const geometry = line.geometry as LineGeometry
  geometry.setPositions(positions)
  line.computeLineDistances()
}

function createCurveTube(points: readonly Vector3Data[]): THREE.TubeGeometry {
  const path = new THREE.CatmullRomCurve3(points.map(worldPoint))
  return new THREE.TubeGeometry(path, Math.max(96, points.length * 2), 0.038, 8, false)
}

function setBasicMaterialColor(material: THREE.Material, color: number) {
  if (
    material instanceof THREE.LineBasicMaterial
    || material instanceof THREE.MeshBasicMaterial
    || material instanceof THREE.SpriteMaterial
  ) {
    material.color.setHex(color)
  }
}

function makeCanvasLabel(text: string): THREE.Sprite {
  const canvas = document.createElement('canvas')
  canvas.width = 128
  canvas.height = 128
  const context = canvas.getContext('2d')
  if (context) {
    context.fillStyle = '#ffffff'
    context.font = 'italic 56px Georgia'
    context.textAlign = 'center'
    context.textBaseline = 'middle'
    context.fillText(text, 64, 64)
  }
  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  const material = new THREE.SpriteMaterial({
    map: texture,
    transparent: true,
    depthTest: true,
    depthWrite: false,
  })
  const sprite = new THREE.Sprite(material)
  sprite.scale.set(0.72, 0.72, 0.72)
  sprite.renderOrder = 12
  return sprite
}

function addAxes(scene: THREE.Scene) {
  const axisColor = 0xb8c0ca
  const materials: THREE.Material[] = []
  const labels: THREE.Sprite[] = []
  const origin = new THREE.Vector3(0, 0, 0)
  const definitions = [
    { direction: new THREE.Vector3(1, 0, 0), label: 'x', position: new THREE.Vector3(4.65, 0, 0) },
    { direction: new THREE.Vector3(0, 0, 1), label: 'y', position: new THREE.Vector3(0, 0, 4.65) },
    { direction: new THREE.Vector3(0, 1, 0), label: 'z', position: new THREE.Vector3(0, 5.45, 0) },
  ]

  for (const definition of definitions) {
    const axisLength = definition.label === 'z' ? 5.1 : 4.4
    const arrow = new THREE.ArrowHelper(definition.direction, origin, axisLength, axisColor, 0.24, 0.11)
    const lineMaterials = Array.isArray(arrow.line.material) ? arrow.line.material : [arrow.line.material]
    const coneMaterials = Array.isArray(arrow.cone.material) ? arrow.cone.material : [arrow.cone.material]
    for (const material of lineMaterials) {
      material.transparent = true
      material.opacity = 0.58
      materials.push(material)
    }
    for (const material of coneMaterials) {
      material.transparent = true
      material.opacity = 0.7
      materials.push(material)
    }
    scene.add(arrow)

    const shaftLength = axisLength - 0.24
    const shaftMaterial = new THREE.MeshBasicMaterial({ color: axisColor, transparent: true, opacity: 0.62 })
    const shaft = new THREE.Mesh(
      new THREE.CylinderGeometry(0.014, 0.014, shaftLength, 8),
      shaftMaterial,
    )
    materials.push(shaftMaterial)
    shaft.position.copy(definition.direction).multiplyScalar(shaftLength / 2)
    shaft.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), definition.direction)
    scene.add(shaft)

    const label = makeCanvasLabel(definition.label)
    label.position.copy(definition.position)
    labels.push(label)
    scene.add(label)
  }

  return { materials, labels }
}

export function DerivativeScene({ point, axis, theme, resetVersion, onPointChange }: DerivativeSceneProps) {
  const mountRef = useRef<HTMLDivElement>(null)
  const sceneRef = useRef<SceneHandles | null>(null)
  const onPointChangeRef = useRef(onPointChange)
  const themeRef = useRef(theme)
  const previousAxisRef = useRef<DerivativeAxis | null>(null)
  const [webglFailed, setWebglFailed] = useState(false)
  onPointChangeRef.current = onPointChange
  themeRef.current = theme

  function handleKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    const step = event.shiftKey ? LARGE_KEYBOARD_STEP : KEYBOARD_STEP
    const changes: Partial<Record<typeof event.key, DomainPoint>> = {
      ArrowLeft: { x: -step, y: 0 },
      ArrowRight: { x: step, y: 0 },
      ArrowDown: { x: 0, y: -step },
      ArrowUp: { x: 0, y: step },
    }
    const change = changes[event.key]
    if (!change) return
    event.preventDefault()
    onPointChange({ x: point.x + change.x, y: point.y + change.y })
  }

  useEffect(() => {
    const mount = mountRef.current
    if (!mount) return
    const container = mount

    let renderer: THREE.WebGLRenderer
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false, powerPreference: 'high-performance' })
    } catch {
      setWebglFailed(true)
      return
    }

    const scene = new THREE.Scene()
    scene.background = new THREE.Color(0x000000)
    scene.fog = new THREE.FogExp2(0x000000, 0.018)

    const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 100)
    camera.position.copy(DEFAULT_CAMERA)
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
    renderer.outputColorSpace = THREE.SRGBColorSpace
    renderer.toneMapping = THREE.ACESFilmicToneMapping
    renderer.toneMappingExposure = 1.1
    container.appendChild(renderer.domElement)

    const controls = new OrbitControls(camera, renderer.domElement)
    controls.enableDamping = true
    controls.dampingFactor = 0.075
    controls.minDistance = 7
    controls.maxDistance = 28
    controls.target.copy(CAMERA_TARGET)
    controls.enablePan = true
    controls.screenSpacePanning = true

    scene.add(new THREE.HemisphereLight(0xc8ddff, 0x07070c, 1.7))
    const key = new THREE.DirectionalLight(0xeee8ff, 3.2)
    key.position.set(4, 9, 6)
    scene.add(key)
    const rim = new THREE.DirectionalLight(0x5f7eff, 2.4)
    rim.position.set(-7, 3, -5)
    scene.add(rim)

    const planeVisualMaterial = new THREE.MeshBasicMaterial({
      color: 0x53606f,
      transparent: true,
      opacity: 0.22,
      side: THREE.DoubleSide,
      depthWrite: false,
    })
    const planeVisual = new THREE.Mesh(
      new THREE.PlaneGeometry(PLANE_HALF_SIZE * 2, PLANE_HALF_SIZE * 2),
      planeVisualMaterial,
    )
    planeVisual.rotation.x = -Math.PI / 2
    planeVisual.renderOrder = 1
    scene.add(planeVisual)

    const hitPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(PLANE_HALF_SIZE * 2, PLANE_HALF_SIZE * 2),
      new THREE.MeshBasicMaterial({ visible: false, side: THREE.DoubleSide }),
    )
    hitPlane.rotation.x = -Math.PI / 2
    scene.add(hitPlane)

    const grid = new THREE.GridHelper(PLANE_HALF_SIZE * 2, 18, 0x8994a2, 0x4a5563)
    const gridMaterials = Array.isArray(grid.material) ? grid.material : [grid.material]
    for (const material of gridMaterials) {
      material.transparent = true
      material.opacity = 0.4
      material.depthWrite = false
    }
    grid.position.y = 0.006
    scene.add(grid)
    const axes = addAxes(scene)

    const surfaceGeometry = createSurfaceGeometry()
    const surfaceMaterial = new THREE.MeshPhysicalMaterial({
      color: 0x4158b8,
      transparent: false,
      opacity: 1,
      side: THREE.DoubleSide,
      roughness: 0.46,
      metalness: 0.04,
      clearcoat: 0.28,
      clearcoatRoughness: 0.42,
      depthWrite: true,
    })
    const surface = new THREE.Mesh(
      surfaceGeometry,
      surfaceMaterial,
    )
    surface.renderOrder = 2
    scene.add(surface)

    const surfaceWireMaterial = new THREE.LineBasicMaterial({
      color: 0xaebcff,
      transparent: true,
      opacity: 0.045,
      depthWrite: false,
    })
    const surfaceWire = new THREE.LineSegments(
      new THREE.WireframeGeometry(surfaceGeometry),
      surfaceWireMaterial,
    )
    surfaceWire.renderOrder = 3
    scene.add(surfaceWire)

    const slicePlane = new THREE.Mesh(
      new THREE.PlaneGeometry(SLICE_PLANE_WIDTH, 9),
      new THREE.MeshBasicMaterial({
        color: 0x8bcfc5,
        transparent: true,
        opacity: 0.22,
        side: THREE.DoubleSide,
        depthTest: false,
        depthWrite: false,
      }),
    )
    slicePlane.renderOrder = 4
    scene.add(slicePlane)

    const markerGeometry = new THREE.SphereGeometry(0.13, 24, 24)
    const baseMarker = new THREE.Mesh(
      markerGeometry,
      new THREE.MeshBasicMaterial({ color: 0xf0a94f, depthTest: true, depthWrite: true }),
    )
    const surfaceMarker = new THREE.Mesh(
      markerGeometry,
      new THREE.MeshPhysicalMaterial({
        color: 0xffdc62,
        emissive: 0x3d2303,
        emissiveIntensity: 0.14,
        roughness: 0.055,
        metalness: 0.02,
        clearcoat: 1,
        clearcoatRoughness: 0.025,
        specularIntensity: 1,
        specularColor: 0xffffff,
        depthTest: true,
        depthWrite: false,
      }),
    )
    surfaceMarker.scale.setScalar(1.25)
    const surfaceHighlight = new THREE.Mesh(
      new THREE.SphereGeometry(0.025, 16, 16),
      new THREE.MeshBasicMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0.88,
        depthTest: true,
        depthWrite: false,
      }),
    )
    surfaceHighlight.position.set(0.055, 0.072, 0.09)
    surfaceHighlight.renderOrder = 31
    surfaceMarker.add(surfaceHighlight)
    baseMarker.renderOrder = 6
    surfaceMarker.renderOrder = 30
    scene.add(baseMarker, surfaceMarker)

    const connectorGeometry = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3()])
    const connector = new THREE.Line(
      connectorGeometry,
      new THREE.LineDashedMaterial({ color: 0xe5c88d, transparent: true, opacity: 0.55, dashSize: 0.12, gapSize: 0.09 }),
    )
    connector.computeLineDistances()
    connector.renderOrder = 6
    scene.add(connector)

    const curve = new THREE.Mesh(
      new THREE.TubeGeometry(
        new THREE.LineCurve3(new THREE.Vector3(), new THREE.Vector3(0.01, 0, 0)),
        1,
        0.038,
        8,
        false,
      ),
      new THREE.MeshBasicMaterial({ color: 0xffffff, depthTest: true, depthWrite: false }),
    )
    curve.renderOrder = 20
    const tangent = createScreenLine(0xffc353, 4.2)
    const tangentMaterial = tangent.material as LineMaterial
    scene.add(curve, tangent)

    let currentThemePalette = THEME_PALETTES.dark
    let themeAnimation: ThemeAnimation | null = null
    const applyThemePalette = (palette: ThemePalette) => {
      currentThemePalette = palette
      if (scene.background instanceof THREE.Color) scene.background.setHex(palette.background)
      if (scene.fog instanceof THREE.FogExp2) scene.fog.color.setHex(palette.background)
      renderer.domElement.style.backgroundColor = new THREE.Color(palette.background).getStyle()
      planeVisualMaterial.color.setHex(palette.plane)
      planeVisualMaterial.opacity = palette.planeOpacity
      surfaceMaterial.color.setHex(palette.surface)
      surfaceWireMaterial.color.setHex(palette.surfaceWire)
      tangentMaterial.color.setHex(palette.tangent)
      gridMaterials.forEach((material, index) => {
        setBasicMaterialColor(material, index === 0 ? palette.gridMajor : palette.gridMinor)
      })
      axes.materials.forEach((material) => setBasicMaterialColor(material, palette.axis))
      axes.labels.forEach((label) => setBasicMaterialColor(label.material, palette.label))
    }

    const setTheme = (nextTheme: ColorTheme) => {
      const target = THEME_PALETTES[nextTheme]
      if (
        window.matchMedia('(prefers-reduced-motion: reduce)').matches
        || currentThemePalette.background === target.background
      ) {
        themeAnimation = null
        applyThemePalette(target)
        return
      }
      themeAnimation = {
        from: currentThemePalette,
        to: target,
        elapsed: 0,
        duration: 0.6,
      }
    }

    const dynamic = { baseMarker, surfaceMarker, connector, slicePlane, curve, tangent }
    const raycaster = new THREE.Raycaster()
    const occlusionRaycaster = new THREE.Raycaster()
    const pointer = new THREE.Vector2()
    const markerViewDirection = new THREE.Vector3()
    let draggingPointer: number | null = null

    function pointFromEvent(event: PointerEvent): DomainPoint | null {
      const rect = renderer.domElement.getBoundingClientRect()
      pointer.set(
        ((event.clientX - rect.left) / rect.width) * 2 - 1,
        -((event.clientY - rect.top) / rect.height) * 2 + 1,
      )
      raycaster.setFromCamera(pointer, camera)
      const hit = raycaster.intersectObject(hitPlane, false)[0]
      if (!hit) return null
      return { x: hit.point.x, y: hit.point.z }
    }

    function beginPointDrag(event: PointerEvent) {
      if (event.button !== 0 || draggingPointer !== null) return
      const nextPoint = pointFromEvent(event)
      if (!nextPoint) return
      event.preventDefault()
      event.stopImmediatePropagation()
      draggingPointer = event.pointerId
      controls.enabled = false
      container.focus()
      renderer.domElement.classList.add('is-point-dragging')
      renderer.domElement.setPointerCapture(event.pointerId)
      onPointChangeRef.current(nextPoint)
    }

    function movePoint(event: PointerEvent) {
      if (draggingPointer !== event.pointerId) return
      event.preventDefault()
      event.stopImmediatePropagation()
      const nextPoint = pointFromEvent(event)
      if (nextPoint) onPointChangeRef.current(nextPoint)
    }

    function endPointDrag(event: PointerEvent) {
      if (draggingPointer !== event.pointerId) return
      event.preventDefault()
      event.stopImmediatePropagation()
      if (renderer.domElement.hasPointerCapture(event.pointerId)) renderer.domElement.releasePointerCapture(event.pointerId)
      draggingPointer = null
      controls.enabled = true
      renderer.domElement.classList.remove('is-point-dragging')
    }

    function cancelPointDrag() {
      if (draggingPointer === null) return
      draggingPointer = null
      controls.enabled = true
      renderer.domElement.classList.remove('is-point-dragging')
    }

    renderer.domElement.addEventListener('pointerdown', beginPointDrag, true)
    renderer.domElement.addEventListener('pointermove', movePoint, true)
    renderer.domElement.addEventListener('pointerup', endPointDrag, true)
    renderer.domElement.addEventListener('pointercancel', endPointDrag, true)
    renderer.domElement.addEventListener('lostpointercapture', cancelPointDrag)
    window.addEventListener('blur', cancelPointDrag)

    let renderWidth = 0
    let renderHeight = 0
    function resizeRendererToDisplaySize() {
      const width = Math.max(1, Math.round(renderer.domElement.clientWidth))
      const height = Math.max(1, Math.round(renderer.domElement.clientHeight))
      if (width === renderWidth && height === renderHeight) return

      renderWidth = width
      renderHeight = height
      camera.aspect = width / height
      camera.updateProjectionMatrix()
      renderer.setSize(width, height, false)
      for (const line of [tangent]) {
        const material = line.material as LineMaterial
        material.resolution.set(width, height)
      }
    }

    let cameraAnimation: CameraAnimation | null = null
    let sliceAnimation: SliceAnimation | null = null
    let currentSliceAngle = 0

    const updateCurveGeometry = (points: readonly Vector3Data[]) => {
      const previousGeometry = curve.geometry
      curve.geometry = createCurveTube(points)
      previousGeometry.dispose()
    }

    const setSliceTransform = (
      nextAxis: DerivativeAxis,
      nextPoint: DomainPoint,
      nextCurve: readonly Vector3Data[],
      nextTangent: readonly [Vector3Data, Vector3Data],
      shouldAnimate: boolean,
    ) => {
      const destinationAngle = nextAxis === 'x' ? 0 : Math.PI / 2
      const destinationSlice = deriveDirectionalSlice(nextPoint, destinationAngle)
      const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches

      if (!shouldAnimate || reduceMotion) {
        sliceAnimation = null
        slicePlane.position.set(destinationSlice.planeCenter.x, 1.15, destinationSlice.planeCenter.y)
        slicePlane.rotation.set(0, destinationAngle, 0)
        slicePlane.scale.set(
          (destinationSlice.span + 2 * SLICE_PLANE_MARGIN) / SLICE_PLANE_WIDTH,
          1,
          1,
        )
        updateCurveGeometry(nextCurve)
        updateScreenLine(tangent, nextTangent)
        currentSliceAngle = destinationAngle
        return
      }

      sliceAnimation = {
        point: nextPoint,
        fromAngle: currentSliceAngle,
        toAngle: destinationAngle,
        toCurve: nextCurve,
        toTangent: nextTangent,
        elapsed: 0,
        duration: 0.7,
      }
    }

    const resetView = () => {
      if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
        camera.position.copy(DEFAULT_CAMERA)
        controls.target.copy(CAMERA_TARGET)
        controls.update()
        return
      }
      controls.enabled = false
      cameraAnimation = {
        fromPosition: camera.position.clone(),
        fromTarget: controls.target.clone(),
        elapsed: 0,
        duration: 0.9,
      }
    }
    sceneRef.current = { camera, controls, renderer, dynamic, resetView, setTheme, setSliceTransform }
    setTheme(themeRef.current)

    let frame = 0
    let previousTime = performance.now()
    function animate(time = performance.now()) {
      frame = window.requestAnimationFrame(animate)
      resizeRendererToDisplaySize()
      const delta = Math.min((time - previousTime) / 1000, 0.05)
      previousTime = time
      if (themeAnimation) {
        themeAnimation.elapsed = Math.min(themeAnimation.duration, themeAnimation.elapsed + delta)
        const progress = easeInOutCubic(themeAnimation.elapsed / themeAnimation.duration)
        applyThemePalette(mixThemePalette(themeAnimation.from, themeAnimation.to, progress))
        if (themeAnimation.elapsed >= themeAnimation.duration) {
          applyThemePalette(themeAnimation.to)
          themeAnimation = null
        }
      }
      if (cameraAnimation) {
        cameraAnimation.elapsed = Math.min(cameraAnimation.duration, cameraAnimation.elapsed + delta)
        const progress = easeInOutCubic(cameraAnimation.elapsed / cameraAnimation.duration)
        camera.position.lerpVectors(cameraAnimation.fromPosition, DEFAULT_CAMERA, progress)
        controls.target.lerpVectors(cameraAnimation.fromTarget, CAMERA_TARGET, progress)
        if (cameraAnimation.elapsed >= cameraAnimation.duration) {
          cameraAnimation = null
          controls.enabled = true
        }
      }
      if (sliceAnimation) {
        sliceAnimation.elapsed = Math.min(sliceAnimation.duration, sliceAnimation.elapsed + delta)
        const progress = easeInOutCubic(sliceAnimation.elapsed / sliceAnimation.duration)
        currentSliceAngle = sliceAnimation.fromAngle
          + (sliceAnimation.toAngle - sliceAnimation.fromAngle) * progress
        const directionalSlice = deriveDirectionalSlice(sliceAnimation.point, currentSliceAngle)
        slicePlane.position.set(directionalSlice.planeCenter.x, 1.15, directionalSlice.planeCenter.y)
        slicePlane.rotation.set(0, currentSliceAngle, 0)
        slicePlane.scale.set(
          (directionalSlice.span + 2 * SLICE_PLANE_MARGIN) / SLICE_PLANE_WIDTH,
          1,
          1,
        )
        updateCurveGeometry(directionalSlice.intersectionCurve)
        updateScreenLine(tangent, [directionalSlice.tangentLine.start, directionalSlice.tangentLine.end])
        if (sliceAnimation.elapsed >= sliceAnimation.duration) {
          updateCurveGeometry(sliceAnimation.toCurve)
          updateScreenLine(tangent, sliceAnimation.toTangent)
          currentSliceAngle = sliceAnimation.toAngle
          sliceAnimation = null
        }
      }
      markerViewDirection.copy(surfaceMarker.position).sub(camera.position)
      const markerDistance = markerViewDirection.length()
      markerViewDirection.normalize()
      occlusionRaycaster.set(camera.position, markerViewDirection)
      const firstSurfaceHit = occlusionRaycaster.intersectObject(surface, false)[0]
      const markerOccluded = Boolean(firstSurfaceHit && firstSurfaceHit.distance < markerDistance - 0.06)
      surfaceMarker.visible = !markerOccluded
      tangent.visible = !markerOccluded
      controls.update()
      renderer.render(scene, camera)
    }
    animate()

    return () => {
      window.cancelAnimationFrame(frame)
      renderer.domElement.removeEventListener('pointerdown', beginPointDrag, true)
      renderer.domElement.removeEventListener('pointermove', movePoint, true)
      renderer.domElement.removeEventListener('pointerup', endPointDrag, true)
      renderer.domElement.removeEventListener('pointercancel', endPointDrag, true)
      renderer.domElement.removeEventListener('lostpointercapture', cancelPointDrag)
      window.removeEventListener('blur', cancelPointDrag)
      controls.dispose()
      scene.traverse((object) => {
        if (object instanceof THREE.Mesh || object instanceof THREE.Line || object instanceof THREE.LineSegments || object instanceof THREE.Sprite) {
          object.geometry?.dispose()
          const materials = Array.isArray(object.material) ? object.material : [object.material]
          for (const material of materials) {
            if (material instanceof THREE.SpriteMaterial) material.map?.dispose()
            material.dispose()
          }
        }
      })
      renderer.dispose()
      renderer.domElement.remove()
      sceneRef.current = null
    }
  }, [])

  useEffect(() => {
    const handles = sceneRef.current
    if (!handles) return
    const geometry = deriveGeometry(point, axis)
    const { dynamic } = handles
    const visible = geometry.valid
    dynamic.baseMarker.visible = visible
    dynamic.surfaceMarker.visible = visible
    dynamic.connector.visible = visible
    dynamic.slicePlane.visible = visible
    dynamic.curve.visible = visible
    dynamic.tangent.visible = visible
    if (!visible) return

    dynamic.baseMarker.position.copy(worldPoint(geometry.basePoint))
    dynamic.surfaceMarker.position.copy(worldPoint(geometry.surfacePoint))
    dynamic.connector.geometry.setFromPoints([
      worldPoint(geometry.connector.start),
      worldPoint(geometry.connector.end),
    ])
    dynamic.connector.computeLineDistances()
    const axisChanged = previousAxisRef.current !== null && previousAxisRef.current !== axis
    handles.setSliceTransform(
      axis,
      point,
      geometry.intersectionCurve,
      [geometry.tangentLine.start, geometry.tangentLine.end],
      axisChanged,
    )
    previousAxisRef.current = axis
  }, [axis, point])

  useEffect(() => {
    sceneRef.current?.setTheme(theme)
  }, [theme])

  useEffect(() => {
    if (resetVersion > 0) sceneRef.current?.resetView()
  }, [resetVersion])

  if (webglFailed) {
    return (
      <div className="webgl-fallback" role="status">
        This browser could not start WebGL. The selected point and derivative values remain available in the controls.
      </div>
    )
  }

  return (
    <div
      ref={mountRef}
      className="scene-mount"
      tabIndex={0}
      onKeyDown={handleKeyDown}
      role="img"
      aria-label="Interactive three-dimensional elliptic paraboloid. Drag its x-y plane or use arrow keys to move the selected point; drag empty space to orbit."
      data-derivative-axis={axis}
    />
  )
}
