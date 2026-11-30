/* All texture inputs are synthesized here. The two floating-point channels of the
   relief normal, roughness, and metalness are baked independently of the albedo. */
const fullTriangle=`#version 300 es
precision highp float;
out vec2 screen;
void main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);screen=p;gl_Position=vec4(p*2.-1.,.9999,1.);}`;
const noiseLib=`
uniform sampler2D randomField;
float noise2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return textureLod(randomField,(i+f+.5)/256.,0.).r;}
float fractal(vec2 p){
 float a=.52,v=0.;mat2 m=mat2(1.64,1.22,-1.22,1.64);
 for(int i=0;i<5;i++){v+=a*noise2(p);p=m*p+vec2(13.1,7.6);a*=.49;}return v;
}
`;
const materialBake=`#version 300 es
precision highp float;
in vec2 screen;
uniform int layer;
layout(location=0) out vec4 paint;
layout(location=1) out vec4 finish;
`+noiseLib+`
void main(){
 vec2 uv=screen;float id=float(layer);vec2 off=vec2(id*17.71,id*8.31);
 float low=fractal(uv*3.+off),cloud=fractal(uv*13.+off),speck=noise2(uv*149.+off),dust=noise2(uv*274.+off);
 float rough=.75,metal=0.,height=.4,bump=2.4;vec3 rgb=vec3(.53,.37,.235);
 bool board=layer==0||layer==1||layer==2||layer==3||layer==19||layer==23||(layer>=24&&layer<=31)||layer==33;
 if(board){
  vec2 knotPos=vec2(.23+.46*noise2(off+11.),.20+.56*noise2(off+29.));
  vec2 k=(uv-knotPos)*vec2(1.,.42);float r=length(k);
  float deform=.008*sin(uv.y*5.+id)+.023*fractal(uv*vec2(2.4,4.3)+off)+sign(k.x)*.029*exp(-r*r*88.);
  float axial=uv.x+deform;
  float ring=.5+.5*sin((axial*20.+noise2(vec2(axial*9.,uv.y*2.4)+off)*1.1)*6.283);
  float fibre=noise2(vec2(axial*95.,uv.y*5.2)+off);
  float hair=noise2(vec2(axial*252.,uv.y*13.)+off);
  float knot=(.5+.5*cos(r*235.+2.9*cloud))*exp(-r*r*305.);
  float split=pow(clamp(1.-hair,0.,1.),8.)*smoothstep(.24,.65,low);
  float line=pow(ring,8.)*.062+pow(1.-fibre,6.)*.090+knot*.245+split*.53;
  vec3 wood=mix(vec3(.38,.257,.180),vec3(.706,.551,.406),clamp(.40*low+.35*cloud+.25*fibre,0.,1.));
  wood+=vec3(.92,.77,.60)*((fibre-.5)*.18+(hair-.5)*.12+(dust-.5)*.048-line);
  height=.47+.12*ring+.13*fibre+.065*hair-line*.84;rough=.63+.20*cloud;
  if(layer>=28&&layer<=31)wood=mix(wood,vec3(dot(wood,vec3(.32,.53,.15)))*vec3(1.17,1.02,.90),.37);
  if(layer==19){
   vec2 q=(uv-.5)*vec2(1.02,.89);float rr=length(q)+.019*low+.011*cloud;
   float ann=.5+.5*sin(rr*175.+1.1*sin(rr*23.));
   float ray=pow(.5+.5*cos(atan(q.y,q.x)*11.+.12*sin(rr*11.)),52.)*smoothstep(.19,.52,rr);
   wood=mix(vec3(.40,.24,.135),vec3(.76,.57,.36),.26+.53*ann+.14*cloud)-ray*.23;
   height=.36+.23*ann-.28*ray;
  }
  if(layer==3){
   float bark=pow(.5+.5*cos((axial*12.+.65*low+.45*cloud)*6.283),3.);
   wood=mix(vec3(.27,.166,.108),vec3(.53,.36,.21),.31+.35*fibre+.19*cloud)-bark*.135;
   height=.42+.34*fibre-.36*bark;rough=.86;bump=3.4;
  }
  bool enamel=layer==1||layer==2||(layer>=24&&layer<=27)||layer==33;
  if(enamel){
   bool shingle=layer==2||(layer>=24&&layer<=27);
   vec3 green=shingle?mix(vec3(.190,.353,.319),vec3(.405,.507,.411),low):mix(vec3(.155,.33,.283),vec3(.36,.48,.367),low);
   if(layer==24)green*=vec3(.79,.82,.83);
   if(layer==26)green*=vec3(1.09,1.02,.89);
   if(layer==27)green*=vec3(.77,.91,.94);
   if(layer==33)green=mix(green,vec3(.39,.415,.34),.42);
   green+=vec3((hair-.5)*.095+(cloud-.5)*.11+(dust-.5)*.025);
   float edge=min(min(uv.x,1.-uv.x),min(uv.y,1.-uv.y));
   float damage=.45*cloud+.28*low+.17*fibre+.10*speck+split*.47+.17*exp(-edge*(shingle?27.:46.));
   float exposed=smoothstep(shingle?.587:.585,shingle?.696:.675,damage);
   vec3 raw=mix(wood,vec3(.435,.245,.138),.21);
   wood=mix(green,raw,exposed);
   height+=.165*(1.-exposed);rough=mix(.57+.14*low,.83,exposed);bump=3.8;
  }
  rgb=wood;
 }else if(layer==4||layer==12||layer==13||layer==14){
  bool brass=layer==12,iron=layer==13,pewter=layer==14;
  vec3 alloy=brass?vec3(.78,.53,.225):iron?vec3(.274,.266,.239):pewter?vec3(.57,.572,.53):vec3(.74,.422,.252);
  float hammer=noise2(uv*37.+off)*.49+noise2(uv*19.+off)*.51;
  float corrosion=fractal(uv*6.7+off)*.57+cloud*.23+speck*.20;
  float oxide=smoothstep(iron?.52:.606,.732,corrosion);
  vec3 patina=brass?vec3(.257,.322,.225):iron?vec3(.378,.197,.102):pewter?vec3(.285,.309,.29):vec3(.235,.389,.337);
  rgb=mix(alloy*(.85+.14*hammer+.07*dust),patina*(.80+.32*cloud),oxide*(pewter?.43:.88));
  float pit=pow(max(0.,speck-.64)*2.78,3.);
  height=.37+.28*hammer-.32*pit+oxide*.10;rough=mix(.27+.17*hammer,.79,oxide);metal=mix(.93,.15,oxide);bump=2.35;
 }else if(layer==5){
  float phase=6.283*(uv.x*3.+uv.y*4.0+.035*sin(uv.y*12.566));
  float strand=.5+.5*cos(phase);float thread=.5+.5*cos(6.283*(uv.x*34.+uv.y*44.)+sin(phase)*1.45);
  rgb=mix(vec3(.332,.242,.153),vec3(.716,.585,.409),.23+.46*strand+.18*thread+.12*cloud);
  height=.3+.34*strand+.16*thread+.04*speck;rough=.88;bump=2.5;
 }else if(layer==6||layer==20||layer==34||layer==35){
  float warp=.5+.5*sin(uv.x*6.283*87.+.7*noise2(uv*65.));
  float weft=.5+.5*sin(uv.y*6.283*73.+.6*noise2(uv*83.));
  float weave=mix(warp,weft,step(0.,sin(87.*6.283*uv.x)*sin(73.*6.283*uv.y)));
  vec3 linen=layer==34?vec3(.68,.300,.147):layer==35?vec3(.84,.355,.095):vec3(.844,.746,.568);
  if(layer==20){
   float stripe=uv.x+.132*(uv.y-.48);float dye=smoothstep(.63,.646,stripe)*(1.-smoothstep(.705,.718,stripe))+
     smoothstep(.754,.764,stripe)*(1.-smoothstep(.777,.787,stripe));
   linen=mix(vec3(.875,.809,.685),vec3(.68,.31,.18),dye*.92);
  }
  float mildew=smoothstep(.59,.75,low*.44+cloud*.37+speck*.19);
  if(layer==34){
   float edge=min(min(uv.x,1.-uv.x),min(uv.y,1.-uv.y));
   float seam=exp(-edge*30.)*(.28+.72*smoothstep(.42,.66,cloud*.58+speck*.42));
   linen=mix(linen,vec3(.72,.51,.33),.72*seam+.095*low);
  }
  rgb=linen*(.82+.16*weave+.12*cloud-.27*mildew);height=.32+.24*weave+.11*cloud;rough=.92;bump=2.6;
 }else if(layer==7||layer==15){
  float wheel=.5+.5*sin(uv.y*6.283*36.+1.2*low+.3*noise2(uv*49.));
  rgb=mix(vec3(.52,.257,.147),vec3(.77,.47,.31),.49*low+.25*cloud+.14*speck+.12*wheel);
  if(layer==15)rgb=mix(vec3(.227,.302,.266),vec3(.42,.53,.44),cloud);
  height=.34+.18*wheel+.12*speck+.05*cloud;rough=layer==15?.34:.76;bump=1.85;
 }else if(layer==8){
  float pit=pow(1.-speck,8.),age=smoothstep(.56,.71,.45*cloud+.33*low+.22*speck);
  rgb=mix(vec3(.845,.382,.133)*(.88+.18*low),vec3(.367,.288,.201),age*.95+pit*.045);
  height=.43+.10*speck-.20*pit-.09*age;rough=.50+.23*age;metal=.08+.23*age;bump=2.5;
 }else if(layer==9||layer==32||layer==16){
  rgb=layer==16?vec3(.96,.92,.72):mix(vec3(.70,.325,.092),vec3(1.,.727,.271),.30+.48*low+.20*cloud);
  height=.5+.025*cloud;rough=.18+.08*cloud;metal=.03;bump=.65;
 }else if(layer==11||layer==17){
  float rib=exp(-abs(uv.x-.5)*70.),vein=.5+.5*cos((uv.y*11.-abs(uv.x-.5)*3.4)*6.283);
  rgb=mix(vec3(.148,.253,.066),vec3(.433,.535,.137),.46*low+.27*cloud+.15*uv.y+.115*vein);
  rgb+=vec3(.104,.098,.013)*rib;height=.33+.25*rib+.065*vein;rough=.57+.16*low;bump=2.4;
 }else if(layer==18){
  rgb=vec3(.94,.879,.714)*(.9+.10*cloud);height=.50+.032*cloud;rough=.76;
 }else{
  rgb=mix(vec3(.128,.086,.058),vec3(.28,.192,.115),.55*cloud+.45*speck);height=.35+.24*speck;rough=.94;
 }
 vec3 tn=normalize(vec3(-dFdx(height)*bump,-dFdy(height)*bump,1.));
 paint=vec4(clamp(rgb,0.,1.),rough);finish=vec4(tn.xy*.5+.5,metal,clamp(height,0.,1.));
}`;
function makeNoiseTexture(){
 const bytes=new Uint8Array(256*256*4);let h=0x45bae32;
 for(let i=0;i<bytes.length;i++){h^=h<<13;h^=h>>>17;h^=h<<5;bytes[i]=h>>>24}
 const tex=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,tex);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,256,256,0,gl.RGBA,gl.UNSIGNED_BYTE,bytes);
 for(const k of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,k,gl.LINEAR);
 for(const k of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,k,gl.REPEAT);
 return tex
}
async function materialArrays(onLayersBaked){
 const size=384,count=36;
 function allocate(){
  const t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D_ARRAY,t);gl.texStorage3D(gl.TEXTURE_2D_ARRAY,9,gl.RGBA8,size,size,count);
  gl.texParameteri(gl.TEXTURE_2D_ARRAY,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);gl.texParameteri(gl.TEXTURE_2D_ARRAY,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
  for(const k of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D_ARRAY,k,gl.MIRRORED_REPEAT);
  if(aniso)gl.texParameterf(gl.TEXTURE_2D_ARRAY,aniso.TEXTURE_MAX_ANISOTROPY_EXT,Math.min(4,gl.getParameter(aniso.MAX_TEXTURE_MAX_ANISOTROPY_EXT)));
  return t
 }
 const albedo=allocate(),pbr=allocate(),fb=gl.createFramebuffer(),baker=compile(fullTriangle,materialBake);
 gl.bindFramebuffer(gl.FRAMEBUFFER,fb);gl.drawBuffers([gl.COLOR_ATTACHMENT0,gl.COLOR_ATTACHMENT1]);
 gl.disable(gl.DEPTH_TEST);gl.disable(gl.BLEND);gl.viewport(0,0,size,size);gl.useProgram(baker.p);bindTex(baker,'randomField',noiseTex,0);gl.bindVertexArray(null);
 for(let i=0;i<count;i++){
  gl.framebufferTextureLayer(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,albedo,0,i);
  gl.framebufferTextureLayer(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT1,pbr,0,i);
  if(i===0&&gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)throw Error('材质烘焙缓冲区不可用');
  gl.uniform1i(baker.loc.layer,i);gl.drawArrays(gl.TRIANGLES,0,3);
  if(onLayersBaked&&(i+1)%6===0)await onLayersBaked((i+1)/count);
 }
 gl.bindFramebuffer(gl.FRAMEBUFFER,null);for(const t of [albedo,pbr]){gl.bindTexture(gl.TEXTURE_2D_ARRAY,t);gl.generateMipmap(gl.TEXTURE_2D_ARRAY)}
 gl.deleteFramebuffer(fb);gl.deleteProgram(baker.p);return [albedo,pbr]
}
const skyBake=`#version 300 es
precision highp float;
in vec2 screen;out vec4 color;
`+noiseLib+`
const float PI=3.14159265359;
float noise3(vec3 p){
 vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
 vec2 xy=i.xz+vec2(37.,63.)*i.y+f.xz+.5;
 return mix(textureLod(randomField,xy/256.,0.).g,textureLod(randomField,(xy+vec2(37.,63.))/256.,0.).g,f.y);
}
float cumulus(vec3 p){
 return .515*noise3(p)+.264*noise3(p*2.07+vec3(9.,2.,15.))+.134*noise3(p*4.19+vec3(27.,12.,2.))+
        .065*noise3(p*8.51+vec3(5.,23.,39.))+.022*noise3(p*17.3+vec3(47.,2.,71.));
}
void main(){
 float az=(screen.x-.5)*2.*PI,el=screen.y*.5*PI;
 vec3 rd=vec3(sin(az)*cos(el),sin(el),-cos(az)*cos(el)),sun=normalize(vec3(-.295,.024,-.955));
 float separation=acos(clamp(dot(normalize(rd.xz+vec2(.000001)),normalize(sun.xz)),-1.,1.));
 float warm=exp(-pow(separation/.47,2.)),h=rd.y;
 vec3 zenith=mix(vec3(.337,.497,.701),vec3(.60,.55,.716),.45*warm);
 vec3 haze=mix(vec3(.609,.645,.754),vec3(1.,.677,.412),warm);
 vec3 sky=mix(haze,zenith,pow(clamp(h*1.37,0.,1.),.54));
 // Intersection with two apparent cloud heights includes a curvature term near the horizon.
 vec2 p0=rd.xz/(.081+h)*1.63;
 float cirrus=fractal((rd.xz+vec2(.19,.72))/(h+.19)*vec2(3.4,7.2)+vec2(47.,31.));
 sky=mix(sky,vec3(.787,.733,.774)+vec3(.13,.02,-.035)*warm,smoothstep(.53,.70,cirrus)*.40);
 float big=fractal(p0*.50+vec2(64.,17.)),cover=smoothstep(.29,.62,big);
 vec2 drift=vec2(fractal(p0*.27+74.),fractal(p0*.34+32.))*.71;
 vec3 dark=mix(vec3(.385,.424,.557),vec3(.616,.480,.562),warm);
 vec3 light=mix(vec3(.843,.714,.740),vec3(1.,.707,.538),.22+.78*warm);
 vec3 sum=vec3(0.);float trans=1.;
 for(int i=0;i<9;i++){
  float z=(float(i)+.5)/9.;float band=smoothstep(.0,.21,z)*(1.-smoothstep(.64,1.,z));
  vec2 q=p0*(1.+.17*z)+drift+vec2(18.7,32.3);
  vec3 p=vec3(q.x*1.23,z*.96+7.4,q.y*.95);
  float field=cumulus(p),den=clamp((field*.72+big*.28+band*.147-.552)*5.3,0.,1.)*cover;
  float toward=cumulus(p+vec3(-.117,.055,-.19));
  float lighting=clamp(.39+(field-toward)*6.0+.22*z+.12*(1.-den),0.,1.);
  vec3 tint=mix(dark,light,pow(lighting,.96));
  tint+=vec3(.147,.068,.030)*smoothstep(.51,.86,lighting)*(1.-.63*den)*(.38+.62*warm);
  float a=1.-exp(-den*(.46+.18*(1.-h)))*1.;
  sum+=trans*a*tint;trans*=1.-a;
 }
 sky=mix(sky,sum+trans*sky,smoothstep(.002,.031,h));
 float angle=acos(clamp(dot(sun,rd),-1.,1.));
 sky+=vec3(.49,.208,.054)*exp(-angle*17.)*(.36+.64*trans);
 float disk=1.-smoothstep(.0062,.0076,angle);
 sky=mix(sky,vec3(1.,.975,.723),disk*(.87+.13*trans));color=vec4(clamp(sky,0.,1.),1.-trans);
}
`;
function bakePlane(fragment,width,height,repeatX,repeatY){
 const p=compile(fullTriangle,fragment),tex=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,tex);
 gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,width,height,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,repeatX?gl.REPEAT:gl.CLAMP_TO_EDGE);
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,repeatY?gl.REPEAT:gl.CLAMP_TO_EDGE);
 const f=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,f);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,tex,0);
 if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)throw Error('环境烘焙缓冲区不可用');
 gl.viewport(0,0,width,height);gl.disable(gl.DEPTH_TEST);gl.useProgram(p.p);
 if(p.loc.randomField)bindTex(p,'randomField',noiseTex,0);
 gl.bindVertexArray(null);gl.drawArrays(gl.TRIANGLES,0,3);gl.bindFramebuffer(gl.FRAMEBUFFER,null);
 gl.bindTexture(gl.TEXTURE_2D,tex);gl.generateMipmap(gl.TEXTURE_2D);gl.deleteFramebuffer(f);gl.deleteProgram(p.p);return tex
}

/* Bake local sky visibility into the fourth vertex-colour channel. A coarse
   occupancy field is shared by all of the planks, joinery and other meshes. */
function bakeVertexOcclusion(v,idx){
 const cell=.082,inv=1/cell,nx=104,ny=64,nz=67,ox=-3.37,oy=-.24,oz=-2.76;
 const vox=new Uint8Array(nx*ny*nz),stride=16;
 function cellIndex(x,y,z){
  const ix=Math.floor((x-ox)*inv),iy=Math.floor((y-oy)*inv),iz=Math.floor((z-oz)*inv);
  return ix<0||iy<0||iz<0||ix>=nx||iy>=ny||iz>=nz?-1:ix+nx*(iz+nz*iy)
 }
 function fill(x,y,z){const k=cellIndex(x,y,z);if(k>=0)vox[k]=1}
 for(let i=0;i<idx.length;i+=3){
  const a=idx[i]*stride,b=idx[i+1]*stride,c=idx[i+2]*stride,mat=v[a+8]|0;
  if(mat===18||mat===11||mat===17)continue;
  const x=v[a],y=v[a+1],z=v[a+2],ux=v[b]-x,uy=v[b+1]-y,uz=v[b+2]-z,vx=v[c]-x,vy=v[c+1]-y,vz=v[c+2]-z;
  const n=Math.min(64,Math.max(1,Math.ceil(Math.max(Math.hypot(ux,uy,uz),Math.hypot(vx,vy,vz),Math.hypot(ux-vx,uy-vy,uz-vz))*inv*1.30)));
  for(let j=0;j<=n;j++)for(let k=0;k<=n-j;k++)fill(x+(j*ux+k*vx)/n,y+(j*uy+k*vy)/n,z+(j*uz+k*vz)/n);
 }
 const rays=[[.19,.95,.24],[-.68,.67,.31],[.78,.54,.32],[-.10,.59,-.81],[.37,.69,-.62],[-.89,.40,-.18],[.02,.34,.94],[.95,.30,-.09],[-.40,.86,-.29]];
 const distances=[.11,.19,.31,.47,.68,.95],weights=[1.,.92,.80,.62,.41,.23],cache=new Map();
 for(let q=0;q<v.length;q+=stride){
  const x=v[q],y=v[q+1],z=v[q+2],base=cellIndex(x,y,z);
  if(base<0)continue;
  let dx=v[q+3],dy=v[q+4],dz=v[q+5];
  // Orient open sheets toward their outside; cabinet corners retain their own normals.
  const dominant=Math.abs(dy)>.73?1:Math.abs(dx)>Math.abs(dz)?0:2;
  if(dominant===1&&dy<0&&y>2.42){dx=-dx;dy=-dy;dz=-dz}
  if(dominant===2&&dz*(z+.5)<0){dx=-dx;dy=-dy;dz=-dz}
  if(dominant===0&&dx*(x-.13)<0){dx=-dx;dy=-dy;dz=-dz}
  const sign=dominant===0?dx:dominant===1?dy:dz,key=base*6+dominant*2+(sign<0?1:0);
  let access=cache.get(key);
  if(access===undefined){
   const px=x+dx*.084,py=y+dy*.084,pz=z+dz*.084;let blocked=0,tot=0;
   for(const r of rays){
    const weight=.45+.55*Math.max(0.,r[0]*dx+r[1]*dy+r[2]*dz);tot+=weight;
    for(let j=0;j<distances.length;j++){
     const t=distances[j],n=cellIndex(px+r[0]*t,py+r[1]*t,pz+r[2]*t);
     if(n>=0&&n!==base&&vox[n]){blocked+=weights[j]*weight;break}
    }
   }
   access=clamp(1.-.66*blocked/tot,.39,1.);cache.set(key,access);
  }
  v[q+15]*=access;
 }
}
// Four narrow directional spectra. Bake each spatial slope once and transport
// it at its deep-water phase velocity. Relative phases evolve continuously.
function spectralWater(){
 const n=128,layers=4,total=n*n,pixels=new Uint8Array(4*total*layers);
 const coeffR=new Float32Array(total),coeffI=new Float32Array(total);
 const swaps=new Uint8Array(n),cs=new Float64Array(n),sn=new Float64Array(n);
 let seed=0x16527;
 const random=()=>{seed=(Math.imul(1664525,seed)+1013904223)>>>0;return (seed+.5)/4294967296};
 for(let i=0;i<n;i++){
  let a=i,b=0;for(let j=1;j<n;j*=2){b=b*2+(a&1);a>>=1}swaps[i]=b;
  cs[i]=Math.cos(TAU*i/n);sn[i]=Math.sin(TAU*i/n);
 }
 function transform(start,stride){
  for(let i=0;i<n;i++)if(i<swaps[i]){
   const a=start+i*stride,b=start+swaps[i]*stride,r=coeffR[a],im=coeffI[a];
   coeffR[a]=coeffR[b];coeffI[a]=coeffI[b];coeffR[b]=r;coeffI[b]=im;
  }
  for(let size=2;size<=n;size*=2){const half=size/2;
   for(let k=0;k<half;k++){const c=cs[k*n/size],s=sn[k*n/size];
    for(let j=k;j<n;j+=size){const a=start+j*stride,b=a+half*stride,r=c*coeffR[b]-s*coeffI[b],im=c*coeffI[b]+s*coeffR[b];
     coeffR[b]=coeffR[a]-r;coeffI[b]=coeffI[a]-im;coeffR[a]+=r;coeffI[a]+=im;}
   }
  }
 }
 const values=new Float32Array(total*3);
 for(let layer=0;layer<layers;layer++){
  coeffR.fill(0);coeffI.fill(0);
  // In texture space waves primarily run along +X. Each layer is rotated into
  // its own direction in the material. Dispersion is resolved between bands.
  for(let z=0;z<n;z++)for(let x=0;x<n;x++){
   const i=z*n+x,j=(n-z)%n*n+(n-x)%n;if(i>=j)continue;
   const kx=x>n/2?x-n:x,kz=z>n/2?z-n:z,k=Math.hypot(kx,kz);
   const peak=5.3+layer*.76,band=Math.exp(-.5*(Math.log(k/peak)/.52)**2);
   const amp=band*(.13+.87*(kx/k)**4)/Math.pow(k,1.26)*Math.sqrt(-2*Math.log(random())),p=TAU*random();
   coeffR[i]=coeffR[j]=amp*Math.cos(p);coeffI[i]=amp*Math.sin(p);coeffI[j]=-coeffI[i];
  }
  for(let j=0;j<n;j++)transform(j*n,1);for(let j=0;j<n;j++)transform(j,n);
  let sVar=0,hVar=0;
  for(let z=0;z<n;z++)for(let x=0;x<n;x++){
   const i=z*n+x,k=3*i,a=coeffR[z*n+(x+1)%n]-coeffR[z*n+(x+n-1)%n],b=coeffR[((z+1)%n)*n+x]-coeffR[((z+n-1)%n)*n+x];
   values[k]=a;values[k+1]=b;values[k+2]=coeffR[i];sVar+=a*a+b*b;hVar+=coeffR[i]**2;
  }
  const slope=.14/Math.sqrt(sVar/(2*total)),height=.14/Math.sqrt(hVar/total);
  for(let i=0;i<total;i++){
   const k=(layer*total+i)*4,a=i*3;
   pixels[k]=255*clamp(.5+values[a]*slope,0,1);pixels[k+1]=255*clamp(.5+values[a+1]*slope,0,1);
   pixels[k+2]=255*clamp(.5+values[a+2]*height,0,1);pixels[k+3]=255;
  }
 }
 const t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D_ARRAY,t);gl.texStorage3D(gl.TEXTURE_2D_ARRAY,8,gl.RGBA8,n,n,layers);
 gl.texSubImage3D(gl.TEXTURE_2D_ARRAY,0,0,0,0,n,n,layers,gl.RGBA,gl.UNSIGNED_BYTE,pixels);
 gl.texParameteri(gl.TEXTURE_2D_ARRAY,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);gl.texParameteri(gl.TEXTURE_2D_ARRAY,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
 if(aniso)gl.texParameterf(gl.TEXTURE_2D_ARRAY,aniso.TEXTURE_MAX_ANISOTROPY_EXT,Math.min(4,gl.getParameter(aniso.MAX_TEXTURE_MAX_ANISOTROPY_EXT)));
 gl.generateMipmap(gl.TEXTURE_2D_ARRAY);return t;
}

;
/* Model coordinates are in metres. The bow faces +Z, starboard is +X. */
const FOCAL=2000, CAM_Z=10.95, CAM_Y=1.5, HORIZON=555;
const add=(a,b)=>a.map((x,i)=>x+b[i]), sub=(a,b)=>a.map((x,i)=>x-b[i]), mul=(a,b)=>a.map(x=>x*b);
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2], cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const norm=a=>mul(a,1/(Math.hypot(...a)||1)), lerp=(a,b,t)=>a+(b-a)*t;
const mix3=(a,b,t)=>a.map((x,i)=>lerp(x,b[i],t)), clamp=(x,lo,hi)=>Math.min(hi,Math.max(lo,x));
const PI=Math.PI, TAU=2*PI;
function ref(x,y,z){const k=(CAM_Z-z)/FOCAL;return [(x-768)*k, CAM_Y+(HORIZON-y)*k,z]}
function pixel(p){return [768+FOCAL*p[0]/(CAM_Z-p[2]),HORIZON-FOCAL*(p[1]-CAM_Y)/(CAM_Z-p[2])]}
let seed=726018;
function rand(){seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/4294967296}
const range=(a,b)=>lerp(a,b,rand());
const W=0, PAINT=1,TILE=2,LOG=3,COPPER=4,ROPE=5,SAIL=6,POT=7,FLOAT=8,GLASS=9,DARK=10,LEAF=11;
const R_WALL=12,B_WALL=13,L_WALL=14,R_WIN=15,B_WIN=16,GRAIN=19,CLOTH=20,DORMER=21,LIFE=22,BARREL=23;
const vertices=[],indices=[],mistVertices=[],mistIndices=[],glassVertices=[],glassIndices=[],surfVertices=[],surfIndices=[],glowVertices=[],glowIndices=[];
let V=vertices,I=indices,sewnDetail=false;
function surface(id,weather=1,tint=1,mode=0){return [id,weather,tint,mode]}
const wood=surface(W), darkwood=surface(W,1,.70), teal=surface(PAINT), tile=surface(TILE), bark=surface(LOG), metal=surface(COPPER), rope=surface(ROPE), amber=surface(GLASS);
const flexRecords=[];
const plantRigs=[];
let plantRig=null;
function plantAt(root,span,axis=[0,1,0],hanging=false){
 const rig={root,axis,span:Math.max(.035,span),hanging,id:plantRigs.length,blade:false};
 plantRigs.push(rig);return rig;
}
function flagRest(u,v){
  const fork=u>.80?(.65-Math.abs(v-.50))*Math.pow((u-.80)/.20,1.15)*18:0;
  const x=lerp(1173,1348,u)-fork;
  const y=lerp(68+73*u+7*Math.sin(u*TAU),115+35*u+7*Math.sin(u*TAU-.4),v);
  return ref(x,y,-1.465+.113*Math.sin(u*PI*3.2-.35)+.035*Math.sin(v*PI+u*7))

}
function sailRest(u,v){
  const headX=1171+207*u,headY=209+85*u+8*Math.sin(PI*u);
  const footX=1161+188*u+11*Math.sin(PI*u);
  const fray=(Math.sin(u*72.4)*.52+Math.sin(u*131.)*.48)*6+15*Math.max(0,Math.sin(47*u+1.4))**9;
  const footY=487-84*u-41*u*u;
  const x=lerp(headX,footX,v)+9*Math.sin(PI*v)*(1-u);
  const y=lerp(headY,footY,v)+fray*v**8;
  const z=-1.36-1.13*u+.25*Math.sin(PI*u)*Math.sin(PI*v)+.077*Math.sin(u*20+v*4)*Math.sin(PI*v)+.032*v;
  return ref(x,y,z)
 }
function sailBinding(p){
 const [x,y]=pixel(p);
 let u=clamp((x-1171)/207,0,1),v=0;
 for(let i=0;i<5;i++){
  const top=209+85*u+8*Math.sin(PI*u),bottom=487-84*u-41*u*u;
  const fray=(Math.sin(u*72.4)*.52+Math.sin(u*131)*.48)*6+15*Math.max(0,Math.sin(47*u+1.4))**9;
  v=clamp((y-top-fray*v**8)/(bottom-top),0,1);
  const predicted=lerp(1171+207*u,1161+188*u+11*Math.sin(PI*u),v)+9*Math.sin(PI*v)*(1-u);
  u=clamp(u+(x-predicted)/Math.max(140,lerp(207,188+11*PI*Math.cos(PI*u),v)-9*Math.sin(PI*v)),0,1);
 }
 return [u,v];
}

function vertex(p,n,uv,m){
 const i=V.length/16,x=p[0],y=p[1],z=p[2];
 const broad=.5+.5*Math.sin(x*2.17+z*2.64+y*2.16+.67*Math.sin(z*4.2-x));
 const fade=.5+.5*Math.sin(6.14*x-4.31*z+y*.85);
 const exposed=clamp((y-.32)/2.7,0,1),foot=clamp((y-.52)/.19,0,1);
 const roofShade=clamp((2.61-y)/.43,0,1)*clamp((y-1.74)/.47,0,1)*clamp((1.05-Math.abs(z+.35))/.37,0,1);
 const vertexAO=clamp(.88+.11*foot-.16*roofShade+.035*broad,.64,1);
 const leaf=m[0]===11||m[0]===17;
 const tR=leaf?.85+.20*broad:.93+.064*broad+.013*exposed;
 const tG=leaf?.91+.14*fade:.93+.051*fade+.013*exposed;
 const tB=leaf?.82+.16*fade:.89+.065*fade+.026*exposed;
 let mode=sewnDetail&&m[3]===0?10:m[3];
 if(V===vertices){
  if(plantRig){
   const {root,axis,span,id,blade}=plantRig;
   const along=(p[0]-root[0])*axis[0]+(p[1]-root[1])*axis[1]+(p[2]-root[2])*axis[2];
   flexRecords.push(i,blade?uv[1]:clamp(along/span,0,1),id/65535,0,0);mode=13;
  }else if(mode===2||mode===10){
   const coords=mode===2?uv:sailBinding(p);flexRecords.push(i,coords[0],coords[1],0,0);
  }else if(mode===12){const coords=runnerBinding(p);flexRecords.push(i,coords[0],coords[1],0,0);
  }
 }
 V.push(...p,...n,...uv,m[0],m[1],m[2],mode,tR,tG,tB,vertexAO);return i
}
function quad(a,b,c,d,m=wood,uv=[[0,0],[1,0],[1,1],[0,1]],ns=null){
 const n=ns?null:norm(cross(sub(b,a),sub(d,a))),i=V.length/16;
 for(const [k,p] of [a,b,c,d].entries())vertex(p,ns?ns[k]:n,uv[k],m);
 I.push(i,i+1,i+2,i,i+2,i+3);
}
function tri(a,b,c,m=wood,uv=[[0,0],[1,0],[.5,1]],ns=null){
 let n=norm(cross(sub(b,a),sub(c,a))),i=V.length/16;
 [a,b,c].forEach((p,k)=>vertex(p,ns?ns[k]:n,uv[k],m));I.push(i,i+1,i+2)
}
// Chamfered boards have end grain, independent bevel normals and dimensional UVs.
function box(x,y,z,dx,dy,dz,m=wood,front=m,grain='auto'){
 const sizes=[dx,dy,dz],h=sizes.map(v=>v/2),center=[x,y,z];
 const bev=Math.min(.014,Math.min(...sizes)*.145),off=rand()*.78;
 const timber=[0,1,3,23,28,29,30,31,33].includes(m[0]);
 const long=sizes.indexOf(Math.max(...sizes));
 function point(sign,axes){return sign.map((v,i)=>center[i]+v*(h[i]-(axes.includes(i)?0:bev)))}
 function nrm(axis,sign){return [0,0,0].map((_,i)=>i===axis?sign:0)}
 for(let ax=0;ax<3;ax++){
  const u=(ax+1)%3,v=(ax+2)%3;
  for(const face of [-1,1]){
   const signs=[[-1,-1],[1,-1],[1,1],[-1,1]].map(([a,b])=>{let s=[0,0,0];s[ax]=face;s[u]=a;s[v]=b;return s});
   let mat=ax===2&&face>0?front:m;const cut=timber&&ax===long&&sizes[long]>Math.min(...sizes)*1.75;
   if(cut)mat=surface(GRAIN,m[1],m[2]*.97);
   const horizontal=sizes[u]>=sizes[v];
   const uvs=signs.map(q=>{const a=(q[u]+1)*.5,b=(q[v]+1)*.5;if(cut)return [a,b];
    return horizontal?[off+b*sizes[v]*2.45,a*sizes[u]*.90+off*.38]:[off+a*sizes[u]*2.45,b*sizes[v]*.90+off*.38]});
   quad(...signs.map(q=>point(q,[ax])),mat,uvs,signs.map(()=>nrm(ax,face)));
  }
 }
 for(let along=0;along<3;along++){
  const u=(along+1)%3,v=(along+2)%3;
  for(const a of [-1,1])for(const b of [-1,1]){
   let A=[0,0,0];A[along]=-1;A[u]=a;A[v]=b;let B=A.slice();B[along]=1;
   const normal=norm(add(nrm(u,a),nrm(v,b)));
   quad(point(A,[u]),point(B,[u]),point(B,[v]),point(A,[v]),m,[[off,0],[off,sizes[along]],[off+.035,sizes[along]],[off+.035,0]],[normal,normal,normal,normal])
  }
 }
 for(const a of [-1,1])for(const b of [-1,1])for(const c of [-1,1]){
  const sig=[a,b,c];tri(point(sig,[0]),point(sig,[1]),point(sig,[2]),m)
 }
}
// Eight-sided sawn section. Worn arrises widen around a few local impact sites.
function hewnBoard(x,y,z,dx,dy,dz,m=wood){
 const size=[dx,dy,dz],axis=[0,1,2].sort((a,b)=>size[b]-size[a]),[along,across,depth]=axis;
 const length=size[along],width=size[across],thickness=size[depth],c=[x,y,z],off=range(.015,.86);
 const bow=range(-.005,.005),twist=range(-.009,.009),marks=[];
 for(let k=0;k<4;k++)marks.push([range(.02,.98),range(.027,.098),Math.floor(rand()*4),range(.09,.26)]);
 const count=Math.min(20,Math.max(7,Math.ceil(length/.128)));
 let previous,oldU=0;
 for(let j=0;j<=count;j++){
  const u=j/count,s=u*length,soft=[0,0,0,0],end=Math.pow(Math.abs(2*u-1),8);
  for(const [at,r,corner,loss] of marks)soft[corner]+=loss*Math.max(0,1-Math.abs(at-u)/r);
  const bevel=soft.map((q,k)=>Math.min(width*.17,thickness*(.082+.024*Math.sin(19.*u+k+off*8)+.068*end+q)));
  const w=width*.5-.002*end,h=thickness*.5;
  const section=[[-w+bevel[0],h],[w-bevel[1],h],[w,h-bevel[1]],[w,-h+bevel[2]],[w-bevel[2],-h],[-w+bevel[3],-h],[-w,-h+bevel[3]],[-w,h-bevel[0]]];
  const pts=section.map(([a,b])=>{const p=c.slice();p[along]+=s-length*.5;p[across]+=a+bow*Math.sin(PI*u);p[depth]+=b+twist*(u-.5)*a/width+.0028*Math.sin(PI*u)*(1.-Math.abs(a)/w);return p});
  if(j>0)for(let k=0;k<8;k++){
   const next=(k+1)%8,edge=k%2===1,wear=m[0]===1||m[0]===33?surface(28,m[1],m[2]*1.05,11):surface(m[0],m[1],m[2],11);
   const sheet=k===0||k===4,coords=i=>off+(sheet?section[i][0]:section[i][1])*2.12;
   quad(previous[k],previous[next],pts[next],pts[k],edge?wear:m,[[coords(k),off+oldU*.91],[coords(next),off+oldU*.91],[coords(next),off+s*.91],[coords(k),off+s*.91]]);
  }
  if(j===0||j===count){
   const mid=c.slice();mid[along]+=s-length*.5;
   for(let k=0;k<8;k++){const n=(k+1)%8,uv=i=>[.5+section[i][0]/width,.5+section[i][1]/thickness];
    tri(mid,pts[k],pts[n],surface(GRAIN,m[1],m[2]*.91),[[.5,.5],uv(k),uv(n)]);
   }
  }
  previous=pts;oldU=s;
 }
}

function screenBox(l,t,r,b,z,dz,m=wood){const p=ref(l,t,z),q=ref(r,b,z);box((p[0]+q[0])/2,(p[1]+q[1])/2,z-dz/2,q[0]-p[0],p[1]-q[1],dz,m)}
function frameAt(axis){const w=norm(axis),h=Math.abs(w[1])>.90?[0,0,1]:[0,1,0],u=norm(cross(w,h));return [u,norm(cross(w,u))]}
function tube(points,radius,m=wood,sides=10,ends=true){
 if(points.length<2)return;
 const radii=typeof radius==='number'?points.map(()=>radius):radius;
 let prevU,dist=0,first=V.length/16;
 for(let i=0;i<points.length;i++){
  const tangent=norm(sub(points[Math.min(points.length-1,i+1)],points[Math.max(0,i-1)]));
  let u=prevU?norm(sub(prevU,mul(tangent,dot(prevU,tangent)))):frameAt(tangent)[0];
  if(Math.hypot(...u)<.5)u=frameAt(tangent)[0];
  let w=norm(cross(tangent,u));prevU=u;
  if(i)dist+=Math.hypot(...sub(points[i],points[i-1]));
  for(let j=0;j<=sides;j++){
   const a=j/sides*TAU,n=add(mul(u,Math.cos(a)),mul(w,Math.sin(a)));
   vertex(add(points[i],mul(n,radii[i])),n,[j/sides*(m[0]===ROPE?2:1),dist*(m[0]===ROPE?6.3:1.2)],m);
   if(i&&j){const k=first+i*(sides+1)+j;I.push(k-sides-2,k-1,k,k-sides-2,k,k-sides-1)}
  }
 }
 if(ends){
  for(let i of [0,points.length-1]){
   const base=first+i*(sides+1),c=vertex(points[i],norm(sub(points[i],points[i===0?1:i-1])),[.5,.5],m);
   for(let j=0;j<sides;j++)I.push(c,base+j,base+j+1)
  }
 }
}
const rod=(a,b,r,m=wood,sides=10)=>tube([a,b],r,m,sides);
function braid(path,r,m=rope){
 const dist=[0];for(let i=1;i<path.length;i++)dist.push(dist[i-1]+Math.hypot(...sub(path[i],path[i-1])));
 const total=dist.at(-1);if(total<.002)return;
 const count=Math.max(14,Math.ceil(total/Math.max(.009,r*.72))),paths=[[],[],[]];
 let seg=1,prior;
 for(let j=0;j<=count;j++){
  const d=total*j/count;while(seg<path.length-1&&dist[seg]<d)seg++;
  const a=path[seg-1],b=path[seg],c=mix3(a,b,(d-dist[seg-1])/(dist[seg]-dist[seg-1]||1)),T=norm(sub(b,a));
  const U=prior?norm(sub(prior,mul(T,dot(prior,T)))):frameAt(T)[0],B=norm(cross(T,U));prior=U;
  for(let k=0;k<3;k++){const phase=d/(r*6.2)*TAU+k*TAU/3;paths[k].push(add(c,add(mul(U,r*.45*Math.cos(phase)),mul(B,r*.45*Math.sin(phase)))))}
 }
 for(let k=0;k<3;k++)tube(paths[k],r*.555,surface(ROPE,m[1],m[2]*(.92+.055*k)),6,false)
}
function ellipse(center,u,v,r,m=wood,segments=36,sides=7){
 const p=Array.from({length:segments+1},(_,i)=>add(center,add(mul(u,Math.cos(i/segments*TAU)),mul(v,Math.sin(i/segments*TAU)))));
 tube(p,r,m,sides,false)
}
function disc(center,u,v,m=amber,segments=48){
 for(let i=0;i<segments;i++){
  const a=TAU*i/segments,b=TAU*(i+1)/segments;
  tri(center,add(center,add(mul(u,Math.cos(a)),mul(v,Math.sin(a)))),add(center,add(mul(u,Math.cos(b)),mul(v,Math.sin(b)))),m,[[.5,.5],[.5+.49*Math.cos(a),.5+.49*Math.sin(a)],[.5+.49*Math.cos(b),.5+.49*Math.sin(b)]])
 }
}
function lathe(center,profile,m=wood,seg=24){
 const [cx,cy,cz]=center;
 for(let i=0;i<profile.length-1;i++){
  const [ra,ya]=profile[i],[rb,yb]=profile[i+1],ny=(ra-rb)/(yb-ya||.001);
  for(let j=0;j<seg;j++){
   const a=TAU*j/seg,b=TAU*(j+1)/seg;
   const p=(r,y,ang)=>[cx+r*Math.cos(ang),cy+y,cz+r*Math.sin(ang)];
   const n=ang=>norm([Math.cos(ang),ny,Math.sin(ang)]);
   quad(p(ra,ya,a),p(ra,ya,b),p(rb,yb,b),p(rb,yb,a),m,[[j/seg,ya*1.7],[(j+1)/seg,ya*1.7],[(j+1)/seg,yb*1.7],[j/seg,yb*1.7]],[n(a),n(b),n(b),n(a)])
  }
 }
}
function ellipsoid(c,rx,ry,rz,m,seg=20,rings=12){
 const p=(a,b)=>[c[0]+rx*Math.cos(b)*Math.cos(a),c[1]+ry*Math.sin(b),c[2]+rz*Math.cos(b)*Math.sin(a)];
 const n=(a,b)=>norm([Math.cos(b)*Math.cos(a)/rx,Math.sin(b)/ry,Math.cos(b)*Math.sin(a)/rz]);
 for(let i=0;i<rings;i++)for(let j=0;j<seg;j++){let a=TAU*j/seg,b=TAU*(j+1)/seg,h=PI*(i/rings-.5),k=PI*((i+1)/rings-.5);quad(p(a,h),p(b,h),p(b,k),p(a,k),m,[[j/seg,i/rings],[(j+1)/seg,i/rings],[(j+1)/seg,(i+1)/rings],[j/seg,(i+1)/rings]],[n(a,h),n(b,h),n(b,k),n(a,k)])}
}
function sag(a,b,drop,r=.015,m=rope,steps=18){
 const p=Array.from({length:steps+1},(_,i)=>{let f=i/steps,q=mix3(a,b,f);q[1]-=4*f*(1-f)*drop;return q});if(r>=.020&&m[0]===ROPE)braid(p,r,m);else tube(p,r,m,7,false);return p;
}
function spath(xys,z,r,m=wood,n=10){tube(xys.map(p=>ref(p[0],p[1],p[2]??z)),r,m,n)}
function bowFace(l,t,r,b,z,m){const A=ref(l,t,z),B=ref(r,t,z),C=ref(r,b,z),D=ref(l,b,z);quad(A,B,C,D,m)}
function faceRect(get,m,u=1,v=1){quad(get(0,0),get(1,0),get(1,1),get(0,1),m,[[0,0],[u,0],[u,v],[0,v]])}
function stripAB(a,b,width,depth,m=wood){
 const axis=norm(sub(b,a)),[u,v]=frameAt(axis);
 let dx=mul(u,width/2),dy=mul(v,depth/2);
 const corners=p=>[add(p,add(dx,dy)),add(p,sub(dy,dx)),sub(p,add(dx,dy)),add(p,sub(dx,dy))];
 const A=corners(a),B=corners(b);for(let i=0;i<4;i++)quad(A[i],B[i],B[(i+1)%4],A[(i+1)%4],m,[[0,0],[0,Math.hypot(...sub(a,b))],[1,Math.hypot(...sub(a,b))],[1,0]]);
 quad(...A,m);quad(...B,m)
}
function fasten(c,r=.012,m=surface(13,1,.90)){ellipsoid(c,r,r,r*.46,m,8,4)}
const deck=.542, frontZ=2.02, backZ=-1.98, half=2.98;
function platform(){
 // The log ends and crossed bracing are also visible from below the waterline in the keel view.
 for(const z of [-1.83,1.84]){
  const p=Array.from({length:11},(_,i)=>[-2.98+i*.597,.17+.012*Math.sin(i*.8),z+.01*Math.sin(i*1.4)]);
  tube(p,p.map((_,i)=>.184+.012*Math.sin(i*.7)),bark,16);
  for(const x of [-2.99,2.99]){disc([x,.17,z],[0,.163,0],[0,0,.165],surface(GRAIN,.9,.86),24);
   for(const r of [.055,.102,.145])ellipse([x+Math.sign(x)*.006,.17,z],[0,r,0],[0,0,r*.96],.005,darkwood,22,4)}
 }
 for(const side of [-1,1]){
  const x=side*2.79;
  tube([[x,.172,-1.86],[x+side*.012,.165,-.90],[x,.166,.45],[x,.170,1.83]],[.158,.163,.158,.162],bark,16);
  for(const z of [-1.68,-.84,.05,.93,1.71]){
   box(side*2.914,.245,z,.095,.445,.117,darkwood);
   for(let j=-1;j<=1;j++){
    let zz=z+j*.023;
    tube([[side*2.79,.482,zz],[side*2.932,.486,zz],[side*2.975,.435,zz+.012],[side*2.972,.246,zz],[side*2.927,.055,zz-.008],[side*2.857,.018,zz]],.011,rope,6);
   }
  }
 }
 for(const x of [-2.76,2.76,-1.45,0,1.45])rod([x,.237,-1.94],[x,.237,1.94],.108,bark,12);
 for(let j=0;j<31;j++){
  const x=-2.92+j*.194;
  box(x,.369,0,.185,.105,3.91,surface(W,.92,range(.70,.93)));
 }
 for(const z of [-1.46,0,1.48]){
  box(0,.190,z,5.65,.088,.119,surface(W,.34,.96));
  for(const x of [-2.75,-1.45,0,1.45,2.75]){
   for(let j=-1;j<=1;j++)ellipse([x+j*.022,.206,z],[0,.083,0],[.018,0,.083],.012,rope,16,5)
  }
 }
 for(const s of [-1,1])stripAB([-2.64,.265,-1.68*s],[2.64,.265,1.68*s],.13,.07,darkwood);
 for(let row=0;row<14;row++){
  const z=backZ+(row+.5)*(frontZ-backZ)/14, dz=(frontZ-backZ)/14-.008;
  const seams=[-half],phase=(row%3)*.43;
  for(let x=-half+.78+phase;x<half-.30;x+=range(1.1,1.7))seams.push(x);
  seams.push(half);
  for(let k=1;k<seams.length;k++){
   let a=seams[k-1],b=seams[k],h=.115+range(-.008,.008);
   hewnBoard((a+b)/2,deck-h/2+range(-.007,.007),z,b-a-.009,h,dz,surface(28+Math.floor(rand()*4),1,range(.87,1.08)),undefined,'horizontal');
   if(row%3===0)for(const u of [a+.04,b-.04]){const p=[u,deck+.003,z-.045];disc(p,[.010,0,0],[0,0,.010],darkwood,6)}
  }
 }
 for(const z of [-1.98,2.013]){
  for(let j=0;j<6;j++)hewnBoard(-2.48+j*.993,.438,z,.988,.153,.115,surface(W,1,range(.76,1.04)),undefined,'horizontal');
  for(const x of [-2.87,-2.06,-1.27,.04,1.37,2.33,2.88]){
   box(x,.241,z,.118,.48,.127,darkwood);
   for(let k=0;k<3;k++){
    const xx=x+(.027*(k-1));tube([[xx,.465,z-.106*Math.sign(z)],[xx+.012,.53,z],[xx+.019,.47,z+.076*Math.sign(z)],[xx-.006,.25,z+.093*Math.sign(z)],[xx+.006,.033,z+.03*Math.sign(z)],[xx,.006,z-.06*Math.sign(z)]],.014,rope,7);
   }
  }
 }
 for(const x of [-2.95,2.95])box(x,.43,.01,.104,.164,3.88,wood);
}
function post(x,z,height=.44,w=.12){
 let y=deck;box(x,y+height/2,z,w,height,w,surface(W,1,range(.83,1.02)));
 box(x,y+height-.012,z,w*1.38,.085,w*1.35,wood);
 box(x,y+.024,z,w*1.17,.052,w*1.12,darkwood);
 for(let i=0;i<3;i++)ellipse([x,y+height*.45+i*.018,z],[w*.55,0,0],[0,0,w*.55],.011,rope,14,5);
 return [x,y+height*.66,z]
}
function railing(){
 for(const x of [-2.73,2.73]){
  const ps=[-1.79,-.72,.43,1.71].map((z,i)=>post(x,z,[.40,.39,.39,.445][i]));
  for(let i=1;i<ps.length;i++)sag(ps[i-1],ps[i],.105,.024);
 }
 for(const s of [-1,1]){
  const x=s*2.73;let a=[x,deck+.30,1.71];
  const mid=s<0?ref(304,755,1.78):ref(1281,756,1.78);let b=post(mid[0],1.78,s<0?.39:.40,.11);
  sag(a,b,.062,.024);a=b;
  if(s<0){const p=ref(492,759,1.86);b=post(p[0],1.86,.385,.135);sag(a,b,.075,.025)}
 }
 const backPosts=[-1.65,-.57,.72,1.75].map(x=>post(x,-1.83,.33,.105));
 for(let i=1;i<backPosts.length;i++)sag(backPosts[i-1],backPosts[i],.072,.02);
}
function buoy(cx,z,py=857,r=.233){
 const c=Array.isArray(cx)?cx:ref(cx,py,z);
 ellipsoid(c,r,r*1.09,r*.93,surface(FLOAT),30,20);
 ellipse(c,[r*.99,.045,0],[0,.018,r*.94],.010,surface(COPPER,.94,.58),38,6);
 const top=add(c,[0,r*1.035,0]);
 ellipse(add(top,[0,.028,0]),[.045,0,0],[0,.042,0],.011,metal,18,6);
 for(const dx of [-1,1]){
  const p=add(c,[dx*r*.64,r*.80,0]);sag([p[0]-.045,deck+.11,p[2]+(c[2]<0?.27:-.28)],p,.019,.016)
 }
}
const zl=.48,zb=-1.61,lwall=-1.58,rwall=1.91,wallTop=2.49,wallBottom=.572;
function houseBody(){
 box((lwall+rwall+.14)/2,1.48,(zl+zb)/2,rwall-lwall-.14,1.80,zl-zb,surface(W,1,.72));
 const staves=divisions(24,.01,.21);
 for(let j=1;j<staves.length;j++){
  const a=lerp(lwall,rwall,staves[j-1]),b=lerp(lwall,rwall,staves[j]);
  hewnBoard((a+b)/2,1.535,zl+range(.009,.023),b-a-.005,1.92,.067,surface(28+j%4,.90,range(.83,1.12)));
 }
 sideJoinery();
}
function sideJoinery(){
 const wallDef={
  right:{width:zl-zb,at:(u,y,o)=>[rwall+o,y,lerp(zl,zb,u)],axis:'z'},
  back:{width:rwall-lwall,at:(u,y,o)=>[lerp(rwall,lwall,u),y,zb-o],axis:'x'},
  left:{width:zl-zb,at:(u,y,o)=>[lwall+.14-o,y,lerp(zb,zl,u)],axis:'z'}
 };
 function board(w,u,y,o,ww,h,t,m){
  const c=w.at(u,y,o);box(...c,w.axis==='x'?ww:t,h,w.axis==='x'?t:ww,m)
 }
 function bolt(w,u,y,o,r=.010){
  const a=w.at(u,y,o),b=w.at(u,y,o+.010);rod(a,b,r,surface(COPPER,.12,.78),7)
 }
 function rectangle(w,u,y,ww,h,o,m){
  faceRect((a,b)=>w.at(u+(a-.5)*ww/w.width,y+(.5-b)*h,o),m)
 }
 for(const [name,w] of Object.entries(wallDef)){
  const n=Math.round(w.width/.142),edges=divisions(n,0,.19);
  for(let i=0;i<edges.length-1;i++){
   const u=(edges[i]+edges[i+1])*.5,piece=(edges[i+1]-edges[i])*w.width;
   let id=28+(i*7%4);
   if(name==='left'&&u>.27&&u<.79&&i%4!==0)id=33;
   const c=w.at(u,(wallBottom+wallTop)/2,.018+range(-.003,.003));hewnBoard(...c,w.axis==='x'?piece-.004:.044,wallTop-wallBottom,w.axis==='x'?.044:piece-.004,surface(id,.76,range(.85,1.13)));
   for(const yy of [.70,2.34])bolt(w,u+.007,yy+range(-.02,.02),.039,.009)
  }
  for(const yy of [.64,2.43])board(w,.50,yy,.046,w.width+.015,.106,.082,surface(W,0,.91));
  for(const u of [.012,.986])board(w,u,1.55,.048,.094,1.90,.078,wood)
 }
 const w=wallDef.right,ww=.77,dh=1.70,dc=.308,base=.659;
 board(w,dc,base+dh/2,.048,ww+.076,dh+.065,.028,surface(DARK,0,.50));
 for(let i=0;i<5;i++)board(w,dc+(i-2)*(ww/5)/w.width,base+dh/2,.078,ww/5-.006,dh,.041,surface(28+i%4,0,.99));
 for(const s of [-1,1])board(w,dc+s*(ww+.069)/2/w.width,base+dh/2,.099,.069,dh+.075,.09,wood);
 board(w,dc,base+dh+.027,.103,ww+.15,.078,.106,wood);
 for(const f of [.20,.77]){
  const u=dc-.072;
  board(w,u,base+dh*f,.107,.32,.037,.024,surface(COPPER,0,.64));
  for(const d of [-.055,.0,.055])bolt(w,u+d,base+dh*f,.128)
 }
 const handle=w.at(dc+.13,base+dh*.51,.14);
 ellipsoid(handle,.025,.033,.023,surface(COPPER,0,.92),12,7);
 function casement(w,u,y,ww,h,shutters){
  board(w,u,y,.075,ww+.126,h+.16,.088,surface(DARK,0,.63));
  rectangle(w,u,y,ww,h,.129,surface(32,0,1.12));
  squareGlass((a,b)=>w.at(u+(a-.5)*ww/w.width,y+(.5-b)*h,.149));
  for(const s of [-1,1]){
   board(w,u+s*(ww/2+.025)/w.width,y,.146,.066,h+.115,.068,wood);
   board(w,u,y+s*(h/2+.019),.151,ww+.12,.052,.068,wood)
  }
  board(w,u,y,.155,.026,h,.045,surface(W,0,.80));
  board(w,u,y+.014,.155,ww,.035,.044,surface(W,0,.81));
  board(w,u,y-h/2-.070,.16,ww+(shutters?.39:.21),.082,.222,wood);
  board(w,u,y+h/2+.084,.135,ww+(shutters?.39:.20),.071,.168,wood);
  if(shutters)for(const s of [-1,1]){
   const su=u+s*(ww/2+.12)/w.width;
   for(let i=0;i<3;i++)board(w,su+(i-1)*.047/w.width,y,.123,.045,h+.035,.042,surface(33,0,range(.76,.96)));
   for(const yy of [-.37,.37]){board(w,su,y+yy*h,.155,.17,.033,.025,darkwood);bolt(w,su,y+yy*h,.17,.011)}
  }
 }
 casement(w,.737,1.61,.48,.56,false);
 casement(wallDef.back,.655,1.73,.59,.63,true);
 // Recessed storage alcove on the port elevation.
 const L=wallDef.left;
 board(L,.819,1.51,.052,.565,1.39,.037,surface(29,.80,.68));
 for(let j=0;j<5;j++)board(L,.819+(j-2)*.052,1.51,.071,.104,1.34,.022,surface(28+j%4,.80,.57+.032*j));
 board(L,.82,2.195,.117,.69,.082,.174,wood);
 for(let j=0;j<5;j++)board(L,.53+(j-2)*.072,1.535,.059,.139,1.74,.066,surface(33,.87,.98+.025*Math.sin(j)));
 for(const yy of [.78,1.03,2.29])board(L,.53,yy,.090,.82,.056,.078,surface(28,.85,.80));
 for(const uu of [.33,.73])board(L,uu,1.54,.085,.057,1.83,.067,wood);
 ellipsoid(L.at(.657,1.55,.137),.021,.039,.024,surface(12),12,7);
 for(const s of [-1,1])board(L,.819+s*.157,1.48,.106,.09,1.70,.13,wood);
 for(const yy of [.83,1.22])board(L,.819,yy,.118,.62,.065,.20,wood);
 const alcovePot=L.at(.82,1.257,.131);
 const soil=planter(...alcovePot,.087,.128,surface(POT,0,.92));tuft(soil,.17,20);
 const lc=L.at(.271,1.75,.132);
 const lp=Array.from({length:65},(_,i)=>add(lc,[0,.257*Math.cos(i/64*TAU),.256*Math.sin(i/64*TAU)]));
 tube(lp,.054,surface(FLOAT,0,1.03),12,false);
 for(let i=0;i<4;i++){let t=i*16+4;tube(lp.slice(t,t+4),.057,surface(SAIL,0,1.28),11,false)}
 ellipse(lc,[0,.319,0],[0,0,.313],.010,rope,54,5);
}

const gableProfile=[[0,106],[.045,123],[.115,161],[.22,209],[.34,253],[.48,290],[.62,311],[.76,325],[.90,326],[1,317]];
function curveSample(arr,t){
 t=clamp(t,0,1);
 let i=1;while(i<arr.length-1&&arr[i][0]<t)i++;
 const [x0,y0]=arr[i-1],[x1,y1]=arr[i],q=(t-x0)/(x1-x0);
 const slope=(j)=>{let a=arr[Math.max(0,j-1)],b=arr[Math.min(arr.length-1,j+1)];return (b[1]-a[1])/(b[0]-a[0])};
 return (2*q*q*q-3*q*q+1)*y0+(q*q*q-2*q*q+q)*slope(i-1)*(x1-x0)+(-2*q*q*q+3*q*q)*y1+(q*q*q-q*q)*slope(i)*(x1-x0)
}
const eaveZ=.95,rearEave=-1.96,frontBreak=eaveZ-.46,rearBreak=rearEave+.43;
// Rafter sections at the two gables are carved into the measured sweep.
// Intermediate frames carry a broader shoulder and descend to the same side plate.
const bodySection=[[0,3.728],[.17,3.565],[.35,3.438],[.53,3.362],[.72,3.303],[.816,3.265],[.855,3.178],[.93,2.878],[1,2.666]];
function gpoint(sign,t,z,dy=0){
 const x=ref(751+(sign===1?422:-404)*t,0,eaveZ)[0];
 const gable=ref(0,curveSample(gableProfile,t),eaveZ)[1];
 const frontRun=clamp((eaveZ-z)/(eaveZ-frontBreak),0,1),backRun=clamp((z-rearEave)/(rearBreak-rearEave),0,1);
 const transition=Math.min(frontRun,backRun);
 const length=clamp((z-rearEave)/(eaveZ-rearEave),0,1);
 const crown=curveSample(bodySection,t)-.033*Math.sin(length*PI)*(1.-.5*t);
 return [x,lerp(gable-.025*(1.-length)*(1.-t),crown,transition)+dy,z]
}
function patch(fn,m,nu=1,nv=1,us=1,vs=1){
 for(let i=0;i<nu;i++)for(let j=0;j<nv;j++){
  let u=i/nu,s=(i+1)/nu,v=j/nv,t=(j+1)/nv;
  quad(fn(u,v),fn(s,v),fn(s,t),fn(u,t),m,[[u*us,v*vs],[s*us,v*vs],[s*us,t*vs],[u*us,t*vs]])
 }
}
// A closed deck follows the same rafter sections as both shingle slopes.
const ridgeX=ref(751,0,eaveZ)[0];
const roofX=[gpoint(-1,1,0)[0],gpoint(1,1,0)[0]];
function roofHeight(x,z){const sign=x<ridgeX?-1:1,t=(x-ridgeX)/(roofX[sign<0?0:1]-ridgeX);return gpoint(sign,t,z)[1]}
function tilePiece(fn,m,drop=.023){
 const corner=range(.025,.115),tip=range(.02,.11),nick=range(.17,.84),depth=rand()<.29?range(.025,.145):range(.005,.035);
 let outline=[[.008,0],[.986,0],[1,range(.61,.86)],[1-tip,range(.97,1.035)],[nick+.044,1],[nick,1-depth],[nick-.031,1.012],[corner,range(.965,1.026)],[0,1-corner],[.003,.40]];
 const cup=range(-.0025,.005),pitch=range(.001,.006),twist=range(-.009,.009),tone=range(.75,.95);
 const project=([u,v])=>add(fn(u,v),[0,pitch*v+cup*4*u*(1-u)+twist*(u-.5)*v,0]);
 const mid=outline.reduce((p,q)=>[p[0]+q[0]/outline.length,p[1]+q[1]/outline.length],[0,0]),centre=project(mid);
 // Each plank samples its own part of the material, with the grain running downslope.
 const u0=range(.02,.28),v0=range(.02,.27),su=range(.65,.93),sv=range(.68,.98);
 const uv=([u,v])=>[u0+u*su,v0+v*sv];
 const lip=surface(28+Math.floor(rand()*4),.58,tone,11);
 const topNormal=([u,v])=>{
  const a=sub(project([u+.002,v]),project([u-.002,v])),b=sub(project([u,v+.002]),project([u,v-.002]));
  const face=cross(a,b);if(dot(face,face)<1e-20)return [0,1,0];const n=norm(face);return n[1]<0?mul(n,-1):n;
 };
 const inner=outline.map(p=>mix3(mid,p,.58)),centreN=topNormal(mid);
 for(let i=0;i<outline.length;i++){
  const a=outline[i],b=outline[(i+1)%outline.length],p=project(a),q=project(b);
  const ia=inner[i],ib=inner[(i+1)%inner.length],na=topNormal(ia),nb=topNormal(ib);
  tri(centre,project(ia),project(ib),m,[uv(mid),uv(ia),uv(ib)],[centreN,na,nb]);
  quad(project(ia),p,q,project(ib),m,[uv(ia),uv(a),uv(b),uv(ib)],[na,topNormal(a),topNormal(b),nb]);
  quad(p,q,add(q,[0,-drop,0]),add(p,[0,-drop,0]),lip,[[.12,a[0]+a[1]],[.12,b[0]+b[1]],[.17,b[0]+b[1]],[.17,a[0]+a[1]]]);
 }
}
function divisions(count,phase=0,jitter=.18){
 const edges=[0];
 for(let i=1;i<count+1;i++){const edge=(i-phase+range(-jitter,jitter))/count;if(edge>.045/count&&edge<1-.065/count)edges.push(edge)}
 edges.push(1);return edges;
}
function layCourses(map,rows,columns){
 for(let row=rows-1;row>=0;row--){
  const phase=row%2?.49:0,edges=divisions(columns,phase,.155),offset=range(-.065,.065);
  for(let j=1;j<edges.length;j++){
   const a=edges[j-1],b=edges[j],v0=Math.max(0,(row-.22+offset)/rows),v1=clamp((row+1+offset+range(-.14,.14))/rows,0,1);
   const taper=range(-.041,.041)*(b-a),stagger=range(-.042,.042)/rows,seat=range(.001,.005);
   const fn=(u,v)=>{
    const width=clamp(lerp(a+.0006,b-.0006,u)+taper*(v-.25),0,1);
    const p=map(width,clamp(lerp(v0,v1,v)+stagger*(u-.5),0,1));
    p[1]+=.008+seat+.017*v;return p
   };
   tilePiece(fn,surface(24+Math.floor(rand()*4),1,range(.81,1.16)),range(.025,.033));
  }
 }
}
function crestTiles(point,n,r){
 for(let i=0;i<n;i++){
  const a=point(i/n),b=point((i+1)/n);if(!a||!b)continue;
  const h=norm(sub(b,a)),perp=norm(cross(h,[0,1,0])),rr=r*range(.91,1.06);
  function arc(p,t,lift){return add(add(p,mul(perp,rr*Math.cos(t))),[0,lift+rr*Math.sin(t)*.66,0])}
  const m=surface(24+Math.floor(rand()*4),1,range(.84,1.10));
  for(let k=0;k<7;k++){const x=PI*k/7,y=PI*(k+1)/7;
   quad(arc(a,x,-.007),arc(b,x,.002),arc(b,y,.002),arc(a,y,-.007),m,[[k/7,0],[k/7,1],[(k+1)/7,1],[(k+1)/7,0]]);
   quad(arc(b,x,.002),arc(b,y,.002),arc(b,y,-.014),arc(b,x,-.014),surface(W,.9,.80));
  }
 }
}
// The long roof slopes toward port and starboard. The short return at each
// gable has its own battens and sheds toward the front or rear fascia.
function mainRoofShingles(){
 const stations=128,profile=[0],mid=(frontBreak+rearBreak)/2;
 let height=gpoint(1,0,mid)[1],total=0;
 for(let i=1;i<=stations;i++){
  const next=gpoint(1,i/stations,mid)[1];
  total+=Math.max(0,height-next)+.30/stations;
  profile.push(total);height=next;
 }
 function rafterPosition(f){
  const distance=clamp(f,0,1)*total;let l=0,h=stations;
  while(h-l>1){const i=(l+h)>>1;if(profile[i]<distance)l=i;else h=i}
  return (l+(distance-profile[l])/(profile[h]-profile[l]))/stations;
 }
 for(const side of [-1,1]){
  layCourses((u,v)=>gpoint(side,rafterPosition(v),lerp(rearBreak,frontBreak,u)),7,9);
  for(const [joint,end] of [[frontBreak,eaveZ],[rearBreak,rearEave]]){
   layCourses((u,v)=>gpoint(side,u,lerp(joint,end,v)),4,9);
   for(let i=0;i<42;i++){
    const a=i/42,b=(i+1)/42;
    const lip=(t,offset)=>gpoint(side,t,joint+offset,.018);
    quad(lip(a,-.015),lip(b,-.015),lip(b,.015),lip(a,.015),surface(COPPER,.87,.74),[[.13,a*3.2],[.13,b*3.2],[.22,b*3.2],[.22,a*3.2]]);
   }
   crestTiles(u=>gpoint(side,lerp(.34,.82,u),joint,.025),7,.031);
  }
 }
}

function roof(){
 const floorAt=(x,z)=>roofHeight(x,z)-.066;
 for(const [start,end] of [[rearEave,rearBreak],[rearBreak,frontBreak],[frontBreak,eaveZ]]){
  const segments=Math.ceil((end-start)/.067);
  const face=(u,v,dy)=>{
   const x=lerp(roofX[0],roofX[1],u),z=lerp(start,end,v);
   return [x,roofHeight(x,z)+dy,z];
  };
  patch((u,v)=>face(u,v,-.012),surface(28,.85,.69),74,segments,7,(end-start)*2.);
  patch((u,v)=>face(u,v,-.070),surface(29,.82,.70),74,segments,7,(end-start)*2.);
 }
 mainRoofShingles();
 const ridge=Array.from({length:50},(_,i)=>gpoint(1,0,lerp(rearEave,eaveZ,i/49),-.030));
 tube(ridge,.068,surface(25,.87,.78),12);
 crestTiles(u=>gpoint(1,0,lerp(rearEave,eaveZ,u)),15,.070);
 for(const z of [eaveZ,rearEave])for(const s of [-1,1]){
  const outward=z>0?1:-1;
  const profile=(t,dy,extra=0)=>{const p=gpoint(s,t,z,dy);p[2]+=extra*outward;return p};
  for(let i=0;i<44;i++){
   const a=i/44,b=(i+1)/44;
   quad(profile(a,-.014,.027),profile(b,-.014,.027),profile(b,-.167,.027),profile(a,-.167,.027),surface(W,.85,.98),[[.05,a*2.7],[.05,b*2.7],[.38,b*2.7],[.38,a*2.7]]);
   quad(profile(a,-.167,.027),profile(b,-.167,.027),profile(b,-.167,-.073),profile(a,-.167,-.073),darkwood);
   quad(profile(a,.013,-.023),profile(b,.013,-.023),profile(b,-.014,.027),profile(a,-.014,.027),surface(28,.8,1.08));
  }
  const innerZ=z-outward*.155;
  const endX=s<0?lwall+.105:rwall+.040,outer=lerp(ridgeX,endX,1);
  const boards=divisions(12,.14,.16);
  for(let j=1;j<boards.length;j++){
   const x=lerp(ridgeX,outer,boards[j-1]),X=lerp(ridgeX,outer,boards[j]),gap=Math.sign(X-x)*.002;
   const a=x+gap,b=X-gap,fa=floorAt(a,innerZ)-.009,fb=floorAt(b,innerZ)-.009,base=2.438;
   const m=surface(28+j%4,.87,range(.78,1.10)),off=range(.03,.78),u=[off,off+Math.abs(b-a)*2.25];
   quad([a,base,innerZ],[b,base,innerZ],[b,fb,innerZ],[a,fa,innerZ],m,[[u[0],base*.91],[u[1],base*.91],[u[1],fb*.91],[u[0],fa*.91]]);
   const n=add([a,base,innerZ],[0,0,-outward*.043]);
   quad([a,base,innerZ],[a,fa,innerZ],[a,fa,n[2]],n,darkwood);
  }
  tube(Array.from({length:45},(_,i)=>profile(i/44,-.017,.031)),.014,surface(28,.92,.98),7,false);
 }
 for(const s of [-1,1]){
  const xx=roofX[s<0?0:1],wall=s<0?lwall+.12:rwall+.016,sideDepth=zb-.005;
  const underside=(z,f)=>{const x=lerp(wall,xx,f);return [x,floorAt(x,z),z]};
  for(let j=0;j<21;j++){
   const a=lerp(rearEave,eaveZ,j/21),b=lerp(rearEave,eaveZ,(j+1)/21);
   const edge=(z,dy)=>[xx,roofHeight(xx,z)+dy,z];
   quad(edge(a,.005),edge(b,.005),edge(b,-.098),edge(a,-.098),surface(29,.85,.96),[[.04,a*.90],[.04,b*.90],[.25,b*.90],[.25,a*.90]]);
   if(j%2===0)stripAB(underside(a,.03),underside(a,1),.055,.069,surface(28,.8,.83));
  }
  // Side walls close directly under the eave, including both gable returns.
  const za=rearEave+.154, ze=eaveZ-.154,edges=divisions(18,.10,.12);
  for(let j=1;j<edges.length;j++){
   const z=lerp(za,ze,edges[j-1])+.0017,Z=lerp(za,ze,edges[j])-.0017;
   const lo=(z<sideDepth||z>zl)?2.452:2.43,ta=floorAt(wall,z)+.008,tb=floorAt(wall,Z)+.008,o=range(.08,.62);
   quad([wall,lo,z],[wall,lo,Z],[wall,tb,Z],[wall,ta,z],surface(28+j%4,.82,range(.80,1.02)),[[o,lo],[o+(Z-z)*2.2,lo],[o+(Z-z)*2.2,tb],[o,ta]]);
   if(j%3===0)stripAB([wall,2.44,z],add([wall,ta-.027,z],[s*.085,0,0]),.044,.05,darkwood);
  }
 }
 for(const [px,py,r] of [[752,119,.102],[355,333,.047],[1162,333,.048]]){
  let q=ref(px,py,eaveZ+.09);rod(add(q,[0,0,-.14]),q,r,wood,13);disc(add(q,[0,0,.002]),[r,0,0],[0,r,0],surface(GRAIN),16)
 }
 // Tie beams and corner stiles carry the overhanging gable at the rear.
 const backPlane=rearEave+.140;
 hewnBoard((lwall+rwall)/2,2.489,backPlane-.013,rwall-lwall+.035,.110,.105,surface(28,.81,1.08));
 hewnBoard(ridgeX,2.925,backPlane,.079,.777,.071,surface(29,.86,.91));
 for(const xx of [lwall+.128,rwall-.024]){
  hewnBoard(xx,1.56,zb-.067,.115,1.91,.083,surface(29,.88,1.04));
  const root=[xx,2.35,zb-.055],tip=[xx,2.56,backPlane-.071];stripAB(root,tip,.065,.080,surface(28,.8,1.02));
 }
 sideDormer();
}
function sideDormer(){
 const z=-.68,x=2.005,base=2.781,rad=.247,spring=base+.270;
 const front=x+.09,back=x-.40,point=(phi,xx,r=rad)=>[xx,spring+Math.sin(phi)*r,z+Math.cos(phi)*r];
 // A recessed semicircular wooden casement with a continuous arched hood.
 box(x-.084,base+.136,z,.277,.272,rad*2,surface(28,.9,.91));
 for(const side of [-1,1]){
  const zz=z+rad*side;
  quad([back,base,zz],[front-.024,base,zz],[front-.024,spring,zz],[back,spring,zz],surface(28,.88,.94),[[.08,.1],[.9,.1],[.9,.7],[.08,.7]]);
  hewnBoard((back+front)/2,base-.023,zz,front-back+.035,.050,.042,wood);
 }
 for(let i=0;i<22;i++){
  const a=i*PI/22,b=(i+1)*PI/22;
  tri([front-.025,spring,z],point(a,front-.025),point(b,front-.025),surface(W,.86,1),[[.52,.50],[.52+.47*Math.cos(a),.50+.47*Math.sin(a)],[.52+.47*Math.cos(b),.50+.47*Math.sin(b)]]);
 }
 const rw=.163,sill=base+.047,cy=spring+.008;
 quad([front,sill,z-rw],[front,sill,z+rw],[front,cy,z+rw],[front,cy,z-rw],surface(32),[[0,1],[1,1],[1,.48],[0,.48]]);
 for(let i=0;i<22;i++){const a=i*PI/22,b=(i+1)*PI/22;
  const pt=t=>[front,cy+rw*Math.sin(t),z+rw*Math.cos(t)],uv=t=>[.5+.5*Math.cos(t),.48-.47*Math.sin(t)];
  tri([front,cy,z],pt(a),pt(b),surface(32),[[.5,.48],uv(a),uv(b)]);
 }
 const path=[[front+.012,sill,z+rw],...Array.from({length:27},(_,i)=>[front+.012,cy+rw*Math.sin(PI*i/26),z+rw*Math.cos(PI*i/26)]),[front+.012,sill,z-rw]];
 tube(path,.026,wood,9);stripAB([front+.014,sill,z],[front+.014,cy+rw,z],.017,.022,wood);
 stripAB([front+.014,cy-.018,z-rw],[front+.014,cy-.018,z+rw],.017,.022,wood);
 box(front-.016,base+.025,z,.17,.055,.56,wood);
 const hood=(u,v)=>point(PI*v,lerp(back,front+.054,u),rad+.045+.025*u);
 patch(hood,surface(W,.82,.74),8,28,2,2);
 for(const s of [-1,1])for(let j=2;j>=0;j--)for(let k=0;k<4;k++){
  tilePiece((u,v)=>hood((k+.012+.973*u)/4,.5+s*.5*(j-.07+v*1.07)/3),surface(24+(j+k)%4,1,range(.87,1.12)),.015);
 }
 tube(Array.from({length:33},(_,i)=>hood(1.016,i/32)),.031,surface(28,.81,.95),9);
}

function frontRing(px,py,rx,ry,z,r,m=metal){
 const c=ref(px,py,z),k=(CAM_Z-z)/FOCAL;
 ellipse(c,[rx*k,0,0],[0,ry*k,0],r,m,48,9);
}
function windowRound(px,py,rx,ry,z,outer=true){
 const p=ref(px,py,z),k=(CAM_Z-z)/FOCAL;
 const depth=px>1000?.161:px>754&&px<760?.014:.012;
 disc(add(p,[0,0,-depth]),[rx*k,0,0],[0,ry*k,0],surface(GLASS,.83,1,px>1000?9:0),64);
 const tunnel=Array.from({length:49},(_,i)=>{const a=i/48*TAU;return [p[0]+rx*k*Math.cos(a),p[1]+ry*k*Math.sin(a),p[2]]});
 for(let j=0;j<48;j++)quad(tunnel[j],tunnel[j+1],add(tunnel[j+1],[0,0,-depth]),add(tunnel[j],[0,0,-depth]),surface(W,.86,.71));
 glazedCircle(add(p,[0,0,-.009]),rx*k,ry*k);
 frontRing(px,py,rx+1,ry+1,z+.002,outer?.035:.017,metal);
 if(outer)frontRing(px,py,rx+7,ry+7,z-.010,.024,surface(W,1,.82));
 const bar=rx>45?.023:outer?.016:.012;
 rod(ref(px-rx,py,z+.01),ref(px+rx,py,z+.01),bar,wood,7);
 rod(ref(px,py-ry,z+.01),ref(px,py+ry,z+.01),bar,wood,7);
 if(outer)for(let i=0;i<12;i++){
  const a=TAU*(i+.5)/12;fasten(ref(px+(rx+8)*Math.cos(a),py+(ry+8)*Math.sin(a),z+.033),.010)
 }
}
function porch(){
 const z=.63,dcx=753,rx=91,ay=466,bottom=659;
 function doorPt(t,z0){return ref(dcx+rx*Math.cos(t),ay-89*Math.sin(t),z0)}
 screenBox(662,463,844,bottom,z,.116,teal);
 const center=ref(dcx,ay,z);
 for(let i=0;i<32;i++)tri(center,doorPt(i*PI/32,z),doorPt((i+1)*PI/32,z),teal);
 const arch=[ref(dcx-rx,bottom,z+.016),...Array.from({length:37},(_,i)=>doorPt(PI-i*PI/36,z+.016)),ref(dcx+rx,bottom,z+.016)];
 tube(arch,.040,wood,10);
 tube(arch.map(p=>add(p,[0,0,-.036])),.067,darkwood,10);
 for(const y of [523,611]){
  screenBox(678,y-8,747,y+9,z+.029,.032,surface(W,1,.72));
  for(const x of [688,737])fasten(ref(x,y,z+.052),.011)
 }
 windowRound(756,457,33,34,z+.066,false);
 frontRing(809,558,17,20,z+.096,.014,surface(12));
 ellipsoid(ref(809,539,z+.061),.025,.040,.025,metal,12,8);
 for(const [x,w] of [[620,33],[866,31]]){
  screenBox(x,365,x+w,732,.847,.19,wood);
  screenBox(x-4,575,x+w+4,605,.876,.20,wood);
  screenBox(x-3,365,x+w+5,398,.88,.22,wood);
  screenBox(x+2,405,x+w-3,569,.848,.14,surface(W,1,.85));
 }
 for(const [l,t,r,b,zz,depth] of [[642,659,868,678,.90,.26],[650,700,861,715,1.18,.30]]){
  const a=ref(l,t,zz),b1=ref(r,b,zz);hewnBoard((a[0]+b1[0])/2,(a[1]+b1[1])/2,zz-depth/2,b1[0]-a[0],a[1]-b1[1],depth,wood);
 }
 for(const x of [642,864]){
  stripAB(ref(x,669,.80),ref(x+(x<700?-9:9),741,1.23),.072,.09,wood)
 }
 // The shallow eyebrow canopy has a convex camber independent of the steep main gable.
 const roofp=(u,v)=>{let x=lerp(575,919,u),y=345-25*Math.sin(PI*u)+7*v;return ref(x,y,lerp(.64,1.102,v))};
 patch(roofp,tile,20,3,4,.7);
 for(let i=0;i<12;i++){
  const a=roofp(i/12,1),b=roofp((i+1)/12,1);
  quad(a,b,add(b,[0,-.12,0]),add(a,[0,-.12,0]),wood,[[0,0],[.4,0],[.4,.3],[0,.3]]);
  tube([add(a,[0,.01,0]),add(b,[0,.01,0])],.026,tile,8);
 }
 for(const [a,b] of [[ref(638,443,.84),ref(601,370,1.03)],[ref(874,445,.84),ref(899,370,1.04)]])stripAB(a,b,.055,.055,wood);
 windowRound(752,267,28,29,eaveZ-.093,true);
 // The porthole bay stands forward of the main wall.
 screenBox(984,428,1167,651,.545,.14,wood);
 for(const [l,t,r,b] of [[986,432,1004,614],[1144,429,1167,642],[995,594,1156,646]])screenBox(l,t,r,b,.658,.08,wood);
 windowRound(1073,511,66,73,.737,true);
 const canopy=(u,v)=>ref(lerp(976,1209,u)+12*v,lerp(387,409,v)+12*u,lerp(.45,.96,v));
 patch(canopy,tile,11,3,3,.7);
 for(let i=0;i<10;i++){let a=canopy(i/10,1),b=canopy((i+1)/10,1);quad(a,b,add(b,[0,-.052,0]),add(a,[0,-.052,0]),wood)}
 for(const x of [1004,1180])stripAB(ref(x,463,.63),ref(x,423,.90),.055,.055,darkwood);
}
function chimney(){
 const z=-.49,c=ref(918,246,z),k=(CAM_Z-z)/FOCAL;
 const pts=[[38,249],[40,241],[32,234],[26,219],[26,211],[29,207],[28,202],[24,199],[24,177],[27,174],[27,167],[24,164],[24,156]];
 const prof=pts.map(([r,y])=>[r*k,(246-y)*k]);lathe(c,prof,metal,36);
 for(const [r,y] of [[39,242],[26,210],[25,175],[24,162]])ellipse(ref(918,y,z),[r*k,0,0],[0,0,r*k],.010,metal,40,6);
 for(let i=0;i<6;i++){const a=i/6*TAU;rod([c[0]+.11*Math.cos(a),ref(0,160,z)[1],z+.11*Math.sin(a)],[c[0]+.12*Math.cos(a),ref(0,143,z)[1],z+.12*Math.sin(a)],.013,darkwood,7)}
 lathe(c,[[43,152],[44,147],[42,142],[21,128],[4,117],[0,114]].map(([r,y])=>[r*k,(246-y)*k]),metal,36);
 for(const yy of [189,217])for(let i=0;i<10;i++){let a=i/10*TAU;ellipsoid([c[0]+.142*Math.sin(a),ref(0,yy,z)[1],z+.142*Math.cos(a)],.013,.012,.012,metal,7,4)}
 spath([[944,208],[952,211],[955,221],[949,224]],z,.012,metal,8);
}
function ringAroundAxis(p,axis,r,thick,m=rope){
 const [u,v]=frameAt(axis);ellipse(p,mul(u,r),mul(v,r),thick,m,18,6)
}
function sailRig(){
 const base=ref(1100,683,-1.24),head=ref(1172,49,-1.45),axis=norm(sub(head,base));
 tube([base,mix3(base,head,.44),head],[.065,.054,.042],wood,14);
 for(const f of [.12,.16,.50,.633,.754,.856,.976]){
  for(let i=0;i<3;i++)ringAroundAxis(add(mix3(base,head,f),mul(axis,.014*i)),axis,lerp(.067,.047,f),.010,rope)
 }
 // Geometry carries the leech, folds, holes and the separately sewn diamond.
 const cloth=sailRest;
 const holes=[[.10,.63,.019,.028],[.16,.77,.014,.018],[.074,.73,.012,.025],[.22,.39,.013,.026],[.285,.23,.009,.018],[.74,.072,.019,.032],[.93,.54,.015,.046],[.77,.85,.015,.025],[.30,.91,.013,.026],[.41,.936,.018,.021],[.89,.90,.013,.052],[.05,.87,.01,.029]];
 const nu=60,nv=56;
 const holed=(u,v)=>holes.some(([x,y,a,b])=>((x-u)/a)**2+((y-v)/b)**2<1);
 for(let i=0;i<nu;i++)for(let j=0;j<nv;j++){
  const u=i/nu,v=j/nv,uu=(i+1)/nu,vv=(j+1)/nv;
  const a=cloth(u,v),b=cloth(uu,v),c=cloth(uu,vv),d=cloth(u,vv);
  if(!holed((u+uu+uu)/3,(v+v+vv)/3))tri(a,b,c,surface(SAIL,.82,1,2),[[u,v],[uu,v],[uu,vv]]);
  if(!holed((u+uu+u)/3,(v+vv+vv)/3))tri(a,c,d,surface(SAIL,.82,1,2),[[u,v],[uu,vv],[u,vv]])
 }
 sewnDetail=true;
 const diamond=[[.48,.22],[.819,.45],[.604,.792],[.307,.57]];
 for(let i=0;i<4;i++){
  const a=diamond[i],b=diamond[(i+1)%4],e=[b[0]-a[0],b[1]-a[1]],len=Math.hypot(...e);
  for(let j=0;j<14;j++){const f=(j+.45)/14,u=lerp(a[0],b[0],f),v=lerp(a[1],b[1],f);
   const n=[-e[1]/len*.012,e[0]/len*.012],pa=cloth(u-n[0],v-n[1]),pb=cloth(u+n[0],v+n[1]);
   rod(add(pa,[0,0,.011]),add(pb,[0,0,.011]),.0034,surface(SAIL,.25,.67),5)
  }
 }
 for(const u of [.11,.33,.68,.90]){
  const pp=Array.from({length:30},(_,i)=>add(cloth(u,i/29),[0,0,.003]));
  tube(pp,.0046,surface(SAIL,.7,.72),5,false)
 }
 for(let i=0;i<46;i++){
  const u=(i+.4)/46;if(rand()>.59)continue;
  const p=cloth(u,1),l=range(.017,.125);
  tube([p,add(p,[-.010,-l*.5,.012]),add(p,[-.021,-l,.025])],[.0031,.0023,.0007],surface(SAIL,.8,.84),4)
 }
 for(const [u,len,width] of [[.10,.103,.016],[.31,.084,.020],[.54,.245,.021],[.67,.334,.020],[.87,.17,.014]]){
  const a=cloth(u-.006,1),b=cloth(u+.006,1),mid=mix3(a,b,.5),end=add(mid,[len*.22,-len,.030]);
  const hinge=add(mid,[-.009,-len*.58,.018]);
  quad(a,b,add(hinge,[width*.24,0,.002]),add(hinge,[-width*.34,0,0]),surface(SAIL,.86,.96),[[.1,0],[.22,0],[.20,.5],[.13,.5]]);
  tri(add(hinge,[-width*.34,0,0]),add(hinge,[width*.24,0,.002]),end,surface(SAIL,.84,.90),[[.13,.5],[.20,.5],[.15,1.]]);
 }
 const leech=Array.from({length:35},(_,i)=>cloth(1,i/34));tube(leech,.0070,rope,5);
 sewnDetail=false;
 const boomA=ref(1123,195,-1.245),boomB=ref(1389,298,-2.49);
 rod(boomA,boomB,.039,wood,14);
 const stem=ref(1199,152,-1.42);
 rod(ref(1138,141,-1.35),stem,.034,wood,11);
 for(const u of [.10,.15,.36,.62,.80,.965]){
  const p=mix3(boomA,boomB,u),v=norm(sub(boomB,boomA));
  for(let i=0;i<3;i++)ringAroundAxis(add(p,mul(v,.015*i)),v,.044,.009,rope)
 }
 const fmat=surface(35,.72,1,1);
 patch(flagRest,fmat,40,9);
 for(let i=0;i<6;i++){
  const u=(i+.14)/5.35;if(u>1)continue;
  const p=cloth(u,.012),b=mix3(boomA,boomB,.17+.79*u);sag(b,p,.031,.0078,rope,9)
 }
 for(const [s,e,drop,r] of [

  [ref(1095,335,.28),ref(1150,198,-1.36),.060,.012],
  [ref(1101,692,.98),ref(1166,106,-1.46),.071,.011],
  [[2.555,1.161,.595],boomB,.174,.010],
  [ref(1195,155,-1.42),ref(1244,241,-1.82),.10,.009],
  [[2.61,.91,-1.64],head,.115,.011],
  [[2.58,.81,-1.67],boomB,.083,.013]
 ])sag(s,e,drop,r);
 spath([[953,246,-.55],[986,236,-.69],[1027,217,-.86],[1079,192,-1.07],[1128,165,-1.28],[1158,147,-1.38]],-.90,.012,rope,7);
 // The sail sheet turns onto a fixed pin aft of the tea table.
 hewnBoard(2.555,deck+.309,.596,.064,.618,.075,surface(29,.83,.99));
 const pin=[2.555,1.16,.595];
 rod(add(pin,[-.091,0,0]),add(pin,[.091,0,0]),.015,surface(12,.77,.91),9);
 for(let k=0;k<3;k++)ringAroundAxis(add(pin,[0,-.023-.013*k,0]),[0,1,0],.046,.0064,rope);
 // Seizing, fairleads and belaying pin at the foot of the mast.
 for(let i=0;i<5;i++)ringAroundAxis(add(base,[0,.055+i*.031,0]),axis,.073,.011);
 box(base[0],deck+.10,base[2],.27,.18,.24,wood);
}
function planter(x,y,z,r,h,m=surface(POT)){
 lathe([x,y,z],[[r*.70,0],[r*.74,h*.08],[r*.94,h*.77],[r*1.07,h*.79],[r*1.07,h*.96],[r,h],[r*.87,h],[r*.84,h*.85]],m,24);
 disc([x,y+h*.86,z],[r*.87,0,0],[0,0,r*.87],surface(DARK,.94,.53),24);
 return [x,y+h*.90,z]
}
function blade(c,ang,length,bend,width,m,twist=0,wind=0){
 const pts=[],sides=[];
 for(let j=0;j<=9;j++){
  const t=j/9,a=ang+twist*t,fall=bend*.87*t*t*t;
  pts.push([c[0]+Math.cos(a)*bend*t*t+wind*t*t,c[1]+length*(1.50*t-.50*t*t)-fall,c[2]+Math.sin(a)*bend*t*t]);
  sides.push([Math.sin(a)*width*Math.sin(PI*(t*.90+.08))*(1-t*.72),0,-Math.cos(a)*width*Math.sin(PI*(t*.90+.08))*(1-t*.72)]);
 }
 for(let j=0;j<9;j++){
  const v=j/9,w=(j+1)/9,a=pts[j],b=pts[j+1],ridge=add(a,[0,width*.33,0]),next=add(b,[0,width*.30,0]);
  quad(add(a,sides[j]),add(b,sides[j+1]),next,ridge,m,[[0,v],[0,w],[.5,w],[.5,v]]);
  quad(ridge,next,sub(b,sides[j+1]),sub(a,sides[j]),m,[[.5,v],[.5,w],[1,w],[1,v]])
 }
}
function tuft(c,size,count=42,windy=false){
 const previous=plantRig;
 for(let i=0;i<count;i++){
  const a=range(0,TAU),ra=size*range(.005,.115),p=add(c,[ra*Math.cos(a),0,ra*Math.sin(a)]);
  const w=windy?size*range(.18,.77):0;
  const length=range(.59,1.15)*size;plantRig=plantAt(p,length);plantRig.blade=true;
  blade(p,a,length,range(.17,.70)*size,range(.014,.032)*size,surface(LEAF,.83,range(.77,1.46)),range(-.53,.53),w);
 }
 plantRig=previous;
}
function leaf(c,dir,len,w,m){
 const previous=plantRig;if(!plantRig)plantRig=plantAt(c,len,dir);
 const n=norm(cross(dir,Math.abs(dir[2])>.88?[0,1,0]:[0,0,1])),ridge=norm(cross(n,dir));
 let prev=null;
 for(const [v,width] of [[0,.11],[.17,.81],[.34,1],[.60,.70],[.82,.43],[1,.018]]){
  const mid=add(c,add(mul(dir,v*len),mul(ridge,Math.sin(v*PI)*w*.21)));
  let row=[add(mid,mul(n,w*width)),add(mid,mul(ridge,w*.23*(1-v))),sub(mid,mul(n,w*width))];
  if(prev)for(let k=0;k<2;k++)quad(prev.row[k],row[k],row[k+1],prev.row[k+1],m,[[k*.5,prev.v],[k*.5,v],[(k+1)*.5,v],[(k+1)*.5,prev.v]]);
  prev={v,row}
 }
 plantRig=previous;
}
function flowers(c,size,count=30){
 const previous=plantRig;
 for(let i=0;i<count;i++){
  const a=range(0,TAU),r=range(.02,.34)*size;
  const e=add(c,[r*Math.cos(a),size*range(.24,.76),r*Math.sin(a)]);
  const axis=sub(e,c),len=Math.hypot(...axis);plantRig=plantAt(c,len,mul(axis,1/len));
  rod(c,e,.0045,surface(LEAF,1,.86),4);
  const q=mix3(c,e,.64);leaf(q,norm([Math.cos(a),.3,Math.sin(a)]),.066,.020,surface(LEAF));
  if(i%4!==0){
   for(let k=0;k<7;k++){let an=TAU*k/7,p=add(e,[.016*Math.cos(an),.016*Math.sin(an),.004]);ellipsoid(p,.013,.013,.0058,surface(18,.1,range(.93,1.13)),6,4)}
   ellipsoid(e,.009,.009,.008,surface(COPPER),6,3)
  }
 }
 plantRig=previous;
}
function vines(){
 for(const [px,py,end,zz] of [[938,364,534,.71],[965,367,487,.63],[916,378,446,.72],[982,557,693,.75],[1010,571,655,.84]]){
  const points=[];let phase=range(0,TAU);
  const start=ref(px,py,zz),finish=ref(px,end,zz),previous=plantRig;plantRig=plantAt(start,start[1]-finish[1],[0,-1,0],true);
  for(let j=0;j<12;j++){
   let t=j/11,xx=px+12*Math.sin(phase+t*6)+t*7,yy=lerp(py,end,t);
   let p=ref(xx,yy,zz+.034*Math.sin(t*7));points.push(p);
   let a=rand()<.5?-1:1;
   leaf(p,norm([a*range(.5,1.4),-range(.3,1.0),range(.15,.6)]),range(.073,.157)*(1-.30*t),range(.030,.054),surface(LEAF,1,range(.72,1.37)));
  }
  tube(points,.008,surface(LEAF,1,.8),5);plantRig=previous;
 }
}
function lantern(px,py,z,size=.18,centre=null){
 const c=centre||ref(px,py,z),r=size*.54,h=size*1.54;
 const top=add(c,[0,h*.53,0]),base=add(c,[0,-h*.45,0]);
 const oldV=V,oldI=I;V=glassVertices;I=glassIndices;
 lathe(c,[[r*.82,-h*.36],[r*1.00,h*.34]],surface(16,0,.52,5),6);
 V=oldV;I=oldI;
 lathe(c,[[r*.35,-h*.36],[r*.49,-h*.29],[r*.32,-h*.22],[r*.14,-h*.18]],surface(12),14);
 lathe(c,[[r*.06,-h*.19],[r*.27,-h*.05],[r*.15,h*.07],[r*.02,h*.21]],surface(16,.1,1),12);
 ellipsoid(add(c,[0,-h*.12,0]),r*.40,h*.265,r*.40,surface(16),18,9);
 for(const oy of [-h*.35,0,h*.33])ellipse(add(c,[0,oy,0]),[r*(oy<0?.84:1),0,0],[0,0,r*(oy<0?.84:1)],size*.029,surface(13,1,.82),12,5);
 lathe(c,[[0,-h*.56],[r*.70,-h*.56],[r*.74,-h*.51],[r*.98,-h*.40],[r*.89,-h*.35]],surface(COPPER,1,.65),8);
 lathe(c,[[r*1.14,h*.34],[r*1.12,h*.40],[r*.55,h*.53],[r*.32,h*.64],[0,h*.66]],surface(COPPER,1,.68),8);
 for(let k=0;k<6;k++){let a=k*TAU/6;rod(add(base,[r*.83*Math.cos(a),.011,r*.83*Math.sin(a)]),add(c,[r*Math.cos(a),h*.37,r*Math.sin(a)]),size*.046,metal,6)}
 ellipse(add(top,[0,h*.30,0]),[size*.22,0,0],[0,size*.35,0],size*.042,metal,18,5)
}
function jug(c,r,h){
 lathe(c,[[r*.72,0],[r*.98,h*.11],[r*.90,h*.75],[r*.58,h*.81],[r*.53,h*.94],[r*.62,h],[r*.46,h]],surface(14,1,.91),20);
 ellipse(add(c,[r*.92,h*.54,0]),[r*.47,0,0],[0,h*.26,0],.009,metal,17,5)
}
const teaTable={
 x:ref(1207,629,1.08)[0],z:.90,width:.88,depth:.40,top:ref(0,629,1.08)[1]+.003,
};
const runner={width:.60,offset:-.012,radius:.012,thickness:.0024,backInset:.023,drop:.293};
function teaProp(which){
 const kettle=which==='jug',x=teaTable.x+(kettle?-.078:.157),z=teaTable.z+(kettle?.018:.024);
 return [x,teaTable.top+runner.thickness+(kettle?0:.15*1.54*.56),z];
}
function clothPoint(u,station){
 const T=teaTable,C=runner,edge=T.z+T.depth/2,back=T.z-T.depth/2+C.backInset;
 const tangent=edge+C.thickness-C.radius,span=tangent-back,turn=C.radius*PI/2;
 let x=T.x+C.offset+(u-.5)*C.width,y,z,free=0;
 const fold=.5+.5*Math.cos(TAU*(3.45*u+.09*Math.sin(7.*u)));
 if(station<=span){
  z=back+station;y=T.top+C.thickness;
  // The kettle and lantern compress the linen against the board.
  let relief=1;
  for(const obj of ['jug','lantern']){
   const foot=teaProp(obj),d=Math.hypot(x-foot[0],z-foot[2]);
   relief*=clamp((d-.094)/.058,0,1);
  }
  const fade=Math.sin(PI*station/span);
  y+=relief*fade*fade*(.001+.0025*fold);
 }else if(station<span+turn){
  const th=(station-span)/C.radius;
  z=tangent+C.radius*Math.sin(th);y=T.top+C.thickness-C.radius+C.radius*Math.cos(th);
 }else{
  free=(station-span-turn)/C.drop;
  const drop=C.drop*(1.+.069*Math.sin(6.8*u+.2)+.028*Math.cos(19.*u));
  y=T.top+C.thickness-C.radius-free*drop;
  const t=Math.min(1,free*2.7);z=edge+C.thickness+free*(.005+.027*fold)*t;
  x+=.0065*free*free*Math.sin(19.*u);
 }
 return [x,y,z];
}
function runnerBinding(p){
 const T=teaTable,C=runner;
 let u=clamp((p[0]-T.x-C.offset)/C.width+.5,0,1),v=0;
 for(let i=0;i<3;i++){
  const drop=C.drop*(1.+.069*Math.sin(6.8*u+.2)+.028*Math.cos(19.*u));
  v=clamp((T.top+C.thickness-C.radius-p[1])/drop,0,1);
  u=clamp((p[0]-.0065*v*v*Math.sin(19*u)-T.x-C.offset)/C.width+.5,0,1);
 }
 return [u,v];
}
function runnerRest(u,v){
 const T=teaTable,C=runner,front=T.z+T.depth/2,back=T.z-T.depth/2+C.backInset;
 return clothPoint(u,front+C.thickness-C.radius-back+C.radius*PI/2+C.drop*v);
}
function dressTeaTable(){
 const T=teaTable,C=runner,edge=T.z+T.depth/2,back=T.z-T.depth/2+C.backInset;
 const span=edge+C.thickness-C.radius-back,arc=C.radius*PI/2,stations=[];
 for(let i=0;i<15;i++)stations.push(span*i/14);
 for(let i=1;i<=9;i++)stations.push(span+arc*i/9);
 for(let i=1;i<=15;i++)stations.push(span+arc+C.drop*i/15);
 const total=stations.at(-1),columns=34,m=surface(CLOTH,.93,1.04,12);
 for(let i=0;i<columns;i++)for(let j=1;j<stations.length;j++){
  const u=i/columns,v=(i+1)/columns,a=stations[j-1],b=stations[j];
  quad(clothPoint(u,a),clothPoint(u,b),clothPoint(v,b),clothPoint(v,a),m,[[u,a/total],[u,b/total],[v,b/total],[v,a/total]]);
 }
 const hem=surface(SAIL,.80,.86,12);
 for(const u of [0,1])tube(stations.map(s=>clothPoint(u,s)),.0019,hem,5,false);
 tube(Array.from({length:45},(_,i)=>clothPoint(i/44,total)),.0022,hem,5,false);
 for(let i=0;i<44;i++){
  const u=(i+.3)/44,p=clothPoint(u,total),len=range(.015,.040);
  tube([p,add(p,[.0016,-len*.56,.0017]),add(p,[range(-.003,.003),-len,.0028])],[.0017,.0012,.00065],surface(SAIL,.87,range(.88,1.14),12),5,false);
 }
}

function table(x,z,width,height,depth){
 const top=deck+height;
 box(x,top,z,width,.062,depth,wood);
 for(const side of [-1,1])for(const back of [-1,1])box(x+side*(width/2-.055),deck+height/2,z+back*(depth/2-.043),.062,height,.065,wood);
 box(x,deck+.13,z,width-.045,.041,depth*.83,darkwood);
 return top+.031
}
function chest(){
 const a=ref(914,611,.89),b=ref(1028,728,.89),w=b[0]-a[0],h=a[1]-b[1],c=[(a[0]+b[0])/2,(a[1]+b[1])/2,.89-.22];
 box(...c,w,h,.44,teal);box(c[0],a[1]-.072,c[2],w+.012,.14,.456,surface(PAINT));
 for(const xx of [-1,1]){
  const x=c[0]+xx*w*.32;
  box(x,c[1],.902,.033,h,.016,metal);box(x,a[1]+.003,c[2],.033,.012,.44,metal);
  for(const u of [.18,.59,.86])fasten([x,b[1]+u*h,.914],.010)
 }
 box(c[0],c[1]+.039,.907,.06,.11,.024,metal);
 ellipse([c[0],c[1]+.037,.93],[.022,0,0],[0,.030,0],.006,metal,14,5)
}
function coil(c,r,turns=4.7,m=rope){
 const p=[],n=Math.ceil(turns*53);
 for(let i=0;i<=n;i++){
  const f=i/n,a=f*TAU*turns,rr=r*(1-.13*f+.079*Math.sin(f*PI*7+.4)+.041*Math.sin(a*2.0+.48)+.024*Math.cos(a*3));
  p.push([c[0]+rr*Math.cos(a)+.023*Math.sin(f*TAU*2+.63),c[1]+.025+turns*.038*f+.012*Math.sin(a+.6)+.009*Math.sin(a*2.2),c[2]+rr*.68*Math.sin(a)+.023*Math.sin(f*9.)])
 }
 braid(p,.025,m);
 const last=p.at(-1);
 braid([last,mix3(last,add(c,[r*.46,.150,r*.2]),.50),add(c,[r*.38,.136,r*.18]),add(c,[r*.10,.112,r*.12])],.024,m);
 braid([p[0],add(c,[r*1.17,.024,r*.21]),add(c,[r*1.19,.025,r*.51]),add(c,[r*1.03,.024,r*.67])],.024,m);
}
function barrel(c,r,h){
 lathe(c,[[r*.77,0],[r*.9,.08*h],[r,.43*h],[r*.97,.68*h],[r*.83,h],[r*.77,h]],surface(BARREL),22);
 disc(add(c,[0,h-.005,0]),[r*.78,0,0],[0,0,r*.78],wood,22);
 for(const [yr,rr] of [[.12,.92],[.77,.94],[.98,.83]])lathe(c,[[r*rr,h*yr-.014],[r*(rr+.008),h*yr+.014]],surface(COPPER,.9,.66),22)
}
function crate(x,z,w,h,depth,y=deck){
 box(x,y+h/2,z,w,h,depth,surface(W,.89,.81));
 for(const a of [-1,1]){
  box(x,y+.034,z+a*depth/2,w,.062,.045,wood);box(x,y+h-.029,z+a*depth/2,w,.060,.045,wood);
  for(const b of [-1,1])box(x+b*(w/2-.030),y+h/2,z+a*depth/2,.063,h,.049,wood);
  stripAB([x-w*.40,y+.062,z+a*(depth/2+.026)],[x+w*.40,y+h-.063,z+a*(depth/2+.026)],.066,.032,wood);
  stripAB([x+w*.40,y+.062,z+a*(depth/2+.029)],[x-w*.40,y+h-.063,z+a*(depth/2+.029)],.059,.032,wood)
 }
}
function net(){
 const nx=13,ny=10,rows=[];
 for(let j=0;j<=ny;j++){
  let row=[],v=j/ny;
  for(let i=0;i<=nx;i++){
   let u=i/nx,hang=Math.sin(PI*u);
   row.push([lerp(-.48,.66,u)+.11*v,lerp(1.76-.48*hang+.15*u,.66-.085*hang,v),-1.726-.14*v-.10*hang])
  }
  rows.push(row); if(j===0||j===ny)tube(row,.010,rope,6);
 }
 for(let j=0;j<ny;j++)for(let i=0;i<nx;i++){
  if((i+j)%2===0)rod(rows[j][i],rows[j+1][i+1],.0048,rope,4);
  else rod(rows[j][i+1],rows[j+1][i],.0048,rope,4)
 }
 tube(rows.map(row=>row[0]),.009,rope,6);tube(rows.map(row=>row[nx]),.009,rope,6)
}
function furniture(){
 const z=.96;
 let c=ref(299,613,.83),r=.217;
 const py=deck+.012,ph=c[1]-py;
 lathe([c[0],py,c[2]],[[r*.56,0],[r*.70,.05*ph],[r*.79,.16*ph],[r*.93,.50*ph],[r,ph*.63],[r*1.05,.72*ph],[r*.91,ph*.78],[r*.89,.90*ph],[r*1.05,.92*ph],[r*1.05,ph],[r*.88,ph]],surface(POT),27);
 disc([c[0],c[1]-.02,c[2]],[r*.90,0,0],[0,0,r*.90],surface(DARK),24);
 let soil=[c[0],c[1]-.026,c[2]];
 tuft(soil,.68,116,true);
 c=ref(402,724,.13);const saucer=c[1]-deck;
 lathe([c[0],deck,c[2]],[[.143,0],[.158,.015],[.174,saucer],[.149,saucer]],surface(POT),24);
 soil=planter(c[0],c[1],c[2],.181,.230);flowers(soil,.49,49);
 c=ref(441,622,-.13);const ph2=c[1]-deck;
 soil=planter(c[0],deck,c[2],.14,ph2);tuft(soil,.37,32);
 const extra=ref(319,717,.80);const sp=planter(extra[0],deck,extra[2],.123,.255);tuft(sp,.13,16);
 let t=table(ref(552,580,.89)[0],.783,.76,.79,.30);
 c=ref(553,568,.86);soil=planter(c[0],t,c[2],.088,.176);tuft(soil,.23,24);
 c=ref(598,567,.86);jug([c[0],t,c[2]],.081,.239);
 c=ref(559,640,.79);soil=planter(c[0],c[1],c[2],.074,.118);tuft(soil,.135,17);
 chest();c=ref(1064,727,.77);barrel(c,.128,.27);
 table(teaTable.x,teaTable.z,teaTable.width,teaTable.top-deck-.031,teaTable.depth);
 dressTeaTable();
 screenBox(1152,541,1239,553,.605,.12,surface(W,1,.84));
 for(const x of [1187,1196,1205,1213]){
  const o=ref(x,549,.64);
  ellipse(o,[0,.051,0],[0,0,.061],.010,rope,21,5);
  if(x===1196||x===1205)tube([add(o,[.009,-.037,.043]),add(o,[.012,-.110,.038]),add(o,[.026,-.146,.027])],.009,rope,6);
 }
 jug(teaProp('jug'),.071,.19);
 const lamp=teaProp('lantern');lantern(0,0,0,.15,lamp);lantern(426,461,.77,.207);
 spath([[445,381],[429,386],[429,402],[424,417]],.77,.012,metal,7);
 const handle=Array.from({length:19},(_,i)=>{const a=PI*i/18;return add(lamp,[.065*Math.cos(a),.094+.132*Math.sin(a),.002])});
 tube(handle,.0063,metal,7);
 // The brass ship's bell has a flared lip and a separate clapper.
 c=ref(924,505,.756);
 lathe(c,[[.103,0],[.107,.012],[.080,.032],[.056,.072],[.048,.147],[.031,.169],[.014,.179]],surface(12),32);
 ellipsoid(add(c,[0,-.023,0]),.025,.037,.025,metal,10,6);
 spath([[923,472],[921,461],[925,450],[932,446]],.754,.012,metal,7);
 coil(ref(1148,754,1.58),.395,5.4);
 vines();
 crate(1.10,-1.80,.56,.45,.37);crate(1.13,-1.80,.40,.35,.34,deck+.45);
 crate(-1.31,-1.81,.37,.34,.34);crate(-2.01,-.54,.48,.38,.42);
 barrel([-2.09,deck,.06],.17,.42);net();
 for(const [x,z,rs,hh,plant] of [[-2.17,-1.50,.20,.28,.52],[2.23,-1.12,.16,.23,.38],[-1.91,.64,.11,.17,.24]]){
  let soil=planter(x,deck,z,rs,hh);tuft(soil,plant,34)
 }
 buoy(211,2.19);buoy(1323,2.20);
 for(const x of [-2.78,2.78])buoy([x,.13,-1.97],-1.97,857,.192);
}
function smoke(){
 V=mistVertices;I=mistIndices;
 for(let i=0;i<59;i++){
  const t=i/58,center=ref(918+118*t**1.5+4*Math.sin(t*9),113-139*t,-.49-.235*t);
  center[0]+=.067*t*Math.sin(i*1.6);center[2]+=.095*t*Math.cos(i*1.7);
  const size=.038+.225*t,m=surface(SAIL,0,.13+.10*Math.sin(t*PI),4),id=V.length/16;
  for(const uv of [[-1,-1],[1,-1],[1,1],[-1,1]])vertex(center,[size,i*.73,t],uv,m);
  I.push(id,id+1,id+2,id,id+2,id+3)
 }
 V=vertices;I=indices;
}
function glazedCircle(center,rx,ry){
 const saveV=V,saveI=I;V=glassVertices;I=glassIndices;
 disc(center,[rx,0,0],[0,ry,0],surface(16,0,1,5),64);
 V=saveV;I=saveI
}
function squareGlass(fn){
 const saveV=V,saveI=I;V=glassVertices;I=glassIndices;
 faceRect(fn,surface(16,0,1,5));V=saveV;I=saveI
}
function glassBottle(c,r,h,m){
 lathe(c,[[r*.71,0],[r*.88,h*.04],[r,h*.13],[r*.94,h*.58],[r*.71,h*.67],[r*.40,h*.74],[r*.39,h*.93],[r*.49,h*.95],[r*.49,h],[r*.35,h]],m,15);
 disc(add(c,[0,h-.003,0]),[r*.35,0,0],[0,0,r*.35],darkwood,12)
}
function frontWindowInterior(){
 const z=.731,C=ref(1073,511,z),s=(CAM_Z-z)/FOCAL;
 // Furniture sits between the luminous inner lining and the glass, inside the porthole frame.
 const p=(u,v,d=.041)=>[C[0]+u*s,C[1]-v*s,z-d];
 for(const [y,width] of [[-10,118],[42,93]]){
  const c=p(0,y,.035);box(...c,width*s,.018,.105,surface(W,.7,.77));
 }
 for(const [x,y,r,h,mat] of [[-33,42,.040,.112,7],[26,42,.034,.105,15],[42,39,.019,.075,12],[-39,-11,.030,.096,12],[30,-11,.032,.118,15],[15,-11,.021,.074,14],[-2,-11,.021,.067,7]]){
  const c=p(x,y,.039);glassBottle(c,r,h,surface(mat,.52,.93));
  if(y>0&&(x<0||x===26)){const t=add(c,[0,h,0]);tuft(t,x<0?.148:.115,19);for(let j=0;j<7;j++){let a=j/7*TAU;leaf(t,norm([Math.cos(a)*.62,.78,Math.sin(a)*.41]),x<0?.15:.10,.015,surface(11,.75,1.2))}}
 }
 const lamp=p(-26,-11,.066);
 lathe(lamp,[[.018,0],[.026,.012],[.021,.024],[.017,.028]],surface(12),14);
 ellipsoid(add(lamp,[0,.055,0]),.023,.038,.023,surface(16,.1,1.25),15,8);
 for(const x of [-51,-11,46]){const c=p(x,-11,.085);glassBottle(c,.012,.071,surface(14,.75,.84))}

 // Raised copper rivet rows follow the actual annulus, with subtly irregular spacing.
 for(let i=0;i<18;i++){
  const a=i*TAU/18+.083,r=78;
  fasten(ref(1073+r*Math.cos(a),511+(r+5)*Math.sin(a),z+.021),.0087,surface(12,.8,.80));
 }
}
function doorJoinery(){
 const z=.653,center=751,l=669,r=836,bottom=656,cy=466,ax=(r-l)/2;
 for(let i=0;i<8;i++){
  const a=lerp(l,r,i/8)+.66,b=lerp(l,r,(i+1)/8)-.65;
  const top=x=>cy-81*Math.sqrt(Math.max(0.,1-((x-center)/ax)**2));
  const m=surface(i%3===0?33:1,1,range(.86,1.12));
  const A=ref(a,top(a),z),B=ref(b,top(b),z),C=ref(b,bottom,z),D=ref(a,bottom,z),u=rand()*.57;
  quad(A,B,C,D,m,[[u,0],[u+.26,0],[u+.26,1.31],[u,1.31]]);
  quad(A,D,add(D,[-.004,0,-.012]),add(A,[-.004,0,-.012]),darkwood);
  for(const y of [648,491])if(i%2===0)fasten(ref((a+b)/2,y,z+.009),.0066,surface(13,.8,.77))
 }
 for(const y of [525,610]){
  const p=ref(708,y,.686);
  box(...p,.328,.046,.018,surface(13,.72,.85));
  for(const x of [683,707,736])fasten(ref(x,y,.700),.011,surface(12,.65,.81));
  rod(ref(677,y-7,.696),ref(677,y+7,.696),.0125,surface(13),9)
 }
 const lock=ref(810,536,.716);box(...lock,.056,.093,.022,surface(12,.7,.86));
  ellipsoid(ref(809,544,.725),.026,.024,.025,surface(12,.8,.93),12,8);
  const plate=[[805,530],[812,528],[816,534],[813,546],[809,550],[804,545],[802,537]];
  const mid=ref(809,539,.726);
  for(let i=0;i<plate.length;i++)tri(mid,ref(...plate[i],.726),ref(...plate[(i+1)%plate.length],.726),surface(12));
 for(const y of [529,545])fasten(ref(810,y,.73),.0066,surface(13));
 // Porch brackets are sawn out of solid planks and have a concave lower profile.
 for(const [x,sign] of [[639,-1],[873,1],[487,-1],[1154,1]]){
  const isPorch=x===639||x===873,zf=isPorch?.89:.54;
  const top=isPorch?382:398,deep=isPorch?59:36,width=isPorch?34:33;
  let inner=ref(x,top,zf),edge=ref(x+sign*width,top,zf);
  for(let i=0;i<12;i++){
   const t=i/12,u=(i+1)/12;
   const point=k=>ref(x+sign*(width*(1-Math.cos(k*PI*.5))),top+deep*(1-Math.sin(k*PI*.5)),zf);
   const a=point(t),b=point(u);tri(inner,a,b,wood);
   quad(a,b,add(b,[0,0,-.085]),add(a,[0,0,-.085]),darkwood);
  }
  fasten(add(edge,[0,-.008,.008]),.008,metal)
 }
 for(const x of [621,651,867,892])for(const y of [395,597,716])fasten(ref(x,y,.862),.010,surface(13,.68,.76));
}
function copperwork(){
 // Rain-cap seams and rivets circle the chimney rather than facing a single viewer.
 const z=-.49,c=ref(918,245,z);
 for(let side=0;side<8;side++){
  const a=TAU*side/8,end=ref(918,148,z);end[0]+=.237*Math.cos(a);end[2]+=.237*Math.sin(a);
  rod(ref(918,116,z),end,.0028,surface(12,.80,.85),5)
 }
 for(const yy of [169,202,236])for(let i=0;i<15;i++){
  const a=TAU*(i+.35)/15,rr=yy===236?.180:.148,pt=[c[0]+rr*Math.cos(a),ref(0,yy,z)[1],z+rr*Math.sin(a)];
  ellipsoid(pt,.008,.008,.008,surface(12,.8,.88),7,4)
 }
 // Protective corner straps and fasteners at the old painted sea chest.
 const a=ref(914,611,.89),b=ref(1028,728,.89);
 for(const x of [a[0]+.015,b[0]-.015])for(const y of [a[1]-.022,b[1]+.027]){
  box(x,y,.898,.046,.048,.025,surface(12,.94,.77));fasten([x,y,.916],.008,surface(13))
 }
 // A hasp pivots on a pair of projecting hinge knuckles.
 for(const x of [949,993]){
  rod(ref(x-5,645,.925),ref(x+5,645,.925),.009,surface(12),9)
 }
}
function deckDetails(){
 const nails=surface(13,.69,.79);
 for(let j=0;j<6;j++)for(const f of [.07,.89]){
  let x=-2.98+(j+f)*.992;
  for(const y of [.414,.472]){fasten([x,y,2.075],.009,nails)}
 }
 for(const s of [-1,1]){
  const c=ref(s<0?211:1323,857,2.19),rr=.233;
  const ring=add(c,[0,rr*1.07,0]),pin=[s*2.69,deck+.23,1.76];
  for(let i=0;i<2;i++){
   const lc=add(ring,[(i-.5)*.07,0,0]);
   const mid=mix3(lc,pin,.55);mid[1]-=.012;braid([lc,mid,pin],.013,rope);
  }
 }
 // Wooden endgrain plugs, tarred rope collars and diagonal lashings at the bow.
 for(const [px,zz,high] of [[179,1.71,.445],[304,1.78,.39],[492,1.86,.385],[1281,1.78,.40],[1364,1.71,.445]]){
  const x=px===179?-2.73:px===1364?2.73:ref(px,755,zz)[0],y=deck+high*.47;
  for(let k=0;k<2;k++){
   const A=[x-.073,y-.063+k*.021,zz+.066],B=[x+.072,y+.068+k*.021,zz+.064];
   braid([A,add(mix3(A,B,.49),[0,0,.014]),B],.011,rope)
  }
 }
}
function mossAndClimbers(){
 const moss=surface(17,1,.74);
 for(let i=0;i<150;i++){
  const x=range(-2.88,2.88),y=range(.15,.32);if(Math.sin(x*8.2+2.*Math.sin(x*2.3))<-.25)continue;
  const z=1.84+Math.sqrt(Math.max(.001,.177**2-(y-.166)**2))+.003;
  ellipsoid([x,y,z],range(.010,.033),range(.003,.009),.004,moss,6,3)
 }
 for(const [px,py,span] of [[926,365,122],[963,371,128],[938,385,144],[912,369,70],[985,569,67],[1008,580,68]]){
  const pts=[];let phase=range(0,TAU);
  const start=ref(px,py,.691),finish=ref(px,py+span,.691),previous=plantRig;plantRig=plantAt(start,start[1]-finish[1],[0,-1,0],true);
  for(let j=0;j<11;j++){
   let u=j/10,q=ref(px+15*Math.sin(phase+u*4.7),py+span*u,.691+.077*Math.sin(PI*u));
   pts.push(q);const s=j%2?1:-1;
   leaf(q,norm([s*range(.58,1.2),-.4-range(0,.55),range(.18,.73)]),range(.064,.139),range(.026,.049),surface(11,.77,range(.75,1.22)))
  }
  tube(pts,.0054,surface(11,.70,.73),5);plantRig=previous;
 }
}

function timberFinish(){
 // Following the warped fascia with the grain keeps the two bargeboards carved lengthwise.
 for(const side of [-1,1])for(const [z,sign] of [[eaveZ,1],[rearEave,-1]]){
  for(const d of [-.043,-.144]){
   const line=Array.from({length:50},(_,i)=>add(gpoint(side,i/49,z,d),[0,0,.032*sign]));
   tube(line,d<-.1?.008:.012,surface(W,.8,d<-.1?.82:1.04),6,false)
  }
  for(const f of [.105,.28,.46,.65,.83,.968]){
   const p=add(gpoint(side,f,z,-.093),[0,0,.034*sign]);
   rod(p,add(p,[0,0,.013*sign]),.011,surface(13,.6,.84),8);
  }
 }
 const zz=zl+.051;
 for(let j=0;j<24;j++){
  const w=(rwall-lwall)/24,x=lwall+(j+.5)*w;
  for(const y of [.745,1.31,2.22,2.38]){
   if(rand()>.74)continue;
   const p=[x+range(-.020,.020),y+range(-.014,.014),zz];
   fasten(p,.008,surface(13,.8,.77))
  }
 }
 // Individual boards stop at the circular aperture, leaving room for the interior shelf.
 const cx=1073,cy=511,rx=74,ry=81,z=.666,m=13;
 for(let i=0;i<m;i++){
  const x0=lerp(984,1166,i/m)+.43,x1=lerp(984,1166,(i+1)/m)-.43;
  const edge=(x,sign)=>cy+sign*ry*Math.sqrt(Math.max(0.,1.-((x-cx)/rx)**2));
  const A=edge(x0,-1),B=edge(x1,-1),C=edge(x0,1),D=edge(x1,1);
  const mat=surface(28+i%4,.83,range(.82,1.17));
  quad(ref(x0,425,z),ref(x1,425,z),ref(x1,B,z),ref(x0,A,z),mat,[[i*.22,0],[i*.22+.2,0],[i*.22+.2,.57],[i*.22,.57]]);
  quad(ref(x0,C,z),ref(x1,D,z),ref(x1,648,z),ref(x0,648,z),mat,[[i*.22,.58],[i*.22+.2,.58],[i*.22+.2,1.12],[i*.22,1.12]]);
 }
 for(let i=0;i<44;i++){
  const j=Math.floor(rand()*8),x=668+j*(168/8)+range(1,4),y=range(482,650),l=range(2.3,10.5),w=range(.65,1.9);
  if((x-756)**2+(y-457)**2<39**2)continue;
  tri(ref(x,y,.655),ref(x+w,y+l*.28,.655),ref(x+range(-1,.5),y+l,.655),surface(W,.83,range(.76,1.14)));
 }
 // Several end checks, a half-ring and a pith are visible at the cut end of the ridgepole.
 const c=ref(752,119,eaveZ+.093),r=.097;
 for(let i=0;i<7;i++){
  const a=i/7*TAU+range(-.18,.18),t=range(.25,.64);
  const at=(rad,phi)=>add(c,[r*rad*Math.cos(phi),r*rad*Math.sin(phi),0]);
  tube([at(t,a-.04),at(.68,a+.05),at(.97,a)],[.0014,.0023,.0035],surface(DARK,1,.71),4,false);
 }
 // Rim boards and nails give the small window awning a scalloped, weathered edge.
 for(let i=0;i<11;i++){
  const a=ref(985+i*20.4,405+i*1.15,.955),b=add(a,[.096,-.006,0]);
  stripAB(a,b,.013,.055,surface(i%3===0?PAINT:TILE,.94,range(.81,1.01)));
  fasten(add(a,[.020,-.007,.002]),.005,surface(13))
 }
 const shelf=ref(557,641,.795);
 box(shelf[0],shelf[1]-.025,.741,.38,.045,.20,surface(W,1,.91));
 for(const dx of [-.135,.135])stripAB([shelf[0]+dx,shelf[1]-.16,.68],[shelf[0]+dx,shelf[1]-.030,.815],.025,.030,wood);
}
function surfCollar(){
 const oldV=V,oldI=I;V=surfVertices;I=surfIndices;
 // Short crests strike the front logs, curl toward the water and break at their ends.
 for(const side of [0,1,2,3]){
  const alongX=side<2,sign=side%2===0?1:-1,span=alongX?5.98:3.78,edge=alongX?2.02:2.94;
  const steps=alongX?144:88;
  for(let i=0;i<steps;i++){
   const a=i/steps,b=(i+1)/steps;
   const pt=(u,v)=>{const dist=edge+.012+.333*v,ax=(u-.5)*span;
    const crest=.045+.075*Math.max(0,Math.sin(ax*8.21+side*.83+.96*Math.sin(ax*2.7)))**3;
    return alongX?[ax,.009+(1-v)**2*crest,sign*dist]:[sign*dist,.009+(1-v)**2*crest,ax]
   };
   for(let j=0;j<4;j++){const y=j/4,t=(j+1)/4;quad(pt(a,y),pt(b,y),pt(b,t),pt(a,t),surface(18,1,1,6),[[a*span,y],[b*span,y],[b*span,t],[a*span,t]])}
  }
 }
 V=oldV;I=oldI
}

function lanternHalos(){
 const oldV=V,oldI=I;V=glowVertices;I=glowIndices;
 for(const [x,y,z,r,gain] of [[426,460,.824,.207,.66],[1248,590,1.045,.147,.68],[1034,484,.719,.082,.39],[756,456,.707,.223,.10],[752,267,.873,.176,.11]]){
  const c=x===1248?add(teaProp('lantern'),[0,.008,.040]):ref(x,y,z),base=V.length/16;
  for(const uv of [[-1,-1],[1,-1],[1,1],[-1,1]])vertex(c,[r,0,0],uv,surface(16,0,gain,7));
  I.push(base,base+1,base+2,base,base+2,base+3)
 }
 V=oldV;I=oldI
}
function carpentersDetails(){
 const capZ=eaveZ+.062;
 const outline=[[727,109],[736,99],[758,97],[773,107],[768,136],[756,145],[736,141]];
 const ctr=ref(750,119,capZ+.040);
 for(let i=0;i<7;i++){
  const a=i*TAU/7+.18*Math.sin(i*2.3),l=.38+.21*Math.sin(i*3.6);
  const at=(r,da)=>ref(750+r*21*Math.cos(a+da),119+r*20*Math.sin(a+da),capZ+.0415);
  tube([at(l,-.027),at(.77,.046),at(.96,0)],[.0008,.0021,.0026],surface(DARK,.85,.79),4,false)
 }
 for(const rr of [.34,.61,.79]){
  const path=Array.from({length:27},(_,i)=>{const a=i/26*TAU+.12;return ref(750+21*rr*Math.cos(a),119+20*rr*(1.+.055*Math.sin(3.*a))*Math.sin(a),capZ+.041)});
  tube(path,.00085,surface(W,.9,.70),4,false)
 }
 for(let i=0;i<outline.length;i++){
  const a=outline[i],b=outline[(i+1)%outline.length],p=ref(...a,capZ+.038),q=ref(...b,capZ+.038);
  const uv=t=>[(t[0]-725)/51,(t[1]-96)/52];
  tri(ctr,p,q,surface(GRAIN,.7,1.01),[[.50,.47],uv(a),uv(b)]);
  quad(p,q,add(q,[0,0,-.059]),add(p,[0,0,-.059]),wood);
 }
 const taper=(y,w,z)=>[ref(751-w,y,z),ref(751+w,y,z)];
 for(const [y0,y1,w0,w1] of [[123,159,14,16],[159,194,16,13],[194,208,13,9]]){
  const [a,b]=taper(y0,w0,capZ+.011),[c,d]=taper(y1,w1,capZ+.011);
  quad(a,b,d,c,wood,[[.11,y0*.005],[.44,y0*.005],[.44,y1*.005],[.11,y1*.005]]);
  quad(c,d,add(d,[0,0,-.08]),add(c,[0,0,-.08]),darkwood);
  quad(a,c,add(c,[0,0,-.08]),add(a,[0,0,-.08]),wood);quad(b,d,add(d,[0,0,-.08]),add(b,[0,0,-.08]),wood)
 }
 const canopy=(u,v)=>{const x=lerp(576,918,u),y=343-25*Math.sin(PI*u)+8*v;return ref(x,y,lerp(.657,1.109,v))};
 for(let j=0;j<13;j++){
  const u0=j/13+.001,u1=(j+1)/13-.001;
  tilePiece((u,v)=>add(canopy(lerp(u0,u1,u),v),[0,.008+v*.008,0]),surface(24+j%4,.88,range(.84,1.14)),.017);
  const p=canopy((j+.55)/13,1);rod(add(p,[0,-.037,.005]),add(p,[0,-.037,.013]),.007,surface(13,.77,.76),7)
 }
 const lip=Array.from({length:36},(_,i)=>add(canopy(i/35,1),[0,-.071,.007]));tube(lip,.009,wood,6);
 // Drying checks and loose fibres wrap onto the convex surface of the bow log.
 for(let i=0;i<55;i++){
  const x=range(-2.87,2.52),len=range(.09,.44),a=range(-.27,.75),points=[];
  for(let j=0;j<7;j++){
   const u=j/6,t=a+.027*Math.sin(u*5+i)+.009*Math.sin(13*u),rr=.185+.008*Math.sin((x+u*len+3.)*1.15);
   points.push([x+u*len,.17+rr*Math.sin(t),1.84+.008*Math.sin((x+u*len+3.)*2.1)+rr*Math.cos(t)])
  }
  tube(points,[.0008,.0027,.0038,.0031,.0034,.0021,.0005],surface(DARK,1,range(.71,1.09)),4,false)
 }
 for(const x of [-2.06,-1.27,.04,1.37,2.33]){
  box(x,.245,2.014,.169,.49,.106,surface(28,1,.93));
  for(const yy of [.097,.378])fasten([x-.032,yy,2.073],.012,surface(13));
  const a=[x-.067,.378,2.083],b=[x+.079,.542,1.998];
  braid([a,[x,.435,2.097],b],.013,rope);
  braid([[x+.070,.370,2.075],[x+.037,.436,2.092],[x-.054,.537,2.010]],.011,rope)
 }
}

function buildModel(){
 platform();railing();houseBody();roof();porch();chimney();sailRig();furniture();
 doorJoinery();frontWindowInterior();copperwork();deckDetails();mossAndClimbers();timberFinish();carpentersDetails();smoke();lanternHalos()
}

;
// Wind is a separate control from the incoming swell. Presets recall both and the sky.
const climates={
 sunset:{name:'平静日落',wind:2.4,height:.19,day:0,cloud:0,fog:.0009,rain:0,wet:.06,bow:0,key:1,storm:0},
 thunder:{name:'雷雨',wind:19.2,height:1.85,day:1,cloud:1,fog:.024,rain:1,wet:1,bow:0,key:.045,storm:1},
 fog:{name:'大雾',wind:.8,height:.05,day:.90,cloud:.46,fog:.091,rain:0,wet:.49,bow:0,key:.045,storm:0},
 drizzle:{name:'小雨',wind:4.8,height:.32,day:.94,cloud:.76,fog:.020,rain:.30,wet:.79,bow:0,key:.11,storm:0},
 clearing:{name:'雨后初晴',wind:3.2,height:.25,day:1,cloud:.14,fog:.005,rain:0,wet:.93,bow:1,key:.84,storm:0}
};
let climateName='sunset',climateTarget={...climates.sunset},air={...climates.sunset},stormAge=0,flash=0;
let windPhase=0,seaTime=0;
let stormSeed=0x1d4a3,scheduledStrike=Infinity,strikeAt=-100,strikePeak=0,echoDelay=.19,echoPower=0;
let lightningSerial=0,lightningEvent=null;
const boltSite=new Float32Array([.315,1]);
function stormRandom(){stormSeed=(Math.imul(stormSeed,1664525)+1013904223)>>>0;return (stormSeed+.5)/4294967296;}
const weatherKeys=['wind','height','day','cloud','fog','rain','wet','bow','key','storm'];
function setClimate(key){
 if(!climates[key])return;
 if(key==='thunder'&&climateName!=='thunder'){stormAge=0;strikeAt=-100;scheduledStrike=4.8+4.9*stormRandom();}
 climateName=key;climateTarget={...climates[key]};
}
// Six long-crested wave trains. These packed coefficients are evaluated on
// both processors, so the flotation probes and rendered water share phase.
const waveBands=[[13.4,.66,.76,.32,1.28],[8.8,-.40,.92,.245,2.57],[6.30,.93,-.37,.170,.4],[4.15,.26,.965,.128,4.80],[3.00,-.76,.65,.082,1.79],[2.08,.82,.57,.055,3.4]];
const waves=new Float32Array(24),directions=new Float32Array(12),waveRates=new Float32Array(6),hullTide=new Float32Array(4);
let chop=0,maxSlope=0;
waveBands.forEach(([length,x,z,w],i)=>{
 const k=TAU/length,n=Math.hypot(x,z),j=i*4;
 directions[2*i]=x/n;directions[2*i+1]=z/n;
 waves[j]=k*x/n;waves[j+1]=k*z/n;waveRates[i]=Math.sqrt(9.81*k);maxSlope+=k*.81*w;
});
function updateWaves(t){
 chop=Math.min(1.13,.72/Math.max(.01,air.height*maxSlope));
 for(let i=0;i<6;i++){waves[i*4+2]=air.height*.81*waveBands[i][3];waves[i*4+3]=waveBands[i][4]-t*waveRates[i]}
}
// Invert horizontal orbital displacement before sampling a float at world XZ.
function waterAt(x,z,anchor=null,incidentOnly=false){
 if(air.height===0){if(anchor){anchor[0]=x;anchor[1]=z;}return 0;}
 let u=x,v=z,y=0;
 for(let pass=0;pass<3;pass++){
  let dx=0,dz=0,Jxx=1,Jxz=0,Jzz=1;y=0;
  for(let i=0;i<6;i++){
   const j=4*i,t=waves[j]*u+waves[j+1]*v+waves[j+3],s=Math.sin(t),c=Math.cos(t),A=waves[j+2],nx=directions[2*i],nz=directions[2*i+1];
   y+=A*(s-.075*(c*c-s*s));
   if(pass<2){const shift=A*chop*c,grad=-A*chop*s;
    dx+=shift*nx;dz+=shift*nz;Jxx+=grad*nx*waves[j];Jxz+=grad*nx*waves[j+1];Jzz+=grad*nz*waves[j+1];
   }
  }
  if(pass<2){
   const ex=u+dx-x,ez=v+dz-z,det=Math.max(.22,Jxx*Jzz-Jxz*Jxz);
   u-=(Jzz*ex-Jxz*ez)/det;v-=(Jxx*ez-Jxz*ex)/det;
  }
 }
 if(anchor){anchor[0]=u;anchor[1]=v;}return incidentOnly?y:y+wakeAt(x,z);
}

const raft={y:0,pitch:0,roll:0,vy:0,vp:0,vr:0},identity=new Float32Array([1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1]),hull=new Float32Array(identity);
const floats=[];
for(const x of [-2.7,-1.32,0,1.32,2.7])for(const z of [-1.71,0,1.71])floats.push([x,z]);
function floatStep(dt){
 if(air.height===0){Object.assign(raft,{y:0,pitch:0,roll:0,vy:0,vp:0,vr:0});hull.set(identity);return}
 const sp=Math.sin(raft.pitch),cp=Math.cos(raft.pitch),sr=Math.sin(raft.roll),cr=Math.cos(raft.roll);
 let f=0,p=0,r=0,ip=0,ir=0;
 for(const [x,z] of floats){
  const wx=x*cr+z*sr*sp,wz=z*cp,dy=x*sr-z*cr*sp;
  const immersion=waterAt(wx,wz)-raft.y-dy;
  const lift=17.8*immersion-4.3*(raft.vy-z*raft.vp+x*raft.vr);
  f+=lift;p-=z*lift;r+=x*lift;ip+=z*z;ir+=x*x;
 }
 raft.vy+=f/floats.length*dt;raft.vp+=p/ip*dt;raft.vr+=r/ir*dt;
 raft.y+=raft.vy*dt;raft.pitch=clamp(raft.pitch+raft.vp*dt,-.42,.42);raft.roll=clamp(raft.roll+raft.vr*dt,-.42,.42);
}
function poseHull(y,pitch,roll){
 const a=Math.cos(roll),b=Math.sin(roll),c=Math.cos(pitch),d=Math.sin(pitch);
 hull[0]=a;hull[1]=b;hull[4]=-b*c;hull[5]=a*c;hull[6]=d;hull[8]=b*d;hull[9]=-a*d;hull[10]=c;hull[13]=y;
}
function weatherStep(h){
 for(const k of weatherKeys){
  air[k]+= (climateTarget[k]-air[k])*(-Math.expm1(-h*(k==='height'?2.15:3.4)));
  if(Math.abs(air[k]-climateTarget[k])<.0001)air[k]=climateTarget[k];
 }
}
function advanceEnvironment(dt,still){
 mixSky(dt);
 if(!still){
  physicsRemainder+=dt;
  while(physicsRemainder>=physicsDt-1.e-10){
   const h=physicsDt;
   hullBefore.y=raft.y;hullBefore.pitch=raft.pitch;hullBefore.roll=raft.roll;
   const oldPitch=raft.vp,oldRoll=raft.vr;
   previousSea=physicsTime;previousWind=physicsPrevious;
   weatherStep(h);physicsTime+=h;physicsPrevious+=h*(1.16+Math.sqrt(air.wind)*.54);
   updateWaves(physicsTime);setWakePhase(physicsTime);floatStep(h);poseHull(raft.y,raft.pitch,raft.roll);stepImpacts(h,physicsTime);radiateWave(physicsTime);
   deckForce.x=clamp(-(raft.vr-oldRoll)/h*.36-raft.roll*2.,-1.8,1.8);
   deckForce.z=clamp((raft.vp-oldPitch)/h*.36+raft.pitch*2.,-1.8,1.8);
   stepFlex(air.wind);physicsRemainder-=h;
  }
  const a=clamp(physicsRemainder/physicsDt,0,1);
  seaTime=lerp(previousSea,physicsTime,a);windPhase=lerp(previousWind,physicsPrevious,a);
  poseHull(lerp(hullBefore.y,raft.y,a),lerp(hullBefore.pitch,raft.pitch,a),lerp(hullBefore.roll,raft.roll,a));
  prepareFlex(a);
 }else weatherStep(dt);
 updateWaves(seaTime);setWakePhase(seaTime);
 for(let i=0;i<4;i++){const x=i%2?3:-3,z=i<2?-2:2;hullTide[i]=waterAt(hull[0]*x+hull[8]*z,hull[2]*x+hull[10]*z)}
 if(!still&&climateName==='thunder'){
  stormAge+=dt;
  const cue=film?.active?film.pendingBolt:null;
  if(cue||(!film?.active&&stormAge>=scheduledStrike)){
   strikeAt=stormAge;scheduledStrike=stormAge+6.2+12.3*stormRandom();strikePeak=cue?cue.force:.48+.36*stormRandom();
   echoDelay=.15+.17*stormRandom();echoPower=stormRandom()>.47?.19+.22*stormRandom():0;
   boltSite[0]=cue?cue.az:(stormRandom()-.38)*1.04;boltSite[1]=.72+.65*stormRandom();
   lightningEvent={id:++lightningSerial,time:seaTime,az:boltSite[0],force:strikePeak,range:cue?cue.range:480+stormRandom()*1100};
   if(cue)film.pendingBolt=null;
  }
 }
 const age=stormAge-strikeAt;
 function discharge(t){return t<=0?0:(1.-Math.exp(-t/.028))*Math.exp(-t/.115);}
 flash=still||reduced||climateName!=='thunder'?0:air.storm*strikePeak*(discharge(age)+echoPower*discharge(age-echoDelay));

}
const weatherUniforms=`
uniform vec4 weather,finishWeather;
uniform vec3 windSea;
uniform vec4 waveTrain[6];
uniform vec2 swellDir[6];
uniform float steepness;
uniform vec4 hullTideLevel;
void oceanAt(vec2 p,float fade,out vec2 drift,out vec3 sea,out float compression){
 sea=vec3(0.);drift=vec2(0.);vec3 J=vec3(1.,0.,1.);
 for(int i=0;i<6;i++){
  vec4 b=waveTrain[i];vec2 dir=swellDir[i];float a=dot(p,b.xy)+b.w,c=cos(a),s=sin(a),A=b.z*fade;
  sea.x+=A*(s-.075*(c*c-s*s));sea.yz+=A*(c+.30*s*c)*b.xy;
  float Q=steepness*A;drift+=dir*(Q*c);
  J-=Q*s*vec3(dir.x*b.x,dir.x*b.y,dir.y*b.y);
 }
 float det=max(.22,J.x*J.z-J.y*J.y);
 sea.yz=vec2(J.z*sea.y-J.y*sea.z,J.x*sea.z-J.y*sea.y)/det;
 compression=1.-det;
}
float nearHullWater(vec2 localXZ){
 vec2 f=clamp((localXZ+vec2(3.,2.))/vec2(6.,4.),0.,1.);
 return mix(mix(hullTideLevel.x,hullTideLevel.y,f.x),mix(hullTideLevel.z,hullTideLevel.w,f.x),f.y);
}
`;
function sceneUniforms(l){
 bindFlex(l);
 if(l.weather)gl.uniform4f(l.weather,air.day,air.cloud,air.fog,air.rain);
 if(l.finishWeather)gl.uniform4f(l.finishWeather,air.wet,air.bow,flash,air.key);
 if(l.windSea)gl.uniform3f(l.windSea,air.wind,air.height,windPhase);
 if(l['waveTrain[0]'])gl.uniform4fv(l['waveTrain[0]'],waves);
 if(l['swellDir[0]'])gl.uniform2fv(l['swellDir[0]'],directions);
 if(l.steepness)gl.uniform1f(l.steepness,chop);
 if(l.hullTideLevel)gl.uniform4fv(l.hullTideLevel,hullTide);
 if(l.boat)gl.uniformMatrix4fv(l.boat,false,below&&!film?.active?identity:hull);
}
const atmosphere=`
vec3 mistColour(){
 vec3 dusk=vec3(.666,.684,.759);
 vec3 day=mix(vec3(.737,.810,.846),vec3(.202,.264,.336),smoothstep(.35,1.,weather.y));
 day=mix(day,vec3(.722,.757,.764),smoothstep(.028,.083,weather.z));
 return mix(dusk,day,weather.x)+finishWeather.z*vec3(.36,.39,.43);
}
vec3 mistOver(vec3 c,float metres){float T=exp(-max(0.,metres-2.1)*weather.z);return mix(mistColour(),c,T);}
vec3 weatherSky(vec3 dir,float lod){
 vec3 d=normalize(dir);vec2 uv=domeUV(d);vec4 sampleSky=textureLod(skyDome,uv,lod);
 float h=max(0.,d.y),a=sampleSky.a;
 float shape=pow(clamp(a,0.,1.),.71);
 vec3 clear=mix(vec3(.791,.845,.857),vec3(.297,.575,.788),pow(min(h*1.6,1.),.48));
 float light=dot(sampleSky.rgb,vec3(.24,.60,.16));
 vec3 brightCloud=mix(vec3(.54,.605,.656),vec3(.985,.956,.877),smoothstep(.39,.81,light));
 clear=mix(clear,brightCloud,shape*.86);
 vec3 horizon=mix(vec3(.675,.715,.751),vec3(.319,.371,.426),weather.y);
 vec3 ceiling=mix(vec3(.541,.612,.683),vec3(.122,.159,.213),weather.y);
 vec3 grey=mix(horizon,ceiling,pow(clamp(h*2.25,0.,1.),.56));
 grey*=mix(1.10,.57,shape)+.33*(light-.50);
 vec3 dusk=sampleSky.rgb;
  vec3 sun=normalize(vec3(-.295,.024,-.955));float gap=length(d-sun);
  float golden=exp(-gap*8.8);
  dusk+=vec3(.092,.022,-.043)*golden;
  dusk=mix(dusk,vec3(1.,.974,.694),1.-smoothstep(.00645,.00755,gap));
  vec3 c=mix(dusk,mix(clear,grey,smoothstep(.21,.94,weather.y)),weather.x);
 c=mix(c,mistColour(),smoothstep(.028,.082,weather.z)*(.87+.10*(1.-h)));
 if(finishWeather.y>.001&&d.y>0.){
  vec3 anti=normalize(vec3(-.795,-.20,-.572));float angle=acos(clamp(dot(d,anti),-1.,1.));
  vec3 bands=vec3(exp(-pow((angle-.736)/.0095,2.)),exp(-pow((angle-.720)/.009,2.)),exp(-pow((angle-.705)/.009,2.)));
  float envelope=smoothstep(.006,.07,h)*(1.-.45*shape)*finishWeather.y;
  c*=1.-envelope*.054*smoothstep(.736,.76,angle)*(1.-smoothstep(.78,.86,angle));
  c+=envelope*(.112*bands+.012*max(bands.r,max(bands.g,bands.b)));
 }
 if(finishWeather.z>.003){
  vec2 a2=vec2(atan(d.x,-d.z),asin(clamp(d.y,-1.,1.)));
  float b=.315+.037*a2.y+.012*sin(a2.y*54.)+.005*sin(a2.y*153.)+.0025*sin(a2.y*382.);
  float core=exp(-abs(a2.x-b)*1020.)*smoothstep(.009,.035,a2.y)*(1.-smoothstep(.20,.29,a2.y));
  float twig=b+(.132-a2.y)*.30+.003*sin(a2.y*249.);
  core+=.65*exp(-abs(a2.x-twig)*1300.)*smoothstep(.05,.085,a2.y)*(1.-smoothstep(.11,.136,a2.y));
  float glow=exp(-length((a2-vec2(.323,.20))*vec2(4.4,3.85))*1.7);
  c+=finishWeather.z*(vec3(.42,.47,.54)*glow+core*vec3(.88,.88,1.));
 }
 return clamp(c,0.,1.);
}
vec3 horizonWater(vec3 dir){
 vec3 d=normalize(vec3(dir.x,.008,dir.z));
 vec3 shore=mix(vec3(.349,.457,.554),weatherSky(d,2.),.47);
 return mix(shore,mistColour(),clamp(weather.x+weather.z*95.,0.,1.));
}
`;
const climateKeys=Object.keys(climates),skyWeights=new Float32Array([1,0,0,0,0]);
let skyPrimary=0,skyAtlas;
function mixSky(dt){
 if(film?.active){
  skyWeights.set(film.sky);skyPrimary=skyWeights.findIndex(w=>w>.99999);return;
 }
 const goal=climateKeys.indexOf(climateName),a=1.-Math.exp(-3.4*dt);
 let total=0;
 for(let i=0;i<5;i++){let v=skyWeights[i]+((i===goal?1:0)-skyWeights[i])*a;
  if(i!==goal&&v<.0008)v=0;skyWeights[i]=v;total+=v}
 for(let i=0;i<5;i++)skyWeights[i]/=total;
 skyPrimary=skyWeights[goal]>.99999?goal:-1;
}
const cachedAtmosphere=atmosphere.slice(0,atmosphere.indexOf('vec3 weatherSky'))+`
uniform highp sampler2DArray climateAtlas;
uniform int primarySky;uniform float climateWeights[5];uniform vec2 lightningSite;
vec3 weatherSky(vec3 dir,float lod){
 vec3 d=normalize(dir);vec2 uv=domeUV(d);vec3 c=vec3(0.);
 if(primarySky>=0)c=textureLod(climateAtlas,vec3(uv,float(primarySky)),lod).rgb;
 else for(int i=0;i<5;i++){if(climateWeights[i]>.0001)c+=climateWeights[i]*textureLod(climateAtlas,vec3(uv,float(i)),lod).rgb;}
 if(finishWeather.z>.003){
  vec2 sky=vec2(atan(d.x,-d.z),asin(clamp(d.y,-1.,1.)));
  float b=lightningSite.x+.037*sky.y+.012*sin(sky.y*54.*lightningSite.y)+.005*sin(sky.y*153.)+.0025*sin(sky.y*382.);
  float core=exp(-abs(sky.x-b)*1020.)*smoothstep(.009,.035,sky.y)*(1.-smoothstep(.20,.29,sky.y));
  float twig=b+(.132-sky.y)*.30+.003*sin(sky.y*249.);
  core+=.65*exp(-abs(sky.x-twig)*1300.)*smoothstep(.05,.085,sky.y)*(1.-smoothstep(.11,.136,sky.y));
  float glow=exp(-length((sky-vec2(lightningSite.x+.008,.20))*vec2(4.4,3.85))*1.7);
  c+=finishWeather.z*(vec3(.42,.47,.54)*glow+core*vec3(.88,.88,1.));
 }
 return min(c,vec3(1.));
}
vec3 horizonWater(vec3 d){
 d=normalize(vec3(d.x,.008,d.z));vec3 sky=weatherSky(d,2.);
 return mix(mix(vec3(.349,.457,.554),sky,.47),mistColour(),clamp(weather.x+weather.z*95.,0.,1.));
}
`;
function bakeClimateAtlas(base){
 const w=1536,h=384,levels=1+Math.floor(Math.log2(w));
 const fs=`#version 300 es
 precision highp float;in vec2 screen;out vec4 color;uniform sampler2D skyDome;`+optics+weatherUniforms+atmosphere+`
 void main(){float az=(screen.x-.5)*2.*PI,el=screen.y*.5*PI;vec3 dir=vec3(sin(az)*cos(el),sin(el),-cos(az)*cos(el));color=vec4(weatherSky(dir,0.),1.);}`;
 const baker=compile(fullTriangle,fs),t=gl.createTexture(),fb=gl.createFramebuffer();
 gl.bindTexture(gl.TEXTURE_2D_ARRAY,t);gl.texStorage3D(gl.TEXTURE_2D_ARRAY,levels,gl.RGBA8,w,h,5);
 gl.texParameteri(gl.TEXTURE_2D_ARRAY,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);gl.texParameteri(gl.TEXTURE_2D_ARRAY,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
 gl.texParameteri(gl.TEXTURE_2D_ARRAY,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);gl.bindFramebuffer(gl.FRAMEBUFFER,fb);
 gl.viewport(0,0,w,h);gl.disable(gl.BLEND);gl.disable(gl.DEPTH_TEST);gl.useProgram(baker.p);
 bindTex(baker,'skyDome',base,0);gl.bindVertexArray(null);
 climateKeys.forEach((key,i)=>{
  const c=climates[key];gl.framebufferTextureLayer(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,t,0,i);
  if(i===0&&gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)throw Error('环境纹理未就绪');
  gl.uniform4f(baker.loc.weather,c.day,c.cloud,c.fog,c.rain);gl.uniform4f(baker.loc.finishWeather,c.wet,c.bow,0,c.key);
  gl.drawArrays(gl.TRIANGLES,0,3);
 });
 gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.bindTexture(gl.TEXTURE_2D_ARRAY,t);gl.generateMipmap(gl.TEXTURE_2D_ARRAY);
 gl.deleteFramebuffer(fb);gl.deleteProgram(baker.p);gl.deleteTexture(base);return t;
}
function bindSky(prog,unit){
 gl.activeTexture(gl.TEXTURE0+unit);gl.bindTexture(gl.TEXTURE_2D_ARRAY,skyAtlas);gl.uniform1i(prog.loc.climateAtlas,unit);
 if(prog.loc.lightningSite)gl.uniform2fv(prog.loc.lightningSite,boltSite);gl.uniform1i(prog.loc.primarySky,skyPrimary);if(skyPrimary<0)gl.uniform1fv(prog.loc['climateWeights[0]'],skyWeights);
}

;
// Local metres, seconds and radians. Wind is evaluated in world space and then
// resolved onto the deck. A travelling gust reaches each attachment in turn.
const physicsDt=1/90,fieldWidth=16,fieldStride=32,stemJoints=4;
let flexField=null,flexPixels,flexRows,physicsPrevious=0,physicsTime=0,physicsRemainder=0;
let frontTravel=0,previousWind=0,previousSea=0;
const clothBodies=[],stems=[],gust={side:0,lift:0,pressure:0};
const hullBefore={y:0,pitch:0,roll:0},deckForce={x:0,z:0};
const clothSpecs=[
 {kind:'flag',w:11,h:4,row:0,shape:flagRest,spring:16,damping:3.6,stretch:.000075},
 {kind:'sail',w:12,h:9,row:4,shape:sailRest,spring:16,damping:4.8,stretch:.00016},
 {kind:'runner',w:10,h:6,row:13,shape:runnerRest,spring:22,damping:5.5,stretch:.000045}
];
const stemRow=19;
function windNoise(x,salt){
 const i=Math.floor(x),u=x-i,f=u*u*u*(u*(u*6-15)+10);
 // Continuous value noise on an unbounded line. Its first two derivatives
 // vanish at each lattice boundary, without a repeating frame sequence.
 function value(n){
  let k=Math.imul(n^salt,0x27d4eb2d);k=Math.imul(k^(k>>>15),0x85ebca6b);
  return ((k^(k>>>13))>>>0)/2147483648-1;
 }
 const a=value(i);return a+(value(i+1)-a)*f;
}
function sampleWind(x,y,z){
 const along=frontTravel-x*.81-z*.43+y*.12;
 gust.side=.72*windNoise(.56*along+.16*z,7481)+.37*windNoise(1.17*along-.22*y,149);
 gust.pressure=.66*windNoise(.69*along-.09*z,9227)+.39*windNoise(1.48*along+.20*y,819);
 gust.lift=.72*windNoise(.83*along+.20*x,397)+.34*windNoise(1.59*along-.18*z,593);
}
function makeFabric(spec){
 const {w,h,kind}=spec,n=w*h,rest=new Float64Array(n*3),weight=new Float64Array(n);
 const edgeA=[],edgeB=[],length=[],soft=[];
 function link(a,b,compliance){
  const i=3*a,j=3*b;edgeA.push(a);edgeB.push(b);soft.push(compliance/(physicsDt*physicsDt));
  length.push(Math.hypot(rest[i]-rest[j],rest[i+1]-rest[j+1],rest[i+2]-rest[j+2]));
 }
 for(let j=0;j<h;j++)for(let i=0;i<w;i++){
  const u=i/(w-1),v=j/(h-1),n=j*w+i;
  rest.set(spec.shape(u,v),3*n);
  weight[n]=kind==='flag'?(i===0?0:1):(j===0||kind==='sail'&&i===w-1&&j===h-1?0:1);
 }
 for(let j=0;j<h;j++)for(let i=0;i<w;i++){
  const k=j*w+i;
  if(i+1<w)link(k,k+1,spec.stretch);
  if(j+1<h)link(k,k+w,spec.stretch);
  if(i+1<w&&j+1<h){
   link(k,k+w+1,spec.stretch*3.6);link(k+1,k+w,spec.stretch*3.6);
  }
  if(i+2<w)link(k,k+2,.014);
  if(j+2<h)link(k,k+2*w,.014);
 }
 return {...spec,n,rest,weight,pos:rest.slice(),old:rest.slice(),display:rest.slice(),a:Uint16Array.from(edgeA),
  b:Uint16Array.from(edgeB),length:Float64Array.from(length),soft:Float64Array.from(soft),lambda:new Float64Array(length.length)};
}
function stepFabric(s,wind,strength){
 const {pos,old,rest,weight,w,h,spring}=s,dt=physicsDt,drag=Math.exp(-dt*(s.damping+.042*wind));
 const lift=1-Math.exp(-wind*.51),load=1-Math.exp(-wind*.14);
 for(let j=0;j<h;j++)for(let i=0;i<w;i++){
  const idx=j*w+i;if(!weight[idx])continue;
  const u=i/(w-1),v=j/(h-1),k=3*idx,x=rest[k],y=rest[k+1],z=rest[k+2];
  sampleWind(x,y,z);
  let tx,ty,tz,free;
  if(s.kind==='flag'){
   free=u*(.45+.55*u);
   tx=free*(-.46*(1-lift)+strength*(.045+.12*gust.side));
   ty=free*(-.51*(1-lift)+strength*(.05+.36*gust.lift));
   tz=free*strength*(.12+.65*gust.pressure+.13*gust.side);
  }else if(s.kind==='sail'){
   const across=4*u*(1-u),belly=v*(2.20-1.48*v)*(.40+.60*across);
   free=v*(.46+.54*v);
   tx=free*(load*.10+strength*(.31*gust.side+.105*gust.lift));
   ty=free*strength*(.195*gust.lift+.085*gust.pressure);
   tz=belly*((load-.24)*.37+strength*(.43*gust.pressure+.13*gust.side));
  }else{
   free=v*v;
   const angle=strength*(.87+.62*gust.pressure+.21*gust.side);
   tx=free*strength*(.068+.19*gust.side+.047*gust.lift);
   ty=free*.29*(1-Math.cos(angle));
   tz=free*.29*Math.sin(angle);
  }
  // Air pressure is normal to the current cloth. The shape force accounts for
  // gravity, mean wind and weave memory; velocity supplies aerodynamic drag.
  const left=3*(j*w+Math.max(i-1,0)),right=3*(j*w+Math.min(w-1,i+1));
  const up=3*(Math.max(j-1,0)*w+i),down=3*(Math.min(h-1,j+1)*w+i);
  const ax=pos[right]-pos[left],ay=pos[right+1]-pos[left+1],az=pos[right+2]-pos[left+2];
  const bx=pos[down]-pos[up],by=pos[down+1]-pos[up+1],bz=pos[down+2]-pos[up+2];
  const nx=ay*bz-az*by,ny=az*bx-ax*bz,nz=ax*by-ay*bx,nn=nx*nx+ny*ny+nz*nz;
  const pressure=nn>1e-14?strength*(1.3+gust.pressure)*(nx*.85+ny*.09+nz*.41)/nn:0;
  const fx=spring*(x+tx-pos[k])+pressure*nx+free*deckForce.x;
  const fy=spring*(y+ty-pos[k+1])+pressure*ny;
  const fz=spring*(z+tz-pos[k+2])+pressure*nz+free*deckForce.z;
  const px=pos[k],py=pos[k+1],pz=pos[k+2];
  pos[k]=px+(px-old[k])*drag+fx*dt*dt;
  pos[k+1]=py+(py-old[k+1])*drag+fy*dt*dt;pos[k+2]=pz+(pz-old[k+2])*drag+fz*dt*dt;
  old[k]=px;old[k+1]=py;old[k+2]=pz;
 }
 s.lambda.fill(0);
 for(let pass=0;pass<3;pass++){
  const reverse=pass===1;
  for(let j=0;j<s.a.length;j++){
   const k=reverse?s.a.length-1-j:j,a=s.a[k],b=s.b[k],wa=weight[a],wb=weight[b];
   if(!wa&&!wb)continue;
   const ia=3*a,ib=3*b,dx=pos[ib]-pos[ia],dy=pos[ib+1]-pos[ia+1],dz=pos[ib+2]-pos[ia+2];
   const d=Math.sqrt(dx*dx+dy*dy+dz*dz);if(d<1e-8)continue;
   const dl=(-(d-s.length[k])-s.soft[k]*s.lambda[k])/(wa+wb+s.soft[k]);
   s.lambda[k]+=dl;const ca=wa*dl/d,cb=wb*dl/d;
   pos[ia]-=ca*dx;pos[ia+1]-=ca*dy;pos[ia+2]-=ca*dz;pos[ib]+=cb*dx;pos[ib+1]+=cb*dy;pos[ib+2]+=cb*dz;
  }
  if(s.kind==='runner'){
   const front=teaTable.z+teaTable.depth*.5+runner.thickness;
   for(let i=w;i<s.n;i++){const k=i*3;if(pos[k+1]<teaTable.top)pos[k+2]=Math.max(pos[k+2],front);}
  }
 }
}
function makeStem(rig){
 const size=stemJoints*2,axis=norm(rig.axis);
 return {rig,axis,angles:new Float64Array(size),old:new Float64Array(size),velocity:new Float64Array(size),
  stiffness:(rig.hanging?30:44)/(Math.sqrt(rig.span)+.41)*(.88+.23*(.5+.5*windNoise(rig.id*.41,499)))};
}
function stepStem(s,strength){
 const {rig,angles,old,velocity}=s,[x,y,z]=rig.root;sampleWind(x,y,z);
 const exposure=rig.hanging?.37:1.,g=strength*exposure;
 const a=g*(.48+.97*gust.side+.29*gust.pressure)+deckForce.x*.020;
 const b=g*(.12+.57*gust.pressure+.31*gust.lift)+deckForce.z*.018;
 old.set(angles);
 for(let j=0;j<stemJoints;j++){
  const t=(j+1)/stemJoints,k=s.stiffness*(1.32-.51*t),d=(rig.hanging?1.48:1.10)*Math.sqrt(k),lever=.14+.86*t;
  for(let c=0;c<2;c++){
   const i=2*j+c,neighbour=j?old[i-2]:0;
   const target=(c?b:a)*lever+.32*neighbour;
   velocity[i]+=((target-angles[i])*k-d*velocity[i])*physicsDt;
   angles[i]+=velocity[i]*physicsDt;
  }
 }
}
function makeFlex(){
 for(const s of clothSpecs)clothBodies.push(makeFabric(s));
 for(const plant of plantRigs)stems.push(makeStem(plant));
 flexRows=stemRow+stems.length;
 flexPixels=new Float32Array(fieldStride*flexRows*4);
 flexField=gl.createTexture();gl.activeTexture(gl.TEXTURE7);gl.bindTexture(gl.TEXTURE_2D,flexField);
 gl.texStorage2D(gl.TEXTURE_2D,1,gl.RGBA16F,fieldStride,flexRows);
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
 for(const a of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,a,gl.CLAMP_TO_EDGE);
 // Start settled in the opening breeze, without dropping limp fabric on frame one.
 for(let i=0;i<150;i++)stepFlex(air.wind);
 prepareFlex(1);uploadFlex();
}
function stepFlex(wind){
 const strength=.60*Math.sqrt(wind/24)+.40*(wind/24);
 frontTravel+=physicsDt*(.92+.17*wind+.20*Math.sqrt(wind));
 for(const s of clothBodies)stepFabric(s,wind,strength);
 for(const s of stems)stepStem(s,strength);
}
function normalAt(p,w,h,i,j,out){
 const a=3*(j*w+Math.max(0,i-1)),b=3*(j*w+Math.min(w-1,i+1));
 const c=3*(Math.max(0,j-1)*w+i),d=3*(Math.min(h-1,j+1)*w+i);
 const ux=p[b]-p[a],uy=p[b+1]-p[a+1],uz=p[b+2]-p[a+2];
 const vx=p[d]-p[c],vy=p[d+1]-p[c+1],vz=p[d+2]-p[c+2];
 const x=uy*vz-uz*vy,y=uz*vx-ux*vz,z=ux*vy-uy*vx,l=1/(Math.sqrt(x*x+y*y+z*z)||1);
 out[0]=x*l;out[1]=y*l;out[2]=z*l;
}
const nRest=new Float64Array(3),nDraw=new Float64Array(3);
function writeRotation(k,ax,ay,az,bx,by,bz){
 const x=ay*bz-az*by,y=az*bx-ax*bz,z=ax*by-ay*bx,w=1+ax*bx+ay*by+az*bz;
 const n=1/(Math.sqrt(x*x+y*y+z*z+w*w)||1);flexPixels[k]=x*n;flexPixels[k+1]=y*n;flexPixels[k+2]=z*n;flexPixels[k+3]=w*n;
}
function prepareFlex(alpha){
 if(!flexPixels)return;
 for(const s of clothBodies){
  for(let k=0;k<s.pos.length;k++)s.display[k]=s.old[k]+(s.pos[k]-s.old[k])*alpha;
  for(let j=0;j<s.h;j++)for(let i=0;i<s.w;i++){
   const n=j*s.w+i,q=3*n,k=4*((s.row+j)*fieldStride+i);
   for(let c=0;c<3;c++)flexPixels[k+c]=s.display[q+c]-s.rest[q+c];
   normalAt(s.rest,s.w,s.h,i,j,nRest);normalAt(s.display,s.w,s.h,i,j,nDraw);
   writeRotation(k+4*fieldWidth,nRest[0],nRest[1],nRest[2],nDraw[0],nDraw[1],nDraw[2]);
  }
 }
 for(const s of stems){
  const {rig,angles,old,axis}=s,start=4*(stemRow+rig.id)*fieldStride,L=rig.span/stemJoints;
  let x=0,y=0,z=0;flexPixels[start+4*fieldWidth+3]=1;
  for(let j=0;j<stemJoints;j++){
   const a=lerp(old[j*2],angles[j*2],alpha),b=lerp(old[j*2+1],angles[j*2+1],alpha);
   const dx=axis[0]+a,dy=axis[1],dz=axis[2]+b,len=1/Math.sqrt(dx*dx+dy*dy+dz*dz);
   const nx=dx*len,ny=dy*len,nz=dz*len,k=start+4*(j+1);
   x+=(nx-axis[0])*L;y+=(ny-axis[1])*L;z+=(nz-axis[2])*L;
   flexPixels[k]=x;flexPixels[k+1]=y;flexPixels[k+2]=z;
   writeRotation(k+4*fieldWidth,...axis,nx,ny,nz);
  }
 }
}
function uploadFlex(){
 gl.activeTexture(gl.TEXTURE7);gl.bindTexture(gl.TEXTURE_2D,flexField);
 gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,fieldStride,flexRows,gl.RGBA,gl.FLOAT,flexPixels);
}
function bindFlex(l){if(l.flexField){gl.activeTexture(gl.TEXTURE7);gl.bindTexture(gl.TEXTURE_2D,flexField);gl.uniform1i(l.flexField,7);}}

;
// Short-lived water contacts in world metres. The raft, rain and surface use
// the same wave field. Pools are bounded to keep the render loop allocation-free.
const rainDrops=Array.from({length:320},()=>({active:false}));
const surfaceHits=Array.from({length:640},()=>({active:false}));
const flyingDrops=Array.from({length:960},()=>({active:false}));
const sprayStats={rainHits:0,slaps:0,reentries:0,sheltered:0,maxEntrySpeed:0,maxJetHeight:0};
const sideProbes=[],waveAnchor=new Float64Array(2),wetPoint=new Float64Array(5);
let impactSeed=0x314bc21,rainDebt=0,rainIndex=0,hitIndex=0,sprayIndex=0,shelterMap=null;
let ringProgram,jetProgram,ringBatch,jetBatch;
function wetRandom(){impactSeed=(Math.imul(1664525,impactSeed)+1013904223)>>>0;return (impactSeed+.5)/4294967296;}
for(const s of [-1,1]){
 for(let i=0;i<12;i++)sideProbes.push({x:-2.82+i*5.64/11,z:s*1.98,nx:0,nz:s,prev:null,debt:0,cool:0});
 for(let i=0;i<8;i++)sideProbes.push({x:s*2.96,z:-1.81+i*3.62/7,nx:s,nz:0,prev:null,debt:0,cool:0});
}
function makeHit(x,y,z,t,kind,size,power,nx=1,nz=0){
 const base=kind===2?0:144,length=kind===2?144:surfaceHits.length-144;
 let a=null;
 for(let i=0;i<length;i++){const slot=surfaceHits[base+(hitIndex++%length)];if(!slot.active||t>slot.t+slot.life+.025){a=slot;break}}
 if(!a)return;waterAt(x,z,waveAnchor);
 a.active=true;a.u=waveAnchor[0];a.v=waveAnchor[1];a.t=t;a.kind=kind;a.size=size;a.power=power;
 a.life=kind===1?.57+.27*wetRandom():.85+.43*wetRandom();a.seed=wetRandom()*TAU;a.nx=nx;a.nz=nz;
}
function emitSpray(x,y,z,t,vx,vy,vz,radius,fromHull){
 let a=null;
 for(let i=0;i<flyingDrops.length;i++){const slot=flyingDrops[sprayIndex++%flyingDrops.length];if(!slot.active){a=slot;break}}
 if(!a)return;
 a.active=true;a.x=x;a.y=y;a.z=z;a.t=t;a.vx=vx;a.vy=vy;a.vz=vz;a.r=radius;a.hull=fromHull;
 a.life=Math.min(1.68,vy/9.81*2+.34+.22*wetRandom());a.seed=wetRandom();
}
const waterSoundContact={x:0,z:0,force:0,rainX:0,rainZ:0};
function rainImpact(x,y,z,t,r){
 waterSoundContact.rainX=x;waterSoundContact.rainZ=z;
 sprayStats.rainHits++;
 const size=.021+.030*r;makeHit(x,y,z,t,1,size,.73+.25*r);
 const count=r>.55?3:2,phi=wetRandom()*TAU;
 for(let i=0;i<count;i++){
  const a=phi+i*2.40+.36*wetRandom(),speed=.14+.37*wetRandom();
  emitSpray(x,y+.005,z,t,Math.cos(a)*speed+air.wind*.012,.42+.61*wetRandom(),Math.sin(a)*speed,.0035+.0038*r,false);
 }
}
function hullImpact(x,y,z,p,speed,t){
 waterSoundContact.x=x;waterSoundContact.z=z;waterSoundContact.force=speed;
 const power=clamp((speed-.18)/1.75,.09,1.50),span=.16+.28*power,nx=p.nx,nz=p.nz;
 const initialX=x+nx*.046,initialZ=z+nz*.046;
 pushWave(initialX,initialZ,nx,nz,power);makeHit(initialX,y,initialZ,t,2,span,power,nx,nz);sprayStats.slaps++;
 sprayStats.maxEntrySpeed=Math.max(sprayStats.maxEntrySpeed,speed);
 const n=4+Math.floor(11*power);
 for(let j=0;j<n;j++){
  const spread=(wetRandom()-.5)*span*1.25,tangent=(wetRandom()-.5)*(1.15+power);
  const out=(.32+1.32*wetRandom())*(.70+.74*power),up=(1.1+1.55*wetRandom())*(.62+.83*power);
  emitSpray(initialX+nz*spread,y+.012+wetRandom()*.035,initialZ-nx*spread,t,nx*out+nz*tangent+air.wind*.037,up,nz*out-nx*tangent,
   (.006+.015*wetRandom())*(.75+.47*power),true);
  sprayStats.maxJetHeight=Math.max(sprayStats.maxJetHeight,up*up/19.62);
 }
}
function isCovered(x,y,z){
 const ly=y-hull[13],lx=hull[0]*x+hull[1]*ly+hull[2]*z;
 const lz=hull[8]*x+hull[9]*ly+hull[10]*z;
 if(Math.abs(lx)>=3.5||Math.abs(lz)>=3||!shelterMap)return false;
 const q=shelterMap[Math.floor((lz+3)*272/6)*320+Math.floor((lx+3.5)*320/7)];
 return q>0&&hull[4]*x+hull[5]*ly+hull[6]*z<=q/51+.006;
}
function stepImpacts(dt,now){
 rainDebt+=dt*air.rain*322;
 while(rainDebt>=1){
  rainDebt--;const d=rainDrops[rainIndex++%rainDrops.length],r=wetRandom();
  d.active=true;d.r=r;d.vx=air.wind*(.19+.09*r);d.vy=-5.1-2.95*r;d.vz=d.vx*.26;
  const flight=.28+wetRandom()*.36;
  d.x=(wetRandom()-.5)*15.6-d.vx*flight;d.z=(wetRandom()-.5)*15.2+.35-d.vz*flight;
  d.y=-d.vy*flight+.15;d.prevY=d.y;d.prevX=d.x;d.prevZ=d.z;d.gap=Infinity;
 }
 for(const d of rainDrops){
  if(!d.active)continue;
  d.prevX=d.x;d.prevY=d.y;d.prevZ=d.z;d.x+=d.vx*dt;d.y+=d.vy*dt;d.z+=d.vz*dt;
  if(isCovered(d.x,d.y,d.z)){d.active=false;sprayStats.sheltered++;continue;}
  if(d.y>air.height*.91+.02)continue;
  const water=waterAt(d.x,d.z),gap=d.y-water;
  if(gap<=0){
   const prior=Number.isFinite(d.gap)?d.gap:Math.max(.0001,d.prevY-water);
   const a=clamp(prior/(prior-gap),0,1),x=lerp(d.prevX,d.x,a),z=lerp(d.prevZ,d.z,a);
   rainImpact(x,waterAt(x,z),z,now-dt+a*dt,d.r);d.active=false;
  }else d.gap=gap;
 }
 for(const p of sideProbes){
  if(air.height<=.0001){p.prev=null;p.debt=0;continue}
  const wall=.063,x=hull[0]*p.x+hull[4]*wall+hull[8]*p.z;
  const z=hull[2]*p.x+hull[6]*wall+hull[10]*p.z,y=hull[1]*p.x+hull[5]*wall+hull[9]*p.z+hull[13];
  const water=waterAt(x,z,null,true),depth=water-y,rate=p.prev===null?0:(depth-p.prev)/dt;
  const crossed=p.prev!==null&&p.prev<0&&depth>=0;p.prev=depth;p.cool=Math.max(0,p.cool-dt);
  if(rate>.18&&depth>-.025&&depth<.64){
   p.debt+=dt*(rate-.18)*(1.35+4.3*clamp(depth*6,0,1));
   if(!p.cool&&(crossed||p.debt>.55)){hullImpact(x,water,z,p,rate,now);p.debt=0;p.cool=.21;}
  }else p.debt=Math.max(0,p.debt-dt*1.4);
 }
 for(const d of flyingDrops){
  if(!d.active)continue;
  const t=now-d.t;
  if(t>d.life){d.active=false;continue}
  if(t<.045||d.vy-9.81*t>=0)continue;
  const y=d.y+d.vy*t-4.905*t*t;if(y>air.height*.91+.03)continue;
  const x=d.x+d.vx*t,z=d.z+d.vz*t;
  if(isCovered(x,y,z)){d.active=false;continue}
  if(y<=waterAt(x,z)){
   if(d.hull&&d.seed>.56){makeHit(x,y,z,now,1,.039+.036*d.seed,.61);sprayStats.reentries++;}
   d.active=false;
  }
 }
}
// Material coordinates keep rings attached to moving crests after contact.
function waveMaterial(u,v){
 let x=u,y=0,z=v,sx=0,sz=0,xx=1,xz=0,zz=1;
 for(let i=0;i<6;i++){
  const k=4*i,t=waves[k]*u+waves[k+1]*v+waves[k+3],c=Math.cos(t),s=Math.sin(t),a=waves[k+2],dx=directions[2*i],dz=directions[2*i+1];
  const q=a*chop,disp=q*c,g=a*c*(1+.30*s);
  x+=dx*disp;z+=dz*disp;y+=a*(s-.075*(c*c-s*s));sx+=g*waves[k];sz+=g*waves[k+1];
  xx-=q*s*dx*waves[k];xz-=q*s*dx*waves[k+1];zz-=q*s*dz*waves[k+1];
 }
 const det=Math.max(.22,xx*zz-xz*xz);wetPoint[0]=x;wetPoint[1]=y;wetPoint[2]=z;
 wetPoint[3]=(zz*sx-xz*sz)/det;wetPoint[4]=(xx*sz-xz*sx)/det;
 if(wakeActive&&air.height>0){
  wetPoint[1]+=wakeAt(x,z);wetPoint[3]+=(wakeAt(x+.16,z)-wakeAt(x-.16,z))/.32;
  wetPoint[4]+=(wakeAt(x,z+.16)-wakeAt(x,z-.16))/.32;
 }
}
function impactBatch(capacity){
 const vao=gl.createVertexArray(),buf=gl.createBuffer(),data=new Float32Array(capacity*12);
 gl.bindVertexArray(vao);gl.bindBuffer(gl.ARRAY_BUFFER,buf);gl.bufferData(gl.ARRAY_BUFFER,data.byteLength,gl.DYNAMIC_DRAW);
 for(let i=0;i<3;i++){gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,4,gl.FLOAT,false,48,i*16);gl.vertexAttribDivisor(i,1);}
 gl.bindVertexArray(null);return {vao,buf,data,n:0};
}
const splashVertex=`#version 300 es
 precision highp float;
 layout(location=0) in vec4 centerAge;layout(location=1) in vec4 surface;layout(location=2) in vec4 params;
 uniform mat4 vp,boat;uniform vec3 eye;out float strength;out float edge;out float sheen;
 const int segments=32;const float tau=6.2831853;
 void main(){
  int triangle=gl_VertexID/6,index=gl_VertexID%6,layer=triangle/segments;
  int s=triangle%segments+(index==1||index==2||index==4?1:0);
  float side=index==2||index==4||index==5?1.:0.,u=float(s)/float(segments),age=centerAge.w;
  float size=surface.z,power=surface.w,kind=params.x,seed=params.y;vec2 dir=params.zw;
  float ang=u*tau,irregular=sin(ang*3.+seed)*.054+sin(ang*7.-seed*.8)*.038;
  vec2 unitDir=vec2(cos(ang),sin(ang));
  float radius=0.,lift=0.;strength=0.;sheen=0.;edge=side;
  if(layer<2){
   float t=max(0.,age-.13*float(layer));float r=(.16+2.96*sqrt(t+.008)+1.05*t)*size;
   float width=size*(.15+.13*t)*(1.-.34*float(layer));
   radius=r*(1.+irregular*.44)+(side-.5)*width;
   lift=.006+side*.003;strength=smoothstep(0.,.08,t)*(1.-smoothstep(.27,1.,age))*(1.-.41*float(layer));
   if(kind>1.5){radius*=.74;strength*=smoothstep(-.08,.55,dot(unitDir,dir))*.88;}
   vec2 vista=normalize(eye.xz-centerAge.xz+vec2(.0001));
   float facing=dot(unitDir,vista);strength*=(.32+.68*facing*facing)*(.78+.22*cos(3.*ang+seed));
   sheen=layer==0?.66:.42;
  }else{
   float life=kind<1.5?.37:.63,t=clamp(age/life,0.,1.);
   if(kind<1.5){
    float teeth=.38+.62*pow(.5+.5*cos(ang*8.+seed+.7*sin(ang*3.)),2.);
    radius=size*(.23+.86*t+side*.32)*(1.+irregular);
    lift=side*size*1.33*sin(t*3.14159)*teeth;
   }else{
    float fan=(u-.5)*2.30;unitDir=dir*cos(fan)+vec2(-dir.y,dir.x)*sin(fan);
    float lobes=.47+.53*pow(.5+.5*cos(u*28.+seed+sin(u*13.)),1.6);
    radius=size*(.11+1.65*t+side*(.19+.31*t))*(1.+irregular);
    lift=side*(.125+.36*power)*sin(t*3.14159)*lobes*pow(sin(max(.0001,u)*3.14158),.52);
   }
   strength=sin(t*3.14159)*(.86+.13*irregular);sheen=.90;
  }
  vec2 d=unitDir*radius;vec3 p=centerAge.xyz+vec3(d.x+.0001,dot(d,surface.xy)+lift+.005,d.y);
  vec3 local=transpose(mat3(boat))*(p-boat[3].xyz);strength*=smoothstep(-.12,.016,max(abs(local.x)-2.93,abs(local.z)-1.95));
  gl_Position=vp*vec4(p,1.);
 }`;
const splashFragment=`#version 300 es
 precision highp float;in float strength,edge,sheen;uniform vec3 waterLight;out vec4 color;
 void main(){
  float ridge=smoothstep(.20,.76,edge),taper=smoothstep(0.,.18,edge)*(1.-smoothstep(.75,1.,edge));
  float alpha=strength*(.19+.48*ridge)*taper*(.78+.22*sheen);
  color=vec4(mix(vec3(.24,.41,.49),waterLight,.32+.66*ridge),alpha);
 }`;
const dropsVertex=`#version 300 es
 precision highp float;
 layout(location=0) in vec4 centerR;layout(location=1) in vec4 velocityKind;layout(location=2) in vec4 mode;
 uniform mat4 vp;uniform vec3 axisX,axisY;uniform float pixelWorld;out vec2 coord;out float visibility;out float rain;
 void main(){
  vec2 corners[6]=vec2[6](vec2(-1,-1),vec2(1,-1),vec2(1,1),vec2(-1,-1),vec2(1,1),vec2(-1,1));
  coord=corners[gl_VertexID];rain=velocityKind.w;vec2 plane=vec2(dot(velocityKind.xyz,axisX),dot(velocityKind.xyz,axisY));
  float speed=length(plane);vec2 tangent=speed>.0001?plane/speed:vec2(0,1);vec2 perp=vec2(-tangent.y,tangent.x);
  vec4 clip=vp*vec4(centerR.xyz,1.);float minR=max(.0001,clip.w)*pixelWorld*.73;
  float width=max(centerR.w,minR),len=rain>.5?mode.y:width+min(.030,speed*.0038);
  vec2 offset=perp*coord.x*width+tangent*coord.y*len;
  vec3 p=centerR.xyz+axisX*offset.x+axisY*offset.y;gl_Position=vp*vec4(p,1.);
  visibility=mode.x*min(1.,centerR.w/minR);
 }`;
const dropsFragment=`#version 300 es
 precision highp float;in vec2 coord;in float visibility,rain;uniform vec3 waterLight;out vec4 color;
 void main(){
  float d=dot(coord,coord);float a=1.-smoothstep(.29,1.,d);
  float glint=exp(-dot(coord-vec2(-.27,.25),coord-vec2(-.27,.25))*5.);
  color=vec4(mix(waterLight*vec3(.65,.77,.83),waterLight+vec3(.07),glint),a*visibility*(rain>.5?.63:.92));
 }`;
function createImpacts(){ringProgram=compile(splashVertex,splashFragment);jetProgram=compile(dropsVertex,dropsFragment);
 ringBatch=impactBatch(surfaceHits.length);jetBatch=impactBatch(flyingDrops.length+rainDrops.length);}
function submitImpacts(batch,vertexCount){
 if(!batch.n)return;
 gl.bindVertexArray(batch.vao);gl.bindBuffer(gl.ARRAY_BUFFER,batch.buf);
 gl.bufferSubData(gl.ARRAY_BUFFER,0,batch.data,0,batch.n*12);gl.drawArraysInstanced(gl.TRIANGLES,0,vertexCount,batch.n);
}
function drawImpacts(vp,B,focal,eye){
 if(below)return;ringBatch.n=jetBatch.n=0;
 const rings=ringBatch.data,jets=jetBatch.data,light=[.965-.11*air.cloud,.928-.028*air.cloud,.837+.11*air.cloud];
 const t=seaTime;
 for(const a of surfaceHits){
  if(!a.active)continue;const age=(t-a.t)/a.life;
  if(age>=1){a.active=false;continue}if(age<0)continue;
  waveMaterial(a.u,a.v);const i=ringBatch.n++*12;
  rings[i]=wetPoint[0];rings[i+1]=wetPoint[1];rings[i+2]=wetPoint[2];rings[i+3]=age;
  rings[i+4]=wetPoint[3];rings[i+5]=wetPoint[4];rings[i+6]=a.size;rings[i+7]=a.power;
  rings[i+8]=a.kind;rings[i+9]=a.seed;rings[i+10]=a.nx;rings[i+11]=a.nz;
 }
 for(const d of flyingDrops){
  if(!d.active)continue;const age=t-d.t;if(age<0||age>d.life)continue;
  const i=jetBatch.n++*12;
  jets[i]=d.x+d.vx*age;jets[i+1]=d.y+d.vy*age-4.905*age*age;jets[i+2]=d.z+d.vz*age;jets[i+3]=d.r;
  jets[i+4]=d.vx;jets[i+5]=d.vy-9.81*age;jets[i+6]=d.vz;jets[i+7]=0;
  jets[i+8]=Math.min(1,age*40,(d.life-age)*12)*(.76+.22*d.seed);
 }
 const a=clamp(physicsRemainder/physicsDt,0,1);
 for(const d of rainDrops){
  if(!d.active)continue;const i=jetBatch.n++*12;
  jets[i]=lerp(d.prevX,d.x,a);jets[i+1]=lerp(d.prevY,d.y,a);jets[i+2]=lerp(d.prevZ,d.z,a);jets[i+3]=.002+.0019*d.r;
  jets[i+4]=d.vx;jets[i+5]=d.vy;jets[i+6]=d.vz;jets[i+7]=1;jets[i+8]=.57+.29*d.r;jets[i+9]=.024+.029*d.r;
 }
 if(ringBatch.n){gl.useProgram(ringProgram.p);gl.uniformMatrix4fv(ringProgram.loc.vp,false,vp);gl.uniform3fv(ringProgram.loc.waterLight,light);gl.uniform3fv(ringProgram.loc.eye,eye);gl.uniformMatrix4fv(ringProgram.loc.boat,false,hull);submitImpacts(ringBatch,32*6*3);}
 if(jetBatch.n){const l=jetProgram.loc;gl.useProgram(jetProgram.p);gl.uniformMatrix4fv(l.vp,false,vp);gl.uniform3fv(l.axisX,B.r);gl.uniform3fv(l.axisY,B.u);gl.uniform3fv(l.waterLight,light);gl.uniform1f(l.pixelWorld,1/focal);submitImpacts(jetBatch,6);}
}

;
// Local linear shallow-water response around the raft. A hull contact injects
// vertical momentum, the no-flux hull boundary turns waves around the logs,
// and an absorbing rim lets disturbances leave the finite patch.
const wakeN=88,wakeStep=.16,wakeDt=2*physicsDt,wakeHalf=(wakeN-1)*wakeStep*.5,wakeCount=wakeN*wakeN;
let wakePrevious=new Float32Array(wakeCount),wakeCurrent=new Float32Array(wakeCount),wakeNext=new Float32Array(wakeCount);
const wakeKick=new Float32Array(wakeCount),wakeDamp=new Float32Array(wakeCount),wakeMask=new Uint8Array(wakeCount);
const wakeRGBA=new Float32Array(wakeCount*2);
let wakeTexture,wakeTicks=0,wakeVersion=0,wakeUploaded=-1,wakeActive=false,wakeStamp=0,wakeBlend=0;
for(let j=0;j<wakeN;j++)for(let i=0;i<wakeN;i++){
 const k=j*wakeN+i,x=i*wakeStep-wakeHalf,z=j*wakeStep-wakeHalf,edge=Math.min(i,j,wakeN-1-i,wakeN-1-j);
 wakeMask[k]=Math.abs(x)<2.86&&Math.abs(z)<1.87?0:1;
 wakeDamp[k]=Math.exp(-wakeDt*(1.02+5*Math.max(0,1-edge/9)**2));
}
function initWake(){
 wakeTexture=gl.createTexture();gl.activeTexture(gl.TEXTURE4);gl.bindTexture(gl.TEXTURE_2D,wakeTexture);
 gl.texStorage2D(gl.TEXTURE_2D,1,gl.RG16F,wakeN,wakeN);
 for(const p of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,p,gl.CLAMP_TO_EDGE);
 for(const p of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,p,gl.LINEAR);
 uploadWake();
}
function pushWave(x,z,nx,nz,power){
 const radius=.17+.095*power,u=(x+nx*.13+wakeHalf)/wakeStep,v=(z+nz*.13+wakeHalf)/wakeStep;
 const reach=radius*2.4/wakeStep;wakeActive=true;
 for(let j=Math.max(1,Math.floor(v-reach));j<=Math.min(wakeN-2,Math.ceil(v+reach));j++)for(let i=Math.max(1,Math.floor(u-reach));i<=Math.min(wakeN-2,Math.ceil(u+reach));i++){
  const k=j*wakeN+i;if(!wakeMask[k])continue;
  const dx=(i-u)*wakeStep,dz=(j-v)*wakeStep,d2=(dx*dx+dz*dz)/(radius*radius);
  wakeKick[k]+=power*.86*Math.exp(-1.5*d2)*(1.0-.78*d2);
 }
}
function radiateWave(now){
 if(++wakeTicks%2||!wakeActive)return;
 const courant=(1.72*wakeDt/wakeStep)**2;let peak=0;
 for(let j=1;j<wakeN-1;j++)for(let i=1;i<wakeN-1;i++){
  const k=j*wakeN+i;if(!wakeMask[k])continue;
  const c=wakeCurrent[k],lap=(wakeMask[k-1]?wakeCurrent[k-1]-c:0)+(wakeMask[k+1]?wakeCurrent[k+1]-c:0)+
   (wakeMask[k-wakeN]?wakeCurrent[k-wakeN]-c:0)+(wakeMask[k+wakeN]?wakeCurrent[k+wakeN]-c:0);
  const value=c+(c-wakePrevious[k])*wakeDamp[k]+courant*lap+clamp(wakeKick[k],-1.8,1.8)*wakeDt;
  wakeNext[k]=clamp(value,-.145,.145);wakeKick[k]=0;peak=Math.max(peak,Math.abs(value),Math.abs(c));
 }
 const spare=wakePrevious;wakePrevious=wakeCurrent;wakeCurrent=wakeNext;wakeNext=spare;
 if(peak<.00008){wakeActive=false;wakeCurrent.fill(0);wakePrevious.fill(0);}
 wakeStamp=now;wakeVersion++;
}
function setWakePhase(t){wakeBlend=clamp((t-wakeStamp+physicsDt)/wakeDt,0,1);}
function wakeAt(x,z){
 if(!wakeActive||Math.abs(x)>=wakeHalf||Math.abs(z)>=wakeHalf)return 0;
 const u=(x+wakeHalf)/wakeStep,v=(z+wakeHalf)/wakeStep,i=Math.floor(u),j=Math.floor(v),k=j*wakeN+i,fx=u-i,fz=v-j;
 const a=lerp(lerp(wakePrevious[k],wakePrevious[k+1],fx),lerp(wakePrevious[k+wakeN],wakePrevious[k+wakeN+1],fx),fz);
 const b=lerp(lerp(wakeCurrent[k],wakeCurrent[k+1],fx),lerp(wakeCurrent[k+wakeN],wakeCurrent[k+wakeN+1],fx),fz);
 return lerp(a,b,wakeBlend);
}
function uploadWake(){
 if(wakeVersion===wakeUploaded)return;
 for(let i=0;i<wakeCount;i++){wakeRGBA[2*i]=wakePrevious[i];wakeRGBA[2*i+1]=wakeCurrent[i];}
 gl.activeTexture(gl.TEXTURE4);gl.bindTexture(gl.TEXTURE_2D,wakeTexture);
 gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,wakeN,wakeN,gl.RG,gl.FLOAT,wakeRGBA);wakeUploaded=wakeVersion;
}
const wakeGLSL=`
 uniform sampler2D wakeField;uniform vec2 wakeState;
 float contactWave(vec2 p){
  vec2 uv=(p+.5*87.*.16)/(.16*88.)+.5/88.;
  vec2 h=textureLod(wakeField,uv,0.).rg;return mix(h.x,h.y,wakeState.y);
 }`;

;
let seaProgram,rainProgram,rainCover;
let grids,seaLens={r:[1,0,0],u:[0,1,0],f:[0,0,-1],fx:.384,fy:.256,oy:.0215};
function projectedGrid(cols,rows){
 const indices=new Uint16Array((cols-1)*(rows-1)*6);let n=0;
 for(let z=0;z<rows-1;z++)for(let x=0;x<cols-1;x++){
  const a=z*cols+x,b=a+cols;
  indices[n++]=a;indices[n++]=b;indices[n++]=a+1;indices[n++]=a+1;indices[n++]=b;indices[n++]=b+1;
 }
 const vao=gl.createVertexArray(),ib=gl.createBuffer();gl.bindVertexArray(vao);gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,ib);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,indices,gl.STATIC_DRAW);gl.bindVertexArray(null);
 return {vao,n,cols,rows};
}
function createSea(){
 const vs=`#version 300 es
 precision highp float;
 uniform mat4 vp,boat;uniform ivec2 gridSize;uniform vec3 eye,axisR,axisU,axisF,lens;
 out vec3 world;out vec2 longSlope;out float squeeze;
 `+weatherUniforms+wakeGLSL+`
 void main(){
  vec2 uv=vec2(gl_VertexID%gridSize.x,gl_VertexID/gridSize.x)/vec2(gridSize-1);
  float ey=max(eye.y,.08),expand=.10+min(1.14,windSea.y/max(ey,.85)*1.68);
  float limit=axisU.y>.00001?((-ey/1100.-axisF.y)/axisU.y-lens.z)/lens.y:2.;
  float sy=mix(-1.-expand,min(1.+expand,limit),uv.y);
  vec3 ray=axisF+axisR*((2.*uv.x-1.)*(1.+expand)*lens.x)+axisU*(sy*lens.y+lens.z);
  vec2 q=eye.xz+ray.xz*min(1100.,ey/max(-ray.y,.00005));
  // Extend the first rows underneath and behind a low camera. A rising crest
  // or horizontal Gerstner orbit can otherwise uncover a strip at the near edge.
  float skirt=(1.-smoothstep(.0,.14,uv.y))*(1.-smoothstep(.68,.94,abs(axisF.y)));
  vec2 forward=vec2(axisR.z,-axisR.x);
  vec2 nearQ=eye.xz-forward*(.5+1.15*windSea.y)+axisR.xz*(2.*uv.x-1.)*(.7+2.15*windSea.y);
  if(gridSize.y>2)q=mix(q,nearQ,skirt);
  float fade=1.-smoothstep(57.,144.,length(q));
  vec3 s=vec3(0.);vec2 drift=vec2(0.);squeeze=0.;
  if(windSea.y>0.&&fade>0.)oceanAt(q,fade,drift,s,squeeze);
  world=vec3(q.x+drift.x,s.x,q.y+drift.y);longSlope=s.yz;
  if(wakeState.x>.5&&max(abs(world.x),abs(world.z))<6.96){
   vec2 w=world.xz;world.y+=contactWave(w);
   longSlope+=vec2(contactWave(w+vec2(.16,0))-contactWave(w-vec2(.16,0)),contactWave(w+vec2(0,.16))-contactWave(w-vec2(0,.16)))/.32;
  }
  vec3 local=transpose(mat3(boat))*(world-boat[3].xyz);
  float inset=1.-smoothstep(-.29,.0,max(abs(local.x)-2.94,abs(local.z)-1.96));
  world.y-=inset*max(0.,local.y-.14)/max(.70,boat[1].y);
  gl_Position=vp*vec4(world,1.);
 }`;
 const fs=`#version 300 es
 precision highp float;
 in vec3 world;in vec2 longSlope;in float squeeze;
 uniform mat4 boat,vp;uniform vec2 viewport;uniform vec3 eye;uniform float clockTime;
 uniform highp sampler2DArray rippleAtlas;uniform sampler2D mirrorMap,randomField;
 out vec4 color;
 `+optics+weatherUniforms+cachedAtmosphere+`
 vec3 shortBand(vec2 p,vec2 dir,float span,float speed,float layer,float t){
  vec2 across=vec2(-dir.y,dir.x);
  vec2 uv=(vec2(dot(p,dir)-t*speed,dot(p,across)))/span;
  vec3 a=texture(rippleAtlas,vec3(uv,layer)).rgb-.5;
  return vec3(dir*a.x+across*a.y,a.z);
 }
 float hash(vec2 p){return textureLod(randomField,(mod(p,256.)+.5)/256.,0.).g;}
 float surfaceNoise(vec2 p){vec2 i=floor(p),f=fract(p);return textureLod(randomField,(i+f*f*(3.-2.*f)+.5)/256.,0.).r;}
 vec2 rainRings(vec2 p,float t){
  vec2 tile=p*4.6,cell=floor(tile),centre=vec2(hash(cell),hash(cell+17.))*.46+.27,d=fract(tile)-centre;
  float r=length(d),age=fract(t*1.42+hash(cell+3.3));
  return d/max(r,.001)*sin((r-age*.60)*72.)*exp(-abs(r-age*.57)*17.)*(1.-age)*smoothstep(.01,.12,r)*(1.-smoothstep(.34,.51,r));
 }
 void main(){
  vec3 v=normalize(eye-world);float dist=length(eye-world);
  vec2 uv=gl_FragCoord.xy/viewport,p=world.xz;
  vec3 boatLocal=transpose(mat3(boat))*(world-boat[3].xyz);
  if(windSea.y==0.){
   vec3 sky=weatherSky(vec3(-v.x,abs(v.y),-v.z),0.);
   vec4 reflected=texture(mirrorMap,uv);
   vec3 flatWater=mix(sky,reflected.rgb*vec3(.977,.985,.979),reflected.a);
   color=vec4(mistOver(flatWater,dist),1.);return;
  }
  float t=clockTime,farSea=smoothstep(34.,148.,dist),energy=smoothstep(.02,1.9,windSea.y);
  float mirror=1.-smoothstep(.003,.17,windSea.y);
  float micro=min(1.10,sqrt(windSea.y)*(.70+.023*windSea.x))*(1.-farSea*.77);
  vec3 a=shortBand(p,vec2(.889,.458),8.73,1.590,0.,t);
  vec3 b=shortBand(p,vec2(-.288,.958),5.13,.997,1.,t);
  vec3 c=shortBand(p,vec2(.997,-.078),2.61,.761,2.,t);
  vec3 d=shortBand(p,vec2(.516,.857),1.43,.522,3.,t);
  vec2 slope=longSlope+micro*(a.xy*.52+b.xy*.39+c.xy*.26+d.xy*.18);
  if(weather.w>.01&&dist<46.)slope+=weather.w*.052*rainRings(p,t)*smoothstep(6.3,12.,length(p));
  vec3 n=normalize(vec3(-slope.x,1.,-slope.y)),R=reflect(-v,n);
  float nv=max(0.,dot(v,n)),F=.023+.954*pow(1.-nv,4.6);
  vec3 deep=mix(vec3(.037,.168,.211),vec3(.080,.275,.314),.49+a.z);
  deep*=mix(vec3(1.),vec3(.56,.67,.76),weather.y);
  vec3 sky=weatherSky(vec3(R.x,max(.002,R.y),R.z),.12+1.6*farSea);
  vec3 ocean=mix(deep,sky,mix(F,1.,mirror*mirror));
  vec3 sun=normalize(vec3(-.295,.024,-.955));
  float glint=max(0.,dot(n,normalize(v+sun)));
  vec2 footprint=fwidth(slope);float cone=1./(1.+185.*dot(footprint,footprint));
  ocean+=(1.-weather.x)*(1.-mirror)*vec3(1.,.626,.258)*(pow(glint,270.*cone)*.95*cone+pow(glint,51.)*.17);
  float crestLight=max(0.,world.y/max(.01,windSea.y))*max(0.,dot(-v,sun));
  ocean+=vec3(.056,.142,.105)*crestLight*energy*finishWeather.w;
  float along=dot(-p,R.xz)/max(.018,dot(R.xz,R.xz));
  vec3 hit=world+R*clamp(along,.10,27.);
  vec4 image=vp*vec4(hit.x,-hit.y,hit.z,1.);
  vec2 coord=image.xy/max(.001,image.w)*.5+.5;
  if(image.w>0.&&all(greaterThan(coord,vec2(0.)))&&all(lessThan(coord,vec2(1.)))){
   vec2 tap=(1.-mirror)*(.65+3.4*micro)/vec2(textureSize(mirrorMap,0));
   vec4 reflected=(texture(mirrorMap,coord+tap)+texture(mirrorMap,coord-tap)+
      texture(mirrorMap,coord+vec2(tap.x,-tap.y))+texture(mirrorMap,coord+vec2(-tap.x,tap.y)))*.25;
   vec3 object=reflected.rgb/max(.001,reflected.a);
   float visibility=smoothstep(-.6,.55,along)*smoothstep(-.09,.09,R.y);
   ocean=mix(ocean,object*mix(vec3(.72,.81,.81),vec3(.977,.985,.979),mirror),reflected.a*visibility*mix(.16+.74*F,1.,mirror*mirror));
  }
  if(windSea.y>.009&&dist<165.){
   vec3 local=boatLocal;
   vec2 q=abs(local.xz)-vec2(2.955,1.965);float edge=length(max(q,0.))+min(max(q.x,q.y),0.);
   float cells=.55*surfaceNoise(p*10.-vec2(.62,.32)*t)+.28*surfaceNoise(p*29.+b.xy*2.)+.17*surfaceNoise(p*71.);
   float surf=edge-.087-.072*sin(dot(local.xz,vec2(5.1,7.3))-1.38*t)-.18*(cells-.5);
   float contact=exp(-pow(surf/(.068+.052*energy),2.))*smoothstep(.27,.69,cells)*smoothstep(.008,.22,windSea.y);
   float white=smoothstep(.13,.43,squeeze+.13*a.z+.23*(cells-.50))*energy*(.50+.42*cells)*(1.-farSea);
   ocean=mix(ocean,mix(vec3(.91,.918,.89),vec3(.673,.745,.777),weather.y),clamp(contact+white,0.,.93));
  }
  ocean=mistOver(ocean,dist);
  if(dist>128.)ocean=mix(ocean,horizonWater(-v),smoothstep(128.,920.,dist));
  color=vec4(ocean,1.);
 }`;
 seaProgram=compile(vs,fs);grids=[projectedGrid(2,2),projectedGrid(76,48),projectedGrid(108,72),projectedGrid(144,100)];
}
function drawSea(vp,eye,w,h,mirror){
 const grid=grids[air.height===0?0:qualityScale<.83?1:air.height<1.3?2:3];
 const l=seaProgram.loc;gl.useProgram(seaProgram.p);sceneUniforms(l);bindSky(seaProgram,0);
 gl.uniformMatrix4fv(l.vp,false,vp);gl.uniform3fv(l.eye,eye);gl.uniform2f(l.viewport,w,h);gl.uniform1f(l.clockTime,seaTime);
 gl.uniform2i(l.gridSize,grid.cols,grid.rows);gl.uniform3fv(l.axisR,seaLens.r);gl.uniform3fv(l.axisU,seaLens.u);gl.uniform3fv(l.axisF,seaLens.f);gl.uniform3f(l.lens,seaLens.fx,seaLens.fy,seaLens.oy);
 gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D_ARRAY,waveTex);gl.uniform1i(l.rippleAtlas,1);
 bindTex(seaProgram,'wakeField',wakeTexture,4);gl.uniform2f(l.wakeState,wakeActive&&air.height>0?1:0,wakeBlend);
 bindTex(seaProgram,'mirrorMap',mirror.tex,2);bindTex(seaProgram,'randomField',noiseTex,3);
 gl.enable(gl.DEPTH_TEST);gl.depthMask(true);gl.bindVertexArray(grid.vao);gl.drawElements(gl.TRIANGLES,grid.n,gl.UNSIGNED_SHORT,0);
}
function createRain(){
 const vs=`#version 300 es
 precision highp float;
 uniform mat4 vp,boat;uniform vec3 eye,basisX;uniform float clockTime;
 out vec2 stroke;out vec3 localP;out float alpha;
 `+weatherUniforms+`
 uint pcg(uint s){s=s*747796405u+2891336453u;uint w=((s>>((s>>28u)+4u))^s)*277803737u;return (w>>22u)^w;}
 float rn(uint s){return float(pcg(s))*(1./4294967296.);}
 void main(){
  uint id=uint(gl_InstanceID);float a=rn(id+17u),b=rn(id+7001u),c=rn(id+772u);
  vec2 corners[6]=vec2[6](vec2(-1,0),vec2(1,0),vec2(1,1),vec2(-1,0),vec2(1,1),vec2(-1,1));
  stroke=corners[gl_VertexID];float fall=5.7+4.*b,drift=windSea.x*.29+.10;
  vec3 velocity=vec3(drift,-fall,.26*drift);
  vec3 local=vec3(a*31.,c*13.,b*31.)+velocity*clockTime;
  vec3 anchor=vec3(eye.x-15.5,-.40,eye.z-15.5);
  vec3 p=vec3(mod(local.x-anchor.x,31.),mod(local.y+.4,13.),mod(local.z-anchor.z,31.))+anchor;
  float size=mix(.055,.165,weather.w)*(.64+.74*b);
  p+=normalize(velocity)*(stroke.y-.5)*size+basisX*stroke.x*(.0017+.0018*b);
  localP=transpose(mat3(boat))*(p-boat[3].xyz);
  float nearSurface=1.-smoothstep(2.3,4.1,p.y);
  nearSurface*=1.-smoothstep(6.8,8.3,max(abs(p.x),abs(p.z-.35)));
  alpha=(1.-nearSurface)*(.13+.22*a)*smoothstep(.50,1.9,distance(p,eye))*(1.-smoothstep(12.,20.,distance(p,eye)))*step(.00,p.y);
  gl_Position=vp*vec4(p,1.);
 }`;
 const fs=`#version 300 es
 precision highp float;
 in vec2 stroke;in vec3 localP;in float alpha;
 uniform sampler2D shelter;uniform vec4 finishWeather;out vec4 color;
 void main(){
  vec2 uv=(localP.xz+vec2(3.5,3.))/vec2(7.,6.);
  if(all(greaterThanEqual(uv,vec2(0.)))&&all(lessThanEqual(uv,vec2(1.)))&&localP.y<texture(shelter,uv).r*5.)discard;
  float a=(1.-abs(stroke.x))*(1.-.60*abs(2.*stroke.y-1.))*alpha;
  color=vec4(vec3(.713,.800,.863)+finishWeather.z*.24,a);
 }`;
 rainProgram=compile(vs,fs);
 // Orthographic depth from above records the actual cover of the roof, deck and props.
 const w=320,h=272,levels=new Uint8Array(w*h);
 for(let i=0;i<indices.length;i+=3){
  const a=indices[i]*16,b=indices[i+1]*16,c=indices[i+2]*16;
  const x0=(vertices[a]+3.5)*w/7,z0=(vertices[a+2]+3)*h/6,x1=(vertices[b]+3.5)*w/7,z1=(vertices[b+2]+3)*h/6,x2=(vertices[c]+3.5)*w/7,z2=(vertices[c+2]+3)*h/6;
  const dx=x1-x0,dz=z1-z0,ex=x2-x0,ez=z2-z0,det=dx*ez-dz*ex;if(Math.abs(det)<.0001)continue;
  const y=vertices[a+1],dy=vertices[b+1]-y,ey=vertices[c+1]-y;
  for(let z=Math.max(0,Math.floor(Math.min(z0,z1,z2)));z<=Math.min(h-1,Math.ceil(Math.max(z0,z1,z2)));z++)
   for(let x=Math.max(0,Math.floor(Math.min(x0,x1,x2)));x<=Math.min(w-1,Math.ceil(Math.max(x0,x1,x2)));x++){
    const u=((x+.5-x0)*ez-(z+.5-z0)*ex)/det,v=(dx*(z+.5-z0)-dz*(x+.5-x0))/det;
    if(u>=0&&v>=0&&u+v<=1){const j=z*w+x;levels[j]=Math.max(levels[j],Math.min(255,Math.ceil((y+u*dy+v*ey)*51)))}
   }
 }
 shelterMap=levels;rainCover=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,rainCover);gl.texImage2D(gl.TEXTURE_2D,0,gl.R8,w,h,0,gl.RED,gl.UNSIGNED_BYTE,levels);
 for(const f of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,f,gl.NEAREST);
}
function drawRain(vp,eye,r){
 if(air.rain<.012||below)return;
 const l=rainProgram.loc;gl.useProgram(rainProgram.p);sceneUniforms(l);gl.uniformMatrix4fv(l.vp,false,vp);
 gl.uniform3fv(l.eye,eye);gl.uniform3fv(l.basisX,r);gl.uniform1f(l.clockTime,seaTime);
 bindTex(rainProgram,'shelter',rainCover,0);gl.bindVertexArray(null);gl.drawArraysInstanced(gl.TRIANGLES,0,6,Math.round(6500*air.rain));
}

;
const objVertex=`#version 300 es
precision highp float;
layout(location=0) in vec3 position;
layout(location=1) in vec3 normal;
layout(location=2) in vec2 uv;
layout(location=3) in vec4 info;
layout(location=4) in vec4 vertexColor;layout(location=5) in vec4 flexData;
uniform mat4 vp,boat;
uniform vec3 camRight,camUp;uniform float vapourTime;
out vec3 pos,normW,localP;out vec2 tex;out vec4 paintTint;flat out vec4 material;
`+weatherUniforms+`uniform highp sampler2D flexField;
void skin(vec4 data,vec2 uv,float mode,inout vec3 p,inout vec3 n){
 vec2 site;
 if(mode==1.)site=uv*vec2(10.,3.);
 else if(mode==2.||mode==10.)site=vec2(0.,4.)+data.xy*vec2(11.,8.);
 else if(mode==12.){if(data.y<=0.)return;site=vec2(0.,13.)+data.xy*vec2(9.,5.);}
 else if(mode==13.)site=vec2(4.*data.x,19.+floor(data.y*65535.+.5));
 else return;
 vec2 size=vec2(textureSize(flexField,0)),at=(site+.5)/size;
 p+=textureLod(flexField,at,0.).xyz;
 vec4 q=normalize(textureLod(flexField,at+vec2(16./size.x,0.),0.));
 n+=2.*cross(q.xyz,cross(q.xyz,n)+q.w*n);
}

void main(){
 localP=position;tex=uv;paintTint=vertexColor;material=info;
 vec3 bent=normal;float phase=windSea.z;
 skin(flexData,uv,info.w,localP,bent);
 pos=(boat*vec4(localP,1.)).xyz;normW=mat3(boat)*bent;
 if(info.w==7.)pos+=camRight*uv.x*normal.x+camUp*uv.y*normal.x;
 if(info.w==4.){
  normW=normal;
  float u=normal.z,whirl=normal.y*.68+phase*.73;
  // Newly emitted smoke starts on the moving stack. Older puffs drift downwind.
  pos.x+=(.21*sqrt(windSea.x)+.057*windSea.x-.60)*pow(u,1.52)+sin(whirl)*u*.052;
  pos.z+=windSea.x*.014*u*u;pos.y-=smoothstep(3.,22.,windSea.x)*u*u*.39;
  pos+=camRight*(uv.x*normal.x+sin(whirl)*u*.045)+camUp*(uv.y*normal.x+cos(whirl*.91)*u*.039);
 }
 if(info.w==6.)pos.y=nearHullWater(localP.xz)+.005+(position.y+(1.-uv.y)*.014*sin(uv.x*7.9-vapourTime*1.36))*smoothstep(0.,.48,windSea.y);
 gl_Position=vp*vec4(pos,1.);
}
`;
const depthFrag=`#version 300 es
precision highp float;
void main(){}
`;
const optics=`
const float PI=3.14159265359;
vec2 domeUV(vec3 dir){return vec2(.5+atan(dir.x,-dir.z)/(2.*PI),asin(clamp(dir.y,0.,1.))/(.5*PI));}
vec3 decode(vec3 rgb){return pow(max(rgb,vec3(.0)),vec3(2.2));}
vec3 displayColor(vec3 rgb){
 rgb=max(rgb,vec3(.0));
 vec3 m=rgb*(1.78*rgb+.095)/(rgb*(1.79*rgb+.49)+.149);
 return pow(clamp(m,0.,1.),vec3(1./2.20));
}
`;
const objFrag=`#version 300 es
precision highp float;
precision highp sampler2DArray;
in vec3 pos,normW,localP;
in vec2 tex;
in vec4 paintTint;
flat in vec4 material;
uniform sampler2DArray albedoRoughness,normalMetalHeight;
uniform highp sampler2DShadow sunDepth,movingDepth;uniform sampler2D randomField;
uniform mat4 lightVP,boat;uniform vec3 keyDirection;
uniform vec3 eye;
uniform float clockTime,under;
out vec4 color;
`+optics+weatherUniforms+cachedAtmosphere+`
float shadowAt(vec3 p,vec3 n,vec3 sun){
 vec4 q=lightVP*vec4(p,1.);vec3 u=q.xyz/q.w*.5+.5;
 if(any(lessThan(u,vec3(0.)))||any(greaterThan(u,vec3(1.))))return 1.;
 u.z-=.00018+.00039*(1.-abs(dot(n,sun)));
 vec2 d=vec2(.00081,.00036);
 float h=.25*(texture(sunDepth,vec3(u.xy+d,u.z))+texture(sunDepth,vec3(u.xy-d,u.z))+
              texture(sunDepth,vec3(u.xy+vec2(d.y,-d.x),u.z))+texture(sunDepth,vec3(u.xy+vec2(-d.y,d.x),u.z)));
 bool moving=material.w==1.||material.w==2.||material.w==10.||material.w==12.||material.w==13.;
 if(!moving&&h>.001){
  float m=.5*(texture(movingDepth,vec3(u.xy+d*.65,u.z))+texture(movingDepth,vec3(u.xy-d*.65,u.z)));
  h=min(h,m);
 }
 return h;
}
vec3 fresnel(float v,vec3 f0){return f0+(1.-f0)*pow(1.-clamp(v,0.,1.),5.);}
vec3 directLight(vec3 N,vec3 V,vec3 L,vec3 radiance,vec3 albedo,float rough,float metal){
 vec3 H=normalize(V+L);float nv=max(dot(N,V),.002),nl=max(dot(N,L),0.),nh=max(dot(N,H),.001),vh=max(dot(V,H),.001);
 float a=rough*rough,a2=a*a,den=nh*nh*(a2-1.)+1.;
 float D=a2/(PI*den*den+.00005);
 float G=.5/(nl*sqrt(nv*nv*(1.-a2)+a2)+nv*sqrt(nl*nl*(1.-a2)+a2)+.00015);
 vec3 F=fresnel(vh,mix(vec3(.043),albedo,metal));
 return ((1.-F)*(1.-metal)*albedo/PI+D*G*F)*radiance*nl;
}
vec3 normalFromRelief(vec3 N,vec2 rg){
 vec3 dp1=dFdx(pos),dp2=dFdy(pos);vec2 t1=dFdx(tex),t2=dFdy(tex);
 float det=t1.x*t2.y-t1.y*t2.x;
 if(abs(det)<1.e-11)return N;
 vec3 S=(dp1*t2.y-dp2*t1.y)/det,B=(dp2*t1.x-dp1*t2.x)/det;
 S-=N*dot(N,S);B-=N*dot(N,B);S*=inversesqrt(max(dot(S,S),1.e-10));B*=inversesqrt(max(dot(B,B),1.e-10));
 vec2 odd=mod(floor(tex),2.);vec2 n=(rg*2.-1.)*(1.-2.*odd);
 return normalize(S*n.x+B*n.y+N*sqrt(max(.1,1.-dot(n,n))));
}
float noiseP(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return textureLod(randomField,(i+f+.5)/256.,0.).r;}
float billow(vec2 p){return .5*noiseP(p)+.29*noiseP(p*2.18+5.)+.145*noiseP(p*4.31-23.)+.065*noiseP(p*9.1);}
vec3 localLight(vec3 source,vec3 albedo,vec3 N,vec3 V,float rough,float metal,float power){
 vec3 d=(boat*vec4(source,1.)).xyz-pos;float dd=dot(d,d);return directLight(N,V,normalize(d),vec3(1.,.405,.092)*power/(.034+dd),albedo,rough,metal);
}
void main(){
 float id=material.x;vec3 V=normalize(eye-pos);
 if(material.w==7.){
   float rr=dot(tex,tex);float g=exp(-rr*4.6)*(1.-smoothstep(.72,1.,rr));
   color=vec4(vec3(1.,.575,.223),g*material.z*.42);return;
 }
 if(material.w==4.){
  vec2 drift=vec2(normW.y*.74-clockTime*.15,normW.y*.46+clockTime*.17);
  float fog=billow(tex*2.8+drift),rad=length(tex*vec2(1.,.91))+.31*(fog-.50);
  float alpha=(1.-smoothstep(.08,.99,rad))*material.z*(.40+.73*fog)*(1.-.47*normW.z);
  if(alpha<.005)discard;
  vec3 smoke=mix(vec3(.788,.755,.783),vec3(1.,.921,.816),.28+.65*fog);
  color=vec4(mix(smoke,mistColour(),.54*weather.x),alpha*(1.-.46*clamp(windSea.x/22.,0.,1.)*normW.z));return;
 }
 if(material.w==6.){
  float f=billow(vec2(tex.x*7.4-clockTime*.26,tex.y*5.9+clockTime*.38));
  float cells=billow(vec2(tex.x*24.,tex.y*15.)+vec2(clockTime*.46,f*6.));
  float shadow=smoothstep(.34,.70,f+.22*(cells-.4));
  float edge=1.-smoothstep(.33,.99,tex.y);
  float foam=clamp((.06+.90*shadow)*edge*(.25+.94*cells),0.,.83);
  foam*=smoothstep(.010,.24,windSea.y);if(foam<.02)discard;
  color=vec4(mix(vec3(.50,.672,.718),vec3(.949,.947,.881),.28+.71*cells),foam);return;
 }
 vec3 N=normalize(normW);if(dot(N,V)<0.)N=-N;
 if(material.w==5.){
  vec3 R=reflect(-V,N);float f=pow(1.-max(.0,dot(N,V)),4.);
  vec3 sheen=weatherSky(R,2.);
  bool lamp=material.z<.70;
  color=lamp?vec4(mix(vec3(.997,.654,.223),sheen,.17+.31*f),.44+.27*f):vec4(mix(vec3(.987,.719,.361),sheen,.51),.114+.26*f);return;
 }
 vec3 uvi=vec3(tex,id);vec4 a=texture(albedoRoughness,uvi),b=texture(normalMetalHeight,uvi);
 if(material.w==2.){
  vec2 a0=vec2(.48,.22),a1=vec2(.819,.45),a2=vec2(.604,.792),a3=vec2(.307,.57);
  vec2 d=tex-a0,e=a1-a0;float hull=e.x*d.y-e.y*d.x;d=tex-a1;e=a2-a1;hull=min(hull,e.x*d.y-e.y*d.x);
  d=tex-a2;e=a3-a2;hull=min(hull,e.x*d.y-e.y*d.x);d=tex-a3;e=a0-a3;hull=min(hull,e.x*d.y-e.y*d.x);
  float seam=smoothstep(-.00065,.00065,hull);a=mix(a,texture(albedoRoughness,vec3(tex,34.)),seam);
  b=mix(b,texture(normalMetalHeight,vec3(tex,34.)),seam);
 }
 vec3 albedo=decode(a.rgb*clamp(material.z,.45,1.45)*paintTint.rgb);
 float rough=clamp(a.a,.12,.98),metal=b.b;
 vec3 Ng=N;N=normalFromRelief(N,b.rg);
 vec3 rightSun=keyDirection,R=reflect(-V,N);
 float skyAccess=.37+.63*(N.y*.5+.5),AO=paintTint.a;
 float exposed=mix(.23,.94,clamp(N.y*.9+.38,0.,1.))*smoothstep(.49,.99,AO);
 float wet=finishWeather.x*exposed;
 if(localP.y<.40){
  float tide=nearHullWater(localP.xz);
  wet=max(wet,(1.-smoothstep(.016,.17,pos.y-tide))*(1.-min(1.,under)));
  if(id==3.){
   float growth=smoothstep(.42,.70,.48*noiseP(localP.xy*26.)+.34*noiseP(localP.zy*69.)+.18*noiseP(localP.xz*94.));
   growth*=smoothstep(.065,.16,localP.y)*(1.-smoothstep(.23,.34,localP.y));
   albedo=mix(albedo,decode(vec3(.302,.325,.122)),growth*.80);
  }
 }
 rough=mix(rough,max(.125,rough*.38),wet*.85);albedo*=1.-.24*wet;
 if(material.w==11.){
  float polish=.40+.60*noiseP(tex*vec2(47.,11.));
  albedo=mix(albedo,albedo*vec3(1.32,1.23,1.11)+vec3(.012,.009,.005),polish);
  rough=clamp(rough-.11*polish,.18,.96);
 }
 float visibility=shadowAt(localP,Ng,rightSun);
 vec3 hemi=mix(vec3(.213,.149,.104),vec3(.655,.751,.97),skyAccess);
 hemi=mix(hemi,mix(vec3(.49,.60,.68),vec3(.245,.33,.435),weather.y),weather.x);
 vec3 env=decode(weatherSky(R,rough*6.));
 env=mix(vec3(.103,.098,.084),env,smoothstep(-.43,.13,R.y));
 vec3 f0=mix(vec3(.043+wet*.018),albedo,metal),F=fresnel(max(.0,dot(N,V)),f0);
 float porch=smoothstep(.25,.54,localP.z)*(1.-smoothstep(.82,1.29,localP.z))*(1.-smoothstep(.62,.98,abs(localP.x+.09)))*smoothstep(.51,.83,localP.y)*(1.-smoothstep(2.50,2.79,localP.y));
 float access=AO*(1.-.30*porch);
 vec3 diff=albedo*(1.-metal)*hemi*mix(.63,.90,visibility*finishWeather.w)*access;
 vec3 lit=diff+env*F*(.53+.38*(1.-rough))*AO;
 vec3 key=mix(vec3(7.95,4.08,1.68),vec3(4.55,4.34,3.66),weather.x);
 lit+=directLight(N,V,rightSun,key*finishWeather.w*(.017+.983*visibility),albedo,rough,metal);
 // Diffuse bounce from the sunlit deck warms the lower recess on the port side.
 float bounce=exp(-1.26*abs(localP.x+.81))*exp(-1.36*max(0.,localP.y-.60))*smoothstep(.22,.62,localP.z);
 lit+=albedo*(1.-metal)*vec3(.57,.262,.088)*bounce*finishWeather.w*AO;
 lit+=directLight(N,V,normalize(vec3(.37,.60,-.73)),mix(vec3(.44,.57,.89),vec3(.28,.36,.47),weather.y),albedo,rough,metal);
 lit+=finishWeather.z*(albedo*.82+vec3(.035,.043,.060))*mix(.36,1.,skyAccess)*AO;
 if(localP.y>.48&&localP.z>.05){
  lit+=localLight(vec3(1.58,1.76,.93),albedo,N,V,rough,metal,.063);
  if(localP.x>1.16&&localP.x<1.99&&localP.y>1.32&&localP.y<2.18&&localP.z>.53&&localP.z<.77)
   lit+=localLight(vec3(1.44,1.82,.745),albedo,N,V,rough,metal,.145);
  lit+=localLight(vec3(-1.75,1.98,.81),albedo,N,V,rough,metal,.027);
  lit+=localLight(vec3(2.323,1.264,.924),albedo,N,V,rough,metal,.017);
 }
 if(id==9.||id==32.){
  float mid=clamp(1.-length((fract(tex)-.5)*1.23),.1,1.);
  vec2 xy=clamp(tex,vec2(.0),vec2(1.))-.5;
  float rr=id==9.?length(xy)*2.:max(abs(xy.x),abs(xy.y))*2.;
  float aperture=pow(max(.0,1.-rr*rr),.58);
  float fire=exp(-dot((xy-vec2(-.10,.045))*vec2(3.8,3.2),(xy-vec2(-.10,.045))*vec2(3.8,3.2)));
  vec3 inner=mix(vec3(.093,.020,.004),vec3(1.04,.273,.019),aperture);
  lit=inner+fire*vec3(1.05,.55,.12)+env*.032;
  if(material.w==9.){
   float panel=abs(fract((tex.x+.025)*5.)-.5)*2.;
   float join=smoothstep(.956,.994,panel);
   float boards=.53+.47*noiseP(vec2(tex.x*52.,tex.y*4.))+ .09*noiseP(tex*127.);
   lit=vec3(.65,.222,.042)*boards*(.20+.80*aperture)*(1.-.37*join)+
     vec3(1.22,.492,.065)*exp(-dot((xy+vec2(.21,-.09))*vec2(3.8,2.9),(xy+vec2(.21,-.09))*vec2(3.8,2.9)))*aperture;
  }

 }
 if(id==16.)lit=vec3(3.6,1.58,.27);
 if(id==6.||id==34.||id==35.)lit+=albedo*mix(vec3(.51,.225,.088),vec3(.16,.17,.18),weather.x)*(.38+.62*max(0.,dot(-Ng,rightSun)));
 if(id==11.||id==17.)lit+=albedo*vec3(.355,.36,.113)*max(0.,dot(-Ng,rightSun));
 if(under>1.5){
  float interference=.5+.5*sin(localP.x*7.2+sin(localP.z*5.3+clockTime*.82)*2.1-clockTime*1.24);
  vec3 wood=displayColor(lit*.65+albedo*vec3(.43,.57,.58)*(.93+.32*interference));
  color=vec4(mix(vec3(.028,.135,.162),wood*vec3(.69,.92,.94),exp(-.105*length(eye-pos))),1.);return;
 }
 if(under>.5)lit+=albedo*vec3(.36,.38,.435);
 color=vec4(under>.5?displayColor(lit):mistOver(displayColor(lit),length(pos-eye)),1.);
}`;
const bgVertex=fullTriangle.replace('.9999,1.','1.,1.');
const bgFrag=`#version 300 es
precision highp float;
in vec2 screen;
uniform vec3 eye,basisX,basisY,basisZ;
uniform vec2 viewport;
uniform float focal,offsetY,clockTime,under;
uniform sampler2D skyDome,waveMap,mirrorMap,randomField;
out vec4 color;
`+optics+weatherUniforms+cachedAtmosphere+`
void main(){
 vec2 pixel=(screen-.5)*viewport;pixel.y+=offsetY;
 vec3 ray=normalize(basisZ+basisX*pixel.x/focal+basisY*pixel.y/focal);
 if(under>1.5){
  float up=max(.015,ray.y),travel=min(52.,max(.18,-eye.y)/up);vec2 q=eye.xz+ray.xz*travel;
  vec3 base=mix(vec3(.036,.139,.169),vec3(.12,.25,.28),smoothstep(.12,.9,ray.y)*.67),sea;vec2 drift;float comp;oceanAt(q,1.,drift,sea,comp);
  vec3 normal=normalize(vec3(-sea.y*.69,1.,-sea.z*.69));
  float inc=clamp(dot(ray,normal),0.,1.),k=1.-1.777*(1.-inc*inc);
  vec3 through=normalize(1.333*ray+(sqrt(max(0.,k))-1.333*inc)*normal);
  float snell=smoothstep(-.13,.20,k)*smoothstep(.03,.15,ray.y);
  vec3 sky=weatherSky(vec3(through.x,max(.001,through.y),through.z)+vec3(.00012,.00010,.00012),2.);
  float rays=.5+.5*sin(q.x*3.8+1.9*sin(q.y*2.7+clockTime*.62)+sea.x*2.4);
  vec3 window=mix(vec3(.084,.236,.260),sky*vec3(.55,.78,.81),.67)*(.86+.15*rays);
  color=vec4(mix(base,window,snell*exp(-.019*travel))+.028*max(ray.y,0.)*vec3(.27,.73,.76),1.);return;
 }
 if(under>.5){float v=clamp(1.-length((screen-.5)*vec2(.99,1.09)),0.,1.);color=vec4(mix(vec3(.074,.117,.148),vec3(.235,.287,.318),v*.86),1.);return;}
float farWeight=clamp(1.-ray.y*5000.,0.,1.);
vec3 farSea=horizonWater(ray);
color=vec4(mix(weatherSky(ray,0.),farSea,ray.y<0.?farWeight:0.),1.);

}`;

function matMul(a,b){
 const o=new Float32Array(16);
 for(let c=0;c<4;c++)for(let r=0;r<4;r++){let v=0;for(let k=0;k<4;k++)v+=a[k*4+r]*b[c*4+k];o[c*4+r]=v}
 return o
}
function basis(eye,target){
 const f=norm(sub(target,eye)),r=norm(cross(f,[0,1,0])),u=norm(cross(r,f));
 return {r,u,f}
}
function viewMat(eye,b){const {r,u,f}=b;return new Float32Array([r[0],u[0],-f[0],0,r[1],u[1],-f[1],0,r[2],u[2],-f[2],0,-dot(r,eye),-dot(u,eye),dot(f,eye),1])}
function persp(f,w,h,oy){
 const n=.09,z=1250;return new Float32Array([2*f/w,0,0,0,0,2*f/h,0,0,0,2*oy/h,-(z+n)/(z-n),-1,0,0,-2*z*n/(z-n),0])
}
function ortho(x,y,n,f){return new Float32Array([1/x,0,0,0,0,1/y,0,0,0,0,-2/(f-n),0,0,0,-(f+n)/(f-n),1])}
const canvas=document.getElementById('scene'), statusEl=document.getElementById('status');
let film=null, startupUI=null;
let gl,program,reflectProgram,rigidDepth,prepass,background,solid,vapor,glazing,surf,glow,sunZ,noiseTex,albedoTex,finishTex,domeTex,waveTex,sunVP,aniso;
let running=false,frameID=0,hadError=false;
function showError(msg){
 hadError=true;running=false;cancelAnimationFrame(frameID);
 if(startupUI){startupUI.fail(msg);return}
 statusEl.textContent=msg;statusEl.classList.add('error');statusEl.hidden=false;
 document.getElementById('viewbar').hidden=true;document.getElementById('zoombar').hidden=true;
}
function compile(vs,fs){
 function shader(type,src){const s=gl.createShader(type);gl.shaderSource(s,src);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));return s}
 const v=shader(gl.VERTEX_SHADER,vs),f=shader(gl.FRAGMENT_SHADER,fs),p=gl.createProgram();gl.attachShader(p,v);gl.attachShader(p,f);gl.linkProgram(p);
 if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p));
 gl.deleteShader(v);gl.deleteShader(f);const loc={};
 for(let i=0;i<gl.getProgramParameter(p,gl.ACTIVE_UNIFORMS);i++){const n=gl.getActiveUniform(p,i).name;loc[n]=gl.getUniformLocation(p,n)}
 return {p,loc}
}
function uploadMesh(v,i){
 const vao=gl.createVertexArray();gl.bindVertexArray(vao);
 const vb=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,vb);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(v),gl.STATIC_DRAW);
 const ib=gl.createBuffer();gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,ib);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint32Array(i),gl.STATIC_DRAW);
 [[0,3,0],[1,3,3],[2,2,6],[3,4,8],[4,4,12]].forEach(([loc,size,offset])=>{gl.enableVertexAttribArray(loc);gl.vertexAttribPointer(loc,size,gl.FLOAT,false,64,4*offset)});
 if(v===vertices){
  const data=new Uint16Array(v.length/4);
  for(let j=0;j<flexRecords.length;j+=5){
   const k=flexRecords[j]*4;
   for(let c=0;c<4;c++)data[k+c]=Math.round(clamp(flexRecords[j+1+c],0,1)*65535);
  }
  const wb=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,wb);gl.bufferData(gl.ARRAY_BUFFER,data,gl.STATIC_DRAW);
  gl.enableVertexAttribArray(5);gl.vertexAttribPointer(5,4,gl.UNSIGNED_SHORT,true,8,0);flexRecords.length=0;
  const rigid=[],moving=[];
  for(let j=0;j<i.length;j+=3){
   const mode=v[16*i[j]+11],flexible=mode===1||mode===2||mode===10||mode===12||mode===13;
   (flexible?moving:rigid).push(i[j],i[j+1],i[j+2]);
  }
  function subset(ix){
   const buf=gl.createBuffer();gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,buf);
   gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint32Array(ix),gl.STATIC_DRAW);return {buf,n:ix.length};
  }
  const rigidPart=subset(rigid),movingPart=subset(moving);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,ib);gl.bindVertexArray(null);return {vao,n:i.length,vb,ib,rigidPart,movingPart};

 }
 gl.bindVertexArray(null);return {vao,n:i.length,vb,ib}
}
function bindTex(prog,key,texture,idx){gl.activeTexture(gl.TEXTURE0+idx);gl.bindTexture(gl.TEXTURE_2D,texture);gl.uniform1i(prog.loc[key],idx)}
function makeDepth(size){
 const tex=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,tex);gl.texStorage2D(gl.TEXTURE_2D,1,gl.DEPTH_COMPONENT24,size,size);
 for(const param of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,param,gl.LINEAR);
 for(const param of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,param,gl.CLAMP_TO_EDGE);
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_COMPARE_MODE,gl.COMPARE_REF_TO_TEXTURE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_COMPARE_FUNC,gl.LEQUAL);
 const fbo=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,fbo);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.TEXTURE_2D,tex,0);gl.drawBuffers([gl.NONE]);gl.readBuffer(gl.NONE);
 if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)throw Error('深度帧缓冲区未就绪');
 gl.bindFramebuffer(gl.FRAMEBUFFER,null);return {tex,fbo,size};
}
let rigidShadow,movingShadow,lastShadowPose=[9,9,9],lastCasterTime=-1,lastMirrorTime=-1,sunDir=[-.86,.31,.63];
const depthVertex=`#version 300 es
 layout(location=0) in vec3 position;uniform mat4 vp;void main(){gl_Position=vp*vec4(position,1.);}`;
function updateSun(force=false){
 const daylight=mix3([-.70,.25,.66],[.795,.20,.572],air.bow);
 sunDir=norm(mix3([-.90,.31,.72],daylight,air.day));
 const model=below&&!film?.active?identity:hull;
 const localSun=[0,1,2].map(i=>model[i*4]*sunDir[0]+model[i*4+1]*sunDir[1]+model[i*4+2]*sunDir[2]);
 const changed=force||Math.hypot(...sub(localSun,lastShadowPose))>.00035;
 if(!changed&&seaTime===lastCasterTime)return;
 if(changed){
  const aim=[0,1.56,0],e=add(aim,mul(localSun,12));sunVP=matMul(ortho(4.83,4.79,.32,25),viewMat(e,basis(e,aim)));lastShadowPose=localSun;
 }
 gl.enable(gl.DEPTH_TEST);gl.disable(gl.BLEND);gl.depthMask(true);gl.enable(gl.POLYGON_OFFSET_FILL);gl.polygonOffset(1,1);
 gl.bindVertexArray(solid.vao);
 function casters(map,shader,part){
  gl.bindFramebuffer(gl.FRAMEBUFFER,map.fbo);gl.viewport(0,0,map.size,map.size);gl.clear(gl.DEPTH_BUFFER_BIT);
  gl.useProgram(shader.p);bindFlex(shader.loc);if(shader.loc.boat)gl.uniformMatrix4fv(shader.loc.boat,false,identity);
  gl.uniformMatrix4fv(shader.loc.vp,false,sunVP);gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,part.buf);gl.drawElements(gl.TRIANGLES,part.n,gl.UNSIGNED_INT,0);
 }
 if(changed)casters(rigidShadow,rigidDepth,solid.rigidPart);
 casters(movingShadow,prepass,solid.movingPart);lastCasterTime=seaTime;
 gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,solid.ib);gl.disable(gl.POLYGON_OFFSET_FILL);gl.bindFramebuffer(gl.FRAMEBUFFER,null);
}
const initial={yaw:0,pitch:0,dist:CAM_Z,target:CAM_Y,focusX:0,focusZ:0};
const framingPoints=[];
for(const x of [-3.02,3.02])for(const z of [-2.10,2.24])for(const y of [-.04,1.01])framingPoints.push([x,y,z]);
framingPoints.push(ref(1172,48,-1.45),ref(1346,148,-1.48),ref(1391,299,-2.49),ref(1262,514,-1.95),ref(751,98,.95),ref(918,111,-.49),[0,3.66,-1.96]);
function fittedDistance(B,target){
 let fit=CAM_Z;
 for(const w of framingPoints){
  const p=sub(w,target),dz=dot(p,B.f),y=dot(p,B.u);
  fit=Math.max(fit,Math.abs(dot(p,B.r))*FOCAL/720-dz,y*FOCAL/505-dz,-y*FOCAL/423-dz)
 }
 return fit;
}
let state={...initial},dest={...initial},below=false,activeView='front',last=0,elapsed=0;
const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
let motionPlaying=!reduced,maxDPR=Math.min(devicePixelRatio||1,1.45),qualityScale=1;
const tuning={lock:false,slow:0,fast:0,cooldown:0};
function paceFrame(ms){
 if(tuning.lock||ms<3||ms>220)return;
 if(tuning.cooldown>0){tuning.cooldown-=ms;return}
 tuning.slow=ms>22?Math.min(900,tuning.slow+ms):Math.max(0,tuning.slow-ms*1.5);
 tuning.fast=ms<17.9?tuning.fast+ms:Math.max(0,tuning.fast-ms*18);
 if(tuning.slow>460&&qualityScale>.66){qualityScale=Math.max(.66,qualityScale-.12);tuning.cooldown=2200;}
 else if(tuning.fast>8500&&qualityScale<1){qualityScale=Math.min(1,qualityScale+.06);tuning.cooldown=4200;}
 else return;
 tuning.slow=tuning.fast=0;
}
let mirrorTarget=null,lastMirrorBuffer=null,lastMirror='';
function mirrorBuffer(w,h){
 if(mirrorTarget?.w===w&&mirrorTarget?.h===h)return mirrorTarget;
 if(mirrorTarget){gl.deleteFramebuffer(mirrorTarget.fbo);gl.deleteTexture(mirrorTarget.tex);gl.deleteRenderbuffer(mirrorTarget.depth)}
 const tex=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,tex);
 gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,w,h,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
 for(const key of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,key,gl.CLAMP_TO_EDGE);
 const depth=gl.createRenderbuffer();gl.bindRenderbuffer(gl.RENDERBUFFER,depth);gl.renderbufferStorage(gl.RENDERBUFFER,gl.DEPTH_COMPONENT16,w,h);
 const fbo=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,fbo);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,tex,0);
 gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,depth);
 if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)throw Error('反射帧缓冲区未就绪');
 gl.bindFramebuffer(gl.FRAMEBUFFER,null);return mirrorTarget={tex,fbo,depth,w,h}
}
const reflectionFrag=`#version 300 es
 precision highp float;precision highp sampler2DArray;
 in vec3 normW;in vec2 tex;in vec4 paintTint;flat in vec4 material;out vec4 color;
 uniform sampler2DArray albedoRoughness;uniform vec3 keyDirection;uniform vec4 weather,finishWeather;
 void main(){
  float id=material.x;vec3 a=texture(albedoRoughness,vec3(tex,id)).rgb*paintTint.rgb*material.z;
  if(material.w==2.&&abs(tex.x-.56)*2.62+abs(tex.y-.50)*1.94<.51)a=mix(a,vec3(.59,.267,.124),.83);
  float sun=max(0.,dot(normalize(normW),keyDirection));
  vec3 lit=a*(mix(vec3(.67,.66,.67),vec3(.37,.45,.54),weather.y)+finishWeather.w*sun*vec3(.62,.38,.17));
  if(id==9.||id==32.||id==16.)lit=vec3(1.,.654,.28);
  color=vec4(lit+finishWeather.z*.3,1.);
 }`;
function bindCabin(vp,eye,shader=program){
 gl.enable(gl.DEPTH_TEST);gl.useProgram(shader.p);const l=shader.loc;
 sceneUniforms(l);gl.uniformMatrix4fv(l.vp,false,vp);gl.uniform3fv(l.keyDirection,sunDir);
 gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D_ARRAY,albedoTex);gl.uniform1i(l.albedoRoughness,0);
 if(shader!==program)return;
 gl.uniformMatrix4fv(l.lightVP,false,sunVP);gl.uniform3fv(l.eye,eye);gl.uniform1f(l.clockTime,seaTime);gl.uniform1f(l.under,below?(film?.active?2:1):0);
 gl.uniform1f(l.vapourTime,seaTime);
 gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D_ARRAY,finishTex);gl.uniform1i(l.normalMetalHeight,1);
 bindTex(program,'sunDepth',rigidShadow.tex,2);bindTex(program,'movingDepth',movingShadow.tex,6);bindSky(program,3);bindTex(program,'randomField',noiseTex,5);
}
function drawCabin(vp,eye,shader=program){
 bindCabin(vp,eye,shader);gl.bindVertexArray(solid.vao);gl.drawElements(gl.TRIANGLES,solid.n,gl.UNSIGNED_INT,0);
}
function explorerCamera(){
 const cx=Math.cos(state.pitch),out=[Math.sin(state.yaw)*cx,Math.sin(state.pitch),Math.cos(state.yaw)*cx];
 const blend=clamp((1.-Math.cos(state.yaw)*cx)*1.7,0,1);
 const target=[.38*blend+(state.focusX||0),state.target,-.11*blend+(state.focusZ||0)];
 const B=basis(add(target,out),target),fit=fittedDistance(B,target),dist=state.dist*lerp(1,fit/CAM_Z,blend);
 const eye=add(target,mul(out,dist));if(!below)eye[1]=Math.max(.14,eye[1],waterAt(eye[0],eye[2])+.19);
 return {eye,B};
}
function render(now){
 if(!running||document.hidden)return;
 const ms=last?Math.max(0,now-last):16.667;last=now;paceFrame(ms);
 const dt=Math.min(.18,ms/1000);elapsed+=dt;
 if(film?.active)updateFilm(dt);
 const advancing=!film?.active||film.playing&&!film.holding||film.finished&&!film.holding;
 if(advancing){advanceEnvironment(dt,!motionPlaying);if(motionPlaying)uploadFlex();}
 uploadWake();updateSun();
 const follow=reduced?1:1-Math.exp(-dt*13);
 for(const k of Object.keys(state)){state[k]=lerp(state[k],dest[k],follow);if(Math.abs(state[k]-dest[k])<.00003)state[k]=dest[k]}
 const rect=canvas.getBoundingClientRect(),ratio=Math.min(maxDPR,Math.sqrt(3200000/(rect.width*rect.height)))*qualityScale;
 const w=Math.max(2,Math.round(rect.width*ratio)),h=Math.max(2,Math.round(rect.height*ratio));
 if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h}
 const camera=film?.active?cameraForFilm():explorerCamera(),{eye,B}=camera;
 const ff=film?.active?h*.5/Math.tan(camera.angle*PI/360):FOCAL*Math.min(w/1536,h/1024);
 const oy=film?.active?0:(HORIZON-512)*ff/FOCAL;
 const vp=matMul(persp(ff,w,h,oy),viewMat(eye,B));sceneSound.tick(eye,B);
 seaLens={r:B.r,u:B.u,f:B.f,fx:w/(2*ff),fy:h/(2*ff),oy:oy/ff};
 const mirrorScale=air.height<.055?.68:air.height>1.05?.31:.43;
 const mirror=mirrorBuffer(Math.max(2,Math.floor(w*mirrorScale)),Math.max(2,Math.floor(h*mirrorScale)));
 const signature=[w,h,...eye,...B.f,ff,oy].map(v=>v.toFixed(5)).join(',');
 if(!below&&(signature!==lastMirror||seaTime!==lastMirrorTime||skyPrimary<0||mirror!==lastMirrorBuffer)){
  gl.bindFramebuffer(gl.FRAMEBUFFER,mirror.fbo);gl.viewport(0,0,mirror.w,mirror.h);gl.disable(gl.BLEND);
  gl.depthMask(true);gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
  const reflected=matMul(vp,new Float32Array([1,0,0,0,0,-1,0,0,0,0,1,0,0,0,0,1]));
  drawCabin(reflected,[eye[0],-eye[1],eye[2]],air.height<.055?program:reflectProgram);gl.bindFramebuffer(gl.FRAMEBUFFER,null);lastMirror=signature;lastMirrorTime=seaTime;lastMirrorBuffer=mirror;
 }
 gl.viewport(0,0,w,h);gl.depthMask(true);gl.clear(gl.DEPTH_BUFFER_BIT);gl.disable(gl.CULL_FACE);gl.disable(gl.BLEND);gl.enable(gl.DEPTH_TEST);
 drawCabin(vp,eye);if(!below)drawSea(vp,eye,w,h,mirror);
 gl.depthMask(false);gl.depthFunc(gl.LEQUAL);gl.useProgram(background.p);
 let l=background.loc;sceneUniforms(l);gl.uniform3fv(l.eye,eye);gl.uniform3fv(l.basisX,B.r);gl.uniform3fv(l.basisY,B.u);gl.uniform3fv(l.basisZ,B.f);
 gl.uniform2f(l.viewport,w,h);gl.uniform1f(l.focal,ff);gl.uniform1f(l.offsetY,oy);gl.uniform1f(l.clockTime,seaTime);gl.uniform1f(l.under,below?(film?.active?2:1):0);
 bindSky(background,0);gl.bindVertexArray(null);gl.drawArrays(gl.TRIANGLES,0,3);
 gl.depthFunc(gl.LESS);bindCabin(vp,eye);
 gl.uniform3fv(program.loc.camRight,B.r);gl.uniform3fv(program.loc.camUp,B.u);gl.uniform1f(program.loc.vapourTime,seaTime);
 gl.depthMask(false);gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);gl.bindVertexArray(glazing.vao);gl.drawElements(gl.TRIANGLES,glazing.n,gl.UNSIGNED_INT,0);gl.bindVertexArray(vapor.vao);gl.drawElements(gl.TRIANGLES,vapor.n,gl.UNSIGNED_INT,0);gl.blendFunc(gl.SRC_ALPHA,gl.ONE);gl.bindVertexArray(glow.vao);gl.drawElements(gl.TRIANGLES,glow.n,gl.UNSIGNED_INT,0);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);drawImpacts(vp,B,ff,eye);drawRain(vp,eye,B.r);gl.depthMask(true);gl.disable(gl.BLEND);
 if(!statusEl.hidden&&!document.body.classList.contains('ready')){
  if(startupUI)startupUI.ready();
  else{statusEl.hidden=true;document.body.classList.add('ready')}
 }
 if(film?.active)drawFilmUI();
 frameID=requestAnimationFrame(render)
}
async function init(loadingUI=null){
 startupUI=loadingUI;
 const stage=loadingUI?.stage;
 try{
  await stage?.(8,'启动图形引擎');
  gl=canvas.getContext('webgl2',{alpha:false,antialias:true,depth:true,powerPreference:'high-performance'});
  if(!gl){showError('当前浏览器无法启动 WebGL 2。请在已启用图形加速的 Safari、Chrome 或 Edge 中打开。');return}
  await new Promise(ok=>requestAnimationFrame(()=>requestAnimationFrame(ok)));
  aniso=gl.getExtension('EXT_texture_filter_anisotropic');
  await stage?.(14,'生成木纹与瓦片材质');
  noiseTex=makeNoiseTexture();
  [albedoTex,finishTex]=await materialArrays(stage&&(fraction=>stage(Math.round(14+26*fraction),'生成木纹与瓦片材质')));
  await stage?.(42,'生成天空与海浪');
  skyAtlas=bakeClimateAtlas(bakePlane(skyBake,Math.min(2048,gl.getParameter(gl.MAX_TEXTURE_SIZE)),448,true,false));waveTex=spectralWater();
  await stage?.(54,'准备光影');
  program=compile(objVertex,objFrag);reflectProgram=compile(objVertex,reflectionFrag);rigidDepth=compile(depthVertex,depthFrag);prepass=compile(objVertex,depthFrag);background=compile(bgVertex,bgFrag);
  await stage?.(62,'搭建木屋与甲板');
  buildModel();
  await stage?.(74,'计算木屋的明暗');
  bakeVertexOcclusion(vertices,indices);
  await stage?.(83,'载入模型');
  solid=uploadMesh(vertices,indices);vapor=uploadMesh(mistVertices,mistIndices);glazing=uploadMesh(glassVertices,glassIndices);surf=uploadMesh(surfVertices,surfIndices);glow=uploadMesh(glowVertices,glowIndices);
  await stage?.(90,'接入风浪与浮力');
  makeFlex();initWake();createSea();createRain();createImpacts();updateWaves(0);
  await stage?.(97,'绘制第一帧');
  rigidShadow=makeDepth(1536);movingShadow=makeDepth(1024);updateSun(true);
  canvas.dataset.triangles=String((indices.length+mistIndices.length+glassIndices.length+surfIndices.length+glowIndices.length)/3);
  vertices.length=indices.length=mistVertices.length=mistIndices.length=glassVertices.length=glassIndices.length=surfVertices.length=surfIndices.length=glowVertices.length=glowIndices.length=0;
  if(!hadError){running=true;render(performance.now())}
 }catch(e){console.error(e);showError('三维场景未能载入。请刷新页面或在支持 WebGL 2 的浏览器中重新打开。')}
}
canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();showError('图形上下文已中断，恢复后会重新载入。');sceneSound.updateGate()});
canvas.addEventListener('webglcontextrestored',()=>location.reload());
document.addEventListener('visibilitychange',()=>{cancelAnimationFrame(frameID);if(!document.hidden&&running){last=0;frameID=requestAnimationFrame(render)}});

;
const harmony={
 D:[38,57,62,66,69],A:[37,57,61,64,69],Bm:[35,54,59,62,66],G:[31,55,59,62,69],
 Em:[40,55,59,64,67],As:[33,55,57,62,64],Fsm:[30,54,57,61,64],Bs:[35,54,59,64,69],
 F7:[30,52,58,61,66],G6:[31,55,59,64,67],Ds:[38,57,62,64,69]
};

;
// All sound sources originate in this page. Wind, hull contact and lightning
// read the same simulation state as the renderer. No decoded media or network I/O.
const sceneSound={
 ctx:null,enabled:false,choice:null,fault:false,environmentLevel:.78,musicLevel:.58,
 voices:new Set(),beds:[],lastTick:-1,scoreIndex:0,freeBeat:0,nextFree:0,nextCall:0,nextTap:0,nextSlap:0,
 lastBolt:0,lastRain:0,lastSlap:0,seed:0x7fa231,gate:0,
 random(){this.seed=(Math.imul(this.seed,1664525)+1013904223)>>>0;return (this.seed+.5)/4294967296;},
 gain(value,to){const n=this.ctx.createGain();n.gain.value=value;if(to)n.connect(to);return n;},
 filter(type,hz,q,to){const n=this.ctx.createBiquadFilter();n.type=type;n.frequency.value=hz;n.Q.value=q;if(to)n.connect(to);return n;},
 pan(value,to){const n=this.ctx.createStereoPanner();n.pan.value=clamp(value,-1,1);n.connect(to);return n;},
 makeNoise(){
  const c=this.ctx,n=Math.ceil(c.sampleRate*5.91),b=c.createBuffer(2,n,c.sampleRate);
  for(let ch=0;ch<2;ch++){const data=b.getChannelData(ch);let lo=0,mid=0;
   for(let i=0;i<n;i++){const w=this.random()*2-1;lo=lo*.988+.012*w;mid=mid*.82+.18*w;
    data[i]=(.32*w+.89*mid+2.9*lo)*Math.min(1,i/165,(n-1-i)/165);}
  }return b;
 },
 makeWave(partials){
  const real=new Float32Array(partials.length+1),imag=new Float32Array(real.length);imag.set(partials,1);
  return this.ctx.createPeriodicWave(real,imag);
 },
 makeBed(type,frequency,q,pan,rate){
  const c=this.ctx,g=this.gain(0,this.waterTone),p=this.pan(pan,g),filter=this.filter(type,frequency,q,p),src=c.createBufferSource();
  src.buffer=this.noise;src.loop=true;src.playbackRate.value=rate;src.connect(filter);src.start(0,this.random()*this.noise.duration);
  this.beds.push(src);return {g:g.gain,f:filter.frequency};
 },
 init(){
  if(this.ctx)return;
  const Audio=window.AudioContext||window.webkitAudioContext;if(!Audio)throw Error('浏览器未提供 Web Audio');
  const c=this.ctx=new Audio({latencyHint:'interactive'});
  this.master=this.gain(0);this.limiter=c.createDynamicsCompressor();this.limiter.threshold.value=-13;this.limiter.knee.value=12;
  this.limiter.ratio.value=4;this.limiter.attack.value=.012;this.limiter.release.value=.30;
  // Leave headroom for close thunder layered with a hull impact and the score.
  this.output=this.gain(.76,c.destination);this.master.connect(this.limiter);this.limiter.connect(this.output);
  this.envBus=this.gain(this.environmentLevel,this.master);this.musicBus=this.gain(this.musicLevel,this.master);
  this.waterTone=this.filter('lowpass',15000,.65,this.envBus);this.musicTone=this.filter('lowpass',6600,.57,this.musicBus);
  this.noise=this.makeNoise();this.felt=this.makeWave([1,.44,.30,.12,.115,.06,.038,.03,.016]);
  this.bow=this.makeWave([1,.47,.29,.20,.125,.078,.055,.038,.021,.014]);
  this.bird=this.makeWave([1,.70,.39,.32,.19,.12,.085,.043,.024]);
  const reverb=c.createConvolver(),size=Math.floor(c.sampleRate*1.74),ir=c.createBuffer(2,size,c.sampleRate);
  for(let ch=0;ch<2;ch++){const a=ir.getChannelData(ch);let dark=0;for(let i=0;i<size;i++){
   dark=.62*dark+.38*(this.random()*2-1);a[i]=i<c.sampleRate*.021?0:dark*Math.exp(-6.2*i/size)*(1-i/size);}
  }
  reverb.buffer=ir;reverb.connect(this.gain(.22,this.musicTone));this.verb=reverb;
  this.wind=this.makeBed('bandpass',390,.55,-.30,.80);this.rig=this.makeBed('bandpass',850,1.55,.59,1.14);
  this.swell=this.makeBed('lowpass',580,.62,-.14,.63);this.foam=this.makeBed('bandpass',1250,.68,.22,1.07);
  this.rain=this.makeBed('highpass',1650,.61,.05,1.32);this.roof=this.makeBed('bandpass',760,.77,.43,.91);
 },
 allowed(){return this.enabled&&!document.hidden&&running&&(film?.active?(!film.holding&&(film.finished||film.playing)):motionPlaying);},
 updateGate(){
  if(!this.ctx)return;const c=this.ctx,token=++this.gate,on=this.allowed();
  this.master.gain.cancelScheduledValues(c.currentTime);
  this.master.gain.setTargetAtTime(on?.88:0,c.currentTime,on?.085:.021);
  if(on){
   if(c.state!=='running')c.resume().then(()=>{if(this.gate===token)syncSoundUI();}).catch(()=>{if(this.gate===token){this.fault=true;this.enabled=false;syncSoundUI();}});
  }else setTimeout(()=>{if(this.gate===token&&!this.allowed()&&c.state==='running')c.suspend().catch(()=>{});},140);
 },
 turn(value,explicit=false){
  if(explicit)this.choice=value;
  try{if(value)this.init();this.enabled=value;this.fault=false;}
  catch{this.enabled=false;this.fault=true;}
  this.transportChanged();syncSoundUI();
 },
 filmStarted(){this.turn(this.choice!==false);},
 filmEnded(){this.turn(this.choice===true);},
 transportChanged(){
  if(!this.ctx)return;const n=this.ctx.currentTime;
  for(const v of this.voices){
   v.dry.gain.cancelScheduledValues(n);v.dry.gain.setTargetAtTime(.00001,n,.009);
   for(const s of v.sources)try{s.stop(n+.046);}catch{}
  }
  if(film?.active){
   this.scoreIndex=filmScore.findIndex(e=>e.at>=film.time-.012);if(this.scoreIndex<0)this.scoreIndex=filmScore.length;
   this.callIndex=storyGulls.findIndex(e=>e.at>=film.time-.025);if(this.callIndex<0)this.callIndex=storyGulls.length;
  }
  this.restoreSustains=true;this.nextCall=seaTime+(film?.active&&film.time<2?1.72:1.15+this.random()*1.55);
  this.nextFree=seaTime+.12;this.freeBeat=0;this.nextTap=this.nextSlap=seaTime;
  this.lastRain=sprayStats.rainHits;this.lastSlap=sprayStats.slaps;this.lastTick=-1;
  this.lastBolt=lightningEvent&&seaTime-lightningEvent.time<lightningEvent.range/343?lightningEvent.id-1:lightningSerial;
  this.updateGate();
 },
 track(dry,sources,nodes){
  const v={dry,sources};this.voices.add(v);let left=sources.length;
  for(const s of sources)s.onended=()=>{if(--left===0){this.voices.delete(v);for(const node of [dry,...nodes,...sources])node.disconnect();}};
 },
 tone(e,time,duration=e.seconds){
  if(duration<.09)return;
  const c=this.ctx,f=440*2**((e.pitch-69)/12),bowed=e.voice==='bow',release=bowed?.37:.45,end=time+duration+release;
  const dry=this.gain(1),p=this.pan(e.pan,this.musicTone);dry.connect(p);dry.connect(this.verb);
  const amp=this.gain(.0001,dry),filter=this.filter('lowpass',bowed?640:2200,.61,amp);
  const src=c.createOscillator();src.setPeriodicWave(bowed?this.bow:this.felt);src.frequency.setValueAtTime(f,time);
  const a=amp.gain,peak=e.level*(bowed?.126:.245);a.setValueAtTime(.0001,time);
  a.exponentialRampToValueAtTime(peak,time+Math.min(duration*.45,bowed?.29:.014));
  a.exponentialRampToValueAtTime(Math.max(.002,peak*(bowed?.75:.20)),time+duration);
  a.exponentialRampToValueAtTime(.0001,end);
  filter.frequency.setValueAtTime(bowed?490+f*.7:Math.min(5000,1100+f*4.7),time);
  filter.frequency.exponentialRampToValueAtTime(bowed?770:550+f*.72,Math.max(time+.05,end-.16));
  src.connect(filter);const sources=[src],nodes=[p,amp,filter];
  if(bowed){
   const twin=c.createOscillator(),blend=this.gain(.26,filter);twin.setPeriodicWave(this.bow);
   twin.frequency.value=f;twin.detune.value=3.3;src.detune.value=-1.8;twin.connect(blend);sources.push(twin);nodes.push(blend);
  }else{
   const overtone=c.createOscillator(),hit=this.gain(.14,amp);overtone.frequency.value=f*2.004;
   hit.gain.setValueAtTime(.15,time);hit.gain.exponentialRampToValueAtTime(.0002,time+.16);overtone.connect(hit);sources.push(overtone);nodes.push(hit);
  }
  for(const s of sources){s.start(time);s.stop(end+.025);}this.track(dry,sources,nodes);
 },
 noiseBurst(time,length,level,frequency,pan,type='bandpass',endHz=frequency,attack=.012){
  const c=this.ctx,dry=this.gain(1),p=this.pan(pan,this.waterTone);dry.connect(p);
  const amp=this.gain(.0001,dry),f=this.filter(type,frequency,.74,amp),src=c.createBufferSource();src.buffer=this.noise;src.loop=true;
  src.playbackRate.value=.72+this.random()*.64;src.connect(f);
  amp.gain.setValueAtTime(.0001,time);amp.gain.exponentialRampToValueAtTime(Math.max(.001,level),time+attack);
  amp.gain.exponentialRampToValueAtTime(.0001,time+length);
  f.frequency.setValueAtTime(frequency,time);f.frequency.exponentialRampToValueAtTime(endHz,time+length);
  src.start(time,this.random()*this.noise.duration);src.stop(time+length+.04);this.track(dry,[src],[p,amp,f]);
 },
 plip(time,intensity,pan){
  const c=this.ctx,dry=this.gain(1),p=this.pan(pan,this.waterTone);dry.connect(p);const a=this.gain(.0001,dry),s=c.createOscillator();
  const f=590+this.random()*1050;s.frequency.setValueAtTime(f,time);s.frequency.exponentialRampToValueAtTime(f*1.43,time+.024);
  a.gain.setValueAtTime(.0001,time);a.gain.exponentialRampToValueAtTime(.044*intensity,time+.003);a.gain.exponentialRampToValueAtTime(.0001,time+.073);
  s.connect(a);s.start(time);s.stop(time+.08);this.track(dry,[s],[p,a]);
  this.noiseBurst(time,.055+.045*this.random(),.13*intensity,1900+intensity*730,pan,'bandpass',990,.004);
 },
 gull(time,pan,scale){
  const c=this.ctx;
  const syllable=(t,len,base,level,shift)=>{
   const dry=this.gain(1),p=this.pan(clamp(pan+shift,-.93,.93),this.waterTone);dry.connect(p);
   const amp=this.gain(.0001,dry),peak=this.filter('bandpass',1510+125*scale,1.9,amp),throat=this.filter('lowpass',3450,.57,peak);
   const s=c.createOscillator(),lfo=c.createOscillator(),depth=this.gain(8.1);s.setPeriodicWave(this.bird);lfo.frequency.value=7.45;depth.connect(s.frequency);lfo.connect(depth);s.connect(throat);
   const f=s.frequency;f.setValueAtTime(base*.77,t);f.exponentialRampToValueAtTime(base*1.15,t+len*.18);
   f.exponentialRampToValueAtTime(base*1.04,t+len*.50);f.exponentialRampToValueAtTime(base*.69,t+len);
   peak.frequency.setValueAtTime(1560*scale,t);peak.frequency.exponentialRampToValueAtTime(1020*scale,t+len);
   amp.gain.setValueAtTime(.0001,t);amp.gain.exponentialRampToValueAtTime(level,t+.049);
   amp.gain.exponentialRampToValueAtTime(level*.61,t+len*.62);amp.gain.exponentialRampToValueAtTime(.0001,t+len);
   for(const n of [s,lfo]){n.start(t);n.stop(t+len+.023);}this.track(dry,[s,lfo],[p,amp,peak,throat,depth]);
  };
  const f=(670+this.random()*120)*scale;syllable(time,.64,f,.21,0);
  if(this.random()>.17)syllable(time+.74,.39,f*.93,.14,.13);
 },
 thunder(event,time,pan){
  const strength=event.force*(1.14-clamp(event.range/2500,0,.7)*.48);
  this.noiseBurst(time,.76,.95*strength,690,pan,'lowpass',125,.021);
  this.noiseBurst(time+.075,3.85,2.55*strength,208,pan*.74,'lowpass',52,.23);
  this.noiseBurst(time+.67,3.30,1.67*strength,153,pan*.49+.18,'lowpass',44,.36);
  this.noiseBurst(time+1.43,2.65,1.20*strength,119,-pan*.44,'lowpass',48,.31);
 },
 level(kind,value){
  if(kind==='music')this.musicLevel=value;else this.environmentLevel=value;
  if(this.ctx)(kind==='music'?this.musicBus:this.envBus).gain.setTargetAtTime(value,this.ctx.currentTime,.045);
 },
 spatial(x,z,eye,B){
  const dx=x-eye[0],dz=z-eye[2],d=Math.hypot(dx,dz);
  return clamp((dx*B.r[0]+dz*B.r[2])/Math.max(2,d),-.95,.95);
 },
 tick(eye,B){
  if(!this.ctx||!this.allowed()||this.ctx.state!=='running')return;
  const now=this.ctx.currentTime;if(now-this.lastTick<.040)return;this.lastTick=now;
  const approach=(p,v,t=.18)=>p.setTargetAtTime(Math.max(.00001,v),now,t);
  const gust=windNoise(frontTravel*.56+.4,7481),wind=clamp(air.wind/22,0,1.15),h=clamp(air.height/2.1,0,1.1);
  const lap=.5+.5*Math.tanh(raft.vy*1.8+Math.sin(seaTime*1.19+.9*Math.sin(seaTime*.59))*.79);
  const spray=clamp((sprayStats.slaps-this.lastSlap)/4,0,1),rain=air.rain;
  approach(this.wind.g,(.011+.25*wind**1.3)*(.78+.44*gust));approach(this.wind.f,190+1150*wind+120*gust);
  approach(this.rig.g,Math.max(0,wind-.18)*(.096+.092*gust));approach(this.rig.f,575+740*wind+190*gust);
  approach(this.swell.g,.15+.18*lap+.42*h*(.54+.57*lap));approach(this.swell.f,280+460*lap+420*h);
  approach(this.foam.g,.035+.128*lap+.30*h+.105*spray,.14);approach(this.foam.f,850+760*lap+760*h);
  approach(this.rain.g,.38*rain**.78);approach(this.roof.g,.46*rain/(1.+.13*Math.hypot(eye[0],eye[2])));
  approach(this.waterTone.frequency,below?620:15500,.15);approach(this.musicTone.frequency,below?1480:6800,.24);
  const clear=(1.-rain)*(1.-air.cloud)*Math.exp(-air.fog*31);
  if(film?.active&&!film.finished){
   while(this.callIndex<storyGulls.length&&storyGulls[this.callIndex].at<=film.time+.12){
    const call=storyGulls[this.callIndex++];
    if(clear>.5&&!below&&call.at>=film.time-.15){
     this.gull(now+.014+Math.max(0,call.at-film.time),this.spatial(call.x,call.z,eye,B),call.pitch);
     this.nextCall=seaTime+14;
    }
   }
  }else if(clear>.50&&!below){
   if(seaTime>=this.nextCall){const side=this.random()>.46?1:-1;this.gull(now+.03,this.spatial(side*23,-16,eye,B),.87+.20*this.random());this.nextCall=seaTime+8.4+7.1*this.random();}
  }else this.nextCall=seaTime+1.12;
  if(sprayStats.rainHits>this.lastRain&&seaTime>=this.nextTap){
   this.plip(now+.012,.55+.46*this.random(),this.spatial(waterSoundContact.rainX,waterSoundContact.rainZ,eye,B));this.nextTap=seaTime+.095+.25*this.random()/(.36+rain);
  }
  if(sprayStats.slaps>this.lastSlap&&seaTime>=this.nextSlap){
   const energy=clamp(waterSoundContact.force/1.8,.10,1.70),pan=this.spatial(waterSoundContact.x,waterSoundContact.z,eye,B);
   this.noiseBurst(now+.012,.46+energy*.27,.30+.47*energy,1350+energy*720,pan,'bandpass',420,.04);
   this.noiseBurst(now+.019,.29+.30*energy,.41+.53*energy,295,pan*.72,'lowpass',110,.026);
   this.nextSlap=seaTime+.24+this.random()*.19;
  }
  this.lastRain=sprayStats.rainHits;this.lastSlap=sprayStats.slaps;
  if(lightningEvent&&lightningEvent.id!==this.lastBolt){
   const e=lightningEvent,delay=e.range/343-(seaTime-e.time);this.lastBolt=e.id;
   if(delay>-.16)this.thunder(e,now+Math.max(.015,delay),this.spatial(Math.sin(e.az)*e.range,-Math.cos(e.az)*e.range,eye,B));
  }
  if(film?.active){
   const t=film.time;
   if(this.restoreSustains){
    for(const e of filmScore)if(e.voice==='bow'&&e.at<t-.012&&e.at+e.seconds>t+.19)this.tone(e,now+.018,e.at+e.seconds-t);
    this.restoreSustains=false;
   }
   while(this.scoreIndex<filmScore.length){
    const e=filmScore[this.scoreIndex];if(e.at>t+.18)break;this.scoreIndex++;
    if(e.at>=t-.14)this.tone(e,now+.014+Math.max(0,e.at-t));
   }
  }else if(seaTime>=this.nextFree){
   const progression=air.storm>.32?['Bm','Em','Fsm','Bs']:air.fog>.04?['Ds','Em','Bs','As']:['D','G6','Bm','As'];
   const beat=this.freeBeat++,chord=harmony[progression[Math.floor(beat/3)%4]],bass=beat%3===0;
   this.tone({pitch:bass?chord[0]+12:chord[beat%3===1?3:2]+(beat%4===1?12:0),seconds:bass?2.46:1.3,level:bass?.31:.40,voice:bass?'bow':'felt',pan:bass?-.23:.15},now+.025);
   this.nextFree=seaTime+(bass?1.33:1.04);
  }
 }
};

;
const weatherButton=document.getElementById('weatherButton'),weatherPanel=document.getElementById('weatherPanel');
const windControl=document.getElementById('windControl'),waveControl=document.getElementById('waveControl');
const weatherChoices=[...weatherPanel.querySelectorAll('[data-weather]')];
function openWeather(open,returnFocus=false){
 if(open&&typeof closeMix==='function')closeMix();weatherPanel.hidden=!open;weatherButton.setAttribute('aria-expanded',String(open));
 if(returnFocus)weatherButton.focus({preventScroll:true});
}
function climateControls(){
 const {wind,height}=climateTarget;
 windControl.value=wind;waveControl.value=height;
 document.getElementById('windValue').textContent=wind.toFixed(1)+' m/s';
 document.getElementById('waveValue').textContent=height.toFixed(2)+' m';
 windControl.setAttribute('aria-valuetext',wind.toFixed(1)+' 米每秒');waveControl.setAttribute('aria-valuetext',height.toFixed(2)+' 米');
 for(const k of [windControl,waveControl])k.style.setProperty('--fill',(100*k.value/k.max).toFixed(1)+'%');
 for(const b of weatherChoices)b.setAttribute('aria-pressed',String(b.dataset.weather===climateName));
 const preset=climates[climateName];
 const label=weatherButton.querySelector('[data-climate-name]');
 if(label)label.textContent=preset.name;
 document.getElementById('weatherReset').disabled=Math.abs(preset.wind-wind)<.001&&Math.abs(preset.height-height)<.001;
 weatherButton.title='天气与海况 · '+preset.name;
}
weatherButton.addEventListener('click',()=>openWeather(weatherPanel.hidden));
document.getElementById('weatherClose').addEventListener('click',()=>openWeather(false,true));
document.addEventListener('pointerdown',e=>{if(!weatherPanel.hidden&&!weatherPanel.contains(e.target)&&!weatherButton.contains(e.target))openWeather(false)});
weatherChoices.forEach(b=>b.addEventListener('click',()=>{setClimate(b.dataset.weather);climateControls()}));
windControl.addEventListener('input',()=>{climateTarget.wind=Number(windControl.value);climateControls()});
waveControl.addEventListener('input',()=>{climateTarget.height=Number(waveControl.value);climateControls()});
document.getElementById('weatherReset').addEventListener('click',()=>{setClimate(climateName);climateControls()});
climateControls();
const motionToggle=document.getElementById('motionToggle');
function syncMotion(){motionToggle.textContent=motionPlaying?'暂停动态':'播放动态';motionToggle.setAttribute('aria-pressed',String(motionPlaying));}
motionToggle.addEventListener('click',()=>{motionPlaying=!motionPlaying;syncMotion();sceneSound.transportChanged()});syncMotion();

const viewButtons=[...document.querySelectorAll('[data-view]')];
const presets={front:[0,0,CAM_Z,CAM_Y],right:[PI/2,.115,11.60,1.80],back:[PI,.075,11.03,1.78],left:[-PI/2,.12,11.60,1.65],top:[0,1.548,11.32,.64],keel:[.07,-1.41,11.55,.57],waterline:[.54,.29,5.95,.20,1.03,1.99]};
function mark(key){
 activeView=key;viewButtons.forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.view===key)));
}
function setView(key){
 const [y,p,d,t,focusX=0,focusZ=0]=presets[key],shortest=Math.atan2(Math.sin(y-state.yaw),Math.cos(y-state.yaw));below=key==='keel';
 dest={yaw:state.yaw+shortest,pitch:p,dist:d,target:t,focusX,focusZ};mark(key);
}
viewButtons.forEach(b=>b.addEventListener('click',()=>setView(b.dataset.view)));
function zoom(factor){
 dest.dist=clamp(dest.dist*factor,4.8,19.0);
 if(!below)dest.pitch=Math.max(dest.pitch,Math.asin((.29-dest.target)/dest.dist));
}
document.getElementById('zoomIn').addEventListener('click',()=>zoom(.86));
document.getElementById('zoomOut').addEventListener('click',()=>zoom(1/.86));
document.getElementById('reset').addEventListener('click',()=>setView('front'));
const full=document.getElementById('fullscreen');
let noteTimer;
function fullNotice(message){
 let note=document.getElementById('fullnote');
 if(!note){note=document.createElement('div');note.id='fullnote';note.setAttribute('role','status');document.body.appendChild(note)}
 note.textContent=message;note.hidden=false;clearTimeout(noteTimer);noteTimer=setTimeout(()=>{note.hidden=true},3600)
}
async function toggleFull(){try{
 const root=document.documentElement;
 if(document.fullscreenElement||document.webkitFullscreenElement){if(document.exitFullscreen)await document.exitFullscreen();else document.webkitExitFullscreen()}
 else if(root.requestFullscreen)await root.requestFullscreen();else if(root.webkitRequestFullscreen)root.webkitRequestFullscreen();else fullNotice('请使用浏览器“显示”菜单中的全屏选项。')
 }catch{fullNotice('浏览器未允许网页全屏，可使用“显示”菜单中的全屏选项。')}}
full.addEventListener('click',toggleFull);
function fullState(){let on=Boolean(document.fullscreenElement||document.webkitFullscreenElement);full.setAttribute('aria-pressed',String(on));full.setAttribute('aria-label',on?'退出全屏':'全屏');full.title=on?'退出全屏 (F)':'全屏 (F)'}
document.addEventListener('fullscreenchange',fullState);document.addEventListener('webkitfullscreenchange',fullState);
canvas.addEventListener('wheel',e=>{e.preventDefault();if(!running||film?.active)return;zoom(Math.exp(clamp(e.deltaY*(e.deltaMode===1?13:1),-280,280)*.0018))},{passive:false});
const orbitPointers=new Map();
function pinchSpan(){
 const [a,b]=orbitPointers.values();
 return Math.hypot(a.x-b.x,a.y-b.y);
}
function orbit(dx,dy){
 dest.yaw-=dx*.006;const min=below?-1.55:Math.asin((.29-dest.target)/dest.dist);
 dest.pitch=clamp(dest.pitch+dy*.005,min,1.552);mark(null);
}
canvas.addEventListener('pointerdown',e=>{
 if(!running||film?.active||e.button!==0||orbitPointers.size>=2)return;
 canvas.focus({preventScroll:true});canvas.setPointerCapture(e.pointerId);
 orbitPointers.set(e.pointerId,{x:e.clientX,y:e.clientY});canvas.classList.add('dragging');
});
canvas.addEventListener('pointermove',e=>{
 const old=orbitPointers.get(e.pointerId);
 if(!old||film?.active)return;
 const pair=orbitPointers.size===2,before=pair?pinchSpan():0;
 orbitPointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
 if(pair){const after=pinchSpan();if(before>2&&after>2)zoom(before/after)}
 else orbit(e.clientX-old.x,e.clientY-old.y);
});
function release(e){
 orbitPointers.delete(e.pointerId);
 if(!orbitPointers.size)canvas.classList.remove('dragging');
}
for(const n of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(n,release);
canvas.addEventListener('dblclick',()=>{if(running&&!film?.active)setView('front');});
function explorerKey(e){
 if(!running)return;
 if(e.ctrlKey||e.metaKey||e.altKey)return;
 const key=e.key.toLowerCase();
 if(key==='escape'&&!weatherPanel.hidden){e.preventDefault();openWeather(false,true);return}
 if(e.target instanceof HTMLInputElement&&['home','end','pageup','pagedown','arrowleft','arrowright','arrowup','arrowdown'].includes(key))return;
 if(/^[1-7]$/.test(key)){setView(Object.keys(presets)[Number(key)-1]);return}
 if(key==='f'&&!full.hidden)toggleFull();else if(key==='='||key==='+')zoom(.86);else if(key==='-')zoom(1/.86);
 else if(key==='home'||key==='0'){e.preventDefault();setView('front')}

 else if(['arrowleft','arrowright','arrowup','arrowdown'].includes(key)){e.preventDefault();orbit(key==='arrowleft'?-16:key==='arrowright'?16:0,key==='arrowup'?13:key==='arrowdown'?-13:0)}
}

;
if (matchMedia('(pointer: coarse)').matches) maxDPR = Math.min(maxDPR, 1.15);
full.hidden = !(document.fullscreenEnabled || document.webkitFullscreenEnabled);

const soundPower = document.getElementById('soundPower');
function syncSoundUI() {
  const label = sceneSound.enabled ? '关闭声音' : '开启声音';
  soundPower.setAttribute('aria-pressed', String(sceneSound.enabled));
  soundPower.setAttribute('aria-label', label);
  soundPower.title = label;
  if (sceneSound.fault) fullNotice('浏览器未能启动声音，请检查声音权限。');
}
soundPower.addEventListener('click', () => sceneSound.turn(!sceneSound.enabled, true));
document.addEventListener('visibilitychange', () => sceneSound.transportChanged());
window.addEventListener('pagehide', () => sceneSound.ctx?.suspend().catch(() => {}));
window.addEventListener('pageshow', event => {
  if (event.persisted) sceneSound.transportChanged();
});
document.addEventListener('keydown', explorerKey);
const gestureHint = document.getElementById('gestureHint');
function dismissHint() { gestureHint.hidden = true; }
for (const name of ['pointerdown', 'wheel', 'keydown']) {
  document.getElementById('viewer').addEventListener(name, dismissHint, {once:true, passive:true});
}
init(cottageLoader);
