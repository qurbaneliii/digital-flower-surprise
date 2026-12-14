import * as T from 'three'
import { makeGift } from './gift'
import { makeLily } from './lily'
import { ease } from './timeline'

export function createWebGL(canvas: HTMLCanvasElement) {
  const context = canvas.getContext('webgl2', { alpha: false, antialias: true })
  if (!context) return null

  const renderer = new T.WebGLRenderer({ canvas, context, antialias: true, alpha: false })
  renderer.outputColorSpace = T.SRGBColorSpace
  renderer.toneMapping = T.ACESFilmicToneMapping
  renderer.toneMappingExposure = 1.13
  renderer.setClearColor(0x000000)

  const scene = new T.Scene()
  const camera = new T.PerspectiveCamera(34, 1, .1, 100)
  const gift = makeGift()
  const pmrem = new T.PMREMGenerator(renderer)
  const environment = pmrem.fromScene(gift.studio, .07)
  gift.applyEnvironment(environment.texture)
  pmrem.dispose()
  gift.studio.traverse(object => {
    if (object instanceof T.Mesh) { object.geometry.dispose(); object.material.dispose() }
  })
  const lily = makeLily()
  scene.add(gift.root, gift.rays, lily.root)
  scene.add(new T.HemisphereLight(0xffedf3, 0x68504b, 1.42))
  function lamp(color: number, intensity: number, x: number, y: number, z: number) {
    const light = new T.DirectionalLight(color, intensity)
    light.position.set(x,y,z)
    scene.add(light)
  }
  lamp(0xffecd7, 2.20, -3, 5, 6)
  lamp(0xffd0db, 1.25, 3, 2, -4)
  lamp(0xffd9bb, .46, 3, -1, 7)

  let width = 0, height = 0, dpr = 1
  let quality = 1, average = 1 / 60, samples = 0
  let giftFrame = 6.2, flowerFrame = 6.4
  return {
    size(w: number, h: number) {
      width = w
      height = h
      camera.aspect = w / h
      camera.updateProjectionMatrix()
      giftFrame = Math.max(5.45, 2.96 / camera.aspect)
      flowerFrame = Math.max(6.15, 3.90 / camera.aspect)
      dpr = Math.min(window.devicePixelRatio || 1, w < 680 ? 1.60 : 1.85)
      renderer.setPixelRatio(dpr)
      renderer.setSize(w,h,false)
      lily.quality(quality, renderer.getPixelRatio())
      const giftScale = h / giftFrame
      return { width: giftScale * 2.86, height: giftScale * 2.41 }
    },
    frame(time: number, reveal: number, hover: number, reduced: boolean, delta: number) {
      const pull = ease(1.25, 3.5, reveal)
      const framing = T.MathUtils.lerp(giftFrame, flowerFrame, pull)
      camera.position.z = framing / (2 * Math.tan(T.MathUtils.degToRad(camera.fov / 2)))
      gift.update(time,reveal,hover,reduced)
      lily.update(time,reveal,reduced)
      renderer.render(scene,camera)
      if (reveal < 5.2 || delta <= 0) return
      average += (Math.min(delta, .12) - average) * .045
      if (++samples % 80 === 0 && average > .027 && quality > .15) {
        quality = Math.max(.15, quality * .58)
        renderer.setPixelRatio(Math.max(.80, dpr * (.68 + quality * .32)))
        renderer.setSize(width,height,false)
        lily.quality(quality, renderer.getPixelRatio())
      }
    },
    dispose() {
      const geometries = new Set<T.BufferGeometry>()
      const materials = new Set<T.Material>()
      scene.traverse(object => {
        if (!(object instanceof T.Mesh || object instanceof T.Points || object instanceof T.LineSegments)) return
        geometries.add(object.geometry)
        for (const material of Array.isArray(object.material) ? object.material : [object.material]) materials.add(material)
      })
      geometries.forEach(geometry => geometry.dispose())
      materials.forEach(material => material.dispose())
      environment.dispose()
      renderer.dispose()
    },
  }
}
