import type { BitMatrix } from 'qrcode'

export type QrPixel = { x: number; y: number }
type PixelTrack = { from: QrPixel; to: QrPixel }
type GrowingPixel = { from: QrPixel; pixel: QrPixel; arrival: number; end: number }
const durationPerAxis = 160

function ease(value: number) {
  const time = Math.max(0, Math.min(1, value))
  return time * time * (3 - 2 * time)
}

// Protect each finder pattern and its white separator from passing squares.
function inCorner(x: number, y: number, size: number) {
  return (y < 8 && (x < 8 || x + 1 > size - 8))
    || (x < 8 && y + 1 > size - 8)
}

export function qrPixels(matrix: BitMatrix, includeFinderPatterns = false): QrPixel[] {
  const pixels: QrPixel[] = []
  for (let index = 0; index < matrix.data.length; index++) {
    if (!matrix.data[index]) continue
    const x = index % matrix.size
    const y = Math.floor(index / matrix.size)
    if (includeFinderPatterns || !inCorner(x, y, matrix.size)) pixels.push({ x, y })
  }
  return pixels
}

export function qrEntranceSeeds(matrix: BitMatrix): QrPixel[] {
  const candidates = qrPixels(matrix, true)
  const seeds: QrPixel[] = []
  while (seeds.length < 10 && candidates.length) {
    const index = Math.floor(Math.random() * candidates.length)
    const [pixel] = candidates.splice(index, 1)
    seeds.push(pixel)
  }
  return seeds
}

function nearestPixel(
  pixel: QrPixel,
  candidates: Iterable<QrPixel>,
  canSlide: (candidate: QrPixel) => boolean = () => true,
  maxDistance = Infinity,
) {
  let nearest: QrPixel | undefined
  for (const candidate of candidates) {
    const distance = Math.abs(pixel.x - candidate.x) + Math.abs(pixel.y - candidate.y)
    if (distance < maxDistance && canSlide(candidate)) {
      nearest = candidate
      maxDistance = distance
    }
  }
  return nearest
}

function matchPixels(source: QrPixel[], target: QrPixel[], size: number): PixelTrack[] {
  const tracks: PixelTrack[] = []
  const remainingTarget = new Set(target)
  const coordinate = ({ x, y }: QrPixel) => x + ',' + y
  const targetPositions = new Map(target.map((pixel) => [coordinate(pixel), pixel]))
  const remainingSource = source.filter((from) => {
    const key = coordinate(from)
    const to = targetPositions.get(key)
    if (!to) return true
    tracks.push({ from, to })
    targetPositions.delete(key)
    remainingTarget.delete(to)
    return false
  })

  // Match nearby squares and keep the horizontal turn outside the corner tiles.
  for (const from of remainingSource) {
    const canSlide = (to: QrPixel) => !inCorner(to.x, from.y, size)
    const to = nearestPixel(from, remainingTarget, canSlide, 3)
    if (to) {
      tracks.push({ from, to })
      remainingTarget.delete(to)
    } else {
      // The fixed horizontal timing row has a dark square outside the corner tiles.
      const neighbor = nearestPixel(from, target, canSlide) ?? { x: 8, y: 6 }
      tracks.push({ from, to: neighbor })
    }
  }

  // Identical squares start or end stacked on top of another square to split or merge.
  for (const to of remainingTarget) {
    const from = nearestPixel(to, source, (candidate) => !inCorner(to.x, candidate.y, size)) ?? { x: 6, y: 8 }
    tracks.push({ from, to })
  }
  return tracks
}

function squarePath(x: number, y: number, size: number) {
  return `M${x} ${y}h${size}v${size}h-${size}Z`
}

export function qrPixelPath(pixels: QrPixel[]) {
  return pixels.map(({ x, y }) => squarePath(Number(x.toFixed(3)), Number(y.toFixed(3)), 1)).join('')
}

export function qrFinderPath(size: number) {
  return [[0, 0], [size - 7, 0], [0, size - 7]].map(([x, y]) =>
    squarePath(x, y, 7) + squarePath(x + 1, y + 1, 5) + squarePath(x + 2, y + 2, 3),
  ).join('')
}

function qrEntranceGrowth(matrix: BitMatrix, seeds: QrPixel[]) {
  const children: QrPixel[][] = []
  const visited = new Uint8Array(matrix.data.length)
  const position = (x: number, y: number) => y * matrix.size + x
  for (const { x, y } of seeds) visited[position(x, y)] = 1

  // Connect each dark square to its nearest seed through adjacent grid cells.
  for (const target of qrPixels(matrix, true)) {
    const seed = nearestPixel(target, seeds)
    if (!seed) continue
    let { x, y } = target
    while (!visited[position(x, y)]) {
      visited[position(x, y)] = 1
      const child = { x, y }
      if (x !== seed.x && (y === seed.y || Math.random() < .5)) x -= Math.sign(x - seed.x)
      else y -= Math.sign(y - seed.y)
      const branch = children[position(x, y)] ??= []
      branch.push(child)
    }
  }

  const pixels: GrowingPixel[] = seeds.map((pixel) => ({ from: pixel, pixel, arrival: 0, end: Infinity }))
  let finishStep = 0
  for (const growth of pixels) {
    const { x, y } = growth.pixel
    const branch = children[position(x, y)] ?? []
    let step = growth.arrival
    // Stagger neighboring copies while keeping each move one grid cell long.
    while (branch.length) {
      const [pixel] = branch.splice(Math.floor(Math.random() * branch.length), 1)
      step += Math.random() < .5 ? 1 : 2
      pixels.push({ from: growth.pixel, pixel, arrival: step, end: Infinity })
    }
    if (!matrix.get(y, x)) growth.end = step
    finishStep = Math.max(finishStep, step)
  }
  return { pixels, finishStep }
}

export function animateQrEntrance(
  matrix: BitMatrix,
  seeds: QrPixel[],
  onFrame: (pixels: QrPixel[]) => void,
  onComplete: () => void,
) {
  const hold = 75
  const millisecondsPerStep = 17
  const { pixels, finishStep } = qrEntranceGrowth(matrix, seeds)

  let start: number | undefined
  const draw = (now: number) => {
    start ??= now
    const step = (now - start - hold) / millisecondsPerStep
    if (step < 0) {
      frame = requestAnimationFrame(draw)
      return
    }

    if (step >= finishStep) {
      onComplete()
      return
    }

    const visible: QrPixel[] = []
    for (const { from, pixel, arrival, end } of pixels) {
      // Every copy spends one full step sliding between adjacent cells.
      const progress = step - (arrival - 1)
      if (progress <= 0 || step >= end) continue
      if (progress >= 1) visible.push(pixel)
      else visible.push({
        x: from.x + (pixel.x - from.x) * progress,
        y: from.y + (pixel.y - from.y) * progress,
      })
    }
    onFrame(visible)
    frame = requestAnimationFrame(draw)
  }

  let frame = requestAnimationFrame(draw)
  return () => cancelAnimationFrame(frame)
}

export function animateQrModules(
  source: QrPixel[],
  target: QrPixel[],
  size: number,
  onFrame: (pixels: QrPixel[]) => void,
  onComplete: () => void,
) {
  const tracks = matchPixels(source, target, size)
  let movingHorizontally = true
  let start = performance.now()
  const draw = (now: number) => {
    const time = Math.max(0, Math.min(1, (now - start) / durationPerAxis))
    const progress = ease(time)
    const pixels = tracks.map(({ from, to }) => movingHorizontally
      ? { x: time === 1 ? to.x : from.x + (to.x - from.x) * progress, y: from.y }
      : { x: to.x, y: time === 1 ? to.y : from.y + (to.y - from.y) * progress })
    onFrame(pixels)

    if (time === 1) {
      if (!movingHorizontally) {
        onComplete()
        return
      }
      // Paint the turn before moving vertically, even when a browser frame arrives late.
      movingHorizontally = false
      start = now
    }
    frame = requestAnimationFrame(draw)
  }

  let frame = requestAnimationFrame(draw)
  return () => cancelAnimationFrame(frame)
}
