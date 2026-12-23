varying vec3 vRest, vNormal, vBary, vWorld;
varying vec2 vDetail;
uniform float time, sweep, direction;
uniform int fromLayer, toLayer;
uniform vec3 glow;

float hash(vec3 p){
  p=fract(p*vec3(.1031,.1030,.0973));
  p+=dot(p,p.yxz+33.33);
  return fract((p.x+p.y)*p.z);
}
float noise(vec3 v){
  vec3 i=floor(v), f=fract(v); f=f*f*(3.-2.*f);
  vec2 e=vec2(0,1);
  return mix(mix(mix(hash(i),hash(i+e.yxx),f.x),mix(hash(i+e.xyx),hash(i+e.yyx),f.x),f.y),
             mix(mix(hash(i+e.xxy),hash(i+e.yxy),f.x),mix(hash(i+e.xyy),hash(i+1.),f.x),f.y),f.z);
}
float sat(float x){return clamp(x,0.,1.);}
vec3 lightBox(vec3 r){
  float band=sin(5.*r.x+2.*r.z+1.);
  float bar=smoothstep(.85,.92,band);
  float top=smoothstep(.15,.4,r.y);
  float strip=smoothstep(.45,.6,abs(r.y))*(1.-smoothstep(.76,.82,abs(r.y)));
  return vec3(.022,.034,.055)+vec3(.25,.36,.5)*top+
         vec3(.72,.92,1.)*(bar*(.18+top)+strip*.65)+vec3(.2,.14,.07)*sat(-r.y);
}
vec3 shade(int k, vec3 n, float grid) {
  vec3 L=normalize(vec3(-.55,.69,.75));
  vec3 r=reflect(vec3(0,0,-1),n);
  float rim=pow(1.-abs(n.z),2.1);
  float diff=.36+.64*sat(.32+dot(n,L)*.68);
  float gloss=pow(sat(dot(r,L)),30.);
  float tip=smoothstep(.32,.78,vDetail.x);
  float joint=1.-smoothstep(.54,.99,vDetail.y);
  vec3 p=vRest;
  if(k==0){
    vec3 blue=vec3(.47,.81,.94);
    return blue*(.14+.75*grid)*(.32+.7*diff)+blue*(.22*rim+gloss*.21);
  }
  if(k==1){
    vec3 rainbow=.52+.48*cos(vec3(1.2,3.1,5.4)+p.y*3.2+p.x*2.5+2.*rim+n.x*1.5+time*.47);
    return (.17+rainbow*.83)*vec3(.91,1.,1.36)*(.64+.31*diff)+.36*gloss+rim*vec3(.32,.12,.42);
  }
  if(k==2) return vec3(.79,.775,.77)*diff+.09*gloss+.13*rim+.05*tip;
  if(k==3){
    float metal=(1.-smoothstep(-1.14,-1.,p.y+joint*.026));
    return mix(vec3(.32,.45,.56)*diff+vec3(.47,.73,1.)*rim,vec3(.15,.126,.13),metal)
          + lightBox(r)*mix(vec3(.65,.8,.92),vec3(.98,.74,.58),metal)+.2*tip;
  }
  if(k==4){
    float core=smoothstep(.04,.9,joint)*.8+.35*smoothstep(-.95,-.1,p.y);
    vec3 fire=mix(vec3(.8,.195,.063),vec3(.095,.04,.14),sat(core+.25*(1.-diff)));
    return fire+vec3(1.25,.57,.17)*(rim+.35*tip)+vec3(.22,.11,.08)*gloss;
  }
  vec3 skin=mix(vec3(.94,.83,.79),vec3(.88,.57,.55),sat(joint*.35+tip+.18*(1.-smoothstep(-1.6,-1.,p.y))));
  return skin*diff+vec3(.10,.065,.08)*rim+(.13+.46*tip)*gloss+(hash(p*1700.)-.5)*.024;
}
void main(){
  vec3 n=normalize(vNormal);
  vec3 fw=max(fwidth(vBary),vec3(.00001));
  vec3 edges=smoothstep(vec3(.0),fw*.95,vBary);
  float grid=1.-min(min(edges.x,edges.y),edges.z);
  vec3 p=vRest;
  float f= (noise(p*7.+time)-.5)*.11+(noise(p*24.-time*1.5)-.5)*.026;
  float d=direction*(p.y-sweep)+f;
  vec3 c=shade(d>0.?fromLayer:toLayer,n,grid);
  float a=abs(d);
  float electricity=exp(-a*98.)+.23*exp(-a*18.);
  float echo=abs(d+.135+f*1.6);
  c+=glow*(electricity*2.45+.6*exp(-echo*150.)+.23*exp(-abs(d-.055-f)*110.));
  c+=vec3(1.)*exp(-a*220.)*2.;
  float fade=1.-smoothstep(1.15,1.62,p.y);
  gl_FragColor=vec4(c,fade);
}
