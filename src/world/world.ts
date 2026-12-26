// The 3D scene: one three.js renderer, the stage, the lights, the floor's reflection, and the fighters in it.
import {
  Color,
  DirectionalLight,
  FogExp2,
  HalfFloatType,
  HemisphereLight,
  LinearMipmapLinearFilter,
  Mesh,
  PCFShadowMap,
  Matrix4,
  PerspectiveCamera,
  Plane,
  PointLight,
  Quaternion,
  PMREMGenerator,
  Scene,
  ShaderChunk,
  SkinnedMesh,
  Sphere,
  ShaderMaterial,
  SphereGeometry,
  Vector3,
  Vector4,
  WebGLRenderer,
  WebGLRenderTarget,
  type Object3D,
  type Texture,
} from 'three';
import type { Backdrop, Lighting } from '../backdrops.ts';
import { Camera } from '../camera.ts';
import type { FighterView } from '../fighterView.ts';
import type { Fx } from '../fx.ts';
import { LOOKS } from '../looks/index.ts';
import type { CharId } from '../moves.ts';
import { Post, type PostState } from '../post.ts';
import { TRIPS } from '../trips.ts';
import type { Stage } from '../stage.ts';
import { Between } from './between.ts';
import { insideSample } from './inside.ts';
import { screen } from './screen.ts';
import { Pools, Splashes } from './blood.ts';
import { Contact } from './contact.ts';
import { FighterBody, Sheet } from './cards.ts';
import { Shots, type Lit } from './shots.ts';
import { GoreView } from './gore3d.ts';
import { CRITTERS } from './critters.ts';
import { domeMaterial, Shared } from './materials.ts';
import { Props, type Placed, type PropId } from './props.ts';
import { Swift } from './swift.ts';

/** Where the lights are, relative to what the camera looks at. */
/** The colour of the flash of a hit. */
const HIT = '#ffb09a';

// What a lamp does to a surface takes long to work out, and three.js does so for one that is out, in shadow or behind the
// surface as well. It also looks up the shadow for what faces away. FACES says whether any light gets there: a material
// that light goes round the edges of has one of its own.
ShaderChunk.lights_fragment_begin =
  `#ifndef FACES
  #define FACES(l) (dot(geometryNormal, l) > 0.)
  #endif
  ` +
  ShaderChunk.lights_fragment_begin
    .replace(
      /RE_Direct\( directLight,/g,
      'if ( directLight.color.r + directLight.color.g + directLight.color.b > 0. && FACES(directLight.direction) ) $&',
    )
    .replace(
      /\( directLight\.visible && receiveShadow \)( \? getShadow\( directionalShadowMap)/g,
      '( directLight.visible && receiveShadow && FACES(directLight.direction) )$1',
    );

const KEY = new Vector3(-520, 760, 900),
  EYE = new Vector3(-360, 1000, -820);

export class World {
  readonly gl: WebGLRenderer;
  readonly post: Post;
  readonly shared = new Shared();
  readonly scene = new Scene();
  /** 2D effects in front of the fighters. */
  readonly front = new Sheet(20);
  private props = new Props(this.shared);
  private stage?: Stage;
  private dome: Mesh;
  private key = new DirectionalLight();
  /** Light from behind the fighters, which throws the shadows. */
  private eye = new DirectionalLight();
  private ambient = new HemisphereLight();
  private kept: Object3D[] = [];
  /** What shiny things reflect in each arena. */
  private around = new Map<Backdrop, Texture>();
  /** What the scenery reflects, which is the arena itself. */
  private within = new Map<Stage, Texture>();
  /** Lights up whoever is near a hit. */
  private hit = new PointLight(HIT, 0, 900, 1.3);
  /** Nobody looks at how deep it is, so the graphics card needn't write that to memory, at four numbers a pixel. */
  private pic = new WebGLRenderTarget(1, 1, {
    samples: 4,
    colorSpace: 'srgb',
    resolveDepthBuffer: false,
    storeMultisampledDepthBuffer: false,
  });
  private mirror = new WebGLRenderTarget(1, 1, {
    colorSpace: 'srgb',
    generateMipmaps: true,
    minFilter: LinearMipmapLinearFilter,
  });
  private under = new PerspectiveCamera();
  private nothing = new Scene();
  private speck = new WebGLRenderTarget(1, 1, { depthBuffer: false });
  /** Which of the sky and the reflection is drawn next, and where the camera was when each was last drawn. */
  private turn = 0;
  private drawnFrom = [0, 1].map(() => ({ at: new Vector3(1e9), way: new Quaternion() }));
  private cast: { view: FighterView; body: FighterBody }[] = [];
  /** Where everything was a tick ago. */
  private between = new Between();
  /** The camera of this picture. */
  private lens = new Camera().eye;
  /** What `draw` needs from the last tick, and what this picture has been drawn with. */
  private now = { x: 0, wasX: 0, time: 0, wasTime: 0, joined: false, fresh: false, zoom: 1 };
  private running: { body: Object3D; fast: number }[] = [];
  private gore = new GoreView(this.shared);
  /** What the fighters have sent at each other. */
  readonly shots = new Shots(this.shared);
  private swift = new Swift();
  private contact = new Contact(this.shared);
  private pools = new Pools(this.shared);
  /** Blood on walls and objects. */
  readonly splashes = new Splashes(this.shared);

  constructor(canvas: HTMLCanvasElement) {
    this.gl = new WebGLRenderer({
      canvas,
      alpha: false,
      antialias: false,
      depth: false, // the last step only copies a finished picture there
      powerPreference: 'high-performance',
    });
    screen.gl = this.gl;
    // a graphics card can lose everything it has been given, as when a laptop wakes up. three.js hands most of it over
    // again, but what the card had drawn for itself is gone
    canvas.addEventListener('webglcontextrestored', () => {
      this.around.clear();
      this.within.clear();
      if (this.stage) this.setStage(this.stage);
    });
    this.gl.setPixelRatio(1);
    this.gl.setClearColor(0, 0);
    // near to far, whatever things are made of: the scenery costs more to light than to switch to
    this.gl.setOpaqueSort(
      (a, b) => a.groupOrder - b.groupOrder || a.renderOrder - b.renderOrder || a.z - b.z || a.id - b.id,
    );
    this.gl.shadowMap.enabled = true;
    this.gl.shadowMap.autoUpdate = false; // the reflection and the main picture share one set of shadows
    this.gl.shadowMap.type = PCFShadowMap;
    const { shadowMap } = this.gl,
      cast = shadowMap.render;
    // see `shadows`
    shadowMap.render = (lights, of, from) => {
      if (of === this.nothing)
        cast.call(
          shadowMap,
          [this.eye, this.key, ...(this.contact.due ? [this.contact.light] : [])],
          this.scene,
          from,
        );
      else cast.call(shadowMap, lights, of, from);
    };
    this.post = new Post(this.gl);
    const { scene, eye, key, shared } = this;
    shared.mirror.value = this.mirror.texture;
    shared.sky.value = this.post.skyPic.texture;
    shared.skyAt.value = this.post.skyAt;
    shared.ground.value = this.post.groundPic.texture;
    eye.castShadow = true;
    eye.shadow.mapSize.set(2048, 2048);
    Object.assign(eye.shadow.camera, {
      left: -1150,
      right: 1150,
      top: 900,
      bottom: -700,
      near: 100,
      far: 3200,
    });
    eye.shadow.bias = -0.0006;
    eye.shadow.normalBias = 1.5;
    // fighters shade themselves and each other from the front too: a hat over a face, a fist over a chest
    key.castShadow = true;
    key.shadow.mapSize.set(2048, 2048);
    Object.assign(key.shadow.camera, {
      left: -620,
      right: 620,
      top: 420,
      bottom: -420,
      near: 300,
      far: 2400,
    });
    key.shadow.bias = -0.0005;
    key.shadow.normalBias = 1.2;
    key.shadow.radius = 2.5;
    this.dome = new Mesh(new SphereGeometry(13000, 32, 24), domeMaterial(shared));
    this.dome.frustumCulled = false;
    this.dome.renderOrder = 0.9; // last of all solid things, so that it is only worked out where it shows
    scene.add(this.dome, eye, eye.target, key, key.target, this.ambient);
    scene.add(this.hit, this.front.mesh, this.props.root, this.gore.object, this.shots.root);
    // these go along with the camera
    for (const o of [this.dome, eye, eye.target, key, key.target, this.hit]) o.userData.still = true;
    scene.matrixWorldAutoUpdate = false; // see `prepare` and `Between`
  }

  /** Soft light and glints from all around, so that nothing looks like it is in a void. */
  private environment(light: Lighting['around']) {
    const s = new Scene(),
      gen = new PMREMGenerator(this.gl);
    s.add(this.surround(light, 10));
    const { texture } = gen.fromScene(s, 0.02);
    gen.dispose();
    return texture;
  }
  private surround({ below, above, back, front }: Lighting['around'], size: number) {
    const rgb = (c: number[]) => `vec3(${c.map((v) => v.toFixed(3)).join(', ')})`;
    return new Mesh(
      new SphereGeometry(size, 32, 16),
      new ShaderMaterial({
        side: 1,
        vertexShader: `varying vec3 d; void main(){ d = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
        fragmentShader: `varying vec3 d; void main(){ vec3 n = normalize(d);
            vec3 c = mix(${rgb(below)}, ${rgb(above)}, smoothstep(-.3, .6, n.y));
            c += ${rgb(back)} * smoothstep(.8, .98, dot(n, normalize(vec3(0., .35, -1.))));
            c += ${rgb(front)} * smoothstep(.86, .97, dot(n, normalize(vec3(-.6, .75, .8))));
            gl_FragColor = vec4(c, 1.); }`,
      }),
    );
  }

  setStage(stage: Stage) {
    if (this.stage) this.scene.remove(this.stage.root);
    this.stage = stage;
    this.redraw();
    this.now.joined = false;
    // after the blood and the fighters, so that what they cover is never worked out
    stage.root.traverse((o) => {
      const { material: m } = o as Mesh;
      if (m && !o.renderOrder && ![m].flat().some((q) => q.transparent)) o.renderOrder = 0.1;
    });
    this.scene.add(stage.root);
    const { color, density } = stage.art.fog,
      { shared } = this;
    this.scene.fog = new FogExp2(color, density);
    shared.fogColor.value = new Color(color);
    shared.fogDensity.value = density;
    shared.reach.value = stage.def.half + 200;
    this.pools.resize();
    this.post.setSky(stage.art);
    shared.damp.value = stage.art.damp;
    this.relight(stage.art);
    if (!this.within.has(stage)) this.within.set(stage, this.look(stage));
    for (const m of shared.scenery) m.envMap = this.within.get(stage)!;
  }

  /** Have an arena drawn before anyone sees it, a piece at a time: whoever is on the menu now shouldn't notice either.
   *  `rest` waits for a good moment. */
  async prepare(stage: Stage, rest: () => Promise<void>) {
    const { gl, scene } = this,
      { eye } = new Camera(),
      { art, root } = stage,
      // the way it is drawn for reflections, which are kept brighter than a screen can show
      bright = new WebGLRenderTarget(1, 1, { type: HalfFloatType }),
      inside = new Scene();
    /** With this arena in place of the one that is up. */
    const swapped = <T>(go: () => T) => {
      const now = this.stage!.root,
        { fog } = scene;
      scene.remove(now);
      scene.fog = new FogExp2(art.fog.color, art.fog.density);
      const done = go();
      scene.remove(root);
      scene.add(now);
      scene.fog = fog;
      return done;
    };
    if (!this.around.has(art)) this.around.set(art, this.environment(art.light.around));
    await rest();
    // shaders, side by side with the game
    inside.fog = new FogExp2(art.fog.color, art.fog.density);
    gl.setRenderTarget(bright);
    await gl.compileAsync(root, eye, inside);
    bright.dispose();
    await rest();
    if (this.stage === stage) return;
    if (!this.within.has(stage))
      this.within.set(
        stage,
        swapped(() => this.look(stage)),
      );
    await rest();
    if (this.stage === stage) return;
    for (const m of this.shared.scenery) m.envMap ??= this.within.get(stage)!;
    gl.setRenderTarget(this.pic);
    await swapped(() => gl.compileAsync(root, eye, scene));
    await rest();
    if (this.stage === stage) return;
    // and once for real, since the graphics card only finishes a shader when something is drawn with it
    swapped(() => {
      scene.add(root);
      scene.updateMatrixWorld();
      this.shadows(eye);
      gl.setRenderTarget(this.pic);
      gl.render(scene, eye);
    });
    this.redraw();
  }

  /** The arena as seen from the middle of it, for its own metal and wet stone to reflect. */
  private look(stage: Stage) {
    const s = new Scene(),
      gen = new PMREMGenerator(this.gl),
      far = this.surround(stage.art.light.around, 11000);
    s.fog = this.scene.fog;
    s.add(far, stage.root);
    const { texture } = gen.fromScene(s, 0.01, 20, 14000, { size: 128, position: new Vector3(0, 260, 60) });
    gen.dispose();
    this.scene.add(stage.root);
    far.geometry.dispose();
    far.material.dispose();
    return texture;
  }

  private relight(art: Backdrop) {
    const { key, back, ambient, around, drawn } = art.light,
      { shared } = this;
    this.key.color.set(key[0]);
    this.eye.color.set(back[0]);
    this.eye.intensity = back[1];
    this.ambient.color.set(ambient[0]);
    this.ambient.groundColor.set(ambient[1]);
    this.ambient.intensity = ambient[2];
    if (!this.around.has(art)) this.around.set(art, this.environment(around));
    this.scene.environment = this.around.get(art)!;
    shared.shade.value.set(...drawn.shade);
    shared.bounce.value.set(...drawn.bounce);
    shared.rim.value.set(...drawn.rim);
  }

  setCast(views: FighterView[]) {
    const was = this.cast;
    for (const { view, body } of was) {
      if (views.includes(view)) continue; // still here
      this.scene.remove(body.object);
      body.dispose();
    }
    this.cast = views.map(
      (view) => was.find((c) => c.view === view) ?? { view, body: new FighterBody(view) },
    );
    // three.js wants to know how far a figure reaches before it first draws it, to sort by distance. Going through all
    // corners of a fighter for that takes 10 ms, in the middle of the fight for what only turns up then.
    for (const { body } of this.cast)
      body.object.traverse((o) => {
        if (o instanceof SkinnedMesh) o.boundingSphere ??= new Sphere();
      });
    this.scene.add(...this.cast.map((c) => c.body.object));
  }

  /** Load every fighter onto the graphics card now, so that the first fight doesn't stutter. */
  warm(ids: CharId[]) {
    this.post.warm();
    const actors = ids.flatMap((id) => LOOKS[id].actor()),
      all = actors.map((a) => a.object);
    this.gore.show({ organs: [{ kind: 'tooth', at: new Matrix4() }], cords: [] });
    // what turns up in the middle of a fight can't make it wait
    this.props.set([...Object.keys(CRITTERS), 'sticks'].map((id) => ({ id: id as PropId, x: 0, y: -100 })));
    this.shots.sample();
    // gore and splashes too, which are kept so that the graphics card doesn't forget them
    this.kept = [this.splashes.sample(), insideSample(), ...ids.map((id) => LOOKS[id].butcher().sample())];
    all.push(...this.kept);
    this.scene.add(...all);
    this.gl.setRenderTarget(this.pic);
    const { eye } = new Camera();
    // the graphics card only finishes a shader when something is drawn with it, so nothing may hide
    const hidden: Object3D[] = [];
    for (const o of all)
      o.traverse((q) => {
        if (!q.visible) hidden.push(q);
        q.visible = true;
      });
    // hands over all shaders at once, so that they are prepared side by side
    this.gl.compile(this.scene, eye);
    this.scene.updateMatrixWorld();
    // shadows have shaders of their own, which depend on where they are drawn from
    this.shadows(eye);
    this.gl.setRenderTarget(this.pic);
    this.gl.render(this.scene, eye);
    this.swift.warm(
      this.gl,
      eye,
      actors.map((a) => a.swift),
    );
    for (const o of hidden) o.visible = false;
    this.scene.remove(...all);
    this.props.set([]);
  }

  /** The solid props of a cutscene or a surprise, for this frame. */
  set(placed: Placed[]) {
    this.props.set(placed);
  }

  /** A burst of light on the fight line. y is down, as in the fight rules. */
  flash(x: number, y: number, power: number) {
    this.hit.position.set(x, Math.max(60, -y), 170);
    this.hit.intensity = Math.min(1.6, power) * 5200;
    this.hit.color.set(HIT);
  }

  /** Light from something that burns, unless a hit is brighter right now. */
  glow({ x, y, power, tint }: Lit) {
    if (this.hit.intensity > power * 5200) return;
    this.flash(x, y, power * (0.9 + 0.1 * Math.sin(this.shared.time.value * 40)));
    this.hit.color.copy(tint);
  }

  /** Draw the shadows, before any picture. In the middle of one, the graphics card would have to put aside all that it
   *  has of it and fetch it again, which takes about 2 ms. three.js only draws shadows as part of a picture, so this
   *  asks for a picture of nothing. */
  private shadows(lens: PerspectiveCamera) {
    const { gl } = this;
    for (const { body } of this.cast) body.casting(true);
    this.gore.detail(false);
    gl.shadowMap.needsUpdate = true;
    gl.setRenderTarget(this.speck);
    gl.render(this.nothing, lens);
    for (const { body } of this.cast) body.casting(false);
    this.gore.detail(true);
    this.contact.darken(gl);
  }

  /** The sky and the reflection are out of date. */
  private redraw() {
    for (const { at } of this.drawnFrom) at.setScalar(1e9);
  }

  resize(w: number, h: number) {
    this.gl.setSize(w, h, false);
    this.pic.setSize(w, h);
    this.mirror.setSize(Math.round(w * 0.36), Math.round(h * 0.36));
    this.post.resize(w, h);
    this.redraw();
    this.front.resize(w, h);
  }

  /** Put all blood and guts where they are now. */
  /** `loose` is whether what has come off them shows. Close to an open body it would only be in the way. */
  bleed(fx: Fx, density: number, loose = true) {
    this.gore.update(fx, density);
    this.gore.object.visible = loose;
    this.pools.update(this.gl, fx.stains, fx.wiped);
    if (fx.wiped) this.splashes.wipe();
    fx.wiped = false;
    for (const { body } of this.cast) body.soak(this.gl);
  }

  /** Put everything where this tick has it. `seen` lists the fighters who show. `flat` ones have been squashed onto the
   *  floor. */
  arrange(cam: Camera, p: PostState, seen: { i: number; flat: boolean }[], px: number) {
    const { scene, shared, eye, key, now } = this,
      stage = this.stage!;
    this.between.settle();
    shared.spill.value = p.spill;
    // the haze belongs to the arena, and goes with it
    shared.gone.value = p.gone;
    shared.goneAt.value = cam.x;
    if (p.world) shared.edge.value.fromArray(TRIPS[p.world].edge);
    shared.fogDensity.value = stage.art.fog.density * (1 - p.gone);
    (scene.fog as FogExp2).density = shared.fogDensity.value;
    for (const { body } of this.cast) body.object.visible = false;
    shared.loom.value.z = 0;
    seen.forEach(({ i, flat }) => {
      const { view, body } = this.cast[i];
      body.object.visible = true;
      body.update(px * cam.z, flat);
      shared.feet.value[i].set(view.j.hip.x, view.shadow);
      const { k, wide } = view.loom;
      if (k) shared.loom.value.set(view.j.hip.x, wide * (0.5 + 0.5 * k), 0.4 + 0.5 * k);
    });
    for (const i of [0, 1])
      if (!seen.some((o) => o.i === i)) {
        // there may still be a head
        const { body } = this.cast[i];
        body.object.visible = body.served(px * cam.z);
        shared.feet.value[i].y = 0;
      }
    // it is out once it can't be seen any more
    this.hit.intensity = this.hit.intensity > 1 ? this.hit.intensity * 0.8 : 0;
    const dim = 1 - p.cine * 1.1;
    key.intensity = stage.art.light.key[1] * (1 - p.cine * 0.5) * (1 + p.show * 0.9);
    eye.intensity = stage.art.light.back[1] * (1 + p.show * 0.8);
    // an ultimate lights the fighters in its own colour, most of all from behind
    const own = new Color(...p.dye).multiplyScalar(1 / Math.max(...p.dye));
    key.color.set(stage.art.light.key[0]).lerp(own, p.wash * 0.3);
    eye.color.set(stage.art.light.back[0]).lerp(own, p.wash * 0.85);
    scene.environmentIntensity = 0.42 * dim * (1 + p.show * 1.1);
    for (const m of shared.scenery) m.envMapIntensity = 0.75 * dim;
    this.running = seen.flatMap(({ i }) => this.cast[i].body.swift);
    // the sky and the reflection take turns, since both know where they were seen from. A cut needs both.
    this.turn = 1 - this.turn;
    scene.updateMatrixWorld();
    Object.assign(now, { wasX: now.x, x: cam.x, wasTime: now.time, time: p.time, fresh: true });
    now.zoom = px * cam.z;
    now.joined = this.between.keep(scene, cam.eye);
  }

  /** The rules are about to go on, from where they left everything. */
  settle() {
    this.between.settle();
  }

  /** Draw a picture that is `k` of the way from the last tick to this one. Returns how far it is really, which is all
   *  the way if there is nothing to join up. */
  draw(p: PostState, k = 1): number {
    const { gl, scene, shared, eye, key, lens, now, dome } = this,
      { fresh } = now,
      stage = this.stage!;
    if (!now.joined) k = 1;
    now.fresh = false;
    this.between.put(k, lens);
    const x = now.wasX + (now.x - now.wasX) * k;
    shared.time.value = now.wasTime + (now.time - now.wasTime) * k;
    shared.skyMid.value
      .copy(lens.position)
      .add(new Vector3(0, stage.art.skyHeight / 1.539, -1).multiplyScalar(6000));
    eye.target.position.set(x, 0, 0);
    eye.position.copy(EYE).add(eye.target.position);
    key.target.position.set(x, 150, 0);
    key.position.copy(KEY).add(key.target.position);
    dome.position.copy(lens.position);
    for (const o of [eye, eye.target, key, key.target, dome]) o.updateMatrixWorld();

    // the reflection costs more than the sky, so what is dark under things is redrawn along with the sky
    this.contact.aim(x, fresh && !this.turn);
    this.shadows(lens);
    this.drawnFrom.forEach((was, i) => {
      if (
        !(fresh && i === this.turn) &&
        was.at.distanceTo(lens.position) < 60 &&
        was.way.angleTo(lens.quaternion) < 0.05
      )
        return;
      was.at.copy(lens.position);
      was.way.copy(lens.quaternion);
      if (i) this.reflect(lens, stage);
      else this.post.paintSky(p, lens, shared.reach.value);
    });
    gl.setRenderTarget(this.pic);
    gl.render(scene, lens);
    const blur = this.swift.draw(gl, lens, now.zoom, this.running, k);
    this.post.render(this.pic.texture as Texture, p, blur ? this.swift : null, k === 1);
    return k;
  }

  /** Draw the scene from below the floor, looking up, as the floor mirrors it. */
  private reflect(lens: PerspectiveCamera, stage: Stage) {
    const { under, gl, scene, shared } = this,
      flip = (q: Vector3) => q.setY(-q.y),
      ahead = new Vector3(0, 0, -1).applyQuaternion(lens.quaternion);
    under.position.copy(flip(lens.position.clone()));
    under.lookAt(under.position.clone().add(flip(ahead)));
    under.updateMatrixWorld();
    under.projectionMatrix.copy(lens.projectionMatrix);
    shared.mirrorAt.value
      .set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1)
      .multiply(under.projectionMatrix)
      .multiply(under.matrixWorldInverse);
    // tilt the near plane so that nothing under the floor is drawn (Lengyel's oblique clipping)
    const plane = new Plane(new Vector3(0, 1, 0), 0).applyMatrix4(under.matrixWorldInverse),
      c = new Vector4(plane.normal.x, plane.normal.y, plane.normal.z, plane.constant),
      m = under.projectionMatrix.elements,
      q = new Vector4(
        (Math.sign(c.x) + m[8]) / m[0],
        (Math.sign(c.y) + m[9]) / m[5],
        -1,
        (1 + m[10]) / m[14],
      );
    c.multiplyScalar(2 / c.dot(q));
    m[2] = c.x;
    m[6] = c.y;
    m[10] = c.z + 1;
    m[14] = c.w;
    under.projectionMatrixInverse.copy(under.projectionMatrix).invert();
    for (const o of stage.scenery.unreflected) o.visible = false;
    shared.dim.value = true;
    for (const { body } of this.cast) body.outline(false);
    this.gore.detail(false);
    gl.setRenderTarget(this.mirror);
    gl.render(scene, under);
    for (const o of stage.scenery.unreflected) o.visible = true;
    shared.dim.value = false;
    for (const { body } of this.cast) body.outline(true);
    this.gore.detail(true);
  }
}
