// WebGL2 pipeline: psychedelic sky + blood lake underneath the 2D scene, then feedback, bloom and impact frames.
const VS = `#version 300 es
in vec2 p; out vec2 uv; void main(){ uv=p*.5+.5; gl_Position=vec4(p,0.,1.); }`;

const COMP = `#version 300 es
precision highp float; in vec2 uv; out vec4 o;
uniform sampler2D scene, prev;
uniform float time, trip, gore, horizon, camx, zoom, kal, cine, blink;
uniform vec2 look; uniform vec4 wave[4];
const float A=16./9.;
float h(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
float n(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }
float fbm(vec2 p){ float s=0.,a=.5; for(int i=0;i<4;i++){ s+=a*n(p); p=mat2(1.6,1.2,-1.2,1.6)*p; a*=.5; } return s; }
vec3 pal(float t){ return .5+.5*cos(6.2831*(t+vec3(0.,.33,.62))); }
mat2 rot(float a){ float c=cos(a),s=sin(a); return mat2(c,-s,s,c); }
vec3 sky(vec2 q){ // q: centred on the eye, y up
  float t=time*.35, r=length(q), a=atan(q.y,q.x);
  vec2 w=vec2(fbm(q*2.3+t*.35),fbm(q*2.3+vec2(5.2,1.3)-t*.3));
  float f=fbm(q*2.6+w*2.4+vec2(0.,-t*.25));
  float tun=sin(log(r+.03)*9.-time*1.6+w.x*7.+sin(a*3.+t)*1.4);
  vec3 c=mix(vec3(.055,.01,.13),pal(f*1.15+t*.12+r*.35)*vec3(.62,.3,.72),smoothstep(.22,.85,f));
  c+=pal(w.y+t*.1+.5)*smoothstep(.35,1.,tun)*(.1+.2*trip)*smoothstep(.12,.6,r);
  float ray=smoothstep(.3,.95,sin(a*18.+w.x*5.-t*1.2)); c+=vec3(.55,.03,.2)*ray*.2*smoothstep(1.5,.2,r);
  c=mix(c,vec3(dot(c,vec3(.45)))*vec3(1.7,.12,.24)+c*.35,gore*.65);
  // the eye
  vec2 e=q/.27; float lid=mix(1.,.04,blink), sh=abs(e.y)-lid*(1.-pow(abs(e.x)/1.55,2.))*.98;
  float in_=smoothstep(.03,-.03,sh)*step(abs(e.x),1.55);
  vec2 ip=e-look*vec2(.42,.2); float ir=length(ip), ia=atan(ip.y,ip.x);
  float vein=smoothstep(.55,.62,n(vec2(ia*6.,ir*2.6)+fbm(e*3.)*2.));
  vec3 ec=mix(vec3(1.,.86,.8),vec3(.8,.04,.13),clamp(vein*.75+pow(abs(e.x)/1.5,3.)+gore*.25,0.,1.));
  float fib=n(vec2(ia*14.,ir*3.-time*.9))*.6+n(vec2(ia*34.,ir*7.))*.4;
  vec3 irc=mix(vec3(1.,.13,.05),pal(ir*1.3-time*.22+fib*.35),.35+.55*trip)*(.35+fib*1.15);
  ec=mix(ec,irc,smoothstep(.72,.68,ir)); ec*=1.-.75*smoothstep(.07,0.,abs(ir-.7));
  float pup=length(ip*vec2(3.1+1.8*sin(time*.7),1.)); ec=mix(ec,vec3(.02,0.,.03),smoothstep(.56,.48,pup));
  ec+=smoothstep(.13,.07,length(ip-vec2(-.24,.27)))*.9; ec*=smoothstep(0.,-.5,sh)*.5+.5;
  c=mix(c,ec*.92,in_); c*=1.-.9*smoothstep(.09,0.,abs(sh))*step(abs(e.x),1.62);
  c+=vec3(1.,.12,.3)*.09/(abs(sh)+.16)*(1.-in_);
  return c;
}
vec3 bg(vec2 u){
  vec2 q=(u-vec2(.5,0.))*vec2(A,1.); float hz=horizon; vec2 eye=vec2(-camx*.00012,hz+.34);
  if(u.y>=hz) return sky((q-eye)/mix(1.,zoom,.35));
  float d=(hz-u.y); float ds=d/(hz+.001);
  float rip=sin((d*150.)/(0.25+ds*1.5)+time*2.4+n(vec2(q.x*7./(.3+ds),time*.6))*7.)*.006*(.4+ds*2.);
  vec2 m=vec2(q.x+rip*2.2+(n(vec2(q.x*9.,d*60.-time))-.5)*.02,hz+d*1.75+rip*3.);
  vec3 c=sky((m-eye)/mix(1.,zoom,.35))*mix(vec3(.62,.22,.32),vec3(.55,.05,.12),.35+gore*.6);
  c+=vec3(1.,.25,.38)*smoothstep(.0045,.0065,rip)*.16;
  c=mix(vec3(.9,.2,.42),c,smoothstep(0.,.016,d)*.72+.28);
  return c*mix(1.,.5,ds);
}
vec3 hue(vec3 c,float a){ const vec3 k=vec3(.57735); float s=sin(a),q=cos(a); return c*q+cross(k,c)*s+k*dot(k,c)*(1.-q); }
void main(){
  vec2 u=uv, c=(uv-.5)*vec2(A,1.);
  for(int i=0;i<4;i++){ vec4 w=wave[i]; if(w.w<=0.) continue; vec2 d=(uv-w.xy)*vec2(A,1.); float r=length(d), R=w.z*1.5; u-=d/(r+.001)/vec2(A,1.)*smoothstep(.13,0.,abs(r-R))*w.w*(1.-w.z)*.055; }
  float tw=trip*trip; u+=vec2(sin(uv.y*13.+time*2.6),cos(uv.x*11.+time*2.1))*.0065*tw;
  vec2 k=c; float a=atan(k.y,k.x)+time*.25, r=length(k), sg=6.2831/8.; a=abs(mod(a,sg)-sg*.5); vec2 ku=vec2(cos(a),sin(a))*r*.9/vec2(A,1.)+.5;
  vec3 b=bg(u); if(kal>.01) b=mix(b,hue(bg(fract(ku+vec2(0.,.12))),time*1.4)*1.15,kal);
  b=mix(b,b*vec3(.2,.12,.26),cine);
  vec4 s=texture(scene,u);
  vec3 col=b*(1.-s.a)+s.rgb;
  float fa=.05*trip; vec2 pu=(rot(.006*trip*sin(time*.7))*(uv-.5))*(1.-.018*trip)+.5;
  vec3 pv=hue(texture(prev,pu).rgb,.22*trip);
  col=mix(col,max(col,pv*.975),clamp(trip*1.05-.12,0.,.88)*(1.-s.a*.97)); col=mix(col,pv,fa*(1.-s.a));
  o=vec4(col,1.);
}`;

const FINAL = `#version 300 es
precision highp float; in vec2 uv; out vec4 o; uniform sampler2D t; uniform float time, ca, impact, flash, trip, dark, lines; uniform vec2 focus; uniform vec3 fcol;
float h(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453); }
void main(){
  vec2 d=uv-.5; float r2=dot(d,d); vec2 s=d*(ca*.03+trip*.006)*(0.3+r2*3.);
  vec3 c=vec3(texture(t,uv+s).r,texture(t,uv).g,texture(t,uv-s).b);
  vec3 bl=textureLod(t,uv,2.5).rgb*.4+textureLod(t,uv,4.).rgb*.35+textureLod(t,uv,5.5).rgb*.25;
  c+=max(bl-.36,0.)*1.05; 
  vec2 px=gl_FragCoord.xy; float l=dot(c,vec3(.3,.55,.15));
  mat2 m=mat2(.7071,-.7071,.7071,.7071); vec2 g=fract(m*px/7.)-.5; float dot_=smoothstep(.02,-.08,length(g)-.46*sqrt(clamp(.42-l,0.,1.)));
  c*=1.-.2*dot_;
  vec2 fd=(uv-focus)*vec2(16./9.,1.); float fa=atan(fd.y,fd.x), fr=length(fd); float ln=step(.62,h(vec2(floor(fa*46.),floor(time*18.))))*smoothstep(.28,.75,fr+.12*h(vec2(floor(fa*46.),3.)));
  c=mix(c,vec3(1.,.95,.98),ln*lines*.75);
  if(impact>.5){ float q=smoothstep(.26,.34,l+ln*.8); if(impact<1.5) c=mix(vec3(.02,0.,.03),vec3(1.),q); else if(impact<2.5) c=mix(vec3(1.,.02,.12),vec3(.03,0.,.02),q); else c=mix(vec3(.02,0.,.04),vec3(1.,.05,.16),q); }
  c=mix(c,fcol,flash);
  c=clamp(1.-exp(-c*1.55)*1.02,0.,1.)*1.06; c=clamp(c,0.,1.); c=mix(c,c*c*(3.-2.*c),.8); c*=1.-r2*(1.05+dark*1.6); c+=(h(px+time)-.5)*.045;
  o=vec4(c,1.);
}`;

export interface PostState {
  time: number;
  trip: number;
  gore: number;
  horizon: number;
  camx: number;
  zoom: number;
  kal: number;
  cine: number;
  blink: number;
  look: [number, number];
  ca: number;
  impact: number;
  flash: number;
  fcol: [number, number, number];
  lines: number;
  focus: [number, number];
  dark: number;
  waves: [number, number, number, number][];
}

export class Post {
  gl: WebGL2RenderingContext;
  private comp: WebGLProgram;
  private fin: WebGLProgram;
  private tex: WebGLTexture;
  private fb: { f: WebGLFramebuffer; t: WebGLTexture }[] = [];
  private w = 0;
  private h = 0;
  private i = 0;
  private loc = new Map<WebGLProgram, Map<string, WebGLUniformLocation | null>>();
  canvas: HTMLCanvasElement;
  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    const gl = canvas.getContext('webgl2', {
      alpha: false,
      antialias: false,
      powerPreference: 'high-performance',
      preserveDrawingBuffer: true,
    });
    if (!gl) throw new Error('This game needs WebGL2, which this browser does not provide.');
    this.gl = gl;
    this.comp = this.prog(COMP);
    this.fin = this.prog(FINAL);
    const b = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, b);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    this.tex = this.mk();
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
  }
  private mk() {
    const gl = this.gl,
      t = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D, t);
    for (const [k, v] of [
      [gl.TEXTURE_MIN_FILTER, gl.LINEAR],
      [gl.TEXTURE_MAG_FILTER, gl.LINEAR],
      [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE],
      [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE],
    ])
      gl.texParameteri(gl.TEXTURE_2D, k, v);
    return t;
  }
  private prog(fs: string) {
    const gl = this.gl,
      p = gl.createProgram()!;
    for (const [k, s] of [
      [gl.VERTEX_SHADER, VS],
      [gl.FRAGMENT_SHADER, fs],
    ] as const) {
      const o = gl.createShader(k)!;
      gl.shaderSource(o, s);
      gl.compileShader(o);
      if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(o) ?? 'shader');
      gl.attachShader(p, o);
    }
    gl.bindAttribLocation(p, 0, 'p');
    gl.linkProgram(p);
    this.loc.set(p, new Map());
    return p;
  }
  private u(p: WebGLProgram, k: string) {
    const m = this.loc.get(p)!;
    if (!m.has(k)) m.set(k, this.gl.getUniformLocation(p, k));
    return m.get(k)!;
  }
  resize(w: number, h: number) {
    if (w === this.w && h === this.h) return;
    this.w = this.canvas.width = w;
    this.h = this.canvas.height = h;
    const gl = this.gl;
    for (const f of this.fb) {
      gl.deleteFramebuffer(f.f);
      gl.deleteTexture(f.t);
    }
    this.fb = [0, 1].map(() => {
      const t = this.mk();
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      gl.generateMipmap(gl.TEXTURE_2D);
      const f = gl.createFramebuffer()!;
      gl.bindFramebuffer(gl.FRAMEBUFFER, f);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
      return { f, t };
    });
  }
  render(src: HTMLCanvasElement, s: PostState) {
    const gl = this.gl,
      C = this.comp,
      F = this.fin,
      cur = this.fb[this.i],
      prev = this.fb[1 - this.i];
    this.i = 1 - this.i;
    gl.viewport(0, 0, this.w, this.h);
    gl.useProgram(C);
    gl.bindFramebuffer(gl.FRAMEBUFFER, cur.f);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, prev.t);
    gl.uniform1i(this.u(C, 'scene'), 0);
    gl.uniform1i(this.u(C, 'prev'), 1);
    for (const k of ['time', 'trip', 'gore', 'horizon', 'camx', 'zoom', 'kal', 'cine', 'blink'] as const)
      gl.uniform1f(this.u(C, k), s[k]);
    gl.uniform2f(this.u(C, 'look'), ...s.look);
    const w = new Float32Array(16);
    s.waves.slice(-4).forEach((v, i) => w.set(v, i * 4));
    gl.uniform4fv(this.u(C, 'wave'), w);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.useProgram(F);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, cur.t);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.uniform1i(this.u(F, 't'), 0);
    for (const k of ['time', 'ca', 'impact', 'flash', 'trip', 'dark', 'lines'] as const)
      gl.uniform1f(this.u(F, k), s[k]);
    gl.uniform2f(this.u(F, 'focus'), ...s.focus);
    gl.uniform3f(this.u(F, 'fcol'), ...s.fcol);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
}
