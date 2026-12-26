// Blood on the glass of the camera: how thick it is everywhere, as a picture. The last step of post.ts looks at the
// fight through it, so it bends, darkens and shines like something wet.
import {
  CustomBlending,
  GLSL3,
  HalfFloatType,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  BufferAttribute,
  BufferGeometry,
  Camera,
  LinearFilter,
  MaxEquation,
  Mesh,
  OneFactor,
  RawShaderMaterial,
  RedFormat,
  Scene,
  WebGLRenderTarget,
  type Texture,
  type WebGLRenderer,
} from 'three';
import { H, W } from './camera.ts';

/** A drop of blood that has hit the camera, in pixels of the 1280 by 720 picture. */
export interface Lens {
  x: number;
  y: number;
  r: number;
  t: number;
  drip: number;
  seed: number;
}
/** How far blood has run down over everything between two rounds: its top and lower end, from 0 to 1, and a seed. */
export type Curtain = [top: number, low: number, seed: number];

const MOST = 24;
const HASH = `float hash(float n){ return fract(abs(sin(n*12.9)*437.5)); }
float ns(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); float a=i.x+i.y*57.; return mix(mix(hash(a),hash(a+1.),f.x),mix(hash(a+57.),hash(a+58.),f.x),f.y); }
float smin(float a,float b,float k){ float h=clamp(.5+.5*(b-a)/k,0.,1.); return mix(b,a,h)-k*h*(1.-h); }`;

/** One splat with its spikes, the flecks around it, and what runs down from it. */
const SPLAT = `precision highp float; in vec2 p; flat in vec4 how; out vec4 o; ${HASH}
void main(){
  float r=how.x, seed=how.z, pop=how.w, q=atan(p.y,p.x), l=length(p), a=q*3.82+12.;
  // spikes, each its own length
  float s=fract(a)-.5, spike=pow(hash(floor(a)+seed),5.)*(.5+.5*cos(s*6.2831));
  float edge=r*pop*(.62+.14*sin(q*3.+seed)+.08*sin(q*7.+seed*3.)+.5*spike);
  float d=l-edge;
  for(int i=0;i<7;i++){ float f=float(i), w=hash(seed+f)*7., far=r*(.95+hash(seed*2.+f)*1.1)*pop; d=smin(d, length(p-vec2(cos(w),sin(w))*far)-(r*.13*hash(seed*3.+f)+1.5), r*.12); }
  // a run that thins out, with a heavy drop at its end
  float k=clamp(p.y/max(how.y,1.),0.,1.), wide=mix(r*.24,3.4,sqrt(k)), sway=sin(p.y*.045+seed)*2.5*k;
  d=smin(d, length(vec2(p.x-sway,p.y-k*how.y))-wide, r*.2);
  float end=sin(how.y*.045+seed)*2.5; d=smin(d, length((p-vec2(end,how.y-2.))*vec2(1.,.8))-min(7.,how.y*.2), 6.);
  float thick=clamp(-d/(r*.3+4.),0.,1.); thick=sqrt(thick)*(.85+.25*ns(p*.09+seed));
  o=vec4(thick,0.,0.,1.);
}`;

/** The curtain. It comes down in fingers, some quicker than others, and leaves the same way. */
const FALL = `precision highp float; in vec2 at; out vec4 o; uniform float top, low, seed; ${HASH}
const float WIDE=46.;
float down(float k,float i,float s){ return -110.+1130.*pow(max(k,0.),1.5)-hash(i+s*3.1)*250.*min(1.,k*3.); }
void main(){
  float i=floor(at.x/WIDE), d=1e4, t=1e4;
  for(int n=-2;n<=2;n++){
    float j=i+float(n), r=WIDE*(.56+.2*hash(j*1.7+seed)), x=at.x-(j+.5)*WIDE-(hash(j+4.)-.5)*14.;
    float b=down(low,j,seed), e=down(top,j,seed+5.);
    d=smin(d, at.y<b?abs(x)-r:length(vec2(x,at.y-b))-r, 20.);
    if(top>0.) t=smin(t, at.y<e?abs(x)-r:length(vec2(x,at.y-e))-r, 20.);
  }
  if(top>0.) d=max(d,-t);
  float in_=clamp(-d/15.,0.,1.);
  // folds that run down it, quicker than it falls, and wander a little on the way
  float x=at.x+22.*ns(vec2(at.x*.011,at.y*.007+seed)), go=low*5.+top*8.;
  float run=ns(vec2(x*.021+seed,at.y*.0028-go*.5))*2.1+ns(vec2(x*.055,at.y*.006-go))*.8+ns(vec2(x*.12,at.y*.016-go*1.6))*.12;
  o=vec4(sqrt(in_)*(1.1+run),0.,0.,1.);
}`;

/** Looks at the picture through the film. `film` is how thick it is. Goes into the last shader of post.ts. */
export const THROUGH = {
  /** Before anything is read: `u` is where to look instead of `uv`. */
  bend: `float wet=0.; vec3 wn=vec3(0.,0.,1.); vec2 u=uv;
  if(filmed>.5){ wet=texture(film,uv).r; if(wet>.004){ vec2 e=1./vec2(textureSize(film,0));
    wn=normalize(vec3(texture(film,uv-vec2(e.x,0.)).r-texture(film,uv+vec2(e.x,0.)).r, texture(film,uv-vec2(0.,e.y)).r-texture(film,uv+vec2(0.,e.y)).r, .3)); u=uv-wn.xy*vec2(.028,.05)*min(1.,wet*2.); } }`,
  /** Once everything else is done with the colour `c`. */
  shine: `if(wet>.004){
    vec3 thin=c*exp(-wet*vec3(2.8,11.,9.))+vec3(.36,.0,.022)*(1.-exp(-wet*2.6))*(.55+.75*max(0.,dot(wn,normalize(vec3(-.4,.75,.5)))));
    vec3 room=textureLod(t,clamp(uv+wn.xy*.4,0.,1.),4.).rgb; float f=.05+.75*pow(1.-wn.z,2.);
    float hot=pow(max(0.,dot(wn,normalize(vec3(-.38,.62,.68)))),38.), soft=pow(max(0.,dot(wn,normalize(vec3(.5,-.5,.6)))),9.);
    thin+=room*f+vec3(1.,.86,.84)*hot*.95+vec3(.75,.12,.2)*soft*.22;
    c=mix(c,thin,smoothstep(.01,.12,wet)); }`,
};

export class Film {
  private target = new WebGLRenderTarget(W / 2, H / 2, {
    depthBuffer: false,
    type: HalfFloatType,
    format: RedFormat,
    minFilter: LinearFilter,
    magFilter: LinearFilter,
  });
  private where = new InstancedBufferAttribute(new Float32Array(MOST * 2), 2);
  private how = new InstancedBufferAttribute(new Float32Array(MOST * 4), 4);
  private splats: Mesh<InstancedBufferGeometry, RawShaderMaterial>;
  private fall: Mesh<BufferGeometry, RawShaderMaterial>;
  private scene = new Scene();
  private cam = new Camera();
  /** Drawn once with nothing in it, so that the first blow doesn't have to wait for the graphics card. */
  private fresh = true;

  constructor() {
    const quad = <G extends BufferGeometry>(g: G) => {
      g.setAttribute(
        'position',
        new BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, -1, 1, 0, 1, 1, 0]), 3),
      );
      g.setIndex([0, 1, 2, 2, 1, 3]);
      return g;
    };
    const mat = (vertexShader: string, fragmentShader: string, uniforms = {}) =>
      new RawShaderMaterial({
        glslVersion: GLSL3,
        vertexShader,
        fragmentShader,
        uniforms,
        depthTest: false,
        depthWrite: false,
        // upside down, since y runs down the picture here
        side: 2,
        transparent: true,
        blending: CustomBlending,
        blendEquation: MaxEquation,
        blendSrc: OneFactor,
        blendDst: OneFactor,
      });
    const each = quad(new InstancedBufferGeometry());
    each.setAttribute('where', this.where);
    each.setAttribute('how', this.how);
    const vs = `precision highp float; in vec3 position; in vec2 where; in vec4 how; out vec2 p; flat out vec4 vhow;
void main(){ float r=how.x*2.3+6.; p=vec2(position.x*r, position.y<0.?-r:max(r,how.y+16.)); vhow=how; vec2 q=(where+p)/vec2(${W}.,${H}.); gl_Position=vec4(q.x*2.-1.,1.-q.y*2.,0.,1.); }`;
    this.splats = new Mesh(each, mat(vs, SPLAT.replaceAll(/\bhow\b/g, 'vhow')));
    this.fall = new Mesh(
      quad(new BufferGeometry()),
      mat(
        `precision highp float; in vec3 position; out vec2 at; void main(){ at=vec2(position.x*.5+.5,.5-position.y*.5)*vec2(${W}.,${H}.); gl_Position=vec4(position,1.); }`,
        FALL,
        { top: { value: 0 }, low: { value: 0 }, seed: { value: 0 } },
      ),
    );
    for (const m of [this.splats, this.fall]) {
      m.frustumCulled = false;
      this.scene.add(m);
    }
  }

  /** Paint what is on the glass now, or give nothing if it is clean. */
  paint(gl: WebGLRenderer, lens: readonly Lens[], curtain: Curtain | null): Texture | null {
    const on = lens.slice(-MOST);
    if (!on.length && !curtain && !this.fresh) return null;
    on.forEach((l, i) => {
      // it dries up from the edges
      const left = l.t > 170 ? 1 - (l.t - 170) / 90 : 1;
      this.where.setXY(i, l.x, l.y);
      this.how.setXYZW(
        i,
        l.r,
        l.drip * Math.min(1, l.t / 130) * left,
        l.seed,
        Math.min(1, l.t / 4) * left ** 0.5,
      );
    });
    this.where.needsUpdate = this.how.needsUpdate = true;
    this.splats.geometry.instanceCount = Math.max(on.length, this.fresh ? 1 : 0);
    this.splats.visible = on.length > 0 || this.fresh;
    this.fall.visible = !!curtain || this.fresh;
    const { top, low, seed } = this.fall.material.uniforms;
    [top.value, low.value, seed.value] = curtain ?? [0, 0, 0];
    this.fresh = false;
    gl.setRenderTarget(this.target);
    gl.setClearColor(0, 0);
    gl.clear();
    gl.render(this.scene, this.cam);
    return this.target.texture;
  }
}
