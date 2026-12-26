// How effects drawn in 2D stand in the 3D scene, and one body for each fighter.
import {
  type Bone,
  AddEquation,
  CanvasTexture,
  CustomBlending,
  Group,
  LinearFilter,
  Matrix4,
  Mesh,
  OneFactor,
  OneMinusSrcAlphaFactor,
  PlaneGeometry,
  ShaderMaterial,
  SkinnedMesh,
  Vector3,
  type WebGLRenderer,
} from 'three';
import type { Camera } from '../camera.ts';
import type { FighterView, Pressed } from '../fighterView.ts';
import { CHARS } from '../moves.ts';
import { Undone } from './undone.ts';
import type { Actor } from '../puppet.ts';
import type { Box, C2 } from '../rig.ts';

const plane = new PlaneGeometry(1, 1);
const over = {
  transparent: true,
  depthTest: false,
  depthWrite: false,
  blending: CustomBlending,
  blendEquation: AddEquation,
  blendSrc: OneFactor,
  blendDst: OneMinusSrcAlphaFactor,
} as const;
const VERTEX = /* glsl */ `varying vec2 vUv; varying vec3 vAt;
  void main() { vUv = uv; vec4 w = modelMatrix * vec4(position, 1.); vAt = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`;
/** Canvas pixels are premultiplied and gamma-encoded. This undoes both, so that blending happens in linear light. */
const READ = /* glsl */ `vec4 pick(vec4 c) { vec3 q = c.rgb / max(c.a, .003); return vec4(pow(min(q, 1.), vec3(2.2)), c.a); }`;

function canvasTexture(c: HTMLCanvasElement) {
  const t = new CanvasTexture(c);
  t.premultiplyAlpha = true;
  t.generateMipmaps = false;
  t.minFilter = t.magFilter = LinearFilter;
  return t;
}

/** What leaves something on a canvas. */
const INKS = [
  'fill',
  'stroke',
  'fillRect',
  'strokeRect',
  'fillText',
  'strokeText',
  'drawImage',
  'putImageData',
] as const;

/** One of the canvases a sheet can be drawn on. */
class Page {
  readonly c: C2;
  readonly canvas = document.createElement('canvas');
  readonly tex = canvasTexture(this.canvas);
  private clean = true;
  /** Whether anything has been drawn on it since it was last wiped. */
  used = false;
  /** Whether the graphics card has room for it yet. Making that takes a moment, so it is not left until a hit. */
  known = false;

  constructor() {
    this.c = this.canvas.getContext('2d')!;
    for (const k of INKS) {
      const draw = this.c[k] as (...a: unknown[]) => void;
      Object.assign(this.c, {
        [k]: (...a: unknown[]) => {
          this.used = true;
          draw.apply(this.c, a);
        },
      });
    }
  }
  resize(w: number, h: number) {
    this.canvas.width = w;
    this.canvas.height = h;
    this.tex.dispose();
    this.clean = true;
    this.known = false;
  }
  /** Draw on it, with the place in the world that x and y are at in its top left corner. */
  paint(kx: number, ky: number, x: number, y: number, draw: (c: C2) => void) {
    const { c, canvas } = this;
    if (!this.clean) {
      c.setTransform(1, 0, 0, 1, 0, 0);
      c.clearRect(0, 0, canvas.width, canvas.height);
    }
    this.used = false;
    c.setTransform(kx, 0, 0, ky, -x * kx, -y * ky);
    c.save();
    draw(c);
    c.restore();
    this.clean = !this.used;
  }
}

/** A see-through sheet on the fight line in front of the camera, for effects drawn in 2D. */
export class Sheet {
  readonly mesh: Mesh;
  private whole = new Page();
  /** For what takes up less than half the screen each way, as most of it does. It is just as sharp, and a quarter of
   *  the work to hand over. */
  private part = new Page();
  private map = { value: this.whole.tex };

  constructor(order: number) {
    this.mesh = new Mesh(
      plane,
      new ShaderMaterial({
        ...over,
        uniforms: { map: this.map },
        vertexShader: VERTEX,
        fragmentShader: `uniform sampler2D map; varying vec2 vUv; varying vec3 vAt; ${READ}
          void main() { vec4 c = pick(texture2D(map, vUv)); gl_FragColor = vec4(c.rgb * c.a, c.a); }`,
      }),
    );
    this.mesh.renderOrder = order;
    this.mesh.frustumCulled = false;
    this.mesh.userData.still = true;
  }
  resize(w: number, h: number) {
    this.whole.resize(w, h);
    this.part.resize(Math.round(w / 2), Math.round(h / 2));
  }
  /** Draw with x right and y down in world units, as the fight rules have them. As long as `draw` leaves it empty, the
   *  graphics card is neither sent this screenful nor made to lay it over the picture. `box` is where everything will
   *  be, if that is known. */
  paint(cam: Camera, draw: (c: C2) => void, box?: Box | null) {
    const [l, t, r, b] = cam.view(),
      { width, height } = this.whole.canvas,
      kx = width / (r - l),
      ky = height / (b - t);
    let page = this.whole,
      x = l,
      y = t;
    // the graphics card gets to know both before the first hit
    if (this.whole.known && !this.part.known) page = this.part;
    else if (box) {
      const { width: w, height: h } = this.part.canvas,
        from = (lo: number, hi: number, at: number, k: number, size: number, all: number) => {
          const a = Math.max(0, Math.floor((lo - at) * k)),
            z = Math.min(all, Math.ceil((hi - at) * k));
          return z - a <= size ? Math.min(a, all - size) : -1;
        },
        px = from(box[0], box[2], l, kx, w, width),
        py = from(box[1], box[3], t, ky, h, height);
      if (px >= 0 && py >= 0) {
        page = this.part;
        x += px / kx;
        y += py / ky;
      }
    }
    page.paint(kx, ky, x, y, draw);
    this.mesh.visible = page.used || !page.known;
    if (!this.mesh.visible) return;
    page.known = true;
    const { canvas, tex } = page,
      wide = canvas.width / kx,
      high = canvas.height / ky;
    this.map.value = tex;
    this.mesh.position.set(x + wide / 2, -(y + high / 2), 0);
    this.mesh.scale.set(wide, high, 1);
    tex.needsUpdate = true;
  }
}

/** Screen pixels per world unit from which a fighter gets all their triangles. Up to 3.6
 *  there is no difference to see yet, but it costs 2 ms at the bloodiest moment. Only close-ups go beyond that. */
const CLOSE = 3.7;

export class FighterBody {
  readonly object = new Group();
  private view: FighterView;
  private actor: Actor;
  private undone = new Undone();
  /** From which density that is. The triangles of somebody small are small too. */
  private close: number;
  /** Whether the camera is close enough to show the difference between the full and the lighter model. */
  private near = false;
  /** How much of their hair that is close enough to draw. */
  private hair = 1;
  /** How far their fastest part went in the last step. */
  private fast = 0;
  /** Whether they have been anywhere yet. */
  private stood = false;
  /** Whether their bones showed before those were left out. */
  private open = false;
  /** Whether there was an outline before it was left out. */
  private inked = false;

  constructor(view: FighterView) {
    this.view = view;
    this.close = view.look.close ?? CLOSE * Math.max(1, 300 / CHARS[view.ch].height);
    this.actor = view.look.actor();
    const { object, carve } = this.actor;
    this.object.add(object, this.undone.object);
    view.carve = (plan) => (this.stood ? carve(plan) : null);
  }

  /** Who is moving, for the streaks behind them. */
  get swift() {
    const { actor, fast } = this;
    return actor.object.visible ? [{ body: actor.swift, fast }] : [];
  }

  /** Free what this body holds on the graphics card. The mesh and textures of a model are shared, so they stay. */
  dispose() {
    this.view.carve = undefined;
    this.undone.mend();
    this.actor.dispose();
  }
  /** Paint the blood that has landed on them since the last frame. */
  soak(gl: WebGLRenderer) {
    this.actor.blood.update(gl);
  }
  /** Shadows always come from the lighter model. */
  casting(on: boolean) {
    this.actor.detail(!on && this.near, this.hair);
  }
  /** For the reflection: no outline, and always the lighter model. */
  outline(on: boolean) {
    this.actor.detail(on && this.near, this.hair);
    const { object } = this.actor.inside;
    if (!on) this.open = object.visible;
    object.visible = on && this.open;
    this.undone.detail(on && this.near);
    const ink = this.actor.object.getObjectByName('ink');
    if (!ink) return;
    if (!on) this.inked = ink.visible;
    ink.visible = on && this.inked;
  }

  /** `density` is screen pixels per world unit. */
  update(density: number, flat: boolean) {
    const { view, actor } = this;
    this.near = density > (this.near ? this.close * 0.9 : this.close);
    this.hair = Math.min(1, Math.max(0.4, density / this.close / 2.4));
    view.look.stand(view, actor);
    this.stood = true;
    if (view.jolt) {
      const by = new Matrix4().makeTranslation(view.jolt, 0, 0);
      for (const b of (actor.object as SkinnedMesh).skeleton.bones) b.matrixWorld.premultiply(by);
    }
    actor.bore(view.hollow);
    actor.sink(view.within);
    this.bend(actor);
    if (flat && view.pressed) this.press((actor.object as SkinnedMesh).skeleton.bones, view.pressed);
    actor.carry(view.halo, view.gnawed?.fell);
    view.halo = null;
    this.fast = actor.trace(view.time, view.face, view.halted);
    view.palms.forEach((p, n) => {
      const h = n ? view.j.h2 : view.j.h1,
        at = actor.palm(!n);
      p.set(at.x - h.x, -at.y - h.y, at.z);
    });
    view.ankles.forEach((p, n) => p.copy(actor.ankle(!n)));
    const { bones } = (actor.object as SkinnedMesh).skeleton,
      lost = view.warp.head === 0;
    const { pressed } = view;
    actor.object.visible = (!flat || !!pressed) && !lost;
    view.pressed = null;
    if (flat && !pressed) this.undone.crushed(actor, bones, view.j.hip.x);
    else if (lost) this.undone.headless(actor, bones, view.headAt, view.headFace, true);
    else this.undone.mend();
    view.headAt = null;
    actor.inside.update(flat ? null : view.peek, view.gnawed);
  }

  /** Show no more of them than the head, where a scene has put that. Returns whether there is anything to show. */
  served(density: number) {
    const { view, actor } = this;
    if (!view.headAt || !this.stood) return false;
    this.near = density > this.close;
    actor.object.visible = false;
    actor.sink(0);
    this.undone.headless(
      actor,
      (actor.object as SkinnedMesh).skeleton.bones,
      view.headAt,
      view.headFace,
      false,
    );
    view.headAt = null;
    return true;
  }

  /** Press all of them into a sheet. */
  private press(bones: Bone[], { at, bend }: Pressed) {
    const { hip, chest } = this.view.j,
      // stood up first
      flat = new Matrix4()
        .makeScale(1.16, 1.06, 0.09)
        .multiply(new Matrix4().makeRotationZ(Math.atan2(chest.x - hip.x, hip.y - chest.y)))
        .multiply(new Matrix4().makeTranslation(-hip.x, hip.y, 0)),
      p = new Vector3();
    for (const b of bones) {
      b.matrixWorld.premultiply(flat);
      p.setFromMatrixPosition(b.matrixWorld);
      b.matrixWorld.elements[14] += bend(p.x, p.y);
      b.matrixWorld.premultiply(at);
    }
  }

  /** Turn and stretch a fighter about their own middle, and swell or shrink their head. */
  private bend({ object, head }: Actor) {
    const { warp, j, puff } = this.view,
      { bones } = (object as SkinnedMesh).skeleton;
    if (puff > 1.001) {
      const by = new Matrix4()
        .makeTranslation(j.hip.x, -j.hip.y, 0)
        .scale(new Vector3(puff, puff, puff))
        .multiply(new Matrix4().makeTranslation(-j.hip.x, j.hip.y, 0));
      for (const b of bones) b.matrixWorld.premultiply(by);
    }
    // a head that is off is cut off for real
    if (warp.head !== 1 && warp.head !== 0) {
      const s = Math.max(0.001, warp.head),
        [x, y, z] = head.neck;
      const at = bones[head.bone].matrixWorld,
        by = at
          .clone()
          .multiply(new Matrix4().makeTranslation(x, y, z).scale(new Vector3(s, s, s)))
          .multiply(new Matrix4().makeTranslation(-x, -y, -z))
          .multiply(at.clone().invert());
      for (const b of [head.bone, ...head.with]) bones[b].matrixWorld.premultiply(by);
    }
    if (warp.turn || warp.wide !== 1 || warp.tall !== 1) {
      const by = new Matrix4()
        .makeTranslation(j.hip.x, 0, 0)
        .multiply(new Matrix4().makeRotationY(warp.turn))
        .scale(new Vector3(warp.wide, warp.tall, warp.wide))
        .multiply(new Matrix4().makeTranslation(-j.hip.x, 0, 0));
      for (const b of bones) b.matrixWorld.premultiply(by);
    }
  }
}
