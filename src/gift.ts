import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { ease, randomFrom } from './timeline'

function strip(curve: T.Curve<T.Vector3>, across: T.Vector3, width: number) {
  const geometry = new T.BufferGeometry()
  const positions: number[] = []
  const indices: number[] = []
  for (let row = 0; row <= 56; row++) {
    const t = row / 56
    const center = curve.getPoint(t)
    for (let col = 0; col <= 8; col++) {
      const u = col / 8 * 2 - 1
      const roll = curve.getTangent(t).cross(across).normalize()
      const point = center.clone().addScaledVector(across, width * u / 2)
        .addScaledVector(roll, (1 - u * u) * .026)
      positions.push(point.x, point.y, point.z)
      if (row && col) {
        const i = row * 9 + col
        indices.push(i - 10, i - 1, i, i - 10, i, i - 9)
      }
    }
  }
  geometry.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
  geometry.setIndex(indices)
  geometry.computeVertexNormals()
  return geometry
}

const v = (x: number, y: number, z: number) => new T.Vector3(x, y, z)

export function makeGift() {
  const root = new T.Group()
  const red = new T.MeshPhysicalMaterial({ color: 0xd72028, roughness: .28, metalness: .16, clearcoat: .82, clearcoatRoughness: .30, side: T.DoubleSide })
  const gold = new T.MeshPhysicalMaterial({ color: 0xf9ae25, metalness: .67, roughness: .27, clearcoat: .50, side: T.DoubleSide })
  const inside = new T.MeshStandardMaterial({ color: 0x44100c, roughness: .7 })
  const body = new T.Group()
  root.add(body)

  function rounded(parent: T.Object3D, w: number, h: number, d: number, radius: number, material: T.Material, x = 0, y = 0, z = 0) {
    const mesh = new T.Mesh(new RoundedBoxGeometry(w, h, d, 5, radius), material)
    mesh.position.set(x, y, z)
    parent.add(mesh)
    return mesh
  }

  function rectangle(outline: T.Path, width: number, depth: number, radius: number) {
    const x = width/2, z = depth/2
    outline.moveTo(-x+radius,-z)
    outline.lineTo(x-radius,-z)
    outline.quadraticCurveTo(x,-z,x,-z+radius)
    outline.lineTo(x,z-radius)
    outline.quadraticCurveTo(x,z,x-radius,z)
    outline.lineTo(-x+radius,z)
    outline.quadraticCurveTo(-x,z,-x,z-radius)
    outline.lineTo(-x,-z+radius)
    outline.quadraticCurveTo(-x,-z,-x+radius,-z)
    outline.closePath()
  }

  const exterior = new T.Shape()
  const cavity = new T.Path()
  rectangle(exterior, 1.79, 1.60, .12)
  rectangle(cavity, 1.61, 1.41, .095)
  exterior.holes.push(cavity)
  const shell = new T.Mesh(new T.ExtrudeGeometry(exterior, {
    depth: .91, bevelEnabled: true, bevelSize: .048, bevelThickness: .051, bevelSegments: 5, curveSegments: 14,
  }),red)
  shell.rotation.x = -Math.PI/2
  shell.position.y = -.64
  body.add(shell)
  rounded(body, 1.74, .14, 1.55, .062, inside, 0, -.58)
  for (const sign of [-1, 1]) {
    const bodyRibbon = new T.CatmullRomCurve3([
      v(0,-.675,.819*sign),v(0,-.62,.851*sign),v(0,-.25,.851*sign),v(0,.255,.851*sign),
    ],false,'centripetal')
    const band = new T.Mesh(strip(bodyRibbon, v(-sign,0,0), .35),gold)
    const sideBand = band.clone()
    sideBand.rotation.y = Math.PI / 2
    sideBand.scale.z = 1.114
    body.add(band,sideBand)
  }

  const hinge = new T.Group()
  hinge.position.set(0, .31, -.86)
  const lid = new T.Group()
  lid.position.set(0, .04, .86)
  hinge.add(lid)
  root.add(hinge)
  rounded(lid, 2.04, .36, 1.85, .142, red)

  const ribbon = new T.CatmullRomCurve3([
    v(0, -.13, -.902), v(0, -.025, -.935), v(0, .09, -.928), v(0, .164, -.885),
    v(0, .185, -.781), v(0, .187, 0), v(0, .185, .781), v(0, .164, .885),
    v(0, .09, .928), v(0, -.025, .935), v(0, -.13, .902),
  ], false, 'centripetal')
  lid.add(new T.Mesh(strip(ribbon, v(1, 0, 0), .35), gold))
  const cross = new T.Mesh(strip(ribbon, v(1, 0, 0), .35), gold)
  cross.rotation.y = Math.PI / 2
  cross.scale.z = 1.105
  cross.position.y = .004
  lid.add(cross)

  const bow = new T.Group()
  bow.position.y = .18
  lid.add(bow)
  const loops: T.Mesh[] = []
  for (const side of [-1, 1]) {
    const length = side > 0 ? 1.10 : .90
    const curve = new T.CatmullRomCurve3([
      v(0, 0, 0), v(.22 * side, .22, 0), v(.50 * side, .61 * length, 0),
      v(.72 * side * length, .59 * length, 0), v(.77 * side * length, .37, 0),
      v(.61 * side * length, .13, 0), v(.23 * side, .03, 0), v(0, .05, 0),
    ], false, 'centripetal')
    const loop = new T.Mesh(strip(curve, v(0, 0, 1), .36), gold)
    bow.add(loop)
    loops.push(loop)
  }
  const knot = rounded(bow, .40, .34, .43, .145, gold, 0, .14, .045)
  knot.rotation.z = -.15

  const studio = new T.Scene()
  function panel(x: number, y: number, z: number, width: number, height: number, color: number, strength: number) {
    const material = new T.MeshBasicMaterial({ color: new T.Color(color).multiplyScalar(strength) })
    const mesh = new T.Mesh(new T.PlaneGeometry(width, height), material)
    mesh.position.set(x, y, z)
    mesh.lookAt(0, 0, 0)
    studio.add(mesh)
  }
  panel(-3, 5, 4, 5, 2.8, 0xffead7, 3.4)
  panel(4, 1, 1, 2, 4.6, 0xffbd9b, 2.3)
  panel(-4, .6, -3, 2, 5, 0xffeccf, 1.05)
  panel(1, -4, 3, 4, 2, 0xffac83, .42)

  const rays = new T.Group()
  const light = new T.PointLight(0xffc45d, 0, 4)
  light.position.y = .08
  body.add(light)
  const random = randomFrom(461)
  const count = 360
  const points = new Float32Array(count * 3)
  const particleGeometry = new T.BufferGeometry()
  const positions = new T.BufferAttribute(points, 3).setUsage(T.DynamicDrawUsage)
  particleGeometry.setAttribute('position', positions)
  const particlesMaterial = new T.PointsMaterial({ color: 0xffca86, size: .021, opacity: 0, transparent: true, depthWrite: false, blending: T.AdditiveBlending })
  const particles = new T.Points(particleGeometry, particlesMaterial)
  particles.frustumCulled = false
  const drift = Array.from({ length: count }, () => [random() * Math.PI * 2, .12 + random() * .9, random(), random()])
  rays.add(particles)
  return {
    root, studio, rays,
    applyEnvironment(texture: T.Texture) {
      red.envMap = texture
      gold.envMap = texture
      red.envMapIntensity = .80
      gold.envMapIntensity = 1.25
    },
    update(time: number, reveal: number, hover: number, reduced: boolean) {
      const float = reduced ? 0 : Math.sin(time * 1.65) * .064
      const windup = ease(0, .32, reveal) - ease(.32, .60, reveal)
      const open = ease(.35, 1.42, reveal)
      const dissolve = ease(1.22, 2.56, reveal)
      root.position.y = -.065 + float * (1 - open) - dissolve * .52
      root.rotation.set(.37, -.57 + (reduced ? 0 : Math.sin(time * 1.05) * .058) - windup * .08, -.023)
      root.scale.setScalar(1 + hover * .025 - windup * .06 + (reduced ? 0 : Math.sin(time * 1.65) * .012))
      root.visible = dissolve < 1
      hinge.rotation.x = -open * 1.54
      hinge.position.y = .31 + open * .17
      loops[0].rotation.z = open * .35
      loops[1].rotation.z = -open * .27
      bow.position.y = .18 + open * .10
      for (const material of [red, gold, inside]) {
        const fading = dissolve > 0
        if (material.transparent !== fading) { material.transparent = fading; material.needsUpdate = true }
        material.opacity = 1 - dissolve
        material.depthWrite = !fading
      }
      const glow = ease(.65, 1.3, reveal) * (1 - ease(1.5, 2.65, reveal))
      light.intensity = glow * 6
      rays.visible = reveal > .74 && reveal < 3.65 && !reduced
      if (!rays.visible) return
      const rise = ease(.71, 3.62, reveal)
      particlesMaterial.opacity = ease(.74, 1.33, reveal) * (1 - ease(2.29, 3.61, reveal)) * .8
      for (let i = 0; i < count; i++) {
        const [angle, radius, height, phase] = drift[i]
        const spread = (.13 + rise) * radius
        points[i * 3] = Math.cos(angle + rise * 1.4) * spread
        points[i * 3 + 1] = -.25 + (height * 2.7 + .42) * rise + Math.sin(time * 2 + phase * 6) * .04
        points[i * 3 + 2] = Math.sin(angle + rise * 1.4) * spread
      }
      positions.needsUpdate = true
    },
  }
}
