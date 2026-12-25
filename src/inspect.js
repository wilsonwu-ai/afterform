import * as T from 'three'
export const colors = {
  front: '#e8996e',
  back: '#89b5b0',
  sleeve: '#8baad0',
  capFront: '#83b7d4',
  capBack: '#b39bd1',
  neck: '#e4bd76',
  belt: '#e4bd76',
  cuff: '#e4bd76',
  skirttrue: '#c993ad',
  skirtfalse: '#91ac84',
}
const palette = ['#455069', '#ffcc32', '#ff7827', '#ed2530'].map((c) => new T.Color(c))
// Combine extension along the two grid directions with minimum girth expansion.
// Positions are sampled from the same vertices before and after posing or pulling.
export function inspectGrid(mesh, cols, rest, shortage, parts, part) {
  const geo = mesh.geometry,
    pos = geo.attributes.position
  const colorsOut = new T.Float32BufferAttribute(new Float32Array(pos.count * 3), 3)
  geo.setAttribute('color', colorsOut)
  mesh.material = new T.MeshStandardMaterial({
    vertexColors: true,
    side: T.DoubleSide,
    roughness: 0.82,
  })
  if (parts) {
    const pair =
      part === 'skirt'
        ? ['skirttrue', 'skirtfalse']
        : part === 'body'
          ? ['front', 'back']
          : [part, part]
    const hues = pair.map((k) => new T.Color(colors[k]))
    for (let i = 0; i < pos.count; i++) {
      const u = (i % (cols + 1)) / cols
      hues[u < 0.25 || u > 0.75 ? 1 : 0].toArray(colorsOut.array, i * 3)
    }
    return
  }
  const dist = (arr, i, j) =>
    Math.sqrt(
      (arr[i] - arr[j]) ** 2 + (arr[i + 1] - arr[j + 1]) ** 2 + (arr[i + 2] - arr[j + 2]) ** 2,
    )
  const edge = (i, j) => dist(pos.array, i, j) / Math.max(0.00001, dist(rest, i, j)) - 1
  const fixed = Float32Array.from({ length: pos.count }, (_, i) => shortage(rest[i * 3 + 1]))
  const refresh = () => {
    for (let k = 0; k < pos.count; k++) {
      const i = 3 * k,
        dx = k % (cols + 1) === cols ? -3 : 3,
        dy = (cols + 1) * (k + cols + 1 >= pos.count ? -3 : 3)
      const n = Math.max(fixed[k], edge(i, i + dx), edge(i, i + dy))
      palette[n >= 0.1 ? 3 : n >= 0.05 ? 2 : n >= 0.01 ? 1 : 0].toArray(colorsOut.array, i)
    }
    colorsOut.needsUpdate = true
  }
  refresh()
  return refresh
}
export function drawingPass(renderer, scene, camera) {
  const buffer = new T.WebGLRenderTarget(1, 1, { samples: 2 })
  const quad = new T.Scene(),
    lens = new T.OrthographicCamera(-1, 1, 1, -1, 0, 2)
  const uniforms = {
    src: { value: buffer.texture },
    px: { value: new T.Vector2() },
    mode: { value: 0 },
  }
  quad.add(
    new T.Mesh(
      new T.PlaneGeometry(2, 2),
      new T.ShaderMaterial({
        uniforms,
        vertexShader: 'varying vec2 xy;void main(){xy=uv;gl_Position=vec4(position.xy,0.,1.);}',
        fragmentShader: `uniform sampler2D src;uniform vec2 px;uniform int mode;varying vec2 xy;
    float tone(vec2 uv){vec4 c=texture2D(src,uv);return sqrt(max(0.,dot(c.rgb,vec3(.26,.60,.14))+1.-c.a));}
    void main(){
      float lum=tone(xy);
      float edge=length(vec2(tone(xy+vec2(px.x,0))-tone(xy-vec2(px.x,0)),tone(xy+vec2(0,px.y))-tone(xy-vec2(0,px.y))));
      float amount=mode==1?smoothstep(.026,.14,edge):1.-step(.42,lum);
      gl_FragColor=vec4(mix(vec3(.979,.971,.939),vec3(.11,.105,.1),amount),1.);
    }`,
      }),
    ),
  )
  return (mode) => {
    if (!mode) return renderer.render(scene, camera)
    const { width, height } = renderer.domElement
    buffer.setSize(width, height)
    uniforms.mode.value = mode
    uniforms.px.value.set(1.25 / width, 1.25 / height)
    renderer.setRenderTarget(buffer)
    renderer.render(scene, camera)
    renderer.setRenderTarget(null)
    renderer.render(quad, lens)
  }
}
