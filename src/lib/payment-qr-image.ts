import { encode } from 'fast-png'
import type { BitMatrix } from 'qrcode'

const size = 720
const frameInset = 20
const frameWidth = size - 2 * frameInset
const desktopFrameWidth = 325
const palette = [[255, 255, 255], [244, 249, 245], [124, 167, 139], [0, 0, 0]]
export const paymentQrStyle = {
  framePadding: 14,
  frameRadius: 12,
  cornerLength: 28,
  cornerRadius: 8,
  cornerStroke: 2,
  whiteRadius: 7,
}

function toImagePixels(cssPixels: number) {
  return Math.round(cssPixels * frameWidth / desktopFrameWidth)
}

function curvedInset(row: number, radius: number) {
  if (row >= radius) return 0
  const distance = radius - row - .5
  return Math.ceil(radius - Math.sqrt(radius ** 2 - distance ** 2) - .5)
}

function fillRoundedSquare(pixels: Uint8Array, inset: number, radius: number, color: number) {
  const end = size - inset
  for (let y = inset; y < end; y++) {
    const curve = curvedInset(Math.min(y - inset, end - 1 - y), radius)
    pixels.fill(color, y * size + inset + curve, y * size + end - curve)
  }
}

function drawCorners(pixels: Uint8Array) {
  const length = toImagePixels(paymentQrStyle.cornerLength)
  const radius = toImagePixels(paymentQrStyle.cornerRadius)
  const stroke = toImagePixels(paymentQrStyle.cornerStroke)
  for (let y = 0; y < length; y++) {
    const outer = curvedInset(y, radius)
    const inner = y < stroke ? length : stroke + curvedInset(y - stroke, radius - stroke)
    const top = frameInset + y
    const bottom = size - 1 - top
    for (let x = outer; x < inner; x++) {
      const left = frameInset + x
      const right = size - 1 - left
      pixels[top * size + left] = 2
      pixels[top * size + right] = 2
      pixels[bottom * size + left] = 2
      pixels[bottom * size + right] = 2
    }
  }
}

export function renderPaymentQrImage(modules: BitMatrix, quietZone: number, whiteMargin: number) {
  const greenMargin = quietZone - whiteMargin
  const framePadding = Math.max(toImagePixels(paymentQrStyle.framePadding), Math.ceil(frameWidth * greenMargin / (modules.size + 2 * quietZone)))
  const whiteInset = frameInset + framePadding
  const pixels = new Uint8Array(size * size)
  fillRoundedSquare(pixels, frameInset, toImagePixels(paymentQrStyle.frameRadius), 1)
  fillRoundedSquare(pixels, whiteInset, toImagePixels(paymentQrStyle.whiteRadius), 0)
  drawCorners(pixels)

  // Match the screen's SVG view box and snap each module edge to an output pixel.
  const scale = (size - 2 * whiteInset) / (modules.size + 2 * whiteMargin)
  const edges = Array.from({ length: modules.size + 1 }, (_, index) => whiteInset + Math.round((whiteMargin + index) * scale))
  for (let row = 0; row < modules.size; row++) {
    const top = edges[row]
    const bottom = edges[row + 1]
    for (let column = 0; column < modules.size; column++) {
      if (!modules.get(row, column)) continue
      for (let y = top; y < bottom; y++) {
        pixels.fill(3, y * size + edges[column], y * size + edges[column + 1])
      }
    }
  }

  const png = encode({ width: size, height: size, channels: 1, data: pixels, palette }, { zlib: { level: 1 } })
  return new Blob([Uint8Array.from(png)], { type: 'image/png' })
}
