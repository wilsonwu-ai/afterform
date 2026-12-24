const online = import.meta.env.MODE === 'pages'
const url = (path, local) => (online ? path : 'http://127.0.0.1:' + local)
export const contour = url('./nedo/examples/contour/index.html', '5193/examples/contour/index.html')
const entries = [
  [
    'Humanoit',
    'Sculpt, dress and animate a character.',
    url('https://humanoit.dev/editor', '5872/editor'),
  ],
  [
    'Handcraft',
    'Browse and export 64 hand motions.',
    url('https://kevintngo.github.io/handcraft/', '5191/'),
  ],
  [
    'Mesh2Hair',
    'Extract strands from a chroma-keyed bust. Requires WebGPU.',
    url('./hair/', '5192/'),
  ],
  ['NeDO Contour', 'Pull a dress against a deformable figure. Requires WebGPU.', contour],
  ['NeDO gallery', 'Explore six WebGPU simulations.', url('./nedo/', '5193/')],
]
const commands = [
  [
    'AC9 Cloth Sim',
    'Export a skirt pattern from Drape and simulate it in Blender.',
    'npm run cloth',
    'ac9-and-blender',
  ],
  [
    'Google GNM',
    'Fit a portrait to a GLB head with 68 OpenXR coefficients. Open the GLB in Viewer.',
    'npm run head -- /path/to/portrait.jpg',
    'google-gnm',
  ],
  [
    'charbaby',
    'Build from front, side, three-quarter and back images placed in references/.',
    'npm run charbaby -- init out/person references\nnpm run charbaby -- build out/person --cpu-only --pipe deterministic',
    'charbaby',
  ],
]
const references = [
  [
    'stellargent_lab/status/2135507530386395453',
    'Hand animation and character tools',
    'Hands',
    '#hands',
  ],
  ['dextune/status/2135488048976761101', 'AC9 skirt pattern and Blender setup', 'Drape', '#drape'],
  ['toonup2/status/2135367898424324578', 'HandRef joint and fabric controls', 'Drape', '#drape'],
  ['wfg8888/status/2135381342804451386', 'Searchable pose library', 'Poses', '#poses'],
  [
    'berryxia/status/2134902024001249701',
    'GNM portrait fitting',
    'Local setup',
    'https://github.com/wilsonwu-ai/afterform#google-gnm',
  ],
  ['lgwny0120/status/2135308266909634886', 'Splat viewing and photo relief', 'Viewer', '#splats'],
  ['hiwise_aigc/status/2135370635190878547', 'HandRef finger controls', 'Hands', '#hands'],
  ['scottstts/status/2135534547907314126', 'NeDO deformable clothing', 'Contour', contour],
  ['kkkm2238/status/2135746057544061218', 'Character and pose recipes', 'Atlas', '#atlas'],
  ['yqqHaley/status/2135846893980917894', 'Garment fit, light and Notan', 'Drape', '#drape'],
  [
    'justianbuilds/status/2135929586685018545',
    'Single photo and splat comparison',
    'Viewer',
    '#splats?study=mina',
  ],
]
const external = 'target="_blank" rel="noopener noreferrer"'
const list = document.querySelector('#tool-list')
list.innerHTML = `
  <details class="sources"><summary>Explore all ${references.length} X references</summary>
  ${references.map(([post, name, label, href]) => `<div><span>${name}<a href="https://x.com/${post}" ${external}>@${post.split('/')[0]} ↗</a></span><a href="${href}" ${href.startsWith('#') ? '' : external}>${label} →</a></div>`).join('')}</details>
  <h3>${online ? 'Open in a new tab' : 'Local browser tools'}</h3>
  ${entries.map(([name, description, path]) => `<a ${external} href="${path}"><span><b>${name}</b><small>${description}</small></span>↗</a>`).join('')}
  <h3>Requires local installation</h3>
  ${commands.map(([name, description, cmd, anchor]) => `<details><summary>${name}</summary><p>${description}</p><pre>${cmd}</pre><a ${external} href="https://github.com/wilsonwu-ai/afterform#${anchor}">Setup instructions ↗</a></details>`).join('')}
  ${online ? '<a href="./notices.txt" target="_blank" rel="noopener">Licenses and credits ↗</a>' : '<p>Run <code>npm start</code> after installing the local tools.</p>'}
  <a href="https://github.com/wilsonwu-ai/afterform" ${external}>Afterform on GitHub ↗</a>`
list.onclick = (e) => {
  if (e.target.closest('a[href^="#"]')) document.querySelector('#toolbox').close()
}
