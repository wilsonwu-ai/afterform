import * as T from 'three'

// Dense surface Gaussians for Afterform's orthographic runway. The fitting
// mesh supplies opaque depth and the same UVs for GLB, inspection and edit
// mode. Evaluate the ellipsoids on the posed surface, without a separate
// reconstruction or depth sort of the opaque interior on every pose change.
const vertexShader = `
uniform sampler2D grid;
uniform sampler2D portrait;
uniform vec2 segments;
uniform vec2 resolution;
uniform vec2 pixel;
uniform vec3 keyDir, keyLight, rimLight;
uniform float curls, bob;
varying vec2 local;
varying vec4 tint;

vec3 surface(vec2 uv) {
  return texture2D(grid,(uv*segments+.5)/(segments+1.)).xyz;
}

void main(){
  float id=float(gl_InstanceID);
  vec2 ij=vec2(mod(id,resolution.x),floor(id/resolution.x));
  vec2 coord=(ij+.5)/resolution;
  vec2 stepUV=1./segments;
  vec3 p=surface(coord);
  vec3 a=surface(coord+vec2(stepUV.x,0.))-surface(coord-vec2(stepUV.x,0.));
  vec3 b=surface(coord+vec2(0.,stepUV.y))-surface(coord-vec2(0.,stepUV.y));
  vec3 n=normalize(cross(b,a));
  vec3 normal=normalMatrix*n;
  if (normal.z<-.04) {
    gl_Position=vec4(-2.,0.,0.,1.);
    return;
  }
  vec2 st=vec2(coord.x,1.-coord.y);
  vec3 rgb=textureLod(portrait,st,0.).rgb;
  float edge=smoothstep(.11,.25,abs(coord.x-.5));
  float hair=max(smoothstep(.045,.094,p.y),edge*smoothstep(-.075-.02*bob,.027,p.y));
  float wave=sin(coord.x*117.+p.y*29.)+.6*sin(coord.x*211.-p.y*44.);
  float seed=fract(52.982*fract(dot(ij,vec2(.06711056,.00583715))));
  float fly=hair*pow(seed,3.);
  float lift=.00048+fly*(.0035+.0018*wave+.0035*curls);
  p+=n*lift;
  vec3 center=(modelViewMatrix*vec4(p,1.)).xyz;
  float coverage=mix(.48,.55,hair);
  // Orthographic projection of the three axes of a 3D Gaussian. Form
  // the screen-space covariance and factor it to orient the quad.
  vec2 A=(normalMatrix*a).xy*(.5*coverage*segments.x/resolution.x);
  vec2 B=(normalMatrix*b).xy*(.5*coverage*segments.y/resolution.y)*(1.+fly*1.2);
  vec2 D=normal.xy*(.00028+.00035*fly);
  vec2 diag=A*A+B*B+D*D+pixel*pixel*.15;
  float xy=A.x*A.y+B.x*B.y+D.x*D.y;
  float xx=sqrt(diag.x);
  mat2 L=mat2(xx,xy/xx,0.,sqrt(max(0.,diag.y-xy*xy/diag.x)));
  local=position.xy*2.75;
  center.xy+=L*local;
  gl_Position=projectionMatrix*vec4(center,1.);
  vec3 wn=mat3(modelMatrix)*n;
  vec3 lighting=.84+.102*(keyLight*max(0.,dot(wn,keyDir))+rimLight*max(0.,dot(wn,normalize(vec3(-3.,4.,-3.)))));
  tint=vec4(rgb*lighting*(1.+hair*(seed-.5)*.13),mix(.72,.31,fly));
}
`
const fragmentShader = `
varying vec2 local;
varying vec4 tint;
void main(){
  float r2=dot(local,local);
  if(r2>7.55)discard;
  gl_FragColor=vec4(tint.rgb,tint.a*exp(-.5*r2));
  #include <colorspace_fragment>
}
`

export function portraitSplats(head, key, rim) {
  const { geometry, map, cols, rows, subject } = head.capture
  const gridData = new Uint16Array((cols + 1) * (rows + 1) * 4)
  const grid = new T.DataTexture(gridData, cols + 1, rows + 1, T.RGBAFormat, T.HalfFloatType)
  grid.minFilter = grid.magFilter = T.LinearFilter
  function setPose() {
    const attr = geometry.attributes.position.array
    for (let i = 0, k = 0; i < attr.length; i += 3, k += 4) {
      for (let j = 0; j < 3; j++) gridData[k + j] = T.DataUtils.toHalfFloat(attr[i + j])
    }
    grid.needsUpdate = true
  }
  setPose()
  const geo = new T.InstancedBufferGeometry()
  geo.setAttribute(
    'position',
    new T.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3),
  )
  geo.setIndex([0, 1, 2, 0, 2, 3])
  const pixel = new T.Vector2(),
    resolution = new T.Vector2()
  const mat = new T.ShaderMaterial({
    uniforms: {
      grid: { value: grid },
      portrait: { value: map },
      segments: { value: new T.Vector2(cols, rows) },
      resolution: { value: resolution },
      pixel: { value: pixel },
      keyDir: { value: key.position.clone().normalize() },
      keyLight: { value: key.color.clone().multiplyScalar(key.intensity) },
      rimLight: { value: rim.color.clone().multiplyScalar(rim.intensity) },
      bob: { value: subject === 0 ? 1 : 0 },
      curls: { value: subject === 1 ? 1 : 0 },
    },
    vertexShader,
    fragmentShader,
    transparent: true,
    depthWrite: false,
  })
  const mesh = new T.Mesh(geo, mat)
  mesh.frustumCulled = false
  mesh.matrixAutoUpdate = false
  mesh.matrix.copy(head.matrixWorld)
  mesh.matrixWorldNeedsUpdate = true
  mesh.name = 'Studio portrait detail'
  function update(cam, canvas) {
    const size = (cam.top - cam.bottom) / (cam.zoom * canvas.height)
    pixel.setScalar(size)
    const quality = size > 0.0014 ? 1 : size > 0.00078 ? 2 : canvas.width < 1000 ? 3 : 4
    resolution.set(192 * quality, 96 * quality)
    geo.instanceCount = resolution.x * resolution.y
    return geo.instanceCount
  }
  function dispose() {
    mesh.removeFromParent()
    geo.dispose()
    mat.dispose()
    grid.dispose()
  }
  return { mesh, update, dispose, setPose }
}
