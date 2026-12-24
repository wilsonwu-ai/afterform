// Publish only browser builds. Never copy the local tool directory or user files.
import { execFileSync } from 'node:child_process'
import { cpSync, readFileSync, writeFileSync, readdirSync, mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const dir = 'dist/pages/'
const read = (path) => readFileSync(path, 'utf8')
const hair = '.tools/mesh-2-hair'
const nedo = '.tools/nedo'
cpSync('.tools/handcraft/dist', dir + 'handcraft', { recursive: true })
cpSync(nedo + '/gallery', dir + 'nedo', { recursive: true })
cpSync(hair + '/dist', dir + 'hair', { recursive: true })
cpSync('docs/materials.jpg', dir + 'materials.jpg')
cpSync('docs/stylist.jpg', dir + 'stylist.jpg')
for (const name of readdirSync(dir + 'hair/assets')) {
  if (!name.endsWith('.js')) continue
  const path = dir + 'hair/assets/' + name
  writeFileSync(path, read(path).replaceAll('/src/assets/images/', './src/assets/images/'))
}

// Supply the source of the separate Mesh2Hair application including studio-engine.
// Git archives exclude user files, downloaded packages, local configuration and .git.
const source = mkdtempSync(join(tmpdir(), 'afterform-source-'))
for (const folder of ['', '/packages/studio-engine']) {
  const git = (...args) =>
    execFileSync('git', args, { cwd: hair + folder, maxBuffer: 32 * 1024 * 1024 })
  const archive = git('archive', '--format=tar', 'HEAD')
  execFileSync('tar', ['-xf', '-', '-C', source + folder], { input: archive })
}
cpSync('scripts/pages.mjs', source + '/afterform-pages.mjs')
cpSync('scripts/setup.mjs', source + '/afterform-setup.mjs')
writeFileSync(
  source + '/BUILD.txt',
  'Use Bun 1.4.5. Run bun install, then bun run build --base ./ in this directory. Afterform strips the hosted fonts and adjusts image URLs for static hosting. See the included scripts.',
)
execFileSync('tar', ['-czf', dir + 'hair/source.tar.gz', '-C', source, '.'])
const notices = [
  'Afterform includes Three.js, Spark, Manrope and IBM Plex Mono.',
  ...[
    'three',
    '@sparkjsdev/spark',
    '@fontsource-variable/manrope',
    '@fontsource/ibm-plex-mono',
  ].map((pkg) => read('node_modules/' + pkg + '/LICENSE')),
  read('.tools/handcraft/LICENSE'),
  read('.tools/handcraft/NOTICE'),
  ...['pdfjs-dist', 'papaparse', 'read-excel-file', 'saxen', 'fflate', 'worker-f'].map(
    (name) => name + '\n' + read('node_modules/' + name + '/LICENSE'),
  ),
  read('node_modules/delaunator/LICENSE'),
  read('node_modules/robust-predicates/LICENSE'),
  'Firebase, MediaPipe Tasks Vision and MediaPipe face landmarker. Apache License 2.0. https://github.com/google-ai-edge/mediapipe and https://huggingface.co/litert-community/MediaPipe-FaceLandmarker',
  'NeDO Web Sim by scottstts. Afterform adds relative gallery links and a Contour checkpoint control.',
  read(nedo + '/NOTICE'),
  read(nedo + '/LICENSE'),
  'Mesh2Hair by VibeGameEngine. Separate application with studio-engine. Source archive at hair/source.tar.gz.',
  read(hair + '/LICENSE'),
  read(hair + '/packages/studio-engine/LICENSE'),
]
writeFileSync(dir + 'notices.txt', notices.join('\n\n'))
for (const [path, link] of [
  ['hair/index.html', '<a href="source.tar.gz">Download source</a>'],
  ['nedo/index.html', ''],
]) {
  const file = dir + path
  const links =
    '<div id="af-notice" style="position:fixed;bottom:3px;right:4px;z-index:1000;font:11px sans-serif;background:#fff;color:#111;padding:4px 7px;border-radius:4px"><a href="../">Afterform</a> · <a href="../notices.txt">Licenses</a> ' +
    link +
    '</div>'
  writeFileSync(
    file,
    read(file).replace(
      '</body>',
      links +
        '<script>if(self!==top)document.getElementById("af-notice").hidden=true</script></body>',
    ),
  )
}
