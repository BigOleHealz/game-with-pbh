// The picture's last steps: the sky as a texture for the 3D scene, then feedback trails, bloom and impact frames.
import {
  BufferAttribute,
  BufferGeometry,
  Camera,
  GLSL3,
  LinearFilter,
  LinearMipmapLinearFilter,
  Matrix4,
  Mesh,
  RawShaderMaterial,
  Scene,
  Vector2,
  Vector3,
  Vector4,
  WebGLRenderTarget,
  type IUniform,
  type PerspectiveCamera,
  type Texture,
  type WebGLRenderer,
} from 'three';
import type { Backdrop } from './backdrops.ts';
import { HELP, TRIPS, type TripId } from './trips.ts';
import { Film, THROUGH, type Curtain, type Lens } from './film.ts';
import type { Swift } from './world/swift.ts';

const VS = `in vec3 position; out vec2 uv; void main(){ uv=position.xy*.5+.5; gl_Position=vec4(position.xy,0.,1.); }`;

/** How far the floor goes that an ultimate turns into something else. */
export const FLOOR = { back: -430, front: 760 };

const TOOLS = `
precision highp float; in vec2 uv; out vec4 o;
uniform float time, trip, gore, blink, up, shock, glare; uniform vec2 look; uniform mat4 ray;
float h(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
float n(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }
float fbm(vec2 p){ float s=0.,a=.5; for(int i=0;i<4;i++){ s+=a*n(p); p=mat2(1.6,1.2,-1.2,1.6)*p; a*=.5; } return s; }
vec3 pal(float t){ return .5+.5*cos(6.2831*(t+vec3(0.,.33,.62))); }
mat2 rot(float a){ float c=cos(a),s=sin(a); return mat2(c,-s,s,c); }
`;
/** Each stage's GLSL goes in at `@@SKY` and defines `vec3 sky(vec2 q)`. It can use everything above it. */
const SKY = `${TOOLS}
@@SKY
void main(){
  vec4 d=ray*vec4(uv*2.-1.,1.,1.); vec3 v=d.xyz/d.w;
  vec3 c=clamp(sky(v.xy/max(-v.z,.001)*1.539-vec2(0.,up)),0.,1.);
  o=vec4(mix(c,vec3(dot(c,vec3(.3,.55,.15))),.2)*.8,1.); // calmer than the fighters, like the scenery. See CALM in world/stuff.ts
}`;

/** The sky of a world that an ultimate opens, laid over the arena's as that melts. */
const DREAM = `${TOOLS} uniform float gone; ${HELP}
@@SKY
void main(){
  vec4 d=ray*vec4(uv*2.-1.,1.,1.); vec3 v=d.xyz/d.w; vec2 q=v.xy/max(-v.z,.001)*1.539;
  o=vec4(clamp(sky(q)*.85,0.,1.),smoothstep(0.,.16,gone*1.4-n(q*5.+3.)*.5-min(1.,length(q)*.45)*.7));
}`;
/** What the floor turns into, seen from above: all of the arena across, and FLOOR from the back to the front. */
const GROUND = `${TOOLS} uniform float reach; ${HELP}
@@SKY
void main(){ o=ground(vec2((uv.x*2.-1.)*reach,mix(${FLOOR.back}.,${FLOOR.front}.,uv.y))); }`;

/** The scene arrives in linear light. Its alpha is 1 on fighters, less on scenery and 0 on the sky. */
const COMP = `
precision highp float; in vec2 uv; out vec4 o;
uniform sampler2D scene, prev, sky; uniform highp sampler2D speed, reach;
uniform float time, trip, kal, cine, wash, blur, melt, gone; uniform vec3 dye; uniform vec2 lime; uniform vec4 wave[4];
const float A=16./9.;
vec3 srgb(vec3 c){ return pow(max(c,0.),vec3(1./2.2)); }
mat2 rot(float a){ float c=cos(a),s=sin(a); return mat2(c,-s,s,c); }
vec3 hue(vec3 c,float a){ const vec3 k=vec3(.57735); float s=sin(a),q=cos(a); return c*q+cross(k,c)*s+k*dot(k,c)*(1.-q); }
/** The scene, with a streak behind whoever moves too fast to see. See world/swift.ts. */
vec4 shot(vec2 u){
  vec4 now=texture(scene,u); if(blur<.5) return now;
  const vec2 S=vec2(A,1.); vec2 v=texture(reach,u).xy; float far=length(v*S); if(far<.004) return now;
  vec4 me=texture(speed,u); float solid=step(.9,now.a)*step(.5,me.a), face=solid*step(me.a,.8), own=solid*smoothstep(0.,far*.5,length(me.xy*S));
  float j=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))), n=0., all=0.; vec4 sum=vec4(0.);
  for(int i=0;i<14;i++){
    float t=(float(i)+j)/14., w=1.-.6*t; all+=w;
    vec2 q=u+v*t; vec4 m=texture(speed,q); if(m.a<.5||length(m.xy*S)<t*far*.85||dot(m.xy*S,v*S)<0.) continue;
    if(solid>.5&&me.z<m.z-18.) continue; // someone stands in front of it
    vec4 c=texture(scene,q); if(c.a<.9) continue;
    sum+=c*w; n+=w;
  }
  return n>0.?mix(now,sum/n,min(.92,n/all*mix(1.5,.9,own)*(1.-.65*face))):now;
}
void main(){
  vec2 u=uv, c=(uv-.5)*vec2(A,1.);
  for(int i=0;i<4;i++){ vec4 w=wave[i]; if(w.w<=0.) continue; vec2 d=(uv-w.xy)*vec2(A,1.); float r=length(d), R=w.z*1.5; u-=d/(r+.001)/vec2(A,1.)*smoothstep(.13,0.,abs(r-R))*w.w*(1.-w.z)*.055; }
  float tw=trip*trip; u+=vec2(sin(uv.y*13.+time*2.6),cos(uv.x*11.+time*2.1))*.0065*tw;
  vec4 s=shot(u); vec3 col=srgb(s.rgb);
  float far=1.-s.a;
  if(kal>.01){
    float a=atan(c.y,c.x)+time*.25, r=length(c), sg=6.2831/8.; a=abs(mod(a,sg)-sg*.5); vec2 ku=vec2(cos(a),sin(a))*r*.9/vec2(A,1.)+.5;
    col=mix(col,hue(srgb(texture(sky,fract(ku+vec2(0.,.12))).rgb),time*1.4)*1.15,kal*min(1.,far*1.2));
  }
  col=mix(col,col*vec3(.24,.16,.32),cine*(1.-.7*gone)*min(1.,far*3.4));
  // a haze in the colour of the player on each side, behind whoever they have picked
  if(lime.x+lime.y>.01){ bool l=uv.x<.5; vec2 q=(uv-vec2(l?.16:.84,.56))*vec2(A,1.)*vec2(1.25,1.); col+=(l?vec3(1.,.86,.2)*lime.x:vec3(.16,.86,1.)*lime.y)*exp(-dot(q,q)*8.)*.36*min(1.,far*3.4); }
  if(wash>.01){ float red=smoothstep(.08,.26,col.r-max(col.g,col.b)); col=mix(col,dye*(dot(col,vec3(.4,.45,.15))*1.15+.015),wash*(1.-gone)*min(1.,far*3.4)*(1.-red*.8)); }
  float fa=.05*trip; vec2 pu=(rot(.006*trip*sin(time*.7))*(uv-.5))*(1.-.018*trip)+.5;
  vec3 pv=hue(texture(prev,pu).rgb,.22*trip);
  col=mix(col,max(col,pv*.975),clamp(trip*1.05-.12,0.,.88)*(1.-s.a*.97)); col=mix(col,pv,fa*far);
  // the picture before this one runs off, some of it quicker than the rest
  if(melt>.01){ float x=uv.x*9., run=.5+.25*sin(x*1.7+2.)+.25*sin(x*4.3+x*x*.21); col=mix(col,texture(prev,uv+vec2(0.,.008+.05*run*run)).rgb,min(.94,melt*(.9+.45*run))); }
  o=vec4(col,s.a); // the last step looks for REAL
}`;

/** The alpha that marks a fighter with real surfaces, who gets a softer contrast. See surface.ts. Only fighters who are
 *  drawings, at 1, get print dots. */
export const REAL = 0.98;

const FINAL = `precision highp float; const float REAL=${REAL.toFixed(2)}; in vec2 uv; out vec4 o; uniform sampler2D t, film; uniform float filmed, time, ca, impact, flash, trip, dark, lines; uniform vec2 focus; uniform vec3 fcol;
float h(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453); }
void main(){
  ${THROUGH.bend}
  vec2 d=uv-.5; float r2=dot(d,d); vec2 s=d*(ca*.03+trip*.006)*(0.3+r2*3.);
  vec3 c=vec3(texture(t,u+s).r,texture(t,u).g,texture(t,u-s).b);
  vec3 bl=textureLod(t,u,2.5).rgb*.4+textureLod(t,u,4.).rgb*.35+textureLod(t,u,5.5).rgb*.25;
  c+=max(bl-.36,0.)*1.05; 
  vec2 px=gl_FragCoord.xy; float l=dot(c,vec3(.3,.55,.15));
  mat2 m=mat2(.7071,-.7071,.7071,.7071); vec2 g=fract(m*px/7.)-.5; float dot_=smoothstep(.02,-.08,length(g)-.46*sqrt(clamp(.42-l,0.,1.)));
  float al=texture(t,u).a, who=1.-smoothstep(.004,.012,abs(al-REAL)), drawn=smoothstep(.985,.998,al); c*=1.-.2*dot_*drawn; who=max(who,(1.-drawn)*.8);
  vec2 fd=(uv-focus)*vec2(16./9.,1.); float fa=atan(fd.y,fd.x), fr=length(fd); float ln=step(.62,h(vec2(floor(fa*46.),floor(time*18.))))*smoothstep(.28,.75,fr+.12*h(vec2(floor(fa*46.),3.)));
  c=mix(c,vec3(1.,.95,.98),ln*lines*.75);
  if(impact>.5){ float q=smoothstep(.26,.34,l+ln*.8); if(impact<1.5) c=mix(vec3(.02,0.,.03),vec3(1.),q); else if(impact<2.5) c=mix(vec3(1.,.02,.12),vec3(.03,0.,.02),q); else c=mix(vec3(.02,0.,.04),vec3(1.,.05,.16),q); }
  c=mix(c,fcol,flash);
  c=clamp(1.-exp(-c*1.55)*1.02,0.,1.)*1.06; c=clamp(c,0.,1.); c=mix(c,c*c*(3.-2.*c),mix(.8,.45,who)); c*=1.-r2*(1.05+dark*1.6); c+=(h(px+time)-.5)*.045;
  ${THROUGH.shine}
  o=vec4(c,1.);
}`;

export interface PostState {
  time: number;
  trip: number;
  gore: number;
  /** How much blood has been spilled this match, 0 to 1. Stages may show it. */
  spill: number;
  /** Something violent has just happened, and a hazard from the sky is aiming (up to 0.5) or striking (1). */
  shock: number;
  glare: number;
  kal: number;
  cine: number;
  /** Fighters are up to be looked at, and lit for it, from 0 to 1. */
  show: number;
  /** How much of the light behind whoever stands on the left and on the right is on. */
  lime: [number, number];
  /** The colour an ultimate turns the world, and how much. Blood stays red. */
  dye: [number, number, number];
  wash: number;
  /** The world that an ultimate has opened, and how much of the arena has gone, 0 to 1. See trips.ts for the rest. */
  world: TripId | null;
  gone: number;
  since: number;
  beat: number;
  turn: number;
  calm: number;
  blink: number;
  look: [number, number];
  ca: number;
  impact: number;
  flash: number;
  fcol: [number, number, number];
  lines: number;
  focus: [number, number];
  dark: number;
  /** How much is left of the picture before a cut to another place, from 1 to 0. */
  melt: number;
  waves: [number, number, number, number][];
  /** What has hit the glass, and what runs down it between two rounds. */
  lens: readonly Lens[];
  curtain: Curtain | null;
}

/** How much wider than the screen the sky picture is, for what the floor mirrors. */
const WIDE = 1.2;

export class Post {
  private gl: WebGLRenderer;
  private skies = new Map<string, RawShaderMaterial>();
  private sky!: RawShaderMaterial;
  private up = 0;
  private comp: RawShaderMaterial;
  private fin: RawShaderMaterial;
  private fb: WebGLRenderTarget[] = [];
  readonly skyPic: WebGLRenderTarget;
  readonly groundPic: WebGLRenderTarget;
  private worlds = new Map<TripId, { sky: RawShaderMaterial; ground: RawShaderMaterial }>();
  /** Turns a world position into a place in the sky picture. */
  readonly skyAt = new Matrix4();
  private i = 0;
  private film = new Film();
  private quad: Mesh;
  private scene = new Scene();
  private cam = new Camera();
  private m = new Matrix4();

  constructor(gl: WebGLRenderer) {
    this.gl = gl;
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
    this.quad = new Mesh(g);
    this.quad.frustumCulled = false;
    this.scene.add(this.quad);
    this.skyPic = new WebGLRenderTarget(1, 1, { depthBuffer: false, colorSpace: 'srgb' });
    this.groundPic = new WebGLRenderTarget(1024, 512, {
      depthBuffer: false,
      colorSpace: 'srgb',
      generateMipmaps: true,
      minFilter: LinearMipmapLinearFilter,
      anisotropy: 8,
    });
    this.fb = [0, 1, 2].map(
      () =>
        new WebGLRenderTarget(1, 1, {
          depthBuffer: false,
          generateMipmaps: true,
          minFilter: LinearMipmapLinearFilter,
          magFilter: LinearFilter,
        }),
    );
    this.comp = this.make(COMP, {
      scene: null,
      prev: null,
      sky: this.skyPic.texture,
      speed: null,
      reach: null,
      wave: [0, 1, 2, 3].map(() => new Vector4()),
      dye: new Vector3(),
      lime: new Vector2(),
    });
    this.fin = this.make(FINAL, { t: null, film: null, focus: new Vector2(), fcol: new Vector3() });
  }
  private make(fragmentShader: string, values: Record<string, unknown>) {
    const uniforms: Record<string, IUniform> = {};
    for (const [, names] of fragmentShader.matchAll(/uniform float ([^;]+);/g))
      for (const n of names.split(',')) uniforms[n.trim()] = { value: 0 };
    for (const [k, value] of Object.entries(values)) uniforms[k] = { value };
    return new RawShaderMaterial({
      glslVersion: GLSL3,
      vertexShader: VS.replace('in vec3', 'precision highp float; in vec3'),
      fragmentShader,
      uniforms,
      depthTest: false,
      depthWrite: false,
    });
  }
  /** Copy every number the shader asks for from the state. */
  private set(m: RawShaderMaterial, s: PostState) {
    for (const [k, u] of Object.entries(m.uniforms)) {
      const v = (s as unknown as Record<string, unknown>)[k];
      if (typeof v === 'number') u.value = v;
      else if (Array.isArray(v) && u.value?.fromArray) u.value.fromArray(v);
    }
  }
  private pass(m: RawShaderMaterial, to: WebGLRenderTarget | null) {
    this.quad.material = m;
    this.gl.setRenderTarget(to);
    this.gl.render(this.scene, this.cam);
  }

  /** Switch to a stage's sky. Each one is compiled the first time it is used. */
  setSky(art: Backdrop) {
    let m = this.skies.get(art.sky);
    if (!m)
      this.skies.set(
        art.sky,
        (m = this.make(
          SKY.replace('@@SKY', () => art.sky),
          { look: new Vector2(), ray: new Matrix4() },
        )),
      );
    this.sky = m;
    this.up = art.skyHeight;
  }
  private world(id: TripId) {
    let w = this.worlds.get(id);
    if (!w) {
      const { glsl } = TRIPS[id],
        make = (frame: string) =>
          this.make(
            frame.replace('@@SKY', () => glsl),
            { look: new Vector2(), ray: new Matrix4() },
          );
      this.worlds.set(id, (w = { sky: make(DREAM), ground: make(GROUND) }));
      w.sky.transparent = true;
    }
    return w;
  }
  /** Get every world ready, so that the first ultimate doesn't have to wait for its shaders. */
  warm() {
    for (const id of Object.keys(TRIPS) as TripId[])
      for (const m of Object.values(this.world(id))) this.pass(m, this.groundPic);
  }
  resize(w: number, h: number) {
    for (const f of this.fb) f.setSize(w, h);
    this.skyPic.setSize(Math.round(w * 0.45), Math.round(h * 0.45));
  }

  /** Paint the sky that this camera sees. */
  paintSky(s: PostState, eye: PerspectiveCamera, reach: number) {
    const wide = this.m.copy(eye.projectionMatrix);
    wide.elements[0] /= WIDE;
    wide.elements[5] /= WIDE;
    this.skyAt.multiplyMatrices(wide, eye.matrixWorldInverse);
    // directions only, so the eye's position doesn't matter
    const turn = eye.matrixWorld.clone().setPosition(0, 0, 0);
    this.sky.uniforms.ray.value.multiplyMatrices(turn, wide.invert());
    this.set(this.sky, s);
    this.sky.uniforms.up.value = this.up;
    if (!s.world || s.gone < 1) this.pass(this.sky, this.skyPic);
    if (!s.world || !s.gone) return;
    const { sky, ground } = this.world(s.world);
    sky.uniforms.ray.value.copy(this.sky.uniforms.ray.value);
    this.set(sky, s);
    this.set(ground, s);
    ground.uniforms.reach.value = reach;
    const { autoClear } = this.gl;
    this.gl.autoClear = s.gone >= 1;
    this.pass(sky, this.skyPic);
    this.gl.autoClear = autoClear;
    this.pass(ground, this.groundPic);
  }

  /** `whole` pictures leave a trail for the next. One in between two ticks only sees it. */
  render(scene: Texture, s: PostState, swift: Swift | null, whole = true) {
    const cur = this.fb[whole ? this.i : 2],
      { uniforms: C } = this.comp,
      { uniforms: F } = this.fin;
    const last = this.fb[1 - this.i].texture;
    if (whole) this.i = 1 - this.i;
    this.set(this.comp, s);
    C.scene.value = scene;
    C.blur.value = swift ? 1 : 0;
    if (swift) {
      C.speed.value = swift.speed.texture;
      C.reach.value = swift.reach.texture;
    }
    C.prev.value = last;
    const w = s.waves.slice(-4);
    (C.wave.value as Vector4[]).forEach((v, i) => (w[i] ? v.fromArray(w[i]) : v.set(0, 0, 0, 0)));
    this.pass(this.comp, cur);
    const film = this.film.paint(this.gl, s.lens, s.curtain);
    this.set(this.fin, s);
    F.filmed.value = film ? 1 : 0;
    F.film.value = film;
    F.t.value = cur.texture;
    this.pass(this.fin, null);
  }
}
