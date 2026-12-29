import type * as THREE from 'three'
import { scenery, type CameraSettings, type Look } from './lookModel'
import { createMannequin } from './mannequin'
import { disposeModel } from './geometry'
import { getCamera, rasterize } from './renderer'

export function drawSoftware(
  canvas: HTMLCanvasElement,
  model: THREE.Group,
  camera: THREE.OrthographicCamera,
  width: number,
  height: number,
) {
  const ctx = canvas.getContext('2d')
  if (!ctx) return
  const pixels = ctx.createImageData(width, height)
  pixels.data.set(rasterize(model, camera, width, height))
  ctx.putImageData(pixels, 0, 0)
}

export function still(look: Look, view: CameraSettings, width: number, height: number, fit?: Look) {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const camera = getCamera(look, view, width / height, fit)
  const model = createMannequin(look)
  try {
    drawSoftware(canvas, model, camera, width, height)
    const ctx = canvas.getContext('2d')!
    ctx.globalCompositeOperation = 'destination-over'
    const [main, edge] = scenery[look.scene]
    const bg = ctx.createRadialGradient(width * 0.42, height * 0.29, 0, width * 0.5, height * 0.46, height * 0.67)
    bg.addColorStop(0, main)
    bg.addColorStop(1, edge)
    ctx.fillStyle = bg
    ctx.fillRect(0, 0, width, height)
    return canvas
  } finally {
    disposeModel(model)
  }
}
