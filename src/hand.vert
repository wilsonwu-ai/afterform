attribute vec4 bones;
attribute vec4 weights;
attribute vec3 bary;
attribute float nail;
uniform mat4 pose[17];
varying vec3 vRest, vNormal, vBary, vWorld;
varying vec2 vDetail;

mat4 skin() {
  return pose[int(bones.x)]*weights.x + pose[int(bones.y)]*weights.y
       + pose[int(bones.z)]*weights.z + pose[int(bones.w)]*weights.w;
}

void main() {
  mat4 deform = skin();
  vec4 p = modelMatrix * deform * vec4(position,1.);
  vWorld = p.xyz;
  vNormal = normalize(normalMatrix * mat3(deform) * normal);
  vRest = position;
  vBary = bary;
  vDetail = vec2(nail, weights.x);
  gl_Position = projectionMatrix * viewMatrix * p;
}
