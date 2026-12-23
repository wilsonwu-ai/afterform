const entries = [
  ['Humanoit', 'Sculpt, dress and animate a character.', '5872/editor'],
  ['Handcraft', 'Browse and export 64 hand motions.', '5191/'],
  ['Mesh2Hair', 'Extract strands from a chroma-keyed bust.', '5192/'],
  ['NeDO Contour', 'Pull a dress against a deformable figure.', '5193/examples/contour/index.html'],
  ['NeDO gallery', 'Explore all six WebGPU simulations.', '5193/'],
]
const commands = [
  [
    'AC9 Cloth Sim',
    'Open the two-panel skirt in a fresh Blender session. Press Space to drape it.',
    'npm run cloth',
  ],
  [
    'Google GNM',
    'Turn a portrait into a GLB head and 68 OpenXR coefficients. Open the GLB from out/heads in Viewer.',
    'npm run head -- /path/to/portrait.jpg',
  ],
  [
    'charbaby',
    'Build from front, side, three-quarter and back images placed in references/.',
    'npm run charbaby -- init out/person references\nnpm run charbaby -- build out/person --cpu-only --pipe deterministic',
  ],
]
const list = document.querySelector('#tool-list')
list.innerHTML =
  entries
    .map(
      ([name, description, url]) =>
        '<a target="_blank" rel="noopener" href="http://127.0.0.1:' +
        url +
        '"><span><b>' +
        name +
        '</b><small>' +
        description +
        '</small></span>↗</a>',
    )
    .join('') +
  '<h3>From the project terminal</h3>' +
  commands
    .map(
      ([name, description, cmd]) =>
        '<details><summary>' +
        name +
        '</summary><p>' +
        description +
        '</p><pre>' +
        cmd +
        '</pre></details>',
    )
    .join('') +
  '<p>Local tools use the services started by <code>npm start</code>. See the README for setup.</p>'
