// How 2D drawings stand in the 3D scene, and one body for each fighter whether they are drawn or modelled.
import {
  type Bone,
  AddEquation,
  CanvasTexture,
  CustomBlending,
  Group,
  LinearFilter,
  LinearMipmapLinearFilter,
  Matrix4,
  Mesh,
  MeshDepthMaterial,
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
import type { C2 } from '../rig.ts';
import type { Shared } from './materials.ts';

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
/** Draws a card as if it stood `lead` units nearer, so that its feet aren't lost in the floor. */
const LEAD = /* glsl */ `uniform float lead;
  varying vec2 vUv; varying vec3 vAt;
  void main() { vUv = uv; vec4 w = modelMatrix * vec4(position, 1.); vAt = w.xyz; vec4 v = viewMatrix * w; gl_Position = projectionMatrix * v;
    vec4 n = projectionMatrix * (v + vec4(0., 0., lead, 0.)); gl_Position.z = n.z / n.w * gl_Position.w; }`;
const VERTEX = /* glsl */ `varying vec2 vUv; varying vec3 vAt;
  void main() { vUv = uv; vec4 w = modelMatrix * vec4(position, 1.); vAt = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`;
/** Canvas pixels are premultiplied and gamma-encoded. This undoes both, so that blending happens in linear light. */
const READ = /* glsl */ `vec4 pick(vec4 c) { vec3 q = c.rgb / max(c.a, .003); return vec4(pow(min(q, 1.), vec3(2.2)), c.a); }`;

function canvasTexture(c: HTMLCanvasElement, mips: boolean) {
  const t = new CanvasTexture(c);
  t.premultiplyAlpha = true;
  t.generateMipmaps = mips;
  t.minFilter = mips ? LinearMipmapLinearFilter : LinearFilter;
  t.magFilter = LinearFilter;
  return t;
}

/** A see-through sheet on the fight line that covers the whole screen, for effects drawn in 2D. */
export class Sheet {
  readonly mesh: Mesh;
  readonly c: C2;
  private canvas = document.createElement('canvas');
  private tex = canvasTexture(this.canvas, false);
  private clean = true;

  constructor(order: number) {
    this.c = this.canvas.getContext('2d')!;
    this.mesh = new Mesh(
      plane,
      new ShaderMaterial({
        ...over,
        uniforms: { map: { value: this.tex } },
        vertexShader: VERTEX,
        fragmentShader: `uniform sampler2D map; varying vec2 vUv; varying vec3 vAt; ${READ}
          void main() { vec4 c = pick(texture2D(map, vUv)); gl_FragColor = vec4(c.rgb * c.a, c.a); }`,
      }),
    );
    this.mesh.renderOrder = order;
    this.mesh.frustumCulled = false;
  }
  resize(w: number, h: number) {
    this.canvas.width = w;
    this.canvas.height = h;
    this.tex.dispose();
    this.clean = true;
  }
  /** Draw with x right and y down in world units, as the fight rules have them. Skipped while there is nothing to draw. */
  paint(cam: Camera, draw: ((c: C2) => void) | null) {
    this.mesh.visible = !!draw;
    if (!draw) return;
    const { c, canvas } = this,
      [l, t, r, b] = cam.view(),
      kx = canvas.width / (r - l),
      ky = canvas.height / (b - t);
    if (!this.clean) {
      c.setTransform(1, 0, 0, 1, 0, 0);
      c.clearRect(0, 0, canvas.width, canvas.height);
    }
    this.clean = false;
    c.setTransform(kx, 0, 0, ky, -l * kx, -t * ky);
    c.save();
    draw(c);
    c.restore();
    this.mesh.position.set((l + r) / 2, -(t + b) / 2, 0);
    this.mesh.scale.set(r - l, b - t, 1);
    this.tex.needsUpdate = true;
  }
}

/** World units from the middle of a drawn fighter to the edge of their picture. */
const HALF = 330;
/** A drawing pressed flat against the floor, tipped up a little so that it can be seen. */
const TIP = -1.4;

/** Screen pixels per world unit from which a modelled fighter gets all their triangles. Up to 3.6
 *  there is no difference to see yet, but it costs 2 ms at the bloodiest moment. Only close-ups go beyond that. */
const CLOSE = 3.7;

export class FighterBody {
  readonly object = new Group();
  private view: FighterView;
  private actor?: Actor;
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
  private card?: { c: C2; tex: CanvasTexture; mesh: Mesh; u: Record<string, { value: unknown }> };

  constructor(view: FighterView, shared: Shared) {
    this.view = view;
    this.close = view.look.close ?? CLOSE * Math.max(1, 300 / CHARS[view.ch].height);
    this.actor = view.look.actor?.();
    if (this.actor) {
      const { object, carve } = this.actor;
      this.object.add(object, this.undone.object);
      view.carve = (plan) => (this.stood ? carve(plan) : null);
    } else this.card = this.makeCard(shared);
  }

  /** Who is moving, for the streaks behind them. */
  get swift() {
    const { actor, fast } = this;
    return actor?.object.visible ? [{ body: actor.swift, fast }] : [];
  }

  /** Free what this body holds on the graphics card. The mesh and textures of a model are shared, so they stay. */
  dispose() {
    this.card?.tex.dispose();
    this.view.carve = undefined;
    this.undone.mend();
    this.actor?.dispose();
  }
  /** Paint the blood that has landed on them since the last frame. */
  soak(gl: WebGLRenderer) {
    this.actor?.blood.update(gl);
  }
  /** Shadows always come from the lighter model. */
  casting(on: boolean) {
    this.actor?.detail(!on && this.near, this.hair);
  }
  /** For the reflection: no outline, and always the lighter model. */
  outline(on: boolean) {
    this.actor?.detail(on && this.near, this.hair);
    if (this.actor) {
      const { object } = this.actor.inside;
      if (!on) this.open = object.visible;
      object.visible = on && this.open;
    }
    this.undone.detail(on && this.near);
    const ink = this.actor?.object.getObjectByName('ink');
    if (!ink) return;
    if (!on) this.inked = ink.visible;
    ink.visible = on && this.inked;
  }

  private makeCard({ shade, bounce, rim }: Shared) {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 1100;
    const tex = canvasTexture(canvas, true),
      u = { map: { value: tex }, lead: { value: 0 }, shade, bounce, rim },
      mesh = new Mesh(
        plane,
        new ShaderMaterial({
          ...over,
          uniforms: u,
          depthTest: true,
          vertexShader: LEAD,
          // a blurred outline gives the flat drawing a rounded front for the scene's lights to fall on
          fragmentShader: `uniform sampler2D map; uniform vec3 shade, bounce, rim; varying vec2 vUv; varying vec3 vAt; ${READ}
            float puff(vec2 p) { return textureLod(map, p, 3.).a * .4 + textureLod(map, p, 4.5).a * .35 + textureLod(map, p, 5.7).a * .25; }
            void main() {
              vec4 c = pick(texture2D(map, vUv)); if (c.a < .01) discard;
              float e = .012, h = puff(vUv);
              vec2 g = vec2(puff(vUv + vec2(e, 0.)) - puff(vUv - vec2(e, 0.)), puff(vUv + vec2(0., e)) - puff(vUv - vec2(0., e)));
              vec3 n = normalize(vec3(-g * 2.6, .62));
              float key = dot(n, normalize(vec3(-.42, .62, .72)));
              vec3 l = mix(shade, vec3(1.12, 1.03, .98), smoothstep(-.15, .75, key));
              l *= mix(bounce, vec3(1.), smoothstep(-10., 150., vAt.y));
              float edge = smoothstep(.95, .35, h), eye = max(0., dot(n, normalize(vec3(-.25, .62, -.35))) + .25);
              vec3 q = c.rgb * l + rim * edge * eye * 1.25 * (.25 + c.rgb);
              gl_FragColor = vec4(q * c.a, c.a);
            }`,
        }),
      );
    mesh.castShadow = true;
    mesh.customDepthMaterial = new MeshDepthMaterial({ map: tex, alphaTest: 0.5, side: 2 });
    this.object.add(mesh);
    return { c: canvas.getContext('2d')!, tex, mesh, u };
  }

  /** `order` puts drawn fighters in front of or behind each other. `density` is screen pixels per world unit. */
  update(density: number, order: number, flat: boolean) {
    const { view, actor, card } = this,
      { hip, chest } = view.j;
    if (actor) {
      this.near = density > (this.near ? this.close * 0.9 : this.close);
      this.hair = Math.min(1, Math.max(0.4, density / this.close / 2.4));
      view.look.stand!(view, actor);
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
      if (flat && !pressed) this.undone.crushed(actor, bones, hip.x);
      else if (lost) this.undone.headless(actor, bones, view.headAt, view.headFace, true);
      else this.undone.mend();
      view.headAt = null;
      actor.inside.update(flat ? null : view.peek, view.gnawed);
      return;
    }
    if (!card) return;
    view.ankles.forEach((p, n) => {
      const { x, y } = n ? view.j.f2 : view.j.f1;
      p.set(x, -y, 0);
    });
    const { c, mesh } = card,
      N = c.canvas.width,
      k = Math.min(N / (HALF * 2), density),
      half = N / k / 2,
      x = (hip.x + chest.x) / 2,
      y = (hip.y + chest.y) / 2;
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.clearRect(0, 0, N, N);
    c.setTransform(k, 0, 0, k, N / 2 - x * k, N / 2 - y * k);
    view.drawBody(c);
    card.tex.needsUpdate = true;
    card.u.lead.value = 10 + order * 6;
    mesh.renderOrder = Math.max(4, order);
    mesh.scale.set(half * 2, half * 2, 1);
    mesh.rotation.x = flat ? TIP : 0;
    // drawings have no sides, so one that spins never gets thinner than this
    const { turn, wide, tall } = view.warp,
      side = Math.cos(turn);
    mesh.scale.x *= wide * Math.sign(side || 1) * Math.max(0.25, Math.abs(side));
    mesh.scale.y *= tall;
    if (flat) mesh.position.set(x, -y * Math.cos(TIP) + 6, 130 + y * -Math.sin(TIP));
    else mesh.position.set(x + view.jolt, -y * tall, 0);
  }

  /** Show no more of them than the head, where a scene has put that. Returns whether there is anything to show. */
  served(density: number) {
    const { view, actor } = this;
    if (!actor || !view.headAt || !this.stood) return false;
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

  /** Turn and stretch a modelled fighter about their own middle, and swell or shrink their head. */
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
