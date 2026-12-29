import { cityIcons } from './build/cityIcons'
import { ocrAssets } from './build/ocrAssets'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
export default defineConfig({
  base: './',
  plugins: [
    cityIcons(),
    ocrAssets(),
    react(),
    tailwindcss(),
    {
      name: 'defer-webgl-renderer',
      enforce: 'pre',
      apply: 'build',
      // The WebGL reconciler imports the entire Three namespace. Keep that
      // namespace out of the camera/controls path used for the first frame.
      resolveId(id, importer) {
        if (
          id === 'three' &&
          (importer?.endsWith('/views/Scene.tsx') || importer?.endsWith('/controls/OrbitControls.js'))
        ) {
          return this.resolve('three/src/Three.Core.js', importer)
        }
      },
    },
  ],
  build: { target: 'es2020', chunkSizeWarningLimit: 1100 },
})
