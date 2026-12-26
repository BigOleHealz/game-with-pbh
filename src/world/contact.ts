// The darkness where something meets the floor. The scene is drawn from below the floor, looking up, which says how
// high above each spot the lowest thing hangs. What touches makes a tight dark edge, and what hangs a soft shade.
import {
  DepthTexture,
  DirectionalLight,
  LinearFilter,
  Mesh,
  NearestFilter,
  OrthographicCamera,
  PlaneGeometry,
  Scene,
  ShaderMaterial,
  UnsignedIntType,
  Vector2,
  WebGLRenderTarget,
  type Texture,
  type WebGLRenderer,
} from 'three';
import { FIELD } from './floor.ts';
import type { Shared } from './materials.ts';

/** How far to each side of the camera it reaches, how far under the floor it starts, and how high it looks. */
const WIDE = 760,
  UNDER = 24,
  HIGH = 190;
const DEEP = FIELD.front - FIELD.back,
  /** World units a pixel of the first picture covers, and of the second. */
  FINE = 2.4,
  COARSE = 3.6,
  /** How far the darkness around what touches the floor reaches, and around what hangs over it. */
  TOUCH = 17,
  HANG = 72;

export class Contact {
  /** Not in the scene, since it lights nothing. It only borrows the way three.js draws shadows. */
  readonly light = new DirectionalLight();
  private maps: WebGLRenderTarget[];
  private steps: ShaderMaterial[];
  private quad = new Mesh<PlaneGeometry, ShaderMaterial>(new PlaneGeometry(2, 2));
  private scene = new Scene();
  private camera = new OrthographicCamera();

  constructor(shared: Shared) {
    const { shadow } = this.light,
      w = Math.round((WIDE * 2) / FINE),
      h = Math.round(DEEP / FINE);
    shadow.mapSize.set(w, h);
    // Shadows are drawn from the far sides of things. Seen in a mirror, those are the near ones, which are wanted here.
    Object.assign(shadow.camera, {
      left: WIDE,
      right: -WIDE,
      top: DEEP / 2,
      bottom: -DEEP / 2,
      near: 0,
      far: UNDER + HIGH,
    });
    shadow.camera.up.set(0, 0, 1);
    shadow.camera.updateProjectionMatrix();
    const depth = new DepthTexture(w, h, UnsignedIntType);
    depth.minFilter = depth.magFilter = NearestFilter;
    shadow.map = new WebGLRenderTarget(w, h, { depthTexture: depth });
    const flat = () =>
      new WebGLRenderTarget(Math.round((WIDE * 2) / COARSE), Math.round(DEEP / COARSE), {
        depthBuffer: false,
        minFilter: LinearFilter,
        magFilter: LinearFilter,
      });
    this.maps = [flat(), flat()];
    shared.contact.value = this.maps[0].texture;
    shared.contactAt.value = shadow.matrix;
    const step = (from: Texture, main: string, along: Vector2) =>
      new ShaderMaterial({
        depthTest: false,
        depthWrite: false,
        uniforms: { from: { value: from }, along: { value: along } },
        vertexShader: `varying vec2 q; void main() { q = uv; gl_Position = vec4(position.xy, 0., 1.); }`,
        fragmentShader: `uniform highp sampler2D from; uniform vec2 along; varying vec2 q; ${main}`,
      });
    // spread along one side of the picture, then along the other. Red stays close to what touches, green goes further
    const spread = /* glsl */ `void main() {
        vec2 sum = vec2(0.), all = vec2(0.);
        for (int i = -7; i <= 7; i++) {
          float k = float(i) / 7.; vec2 w = exp(-k * k * vec2(3.2)), near_ = texture2D(from, q + along * k * ${TOUCH}.).rg, far_ = texture2D(from, q + along * k * ${HANG}.).rg;
          sum += w * vec2(near_.r, far_.g); all += w;
        }
        gl_FragColor = vec4(sum / all, 0., 1.);
      }`;
    this.steps = [
      step(
        depth,
        /* glsl */ `void main() {
          float h = max(0., texture2D(from, q).r * ${(UNDER + HIGH).toFixed(1)} - ${UNDER}.), k = clamp(1. - h / ${HIGH}., 0., 1.);
          gl_FragColor = vec4(smoothstep(17., 2., h), k * k, 0., 1.);
        }`,
        new Vector2(),
      ),
      step(this.maps[0].texture, spread, new Vector2(1 / (WIDE * 2), 0)),
      step(this.maps[1].texture, spread, new Vector2(0, 1 / DEEP)),
    ];
    this.quad.frustumCulled = false;
    this.scene.add(this.quad);
  }

  /** Whether it is drawn in this frame. Every other one will do, unless the camera has jumped. */
  due = true;
  private last = 0;

  /** Look at the part of the floor around x. */
  aim(x: number, turn: boolean) {
    this.due = turn || Math.abs(x - this.last) > 60;
    if (!this.due) return;
    this.last = x;
    const { light } = this,
      z = (FIELD.front + FIELD.back) / 2;
    light.position.set(x, -UNDER, z);
    light.target.position.set(x, 0, z);
    light.updateMatrixWorld();
    light.target.updateMatrixWorld();
  }

  /** Turn how high things are into how dark it is under them. */
  darken(gl: WebGLRenderer) {
    if (!this.due) return;
    this.steps.forEach((m, i) => {
      this.quad.material = m;
      gl.setRenderTarget(this.maps[i % 2]);
      gl.render(this.scene, this.camera);
    });
  }
}
