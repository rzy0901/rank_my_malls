// Imported only for ordinary images. Worker, WASM and language data all come
// from this site. No image, recognized text or name is sent to a server.
import { createWorker, OEM, PSM } from 'tesseract.js'
import workerPath from 'tesseract.js/dist/worker.min.js?url'
import corePath from 'tesseract.js-core/tesseract-core-lstm.wasm.js?url'

// Suppress fine gridlines and pale card borders. Scale small phone text up
// without allocating the full size of a long screenshot in a second canvas.
function prepare(img: HTMLImageElement) {
  const w = img.naturalWidth,
    h = img.naturalHeight
  const k = Math.min(3.6, Math.sqrt(5200000 / (w * h)), 4500 / Math.max(w, h), Math.max(1, 1570 / w))
  const c = document.createElement('canvas')
  c.width = Math.max(1, Math.round(w * k))
  c.height = Math.max(1, Math.round(h * k))
  const ctx = c.getContext('2d', { willReadFrequently: true })!
  ctx.fillStyle = 'white'
  ctx.fillRect(0, 0, c.width, c.height)
  ctx.drawImage(img, 0, 0, c.width, c.height)
  const pixels = ctx.getImageData(0, 0, c.width, c.height)
  const a = pixels.data
  let total = 0
  for (let i = 0; i < a.length; i += 80) total += a[i + 1]
  const dark = total / (a.length / 80) < 115
  for (let i = 0; i < a.length; i += 4) {
    const l = a[i] * 0.27 + a[i + 1] * 0.63 + a[i + 2] * 0.1
    const tone = ((dark ? 255 - l : l) - 137) * 2.2 + 135
    a[i] = a[i + 1] = a[i + 2] = tone
  }
  ctx.putImageData(pixels, 0, 0)
  return c
}
export async function readNames(img: HTMLImageElement, signal: AbortSignal, report: (s: string) => void) {
  signal.throwIfAborted()
  const worker = await createWorker('chi_sim+eng', OEM.LSTM_ONLY, {
    workerPath,
    corePath: corePath + '#core.js',
    langPath: import.meta.env.BASE_URL + 'assets',
    workerBlobURL: false,
    cachePath: 'mall-compass-language-v1',
    errorHandler: () => {},
    logger: ({ status, progress }) => {
      if (signal.aborted) return
      if (status === 'loading language traineddata')
        report('正在准备中英文识别数据 · ' + Math.round(progress * 100) + '%')
      if (status === 'recognizing text') report('正在本机识别商场名 · ' + Math.round(progress * 100) + '%')
    },
  })
  const stop = () => void worker.terminate()
  if (signal.aborted) {
    stop()
    return ''
  }
  signal.addEventListener('abort', stop, { once: true })
  let canvas: HTMLCanvasElement | undefined
  try {
    await worker.setParameters({ tessedit_pageseg_mode: PSM.SPARSE_TEXT, user_defined_dpi: '184' })
    canvas = prepare(img)
    const {
      data: { text },
    } = await worker.recognize(canvas)
    return text
  } finally {
    if (canvas) canvas.width = canvas.height = 1
    signal.removeEventListener('abort', stop)
    stop()
  }
}
