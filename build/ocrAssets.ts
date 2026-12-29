import { readFile } from 'node:fs/promises'
import { createReadStream } from 'node:fs'
import type { Plugin } from 'vite'

// Tesseract looks up <language>.traineddata.gz itself. Give its worker the same
// relative filenames in dev and on both static hosts. The initial page needs none of these.
const packs = ['chi_sim', 'eng'].map((lang) => ({
  fileName: 'assets/' + lang + '.traineddata.gz',
  source: 'node_modules/@tesseract.js-data/' + lang + '/4.0.0_best_int/' + lang + '.traineddata.gz',
}))
export function ocrAssets(): Plugin {
  return {
    name: 'ocr-assets',
    configureServer(server) {
      for (const { fileName, source } of packs)
        server.middlewares.use('/' + fileName, (_req, res, next) => {
          res.setHeader('Content-Type', 'application/octet-stream')
          createReadStream(source).on('error', next).pipe(res)
        })
    },
    async generateBundle() {
      for (const { fileName, source } of packs)
        this.emitFile({ type: 'asset', fileName, source: await readFile(source) })
      const notices = await Promise.all(
        [
          'tesseract.js/LICENSE.md',
          'tesseract.js-core/LICENSE',
          'tesseract.js/dist/worker.min.js.LICENSE.txt',
          'tesseract.js/dist/tesseract.min.js.LICENSE.txt',
        ].map((f) => readFile('node_modules/' + f, 'utf8')),
      )
      this.emitFile({
        type: 'asset',
        fileName: 'assets/ocr-notices.txt',
        source:
          'Tesseract.js and Tesseract.js Core, Apache 2.0. Language data https://github.com/tesseract-ocr/tessdata_fast via @tesseract.js-data.\n' +
          notices.join('\n'),
      })
    },
  }
}
