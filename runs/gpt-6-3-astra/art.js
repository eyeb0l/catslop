import * as T from 'three';

export const V=T.Vector3, PI=Math.PI, tau=PI*2, {sin,cos,max,min,abs,pow,sqrt}=Math;
export const clamp=(v,a=0,b=1)=>min(b,max(a,v)), mix=(a,b,t)=>a+(b-a)*t;
export function seed(n){return ()=>((n=Math.imul(1664525,n)+1013904223>>>0)/4294967296)}
export const ink=0x30223b, white=0xfff8de, red=0xf03934, gold=0xffb416, sea=0x008caa;
export const uniforms={
  haze:{value:new T.Color()},sun:{value:new T.Vector3()},shade:{value:new T.Vector3()},
  hi:{value:new T.Vector3()},low:{value:new T.Vector3()},clock:{value:0},
  waterA:{value:new T.Vector3()},waterB:{value:new T.Vector3()},light:{value:new V(-.53,.75,.38).normalize()}
};
export function rgb(n){return new V(n>>16,(n>>8)&255,n&255).multiplyScalar(1/255)}
export function palette([top,horizon,fog,w1,w2,shade,sun]){
  for(let [k,v] of Object.entries({hi:top,low:horizon,haze:fog,waterA:w1,waterB:w2,shade,sun})) uniforms[k].value=rgb(v)
}
const paint=new T.ShaderMaterial({
  uniforms,vertexColors:true,side:T.DoubleSide,
  vertexShader:`
  uniform vec3 light,shade,sun;
  varying vec3 col;
  varying float depth;
  void main(){
    vec4 mv=modelViewMatrix*vec4(position,1.);
    vec3 N=normalize(normalMatrix*normal);
    float l=dot(N,mat3(viewMatrix)*light);
    float d=.20+.3*l+.39*smoothstep(-.13,.08,l)+.12*smoothstep(.66,1.,l);
    float rim=pow(1.-max(0.,dot(N,normalize(-mv.xyz))),3.)*max(0.,l+.24);
    col=color*mix(shade,sun,d)+vec3(.044,.035,.082)*(1.-d)+vec3(.18,.15,.10)*rim;
    depth=-mv.z;
    gl_Position=projectionMatrix*mv;
  }`,
  fragmentShader:`varying vec3 col; varying float depth; uniform vec3 haze;
  void main(){gl_FragColor=vec4(mix(col,haze,smoothstep(9.,168.,depth)*.96),1.);}`
});
const sphere=new T.SphereGeometry(1,20,14),small=new T.SphereGeometry(1,12,8),lowball=new T.IcosahedronGeometry(1,0), boxG=new T.BoxGeometry();
export function group(p,x=0,y=0,z=0){let g=new T.Group();p?.add(g);g.position.set(x,y,z);return g}
export function mesh(p,g,c,x=0,y=0,z=0,w=1,h=1,d=1){
  const m=new T.Mesh(g,paint);m.userData.c=c;m.scale.set(w,h,d);m.position.set(x,y,z);p.add(m);return m
}
export const ball=(p,c,...a)=>mesh(p,sphere,c,...a),bead=(p,c,...a)=>mesh(p,small,c,...a),rock=(p,c,...a)=>mesh(p,lowball,c,...a),box=(p,c,...a)=>mesh(p,boxG,c,...a);
const cylinders=new Map();
export function drum(p,c,x,y,z,r,h,t=1,n=12){
  const key=t+'/'+n;
  if(!cylinders.has(key))cylinders.set(key,new T.CylinderGeometry(t,1,1,n));
  return mesh(p,cylinders.get(key),c,x,y,z,r,h,r)
}
export function rod(p,c,a,b,r,t=1,n=8){
  let v=new V(...a),u=new V(...b),m=v.clone().lerp(u,.5);
  let obj=drum(p,c,...m.toArray(),r,v.distanceTo(u),t,n);
  obj.quaternion.setFromUnitVectors(new V(0,1,0),u.sub(v).normalize());return obj
}
export function line(p,c,pts,r,steps=12,n=7){
  let path=new T.CatmullRomCurve3(pts.map(v=>new V(...v)));
  return mesh(p,new T.TubeGeometry(path,steps,r,n,false),c)
}
// Closed horizontal elliptical rings [height, radiusX, radiusZ, x, z].
export function loft(p,c,rings,n=32){
  let verts=[],ids=[];
  rings.forEach(([y,w,d,x=0,z=0],j)=>{
    for(let i=0;i<n;i++){
      let a=i*tau/n; verts.push(x+w*sin(a),y,z+d*cos(a));
      let u=j*n+i,v=j*n+(i+1)%n;
      if(j)ids.push(u-n,v-n,u,v-n,v,u);
    }
  });
  let g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(verts,3));g.setIndex(ids);g.computeVertexNormals();return mesh(p,g,c);
}
// Bake local transforms and per-part pigment into one draw call. Keep indexed geometry.
export function bake(p){
  p.updateWorldMatrix(true,true);
  let inv=p.matrixWorld.clone().invert(),mat=new T.Matrix4(),norm=new T.Matrix3(),v=new V();
  let pos=[],nor=[],color=[],ix=[];
  p.traverse(m=>{
    if(!m.isMesh)return;
    mat.multiplyMatrices(inv,m.matrixWorld); norm.getNormalMatrix(mat);
    let {position,normal,color:col}=m.geometry.attributes,idx=m.geometry.index,off=pos.length/3;
    let c=rgb(m.userData.c);
    for(let i=0;i<position.count;i++){
      v.fromBufferAttribute(position,i).applyMatrix4(mat);pos.push(v.x,v.y,v.z);
      v.fromBufferAttribute(normal,i).applyNormalMatrix(norm);nor.push(v.x,v.y,v.z);
      if(col)c.fromBufferAttribute(col,i);
      color.push(c.x,c.y,c.z)
    }
    for(let i=0;i<(idx?idx.count:position.count);i++)ix.push(off+(idx?idx.array[i]:i));
  });
  let g=new T.BufferGeometry();
  for(let [key,ar] of Object.entries({position:pos,normal:nor,color}))g.setAttribute(key,new T.Float32BufferAttribute(ar,3));
  g.setIndex(ix);p.clear();p.add(new T.Mesh(g,paint));return p;
}
export function seaAndSky(scene){
  const sky=new T.Mesh(new T.SphereGeometry(225,32,16),new T.ShaderMaterial({
    side:T.BackSide,depthWrite:false,uniforms,
    vertexShader:`varying vec3 v;void main(){v=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec3 v;uniform vec3 hi,low;
    void main(){
      vec3 r=normalize(v);float y=clamp(r.y*2.2,0.,1.);
      vec3 sky=mix(low,hi,pow(y,.7));
      float sun=length(r-vec3(-.44,.265,-.86));
      gl_FragColor=vec4(sky+vec3(1.,.83,.46)*(.11/(.2+sun*5.)+.6*(1.-smoothstep(.081,.084,sun))),1.);
    }`
  }));sky.renderOrder=-2;scene.add(sky);
  const water=new T.Mesh(new T.PlaneGeometry(430,430),new T.ShaderMaterial({
    uniforms,
    vertexShader:`varying vec3 v;void main(){v=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(v,1.);}`,
    fragmentShader:`
    varying vec3 v; uniform vec3 waterA,waterB,haze;uniform float clock;
    float hash(vec2 p){vec3 p3=fract(p.xyx*.1031);p3+=dot(p3,p3.yzx+33.33);return fract((p3.x+p3.y)*p3.z);}
    float noise(vec2 p){
      vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
      return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
    }
    void main(){
      float t=clock;vec2 p=v.xz;
      float d=length(v-cameraPosition);
      float a=noise(p*vec2(.22,.47)+t*.2);
      float b=noise(p*vec2(.62,2.4)+vec2(t*.28,-t*.75)+a*1.8);
      float c=noise(p*vec2(1.4,6.)+vec2(-t*.36,t*.45)+a*3.);
      vec3 col=mix(waterB,waterA,smoothstep(.08,.94,.6*a+.25*b+.15*c-.15+min(d*.016,.42)));
      col+=vec3(.09,.10,.08)*smoothstep(.52,.56,a*.3+b*.5+c*.2);
      col+=vec3(.38,.29,.24)*smoothstep(.68,.72,b*.6+c*.4);
      col+=vec3(.85,.75,.61)*smoothstep(.80,.85,c*.46+b*.54);
      gl_FragColor=vec4(mix(col,haze,smoothstep(8.,128.,d)*.93),1.);
    }`
  }));
  water.rotation.x=-PI/2;scene.add(water);
  return (camera,time)=>{sky.position.copy(camera.position);water.position.set(0,0,camera.position.z-66);uniforms.clock.value=time}
}
export function shadow(p,x,z,w,d){
  const m=new T.Mesh(new T.CircleGeometry(1,26),new T.MeshBasicMaterial({color:0x073756,transparent:true,opacity:.38,depthWrite:false}));
  m.rotation.x=-PI/2;m.scale.set(w,d,1);m.position.set(x,.025,z);p.add(m);return m
}
