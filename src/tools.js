const online = import.meta.env.MODE === 'pages'
const url = (path, local) => (online ? path : 'http://127.0.0.1:' + local)
export const contour = url('./nedo/examples/contour/index.html', '5193/examples/contour/index.html')
const entries = [
  ['Avatar studio', 'Fit a portrait and edit body measurements.', '#stylist?panel=avatar'],
  [
    'Portrait studio',
    'Shape an expression and direct the model’s gaze.',
    '#stylist?panel=avatar&face=1',
  ],
  ['Handcraft', 'Browse and export 64 hand motions.', url('./handcraft/', '5191/')],
  ['Mesh2Hair', 'Groom a 3D bust. Requires WebGPU.', url('./hair/', '5192/')],
  ['NeDO Contour', 'Test a sample dress under pressure. Requires WebGPU.', contour],
  ['NeDO gallery', 'Explore six physics simulations. Requires WebGPU.', url('./nedo/', '5193/')],
  ['Pattern studio', 'Draft a garment or upload a tech pack.', '#stylist?panel=pattern'],
  ['Skirt patterns', 'Import and drape a two-panel DXF.', '#stylist?panel=design'],
]
const references = [
  [
    'stellargent_lab/status/2135507530386395453',
    'Hand animation and character tools',
    'Hands',
    '#hands',
  ],
  ['dextune/status/2135488048976761101', 'Skirt patterns and virtual draping', 'Drape', '#drape'],
  ['toonup2/status/2135367898424324578', 'HandRef joint and fabric controls', 'Drape', '#drape'],
  ['wfg8888/status/2135381342804451386', 'Searchable pose library', 'Poses', '#poses'],
  [
    'berryxia/status/2134902024001249701',
    'Portrait to 3D head · browser version',
    'Fit a face',
    '#stylist?panel=avatar',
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
  [
    'heynexushq/status/2135801829636157779',
    'Character and garment workflow',
    'Stylist',
    '#stylist',
  ],
  [
    'wory37303852/status/2136093881569775773',
    'Linked mockup, pattern and specs',
    'Patterns',
    '#stylist?panel=pattern',
  ],
  [
    'tamamoclub/status/2136020184922267975',
    'Shirt construction and sleeve styles',
    'Shirt',
    '#stylist?panel=pattern&block=6',
  ],
  [
    'kevinvaghasiya5/status/2135927401540719060',
    'Villa interior and lighting',
    'Showroom',
    '#stylist?room=1',
  ],
  [
    'samsom32450/status/2135958527302914275',
    'Face shape and hair styling',
    'Avatar',
    '#stylist?panel=avatar',
  ],
  [
    'tomosan119/status/2136010228382794202',
    'Photo drafting and estimated stretch',
    'Inspect',
    '#stylist?panel=pattern',
  ],
  [
    'vtuberkaibou/status/2135991396708585926',
    'HandRef drawing and shading',
    'Pose',
    '#stylist?panel=pose',
  ],
  [
    'copyrebeldia/status/2135906807528955927',
    'Expressions and camera tracking',
    'Face',
    '#stylist?panel=avatar&face=1',
  ],
  [
    'myk__0108/status/2136024035075015095',
    'Body sizing and panel mapping',
    'Pattern',
    '#stylist?panel=pattern&block=2',
  ],
  [
    'silasthorne25/status/2136118136806252782',
    'Interactive look presentation',
    'Present',
    '#stylist?present=1&collection=01',
  ],
  [
    '9Satoooh/status/2136282008137715767',
    'Multiview portraits and Gaussian splats',
    'Showroom',
    '#stylist?collection=01&present=1&face=1',
  ],
  [
    'myth_yasssun_/status/2136332234319974754',
    'Open shoulder and split sleeve draping',
    'Sleeve study',
    '#stylist?panel=pattern&study=sleeve',
  ],
  [
    'rafaelcaricio/status/2136331225178513790',
    'Portrait expressions, gaze and head pose',
    'Portrait',
    '#stylist?panel=avatar&study=portrait',
  ],
]
const list = document.querySelector('#tool-list')
list.innerHTML = `
<h3>Open inside Afterform</h3>
${entries.map(([name, description, path]) => `<a href="${path}"><span><b>${name}</b><small>${description}</small></span>→</a>`).join('')}
<details class="sources"><summary>Explore all ${references.length} X references</summary>
${references.map(([post, name, label, href]) => `<div><span>${name}<a href="https://x.com/${post}" target="_blank" rel="noopener noreferrer">@${post.split('/')[0]} ↗</a></span><a href="${href}">${label} →</a></div>`).join('')}</details>
<p>Studio tools use browser implementations. The original posts and source code are optional reading.</p>
${online ? '<a href="./notices.txt" target="_blank" rel="noopener">Licenses and credits ↗</a>' : ''}
<a href="https://github.com/wilsonwu-ai/afterform" target="_blank" rel="noopener noreferrer">Source on GitHub ↗</a>`
const modal = document.querySelector('#workspace'),
  frame = modal.querySelector('iframe')
export function openTool(path) {
  const found = entries.find((x) => x[2] === path)
  if (!found) return
  modal.querySelector('h2').textContent = found[0]
  frame.src = path
  modal.showModal()
}
modal.querySelector('button').onclick = () => modal.close()
modal.onclose = () => frame.removeAttribute('src')
list.onclick = (e) => {
  const link = e.target.closest('a')
  if (!link || link.target) return
  document.querySelector('#toolbox').close()
  const path = link.getAttribute('href')
  if (!path.startsWith('#')) {
    e.preventDefault()
    openTool(path)
  }
}
