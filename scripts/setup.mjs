import { execFileSync, spawnSync } from 'node:child_process'
import { resolve } from 'node:path'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { createHash } from 'node:crypto'

// Keep large source trees and optional model data out of Afterform history.
const specs = {
  humanoit: ['azakhary/humanoit', 'ab8ca9cfab35c1709d89a0311c297e76a0df8811'],
  handcraft: ['kevintngo/handcraft', 'af2c578e6489afe88bf5dcc092a5da5cac11be68'],
  'mesh-2-hair': ['vibegameengine/mesh-2-hair', 'c60789fc63832fad98aeb936698229a21e87273e'],
  nedo: ['scottstts/NeDO-Web-Sim', 'c212dd2e7b111f5761053e7db6a81b5aaef56c4c'],
  ac9_cloth_sim: ['openfashion-labs/ac9_cloth_sim', 'f9da6293c1a6771083a8a0134520b01ca521fb17'],
  charbaby: ['directed-games/charbaby', 'cc93f6225e5e929a9e40f76e92c49c9fb28e04a9'],
  GNM: ['google/GNM', '69a73d4e70c0daacdb2af9e71cc8e52260868781'],
  'ml-sharp': ['apple-aiml-research/ml-sharp', 'aed6527499ef91cba3b54c18d49a870f25947190'],
}
const wanted = process.argv.slice(2)
mkdirSync('.tools', { recursive: true })
for (const name of wanted.length ? wanted : Object.keys(specs).filter((x) => x !== 'ml-sharp')) {
  if (!Object.hasOwn(specs, name)) throw Error('Unknown tool ' + name)
  const [owner, commit] = specs[name]
  const cwd = resolve('.tools', name)
  const run = (bin, ...args) => execFileSync(bin, args, { cwd, stdio: 'inherit' })
  if (!existsSync(cwd)) {
    mkdirSync(cwd)
    run('git', 'init', '-q')
    run('git', 'remote', 'add', 'origin', 'https://github.com/' + owner + '.git')
    run('git', 'remote', 'set-url', '--push', 'origin', 'DISABLED')
  }
  if (!existsSync(cwd + '/.git')) throw Error('Expected a Git checkout at ' + cwd)
  const head = spawnSync('git', ['rev-parse', '--verify', '--quiet', '--short=40', 'HEAD'], {
    cwd,
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'ignore'],
  }).stdout.trim()
  if (head !== commit) {
    if (head)
      throw Error(name + ' has a different revision. Preserve local changes before reinstalling.')
    run('git', 'fetch', '--depth=1', 'origin', commit)
    run('git', 'checkout', '--detach', commit)
  }
  console.log('Preparing ' + name)
  if (name === 'mesh-2-hair') {
    run('git', 'submodule', 'update', '--init', '--depth=1')
    // Upstream removed @types/express without refreshing its Bun lock.
    run('bun', 'install')
    run('bun', 'run', 'build', '--base', './')
    const html = cwd + '/dist/index.html'
    writeFileSync(
      html,
      readFileSync(html, 'utf8')
        .replace(/<link[^>]*https:\/\/fonts\.[^>]+>/g, '')
        .replace('<head>', '<head><link rel="icon" href="data:,">'),
    )
  } else if (['humanoit', 'handcraft', 'nedo'].includes(name)) {
    run('npm', 'ci', '--no-fund', '--no-audit')
    if (name === 'nedo')
      execFileSync(process.execPath, ['scripts/build-nedo.mjs'], { stdio: 'inherit' })
    else if (name === 'humanoit')
      run(
        'node',
        'node_modules/vite/bin/vite.js',
        'build',
        '--mode',
        'web',
        '--outDir',
        'output/web',
      )
    else run('npm', 'run', 'build')
  } else if (name !== 'ac9_cloth_sim') {
    if (!existsSync(cwd + '/.venv'))
      run('uv', 'venv', '--python', name === 'ml-sharp' ? '3.13' : '3.12')
    const extra = { GNM: ['.[all]', 'huggingface-hub'], charbaby: ['.[gpu]'], 'ml-sharp': ['.'] }[
      name
    ]
    run('uv', 'pip', 'install', '--python', '.venv/bin/python', '-e', ...extra)
    if (name === 'charbaby') {
      const hash = 'c075b3e9b94b8e5556a5f03f4653602d02ea306de08126e8f55ed6dee28a2dad'
      const source =
        'https://extensions.blender.org/download/sha256:' + hash + '/add-on-mpfb-v2.0.18.zip'
      const folder = resolve('.tools/extensions/blender_org/mpfb')
      if (!existsSync(folder + '/blender_manifest.toml')) {
        run('curl', '-fLsS', source, '-o', '../mpfb.zip')
        if (createHash('sha256').update(readFileSync('.tools/mpfb.zip')).digest('hex') !== hash)
          throw Error('MPFB integrity check failed')
        mkdirSync(folder, { recursive: true })
        run('unzip', '-oq', '../mpfb.zip', '-d', folder)
      }
    }
  }
}
console.log(
  'Run npm run character to review Humanoit terms and prepare its model. Start with npm start.',
)
