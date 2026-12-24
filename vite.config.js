import { cpSync } from 'node:fs'
import { resolve } from 'node:path'
export default {
  plugins: [
    {
      name: 'self-host-portrait-runtime',
      writeBundle(options) {
        cpSync('node_modules/@mediapipe/tasks-vision/wasm', resolve(options.dir, 'vision'), {
          recursive: true,
        })
      },
    },
  ],
  optimizeDeps: { entries: ['index.html'] },
  server: {
    watch: { ignored: ['**/.tools/**', '**/out/**', '**/references/**', '**/renders/**'] },
    fs: {
      deny: [
        '.env',
        '.env.*',
        '*.{crt,pem}',
        '**/.git/**',
        '**/.tools/**',
        '**/out/**',
        '**/references/**',
        '**/renders/**',
        '**/*.humanoit',
      ],
    },
  },
}
