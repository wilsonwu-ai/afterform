export default {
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
