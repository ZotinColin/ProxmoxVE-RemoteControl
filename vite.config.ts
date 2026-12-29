import {defineConfig} from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  // Backport noVNC 7834e667 to 1.7.0. Some Android decoders never finish
  // flush(). Advertise H.264 only after a successful probe, without making
  // module loading (and every other encoding) depend on the decoder.
  optimizeDeps: {exclude: ['@novnc/novnc']},
  plugins: [react(), {
    name: 'novnc-async-h264-probe',
    enforce: 'pre',
    transform(code, id) {
      if (!id.endsWith('/@novnc/novnc/core/util/browser.js')) return
      const probe = 'supportsWebCodecsH264Decode = await _checkWebCodecsH264DecodeSupport();'
      if (!code.includes(probe)) this.error('请复核 noVNC 的 H.264 探测逻辑后移除兼容补丁')
      return code.replace(probe,
        '_checkWebCodecsH264DecodeSupport().then(ok => { supportsWebCodecsH264Decode = ok; }, () => {});')
    },
  }],
  base: './',
  build: {target: 'chrome105', outDir: 'app/src/main/assets/www', emptyOutDir: true},
})
