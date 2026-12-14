import * as T from 'three'
import { blooms, ease, randomFrom } from './timeline'

const vec = (x: number, y: number, z: number) => new T.Vector3(x, y, z)

function surface(rows: number, columns: number, sample: (t: number, u: number) => T.Vector3) {
  const positions: number[] = []
  const uv: number[] = []
  const index: number[] = []
  for (let i = 0; i <= rows; i++) {
    for (let j = 0; j <= columns; j++) {
      const t = i / rows
      const s = j / columns
      const p = sample(t, s * 2 - 1)
      positions.push(p.x, p.y, p.z)
      uv.push(s, t)
      if (i && j) {
        const b = i * (columns + 1) + j
        index.push(b - columns - 2, b - columns - 1, b, b - columns - 2, b, b - 1)
      }
    }
  }
  const geometry = new T.BufferGeometry()
  geometry.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
  geometry.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  geometry.setIndex(index)
  geometry.computeVertexNormals()
  return geometry
}

const shaderClock = { value: 0 }
function makePetalMaterial() {
  const material = new T.MeshPhysicalMaterial({ color: 0xf3a5b7, side: T.DoubleSide, roughness: .79, sheen: .43, sheenColor: new T.Color(0xee3263) })
  material.onBeforeCompile = shader => {
    shader.uniforms.motionTime = shaderClock
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 petalUV;\nuniform float motionTime;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        petalUV = uv;
        transformed.z += sin(motionTime * 1.15 + uv.y * 5.0 + uv.x * 3.0) * .006 * uv.y * uv.y;`)
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', `#include <common>
      varying vec2 petalUV;
      float grain(vec2 p) {
        return fract(sin(dot(p, vec2(127.1,311.7))) * 43758.5453);
      }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        float t = petalUV.y;
        float u = abs(petalUV.x * 2.0 - 1.0);
        float wav = sin(t * 40.0 + u * 6.0) * .055 + sin(t * 19.0 - u * 14.0) * .06;
        vec3 center = mix(vec3(.48,.4,.055), vec3(.83,.48,.08), smoothstep(.01,.22,t));
        vec3 pink = mix(vec3(.40,.009,.078), vec3(.91,.063,.224), smoothstep(.22,.83,t) + wav);
        vec3 pigment = mix(center, pink, smoothstep(.06,.36,t + u * .12));
        float vein = exp(-u * 23.0) * (1.0 - smoothstep(.29,.95,t));
        pigment += vec3(.22,.16,.023) * vein;
        pigment *= .89 + .13 * sin(petalUV.x * 207.0 + sin(t * 8.0) * 1.8) + wav;
        vec2 cell = petalUV * vec2(36.0,43.0);
        vec2 tile = floor(cell);
        vec2 scatter = vec2(grain(tile), grain(tile + 31.7)) * .52 + .24;
        float r = grain(tile + 9.1);
        float spot = (1.0 - smoothstep(.10 + .095*r,.18 + .12*r,length((fract(cell)-scatter)*vec2(1.25,.79))))
          * step(.58,r) * smoothstep(.11,.27,t) * (1.0 - smoothstep(.69,.97,t)) * (1.0 - smoothstep(.62,.98,u));
        pigment = mix(pigment, vec3(.055,.004,.017), spot * .91);
        float edge = smoothstep(.855,1.0,u) * smoothstep(.1,.28,t);
        pigment = mix(pigment, vec3(.96,.49,.67), edge * .78);
        pigment *= .93 + .13 * grain(floor(petalUV * vec2(750.0, 500.0)));
        diffuseColor.rgb *= pigment;`)
  }
  return material
}

const pointsVertex = `
  attribute float brightness;
  attribute vec3 tint;
  uniform float motion;
  uniform float density;
  uniform float pixelRatio;
  varying float alpha;
  varying vec3 ink;
  void main() {
    ink = tint;
    alpha = brightness * (.77 + .23 * sin(motion * 1.6 + position.x * 21.0 + position.y * 15.0)) * density;
    vec3 p = position;
    p.z += sin(motion * 1.15 + p.y * 5.0 + p.x * 3.0) * .006 * p.y * p.y;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
    gl_PointSize = (1.55 + brightness * 1.38) * pixelRatio;
  }
`
const pointsFragment = `
  varying float alpha;
  varying vec3 ink;
  void main() {
    float radius = length(gl_PointCoord - vec2(.5));
    gl_FragColor = vec4(ink, alpha * (1.0 - smoothstep(.10,.50,radius)));
  }
`

export function makeLily() {
  const root = new T.Group()
  const random = randomFrom(14187)
  const green = new T.MeshStandardMaterial({ color: 0x42672b, roughness: .82 })
  const leafMaterial = new T.MeshPhysicalMaterial({ vertexColors: true, color: 0xffffff, roughness: .74, side: T.DoubleSide })
  const filament = new T.MeshStandardMaterial({ color: 0xe9b63e, roughness: .56 })
  const pollen = new T.MeshStandardMaterial({ color: 0xed901d, roughness: .69 })
  const pistil = new T.MeshStandardMaterial({ color: 0xb2b458, roughness: .6 })
  const petalMaterial = makePetalMaterial()
  const foliage: { mesh: T.Mesh | T.Group; delay: number }[] = []
  const stems: { geometry: T.BufferGeometry; count: number; start: number; end: number }[] = []
  const flowers: { group: T.Group; petals: { group: T.Group; size: number; phase: number }[]; heart: T.Group; spec: typeof blooms[number] }[] = []
  const clouds: T.BufferGeometry[] = []
  const cloudQuality = { value: .8 }
  const pointRatio = { value: 1 }
  const pointMaterial = new T.ShaderMaterial({
    vertexShader: pointsVertex, fragmentShader: pointsFragment,
    uniforms: { motion: shaderClock, density: cloudQuality, pixelRatio: pointRatio },
    transparent: true, depthWrite: false, blending: T.AdditiveBlending,
  })
  const outlines = new T.LineBasicMaterial({ color: 0xf5c4db, transparent: true, opacity: .19, depthWrite: false, blending: T.AdditiveBlending })
  const trailsMaterial = new T.LineBasicMaterial({ vertexColors: true, transparent: true, opacity: .22, depthWrite: false, blending: T.AdditiveBlending })

  function tube(parent: T.Object3D, path: T.Vector3[], radius: number, material: T.Material, segments = 30, sides = 8) {
    const curve = new T.CatmullRomCurve3(path, false, 'centripetal')
    const geometry = new T.TubeGeometry(curve, segments, radius, sides, false)
    parent.add(new T.Mesh(geometry, material))
    return { geometry, count: geometry.index!.count }
  }

  const base = vec(.04, -2.43, -.11)
  stems.push({ ...tube(root, [base, vec(.13,-1.41,-.16), vec(.30,-.55,-.19), vec(.21,.41,-.21), vec(.15,1.53,-.2), vec(.29,2.21,-.13)], .028, green), start: 1.54, end: 3.5 })
  const branches = [vec(.24,.57,-.20), vec(.28,-.15,-.19), vec(.18,-1.30,-.13)]
  for (let i = 0; i < blooms.length; i++) {
    const b = blooms[i]
    const stem = tube(root, [
      branches[i], vec(T.MathUtils.lerp(branches[i].x, b.x, .37), b.y - .35, -.14),
      vec(b.x, b.y, b.z - .1),
    ], .019, green)
    stems.push({ ...stem, start: 1.97 + i * .11, end: 3.1 + i * .15 })
  }

  function leaf(x: number, y: number, z: number, dx: number, dy: number, dz: number, width: number, delay: number) {
    const length = Math.hypot(dx, dy, dz)
    const geometry = surface(42, 14, (t, u) => {
      const w = width * Math.pow(Math.sin(Math.PI * t), .91)
      return vec(u * w + Math.sin(t * 3.2) * .11 * length, t * length, (1-u*u)*w*.23 + .19 * t * t)
    })
    const colors: number[] = []
    const uv = geometry.getAttribute('uv')
    const shadow = new T.Color(0x17361b), lit = new T.Color(0x436431), rib = new T.Color(0x729247)
    for (let i = 0; i < uv.count; i++) {
      const u = Math.abs(uv.getX(i) * 2 - 1)
      const t = uv.getY(i)
      const color = shadow.clone().lerp(lit, .23 + .57 * (1-u) + .10 * Math.sin(t*47 + u*3))
        .lerp(rib, Math.exp(-u * 29) * .64)
      colors.push(color.r, color.g, color.b)
    }
    geometry.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
    const mesh = new T.Mesh(geometry, leafMaterial)
    mesh.position.set(x,y,z)
    mesh.quaternion.setFromUnitVectors(vec(0,1,0), vec(dx,dy,dz).normalize())
    root.add(mesh)
    foliage.push({ mesh, delay })
  }

  leaf(.11,-2.14,-.08,.36,1.16,-.06,.145,2.24)
  leaf(.15,-1.61,-.16,-.91,.61,-.08,.13,2.31)
  leaf(.25,-1.27,-.14,.94,.83,-.04,.17,2.47)
  leaf(.28,-.66,-.15,-.96,.51,-.26,.15,2.58)
  leaf(.26,-.25,-.18,.94,.21,-.30,.12,2.65)
  leaf(.24,.32,-.2,-.78,.24,-.25,.11,2.72)
  leaf(.16,1.03,-.19,-.50,.54,-.27,.10,2.83)

  const bud = new T.Group()
  bud.position.set(.29,1.99,-.13)
  bud.rotation.z = -.34
  root.add(bud)
  foliage.push({ mesh: bud, delay: 2.87 })
  const budColors = [0x6d842d, 0x9a9a35, 0x435b25]
  for (let i = 0; i < 6; i++) {
    const geometry = surface(32, 9, (t,u) => {
      const w = Math.pow(Math.sin(Math.PI*t), .72) * (.109 - .041*t)
      const a = (i + u*.52) * Math.PI / 3
      return vec(Math.cos(a)*w + .08*t*t, .62*t, Math.sin(a)*w)
    })
    bud.add(new T.Mesh(geometry, new T.MeshStandardMaterial({ color: budColors[i % 3], roughness: .82, side: T.DoubleSide })))
  }

  const drooping = new T.Group()
  drooping.position.set(.84,-.26,-.04)
  drooping.rotation.z = .23
  root.add(drooping)
  foliage.push({ mesh: drooping, delay: 3.17 })
  stems.push({ ...tube(root, [vec(.26,.10,-.17),vec(.68,.13,-.05),vec(.84,-.27,-.05)], .016, green),
    start: 2.30, end: 3.48 })
  for (let i = 0; i < 5; i++) {
    const inclination = (i - 2) * .23
    const form = surface(28, 10, (t,u) => {
      const width = .088 * Math.sin(Math.PI * t) * (1 + .12 * Math.sin(t * 31 + i))
      return vec(inclination * t * t + width * u, -( .39 + .068 * (i % 3)) * t, .039 * i + (1-u*u)*.044 + t*t*.095)
    })
    const faded = new T.MeshStandardMaterial({ color: [0x6b412b,0x968042,0xb09955,0xa6834f,0x8a6840][i],
      roughness: .92, side: T.DoubleSide })
    drooping.add(new T.Mesh(form,faded))
  }

  for (const [index, spec] of blooms.entries()) {
    const group = new T.Group()
    group.position.set(spec.x, spec.y, spec.z)
    root.add(group)
    group.scale.setScalar(spec.size)
    const petals: typeof flowers[number]['petals'] = []
    const heart = new T.Group()
    group.add(heart)
    flowers.push({ group, petals, heart, spec })

    const throat = new T.Mesh(new T.SphereGeometry(.13, 20, 10), pistil)
    throat.scale.z = .53
    heart.add(throat)
    const trailPositions: number[] = []
    const trailColors: number[] = []
    const worldToFlower = new T.Quaternion().setFromEuler(new T.Euler(spec.rx,spec.ry,spec.rz)).invert()
    const direction = vec(index === 1 ? 1 : -1, .016, -.09).applyQuaternion(worldToFlower)

    for (let k = 0; k < 6; k++) {
      const petal = new T.Group()
      petal.rotation.z = k * Math.PI / 3 + (random() - .5) * .25
      group.add(petal)
      petals.push({ group: petal, size: .94 + random() * .10, phase: random() * 6.28 })
      const length = (k % 2 ? .99 : 1.10) * (.88 + random() * .24)
      const width = (k % 2 ? .28 : .35) * (.86 + random() * .25)
      const bend = .19 * (random() - .52)
      const twist = (random() - .5) * .38
      const curl = .16 + random() * .18
      const wave = random() * 6.28

      function petalAt(t: number, u: number) {
        const profile = Math.pow(Math.sin(Math.PI * t), .71) * (.67 + .52 * t)
        const ruffle = Math.sin(t * 23 + wave) * .045 + Math.sin(t * 43 + u * 3 + wave) * .016
        const edge = u * width * profile * (1 + ruffle * Math.abs(u)) + bend * t * t
        const tip = Math.pow(t, 4) * curl
        const cup = .18 * Math.sin(Math.PI * t) - .30 * t * t + tip
        const z = cup + Math.pow(Math.abs(u), 2) * profile * (.10 + ruffle) + u * twist * t
        return vec(edge, .035 + length * t - Math.abs(u) * profile * .068, z)
      }

      petal.add(new T.Mesh(surface(44, 20, petalAt), petalMaterial))
      const outline: number[] = []
      for (const side of [-1, 1]) {
        for (let s = 9; s < 80; s++) {
          if (random() < .32) continue
          const a = petalAt(s / 80, side)
          const b = petalAt((s + .78) / 80, side)
          outline.push(a.x, a.y, a.z + .005, b.x, b.y, b.z + .005)
        }
      }
      const rim = new T.BufferGeometry()
      rim.setAttribute('position', new T.Float32BufferAttribute(outline, 3))
      petal.add(new T.LineSegments(rim, outlines))

      const dots: number[] = [], shades: number[] = [], brightness: number[] = []
      for (let s = 0; s < 1450; s++) {
        const t = .04 + .96 * random()
        const edgeDot = random() < .33
        const u = edgeDot ? (random() > .5 ? 1 : -1) * (.95 + random() * .087) : random() * 2 - 1
        const p = petalAt(t, u)
        dots.push(p.x, p.y, p.z + .010 + random() * .018)
        if (edgeDot) shades.push(1, .56 + random() * .29, .73 + random() * .22)
        else shades.push(.82, t < .22 ? .49 : .14, t < .22 ? .08 : .35)
        brightness.push(edgeDot ? .14 + random() * .39 : .025 + random() * .105)
      }
      const cloud = new T.BufferGeometry()
      cloud.setAttribute('position', new T.Float32BufferAttribute(dots, 3))
      cloud.setAttribute('tint', new T.Float32BufferAttribute(shades, 3))
      cloud.setAttribute('brightness', new T.Float32BufferAttribute(brightness, 1))
      clouds.push(cloud)
      petal.add(new T.Points(cloud, pointMaterial))

      for (let s = 0; s < 22; s++) {
        const origin = petalAt(.60 + random() * .35, (random() > .5 ? 1 : -1) * .99).applyAxisAngle(vec(0,0,1), petal.rotation.z)
        const distance = .12 + random() * .71
        const tail = origin.clone().addScaledVector(direction, distance)
        trailPositions.push(origin.x,origin.y,origin.z-.04,tail.x,tail.y,tail.z-.075)
        trailColors.push(.71,.34,.48, .014,.007,.011)
      }

      const a = k * Math.PI / 3 + .29
      const radial = vec(Math.cos(a), Math.sin(a), 0)
      const end = radial.clone().multiplyScalar(.28 + random() * .14)
      end.z = .40 + random() * .18
      const middle = radial.clone().multiplyScalar(.16)
      middle.z = .28
      tube(heart, [vec(0,0,.01), middle, end], .010, filament, 20, 6)
      const anther = new T.Mesh(new T.CapsuleGeometry(.030, .086, 4, 10), pollen)
      anther.position.copy(end)
      anther.rotation.z = a + .14
      anther.rotation.x = -.31
      heart.add(anther)
    }
    tube(heart, [vec(0,0,.02),vec(.03,-.04,.32),vec(.045,-.09,.59)], .016, pistil, 22, 7)
    const stigma = new T.Mesh(new T.SphereGeometry(.041, 12, 8), pistil)
    stigma.position.set(.045,-.09,.59)
    heart.add(stigma)

    const trailGeometry = new T.BufferGeometry()
    trailGeometry.setAttribute('position', new T.Float32BufferAttribute(trailPositions, 3))
    trailGeometry.setAttribute('color', new T.Float32BufferAttribute(trailColors, 3))
    const trails = new T.LineSegments(trailGeometry, trailsMaterial)
    group.add(trails)
    trails.name = 'trails'
  }

  return {
    root,
    quality(level: number, dpr: number) {
      pointRatio.value = dpr
      for (const cloud of clouds) cloud.setDrawRange(0, Math.round(380 + 1070 * level))
    },
    update(time: number, reveal: number, reduced: boolean) {
      root.visible = reveal > 1.54
      if (!root.visible) return
      shaderClock.value = reduced ? 0 : time
      const wind = reduced ? 0 : Math.sin(time * .83)
      root.rotation.z = wind * .012
      root.rotation.y = (reduced ? 0 : Math.sin(time * .57)) * .067
      for (const stem of stems) {
        const amount = ease(stem.start, stem.end, reveal)
        stem.geometry.setDrawRange(0, Math.floor(stem.count * amount / 48) * 48 + (amount === 1 ? stem.count % 48 : 0))
      }
      for (const { mesh, delay } of foliage) {
        const size = ease(delay, delay + 1.12, reveal)
        mesh.visible = size > 0
        mesh.scale.setScalar(size)
      }
      cloudQuality.value = ease(3.46, 5.35, reveal) * .84
      outlines.opacity = cloudQuality.value * .32
      trailsMaterial.opacity = cloudQuality.value * (.21 + (reduced ? 0 : .038 * Math.sin(time * .82)))
      for (const [i, flower] of flowers.entries()) {
        const { group, petals, heart, spec } = flower
        const start = 2.59 + i * .24
        group.visible = reveal > start
        group.rotation.set(spec.rx + wind * .029, spec.ry + wind * .039, spec.rz + wind * .022)
        const trails = group.getObjectByName('trails')!
        trails.visible = reveal >= 4.56
        trails.scale.x = 1 + (reduced ? 0 : Math.sin(time * 1.02 + i) * .072)
        for (const [j, petal] of petals.entries()) {
          const open = ease(start + j * .087, start + 1.76 + j * .10, reveal)
          petal.group.scale.setScalar((.16 + .84 * open) * petal.size)
          petal.group.rotation.x = 1.29 * (1 - open) + (reduced ? 0 : Math.sin(time * 1.18 + petal.phase) * .026 * open)
        }
        const heartGrowth = ease(start + 1.0, start + 2.12, reveal)
        heart.visible = heartGrowth > 0
        heart.scale.setScalar(heartGrowth)
        heart.rotation.y = wind * .053
      }
    },
  }
}
