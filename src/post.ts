// WebGL2 pipeline: the stage's sky and floor underneath the 2D scene, then feedback, bloom and impact frames.
const VS = `#version 300 es
in vec2 p; out vec2 uv; void main(){ uv=p*.5+.5; gl_Position=vec4(p,0.,1.); }`;

/** Each stage's GLSL goes in at `@@BACKDROP` and defines `vec3 bg(vec2 uv)`. It can use everything above it. */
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
@@BACKDROP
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
  private comp!: WebGLProgram;
  private skies = new Map<string, WebGLProgram>();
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
  /** Switch to a stage's sky and floor. Each one is compiled the first time it is used. */
  setSky(glsl: string) {
    let p = this.skies.get(glsl);
    if (!p) this.skies.set(glsl, (p = this.prog(COMP.replace('@@BACKDROP', () => glsl))));
    this.comp = p;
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
