export const duration = 6.5
export const clamp = (value: number) => Math.min(1, Math.max(0, value))
export function ease(start: number, end: number, value: number) {
  const fraction = clamp((value - start) / (end - start))
  return fraction * fraction * (3 - 2 * fraction)
}

export function randomFrom(seed: number) {
  return () => {
    seed = (1664525 * seed + 1013904223) >>> 0
    return seed / 4294967296
  }
}

export const blooms = [
  { x: -.92, y: 1.37, z: .19, rx: -.22, ry: -.21, rz: -.34, size: .83 },
  { x: .78, y: .71, z: .32, rx: .22, ry: .46, rz: .25, size: .97 },
  { x: -.54, y: -.63, z: .43, rx: -.86, ry: -.30, rz: .10, size: .87 },
] as const
