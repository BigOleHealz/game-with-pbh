// Motion blur for the 3D fighters: whatever crosses the picture faster than the eye can follow leaves a streak behind,
// as it would on film. Only drawn while somebody moves that fast, so standing about costs nothing.
import {
  GLSL3,
  HalfFloatType,
  LinearFilter,
  Mesh,
  Camera,
  NearestFilter,
  PlaneGeometry,
  RawShaderMaterial,
  Scene,
  ShaderMaterial,
  Vector2,
  WebGLRenderTarget,
  type IUniform,
  type Object3D,
  type PerspectiveCamera,
  type Texture,
  type WebGLRenderer,
} from 'three';

/** The longest streak, as part of the height of the picture. */
const LONGEST = 0.13;
/** World units, on screen, that something has to cross in a step before it is worth a streak. */
const WORTH = 7;
/** How much of a step this picture shows. The streak is as long as for all of it. */
const part = { value: 1 };
const ACROSS = 320,
  DOWN = 180;

/** Draws how far each spot of a body has moved since the last step of the fight, across the picture. Then how far away
 *  it is, and 1, or .7 for a head. `wasBones` has the
 *  bones as they were. */
export const swiftMaterial = (wasBones: IUniform<Texture | null>, neck: number) =>
  new ShaderMaterial({
    uniforms: { wasBones, part, neck: { value: neck } },
    vertexShader: /* glsl */ `
      #include <common>
      #include <skinning_pars_vertex>
      uniform highp sampler2D wasBones;
      uniform float neck;
      varying vec4 vNow, vWas;
      varying float vMuch;
      mat4 wasMatrix(float i) {
        int j = int(i) * 4, w = textureSize(wasBones, 0).x;
        return mat4(texelFetch(wasBones, ivec2(j % w, j / w), 0), texelFetch(wasBones, ivec2((j + 1) % w, (j + 1) / w), 0),
          texelFetch(wasBones, ivec2((j + 2) % w, (j + 2) / w), 0), texelFetch(wasBones, ivec2((j + 3) % w, (j + 3) / w), 0));
      }
      void main() {
        #include <skinbase_vertex>
        vec3 transformed = position;
        #include <skinning_vertex>
        vec4 v = vec4(position, 1.), was = wasMatrix(skinIndex.x) * v * skinWeight.x + wasMatrix(skinIndex.y) * v * skinWeight.y
          + wasMatrix(skinIndex.z) * v * skinWeight.z + wasMatrix(skinIndex.w) * v * skinWeight.w;
        mat4 see = projectionMatrix * viewMatrix;
        gl_Position = vNow = see * vec4(transformed, 1.);
        vWas = see * vec4(was.xyz, 1.);
        vMuch = position.y > neck ? .4 : 1.; // a face should be seen
      }`,
    fragmentShader: /* glsl */ `
      uniform float part;
      varying vec4 vNow, vWas;
      varying float vMuch;
      void main() {
        vec2 v = (vNow.xy / vNow.w - vWas.xy / vWas.w) * .5 / part;
        float far = length(v * vec2(16. / 9., 1.));
        // a fist streaks, but the body behind it only softens
        float much = .85 * vMuch * smoothstep(.0, .09, far);
        gl_FragColor = vec4(v * min(much, ${LONGEST} / max(far, .0001)), vNow.w, vMuch < .9 ? .7 : 1.);
      }`,
  });

/** For each place in the picture, the longest streak that comes past it. */
const REACH = `precision highp float; out vec4 o; uniform highp sampler2D speed; uniform vec2 size;
const vec2 A=vec2(16./9.,1.);
void main(){
  vec2 at=gl_FragCoord.xy/size; float most=0.; vec2 best=vec2(0.);
  for(int j=-8;j<=8;j++) for(int i=-8;i<=8;i++){
    vec2 q=at+vec2(i,j)*${(LONGEST / 8).toFixed(5)}/A; vec4 s=texture(speed,q); if(s.a<.5) continue;
    vec2 v=s.xy*A; float l=length(v); if(l<=most) continue;
    vec2 d=(at-q)*A; float t=clamp(-dot(d,v)/(l*l),0.,1.);
    if(length(d+v*t)<.026){ most=l; best=s.xy; }
  }
  o=vec4(best,0.,1.);
}`;

export class Swift {
  readonly speed = new WebGLRenderTarget(ACROSS, DOWN, {
    type: HalfFloatType,
    minFilter: NearestFilter,
    magFilter: NearestFilter,
  });
  readonly reach = new WebGLRenderTarget(96, 54, {
    type: HalfFloatType,
    depthBuffer: false,
    minFilter: LinearFilter,
    magFilter: LinearFilter,
  });
  private bodies = new Scene();
  private flat = new Scene();
  private cam = new Camera();

  constructor() {
    const quad = new Mesh(
      new PlaneGeometry(2, 2),
      new RawShaderMaterial({
        glslVersion: GLSL3,
        vertexShader: `precision highp float; in vec3 position; void main(){ gl_Position=vec4(position.xy,0.,1.); }`,
        fragmentShader: REACH,
        uniforms: { speed: { value: this.speed.texture }, size: { value: new Vector2(96, 54) } },
        depthTest: false,
        depthWrite: false,
      }),
    );
    quad.frustumCulled = false;
    this.flat.add(quad);
  }

  /** Returns whether there is anything to blur. `cast` has each body, and how far its fastest part went in the last step.
   *  `zoom` is how large a world unit is, and `k` how much of the step this picture shows. */
  draw(
    gl: WebGLRenderer,
    eye: PerspectiveCamera,
    zoom: number,
    cast: { body: Object3D; fast: number }[],
    k = 1,
  ) {
    part.value = k;
    const some = cast.filter(({ fast }) => fast * zoom > WORTH);
    if (!some.length) return false;
    // the others are there to stand in the way
    this.bodies.clear();
    this.bodies.add(...cast.map(({ body }) => body));
    gl.setRenderTarget(this.speed);
    gl.render(this.bodies, eye);
    this.fill(gl);
    return true;
  }
  /** Have the graphics card prepare for the first streak. */
  warm(gl: WebGLRenderer, eye: PerspectiveCamera, bodies: Object3D[]) {
    this.bodies.clear();
    if (bodies.length) this.bodies.add(...bodies);
    gl.setRenderTarget(this.speed);
    gl.render(this.bodies, eye);
    this.fill(gl);
    this.bodies.clear();
  }
  private fill(gl: WebGLRenderer) {
    gl.setRenderTarget(this.reach);
    gl.render(this.flat, this.cam);
  }
}
