// The worlds that ultimates open. The arena melts away behind the fighters, and one of these is there instead: a sky,
// and what the floor turns into. Looks only. World.render and Post draw them, and main.ts decides when.

import type { Placed } from './world/props.ts';

export interface Trip {
  /** GLSL that defines two things, with everything in SKY (post.ts) and HELP at hand.
   *  `vec3 sky(vec2 q)`: q is in screen heights, x = 0 is straight ahead and y = 0 the horizon. Light over 1 glows.
   *  `vec4 ground(vec2 p)`: the colour of the floor at a place in the arena, x across and y towards the viewer, and
   *  how much that shines by itself. */
  glsl: string;
  /** What burns at the edge of the arena as it melts, in linear light. */
  edge: [number, number, number];
  /** What stands or floats about in it, well behind the fighters. It comes up as the world opens. t is in frames, and
   *  turn is as in HELP. */
  set?(t: number, turn: number): Placed[];
}
/** Things that hang in the air in a row, bobbing and tumbling. */
const adrift = (id: Placed['id'], many: number, s: number, t: number, spin = 1, rattle = 0): Placed[] =>
  Array.from({ length: many }, (_, i) => ({
    id,
    x: (i - (many - 1) / 2) * (1700 / many) + Math.sin(t * 0.007 + i * 2) * 50,
    y: -290 - 100 * Math.sin(i * 2.4) + Math.sin(t * 0.02 + i * 1.7) * 26,
    z: -330 - 50 * Math.sin(i * 1.3),
    s: s * (0.8 + 0.4 * Math.abs(Math.sin(i * 1.9))),
    rx: t * 0.011 * spin + i,
    ry: t * 0.017 * spin + i * 2,
    rz: Math.sin(t * 1.4 + i) * 0.3 * rattle,
  }));

/** What a world can use on top of the noise and colours that every sky has.
 *  since: frames into the scene, 0 while it is announced. beat: 1 at a blow, and then less and less.
 *  turn: 0, then 1 once the scene has reached Show.turns. calm: 1 when flashing and motion are reduced. */
export const HELP = /* glsl */ `
  uniform float since, beat, turn, calm;
  const float TAU = 6.28318;
  // how far to the nearest point of a loose grid, and how much further to the next: small along the cracks
  vec2 cells(vec2 p) {
    vec2 i = floor(p), f = fract(p), d = vec2(9.);
    for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
      vec2 g = vec2(x, y), c = i + g; float r = length(g + vec2(h(c + 7.1), h(c + 3.7)) * .8 + .1 - f);
      d = r < d.x ? vec2(r, d.x) : vec2(d.x, min(d.y, r));
    }
    return vec2(d.x, d.y - d.x);
  }
  float line(vec2 p, vec2 a, vec2 b) { vec2 d = b - a; return length(p - a - d * clamp(dot(p - a, d) / dot(d, d), 0., 1.)); }
  // soft edge, 1 inside
  float in_(float d, float w) { return smoothstep(w, -w, d); }
`;

const noon = /* glsl */ `
  vec3 dirt(vec2 p) {
    vec2 c = cells(p * .0105 + fbm(p * .004) * .8);
    float crack = smoothstep(.1, .02, c.y);
    vec3 col = mix(vec3(.5, .27, .1), vec3(.24, .1, .05), fbm(p * .012)) * (.62 + .5 * n(p * .16) * n(p * .5));
    return mix(col, vec3(.05, .008, .006), crack);
  }
  vec4 ground(vec2 p) {
    vec2 c = cells(p * .0105 + fbm(p * .004) * .8);
    float deep = smoothstep(.045, .0, c.y) * smoothstep(.35, .75, n(p * .005 + time * .2));
    return vec4(mix(dirt(p), vec3(1.3, .3, .03), deep * (.35 + .65 * beat)), deep * (.3 + beat));
  }
  float hand(vec2 s, float a, float l, float w) { return in_(line(s, vec2(0.), vec2(sin(a), cos(a)) * l) - w, .004); }
  // flat-topped hills, and how high they are at x
  float mesa(float x, float s) { float k = n(vec2(x * s, s)); return smoothstep(.42, .5, k) * .55 + smoothstep(.62, .67, k) * .45; }
  vec3 sky(vec2 q) {
    float soft = 1. - .7 * calm;
    q += vec2(sin(q.y * 46. - time * 6.), cos(q.x * 23. + time * 3.)) * (.004 + .012 * beat) * soft * smoothstep(.6, -.05, q.y);
    vec2 s = q - vec2(0., .33); float r = length(s), a = atan(s.x, s.y), R = .205 * (1. + .1 * beat * soft);
    // heat rolls off the sun in rings
    float ring = sin(r * 26. - time * 3. - beat * 3. * soft) * .5 + .5;
    vec3 c = mix(vec3(1., .34, .04), vec3(.34, .05, .06), smoothstep(.12, .6, r));
    c = mix(c, vec3(.03, .15, .17), smoothstep(.5, 1.25, r));
    c *= .55 + .3 * smoothstep(.35, .65, ring);
    c += vec3(.45, .13, .01) * smoothstep(.5, 1., sin(a * 22. + time * .5 + fbm(s * 4.) * 2.)) * smoothstep(1.1, .2, r) * .5;
    // the sun is a clock, and it is nearly time
    vec3 face = mix(vec3(1.5, 1.02, .42), vec3(1.25, .4, .04), smoothstep(.2, 1., r / R)) * (.8 + .25 * fbm(s * 18. + time * .3));
    float tick = in_(abs(fract(a / TAU * 12. + .5) - .5) * TAU / 12. * r - .006, .003) * step(R * .74, r) * step(r, R * .92);
    float left = 1. - clamp(since / 124., 0., 1.);
    float ink = max(tick, max(hand(s, -left * TAU, R * .72, .006), hand(s, -left * TAU / 12. - .02 * left, R * .46, .0095)));
    ink = max(ink, max(in_(r - .016, .003), in_(abs(r - R * .97) - .005, .003)));
    face = mix(face, vec3(.05, .006, .01), ink);
    c = mix(c + vec3(.9, .3, .04) * .035 / (abs(r - R) + .06), face, in_(r - R, .004));
    // hills of raw meat, layer on layer of it
    for (int i = 0; i < 2; i++) {
      float f = float(i), s_ = 2.1 + f * 1.5, top = (.2 - f * .075) * mesa(q.x + f * 7.3, s_) + .018 + .008 * n(q * 30.);
      float seam = sin((q.y * 95. + fbm(vec2(q.x * 7. + f * 5., q.y * 11.)) * 9.));
      vec3 meat = mix(vec3(.26, .008, .02), vec3(.85, .5, .4), smoothstep(.62, .9, seam)) * (.55 + .6 * n(vec2(q.x * 60., q.y * 9.)));
      meat += vec3(.8, .5, .3) * smoothstep(.8, .95, n(q * vec2(90., 40.))) * .25; // wet
      meat = mix(meat, vec3(.8, .22, .06), .2 - f * .16) * (.55 + .6 * smoothstep(top - .05, top, q.y));
      c = mix(c, meat, in_(q.y - top, .003));
    }
    if (q.y < 0.) { float d = 170. / (-q.y + .012); c = mix(dirt(vec2(q.x * d, -d)) * .8, vec3(.75, .2, .03), smoothstep(-.12, 0., q.y)); }
    return c;
  }`;

const ballpark = /* glsl */ `
  vec4 ground(vec2 p) {
    float mown = step(.5, fract((p.x + p.y * .35) / 190.)), blade = n(p * vec2(.45, .16)) * .6 + n(p * .9) * .4;
    vec3 c = mix(vec3(.014, .085, .06), vec3(.03, .17, .085), mown) * (.35 + 1.25 * blade * blade * 1.5);
    // the infield, and the lines that matter
    float d = abs(p.x) + abs(p.y) * 1.7, dirt = smoothstep(14., -14., abs(d - 520.) - 58. + (n(p * .03) - .5) * 26.);
    c = mix(c, vec3(.3, .13, .065) * (.7 + .6 * n(p * .2)), dirt);
    float chalk = smoothstep(3., 0., abs(d - 520.) - 5.) * smoothstep(.2, .5, n(p * .13) + .2);
    return vec4(mix(c, vec3(.1, .42, .62), chalk), chalk * (.55 + .5 * beat));
  }
  vec3 eye(vec2 e, float id) {
    // everyone looks at whatever has just been hit
    float shut = smoothstep(.97, 1., sin(time * (.8 + id) + id * 40.)), lid = mix(1. + .35 * beat, .05, shut);
    float sh = abs(e.y) - lid * .3 * (1. - pow(abs(e.x) / .46, 2.));
    vec2 ip = e - look * vec2(.17, .08) - (vec2(h(vec2(id, 1.)), h(vec2(id, 2.))) - .5) * .06; float r = length(ip);
    vec3 c = mix(vec3(.72, .76, .85), vec3(.6, .06, .08), smoothstep(.1, .46, abs(e.x)) * (.3 + .4 * id));
    c = mix(c, pal(id * .6 + .45) * .9 + .05, in_(r - .17, .02)); c = mix(c, vec3(.004), in_(r - .085 * (1. + .5 * beat), .015));
    c += in_(length(ip - vec2(-.05, .06)) - .025, .015);
    return mix(vec3(.012, .012, .035), c, in_(sh, .03) * step(abs(e.x), .46));
  }
  vec3 sky(vec2 q) {
    float soft = 1. - .7 * calm, t = time * .12;
    // space, turning slowly round the moon
    vec2 m = q - vec2(0., .47), g = rot(t + length(m) * 2.6) * m; float r = length(m);
    float arm = fbm(vec2(atan(g.y, g.x) * 1.6 + 9., r * 4.));
    vec3 c = mix(vec3(.004, .008, .04), vec3(.03, .1, .42), smoothstep(.35, .8, arm) * smoothstep(1.3, .1, r));
    c += vec3(.24, .03, .34) * smoothstep(.45, .85, fbm(g * 3.4 + 4.)) * .6;
    vec2 sg = g * 44., si = floor(sg); float st = h(si); c += step(.93, st) * in_(length(fract(sg) - .5) - .09, .08) * (.5 + .5 * sin(time * 3. + st * 90.)) * vec3(.8, .9, 1.2);
    // a baseball for a moon. It bleeds along the seams
    float R = .15 * (1. + .07 * beat * soft); vec2 b = rot(.35 + sin(time * .4) * .15) * m / R; float br = length(b);
    if (br < 1.02) {
      vec3 ball = vec3(.72, .71, .68) * (.35 + .75 * clamp(dot(vec3(b, sqrt(max(0., 1. - br * br))), normalize(vec3(-.5, .5, .75))), 0., 1.)) * (.86 + .2 * fbm(b * 7.));
      for (float k = -1.; k < 2.; k += 2.) {
        vec2 w = b - vec2(k * 1.22, 0.); float seam = abs(length(w) - .8), wa = atan(w.y, w.x);
        ball = mix(ball, vec3(.6, .01, .02), max(in_(seam - .018, .015), in_(abs(fract(wa * 7. + seam * k * 2.4) - .5) - .11, .06) * in_(seam - .11, .02)));
        ball = mix(ball, vec3(.42, .0, .012), in_(abs(b.x - k * .47 - .03 * sin(b.y * 7. + k)) - .035 * n(vec2(b.y * 3., k)), .02) * smoothstep(.2, -.1, b.y));
      }
      c = mix(c, ball, in_(br - 1., .02));
    }
    c += vec3(.12, .2, .5) * .02 / (abs(r - R) + .05);
    // the stands go round, and everyone has come to watch
    float bowl = q.y - .055 * q.x * q.x, rows = 5.;
    float top = .265, v = bowl / top;
    if (v > 0. && v < 1.) {
      float row = floor(v * rows), wide = .066 + .016 * row, x = q.x / wide + row * .5 + 40.;
      vec2 e = vec2(fract(x) - .5, (fract(v * rows) - .46 - .07 * sin(time * 5. + floor(x) * .7 + row) * soft) * (top / rows / wide));
      c = eye(e, h(vec2(floor(x), row))) * mix(.42, .22, v) * (1. + .8 * beat * soft);
    }
    c = mix(c, vec3(.35, .5, .9), in_(abs(v - 1.) - .012, .008));
    // floodlights
    for (float k = -3.; k < 4.; k += 2.) {
      vec2 l = q - vec2(k * .37, .4 + .018 * k * k);
      c = mix(c, vec3(.01, .012, .03), in_(abs(l.x) - .006, .002) * step(l.y, 0.) * step(.2, v));
      vec2 cell = l / .026; bool on = abs(l.x) < .065 && abs(l.y) < .039;
      if (on) c = mix(vec3(.02), vec3(1.4, 1.5, 1.7), in_(length(fract(cell) - .5) - .3, .12));
      c += vec3(.35, .5, .95) * .006 / (dot(l, l) * vec2(1., 1.6).y + .012);
      float ray = abs(l.x + k * .5 * l.y) / (.05 - l.y * .35); c += vec3(.1, .16, .34) * smoothstep(1., .0, ray) * step(l.y, 0.) * smoothstep(-.5, 0., l.y);
    }
    if (q.y < 0.055 * q.x * q.x) { float d = 170. / (max(0., -q.y) + .02); c = mix(ground(vec2(q.x * d, -d)).rgb * .9, vec3(.02, .03, .1), smoothstep(-.03, .02, q.y)); }
    return c;
  }`;

const funeral = /* glsl */ `
  // the heart of whoever this is. It is quicker every round
  float pump() { float k = fract(time * 1.05 + since * since * .00022); return exp(-k * 6.) + .6 * exp(-abs(k - .28) * 16.); }
  float lobe(vec2 p) { p.x = abs(p.x); p.y += p.x * p.x * .55 - .1 * p.x; float w = .2 * (1. - p.x * .62) * smoothstep(.0, .12, p.x + .04); return max(abs(p.y) - w, p.x - 1.35); }
  // what the ring stands on
  vec3 flesh(vec2 p) {
    vec2 c = cells(p * .016 + fbm(p * .006)); float vein = smoothstep(.06, .0, abs(fbm(p * .009 + 5.) - .48));
    return mix(vec3(.012, .06, .045), vec3(.05, .2, .13), smoothstep(.55, .1, c.x)) * (.5 + .8 * fbm(p * .02)) + vec3(.12, .75, .25) * vein * (.15 + .5 * pump());
  }
  vec4 ground(vec2 p) {
    // canvas, pulled tight, and never washed
    float weave = .86 + .14 * sin(p.x * 1.5) * sin(p.y * 1.5);
    vec3 c = mix(vec3(.16, .24, .2), vec3(.5, .56, .44), smoothstep(-240., 160., p.y)) * weave * (.55 + .7 * fbm(p * .008));
    float old = smoothstep(.5, .7, fbm(p * .011 + 3.)); c = mix(c, vec3(.11, .035, .025), old * .85);
    c = mix(c, vec3(.015, .13, .08), smoothstep(4., -4., abs(p.y + 175.) - 13.));
    c = mix(c, vec3(.012, .06, .045), smoothstep(.02, -.02, lobe((p - vec2(0., 60.)) * vec2(1., -1.7) / 210.)) * .9);
    float out_ = smoothstep(-246., -252., p.y);
    return vec4(mix(c, flesh(p), out_), out_ * .25);
  }
  vec3 sky(vec2 q) {
    float soft = 1. - .6 * calm, b = pump() * soft;
    vec2 s = (q - vec2(0., .2)) * vec2(.8, 1.); s *= 1. - .06 * b * exp(-length(s));
    float a = atan(s.x, s.y), r = pow(pow(abs(s.x), 2.6) + pow(abs(s.y), 2.6), 1. / 2.6) + .001, z = .34 / r;
    float deep = z * 3.1 + time * .2;
    // walls of muscle, with light in the veins
    float fibre = fbm(vec2(a * 5., deep * 3. + sin(a * 3.) * .6)), fold = fbm(vec2(a * 2. + 5., deep * 1.3) + fibre);
    vec3 c = mix(vec3(.004, .05, .042), vec3(.03, .26, .17), fold) * (.55 + .8 * fibre);
    float vein = smoothstep(.05, .0, abs(fbm(vec2(a * 3.2 + 2., deep * 1.7)) - .47)) ;
    c += vec3(.25, 1.2, .35) * vein * (.12 + .75 * b + .5 * beat) * smoothstep(5., 1., z);
    c += vec3(.5, .9, .6) * smoothstep(.72, .8, fibre * fold * 2.1) * .3; // wet
    // ribs, one after the other, from the spine overhead round to the front
    float k = fract(deep), row = floor(deep), bend = .5 + .16 * cos(a) ;
    float d = abs(k - bend) - .12 * (1. + .3 * sin(row * 7.) + .12 * n(vec2(a * 9., row))) , open = smoothstep(2.75, 2.35, abs(a));
    float round_ = sqrt(clamp(-d / .13, 0., 1.));
    vec3 bone = mix(vec3(.16, .14, .07), vec3(.74, .7, .46), round_) * (.5 + .6 * n(vec2(a * 34., deep * 6.)));
    bone = mix(bone, vec3(.2, .012, .012), smoothstep(.5, .72, fbm(vec2(a * 6. + row * 3., deep * 2.))) * .8); // not picked clean
    c *= 1. - .7 * smoothstep(.12, 0., d) * open;
    c = mix(c, bone, in_(d, .02) * open);
    c = mix(c, bone * .8, in_(abs(a) - .15 - .07 * smoothstep(.3, .1, abs(k - .1)), .02) * step(.0, s.y));
    // it gets dark in there, except for what beats at the far end
    c *= smoothstep(7., 1.2, z) * (.55 + .5 * b + .25 * beat);
    vec2 hq = s / (.1 * (1. + .22 * b)); float heart = length(hq * vec2(1., .9) + vec2(.12 * hq.y, 0.)) - .75 + .22 * abs(hq.x) - .15 * hq.y;
    vec3 hc = mix(vec3(.5, .012, .03), vec3(1.2, .16, .1), smoothstep(.0, -.6, heart) * (.4 + .8 * b)) * (.6 + .7 * fbm(hq * 3.));
    c = mix(c, hc, in_(heart, .06)); c += vec3(.75, .1, .06) * (.012 + .03 * b) / (r + .05) * (1. - in_(heart, .06));
    if (q.y < 0.) c = mix(c, flesh(vec2(q.x, -1.) * 170. / (-q.y + .02)) * .8, smoothstep(0., -.05, q.y));
    return c;
  }`;

const slumber = /* glsl */ `
  vec4 ground(vec2 p) {
    // a quilt, stitched together from whatever there was
    vec2 g = p / 150. + vec2(0., .3), i = floor(g), f = fract(g) - .5; float id = h(i + 3.), puff = (1. - pow(abs(f.x) * 2., 4.)) * (1. - pow(abs(f.y) * 2., 4.));
    vec3 a = mix(vec3(.1, .05, .34), vec3(.32, .2, .55), step(.5, id)), b = mix(a * .4, vec3(.05, .16, .42), step(.72, id));
    a = mix(a, vec3(.42, .22, .08), turn); b = mix(b, vec3(.3, .03, .1), turn);
    vec2 w = fract(f * 6.) - .5; float pat = id < .3 ? step(0., w.x * w.y) : id < .55 ? step(0., w.x) : id < .8 ? step(length(w), .28) : step(.5, fract((f.x + f.y) * 5.));
    vec3 c = mix(a, b, pat) * (.35 + .75 * puff);
    float seam = min(.5 - abs(f.x), .5 - abs(f.y)), run = abs(f.x) > abs(f.y) ? f.y : f.x;
    c = mix(c, vec3(.75, .7, .85), smoothstep(.012, .004, abs(seam - .045)) * step(.45, fract(run * 11.)));
    return vec4(c, .0);
  }
  // a clock that has given up keeping its shape
  vec4 clock(vec2 p, float R, float id) {
    p += vec2(sin(time * 34. + id), cos(time * 29. + id)) * .008 * turn * (1. - calm);
    float slump = 1. - turn * .85; p.y += slump * (p.x * p.x * 1.6 / R * step(0., p.x) + .02 * sin(p.x / R * 5. + time + id));
    float drip = slump * R * .8 * pow(max(0., n(vec2(p.x / R * 3.2 + id, 1.)) - .35), 1.) * step(p.y, 0.) * (1. + .3 * sin(time * .7 + id));
    vec2 f = vec2(p.x, p.y < 0. ? p.y * R / (R + drip * 2.) : p.y); float r = length(f), a = atan(f.x, f.y);
    vec3 c = mix(vec3(.62, .58, .55), vec3(.36, .3, .45), r / R);
    float tick = in_(abs(fract(a / TAU * 12. + .5) - .5) * TAU / 12. * r - .05 * R, .015 * R) * step(.68 * R, r) * step(r, .84 * R);
    float w = time * mix(.5, 26., turn) + id * 2.;
    tick = max(tick, max(in_(line(f, vec2(0.), vec2(sin(w), cos(w)) * R * .66) - .035 * R, .02 * R), in_(line(f, vec2(0.), vec2(sin(w * .083), cos(w * .083)) * R * .42) - .055 * R, .02 * R)));
    c = mix(c, vec3(.015, .008, .03), tick);
    c = mix(c, mix(vec3(.5, .3, .07), vec3(.95, .7, .25), .5 + .5 * sin(a * 2. + 1.)), in_(abs(r - .93 * R) - .07 * R, .015 * R));
    return vec4(c, in_(r - R, .012 * R));
  }
  vec3 sky(vec2 q) {
    float soft = 1. - .75 * calm; vec2 m = q - vec2(.0, .4); float r = length(m), a = atan(m.y, m.x);
    // the night goes round and round
    float swirl = fbm(rot(r * 3.4 - time * .16) * m * 3.2 + time * .05), arms = sin(a * 3. + r * 15. - time * .55 + swirl * 4.);
    vec3 c = mix(vec3(.02, .012, .11), vec3(.16, .07, .5), smoothstep(.2, .85, swirl)); c += vec3(.05, .14, .42) * smoothstep(.55, 1., arms) * .55;
    vec2 sg = rot(-time * .02) * m * 17., si = floor(sg); float id = h(si + 2.), sr = length(fract(sg) - .5);
    c += step(.84, id) * vec3(1., .9, .6) * (.004 / (sr * sr + .006)) * (.5 + .5 * sin(time * 1.7 + id * 60.)) * smoothstep(.5, .2, sr);
    // and then it is morning
    float ring = sin(r * 34. - time * 15. * soft - beat * 4.); vec3 loud = mix(vec3(.5, .025, .07), vec3(1.05, .46, .04), smoothstep(-.25, .25, ring)) * (.32 + .5 * exp(-r * 1.3) + .25 * beat * soft);
    c = mix(c, loud, turn);
    // the moon has the same trouble as everyone
    float R = .17 * (1. + .22 * turn + .08 * beat * soft); vec2 b = m / R + vec2(sin(time * 41.), cos(time * 37.)) * .03 * turn * soft; float br = length(b);
    float bite = mix(length(b - vec2(.52, .16)) - .84, 9., turn), lit = max(br - 1., -bite);
    vec3 cheese = vec3(.86, .78, .56) * (.62 + .45 * fbm(b * 4. + 2.)) * (1. - .35 * br);
    vec2 e = b - vec2(-.56 + .56 * turn, .1); e /= mix(.62, 1.25, turn);
    float lash = in_(abs(length(e - vec2(0., .16)) - .26) - .028, .02) * step(e.y, .02); // shut
    lash = max(lash, in_(abs(fract(atan(e.x, -e.y + .16) * 4.5) - .5) - .12, .06) * step(abs(length(e - vec2(0., .16)) - .31), .05) * step(e.y, -.02));
    float ir = length(e); vec3 awake = mix(vec3(.85, .8, .76), vec3(.7, .02, .03), smoothstep(.5, .7, n(vec2(atan(e.y, e.x) * 9., ir * 4.)) * smoothstep(.15, .62, ir) + .16));
    awake = mix(awake, vec3(.32, .1, .75), in_(ir - .3, .02)); awake = mix(awake, vec3(.004), in_(ir - .1 - .05 * beat, .02));
    cheese = mix(cheese, vec3(.07, .03, .1), lash * (1. - turn)); cheese = mix(cheese, awake, in_(ir - .62, .02) * turn);
    c += mix(vec3(.4, .34, .5), vec3(1., .4, .1), turn) * .022 / (abs(br - 1.) * R + .06);
    c = mix(c, cheese, in_(lit, .025));
    for (int i = 0; i < 4; i++) {
      float f = float(i), side = i % 2 == 0 ? -1. : 1.;
      vec4 k = clock(rot(side * .25 + .12 * sin(time * .4 + f * 2.)) * (q - vec2(side * (.44 + .33 * floor(f * .5)), .33 + .13 * sin(f * 2.4) + .02 * sin(time * .6 + f))), .1 - .012 * f, f * 1.7);
      c = mix(c, k.rgb * mix(vec3(.6, .55, .9), vec3(1., .75, .5), turn), k.a);
    }
    // clouds, all the way out
    for (int i = 0; i < 4; i++) {
      float f = float(i), top = .1 - f * .055 + .06 * (fbm(vec2(q.x * (2.6 - f * .3) + time * (.06 + .05 * f) + f * 9., f)) - .4) + .022 * abs(sin(q.x * 9. + f * 2. + time * .2));
      vec3 puff = mix(vec3(.09, .06, .3), vec3(.44, .3, .72), smoothstep(top - .11, top, q.y)) * (.55 + .14 * f);
      puff = mix(puff, puff.r * mix(vec3(1.1, .16, .12), vec3(1.9, 1., .3), smoothstep(top - .07, top, q.y)), turn);
      c = mix(c, puff, in_(q.y - top, .006));
    }
    return c;
  }`;

const jaws = /* glsl */ `
  vec4 ground(vec2 p) {
    // a tongue
    vec2 c = cells(p * .035); float bump = smoothstep(.55, .1, c.x), groove = smoothstep(22., 0., abs(p.y - 60. + 26. * sin(p.x * .006)));
    vec3 col = mix(vec3(.07, .035, .26), vec3(.22, .16, .52), bump) * (.75 + .5 * fbm(p * .008)) * (1. - .55 * groove);
    return vec4(col, 0.);
  }
  vec3 sky(vec2 q) {
    float soft = 1. - .7 * calm; vec2 s = q - vec2(0., .24); s += .02 * vec2(sin(time * .9), cos(time * .7));
    float r = length(s * vec2(.82, 1.)) + .001, a = atan(s.y, s.x), chew = (.5 + .5 * sin(time * 2.4)) * .1 + beat * .22 * soft;
    // mouth in mouth in mouth, each going round the other way
    float z = -log(r) * 1.7 + time * .28 * soft, row = floor(z), k = fract(z), way = mod(row, 2.) * 2. - 1.;
    vec3 gum = pal(row * .17 + .02) * vec3(.42, .16, .5) + vec3(.1, .0, .12); gum *= .35 + .6 * smoothstep(1., .3, k) + .25 * fbm(vec2(a * 6., z * 4.));
    float many = 15., ta = (a / TAU + .5) * many + way * time * .22 * soft, tooth = abs(fract(ta) - .5), long_ = .66 + .14 * h(vec2(mod(floor(ta), many), mod(row, 7.))) + chew;
    // wide at the gum and sharp towards the throat
    float d = tooth - .47 * (1. - pow(k / long_, 1.5));
    vec3 white = mix(vec3(.24, .46, .56), vec3(.86, .9, .82), smoothstep(.0, -.3, d)) * (.45 + .55 * smoothstep(-.1, .5, k)); white = mix(white, vec3(.5, .12, .3), smoothstep(.16, .0, k));
    vec3 c = gum * (1. - .6 * smoothstep(.1, 0., d)); c = mix(c, white, in_(d, .03) * step(k, long_));
    c += vec3(.6, .9, 1.) * smoothstep(.8, .95, n(vec2(a * 14., z * 5. - time * .5))) * .14; // spit
    c *= smoothstep(.02, .34, r) * (.62 + .3 * beat * soft); c += vec3(.35, .02, .5) * .015 / (r + .04);
    if (q.y < 0.) c = mix(c, ground(vec2(q.x, -1.) * 170. / (-q.y + .02)).rgb * .5, smoothstep(0., -.06, q.y));
    return c;
  }`;

const cards = /* glsl */ `
  // hearts, spades, diamonds and clubs, about 1 across
  float pip(vec2 p, float k) {
    vec2 u = p * 2.3; if (k < 1.) return (abs(u.x) * 1.35 + abs(u.y) - .85) / 2.3;
    float stem = max(abs(u.x) - .1 - max(0., -u.y - .5) * .5, abs(u.y + .55) - .35);
    if (k < 2.) return min(min(length(u - vec2(0., .42)), min(length(u - vec2(.42, -.12)), length(u + vec2(.42, .12)))) - .36, stem) / 2.3;
    bool up = k < 3.; if (up) u.y = -u.y; u.x = abs(u.x);
    float heart = u.x + u.y > .5 ? length(u - vec2(.38, .3)) - .42 : (u.x * 1.05 - u.y - .82) * .7;
    return (up ? min(heart, max(abs(p.x * 2.3) - .1, abs(p.y * 2.3 + .7) - .3)) : heart) / 2.3;
  }
  vec4 ground(vec2 p) {
    float r = length(p - vec2(0., 60.)); vec2 g = rot(.0011 * r * sin(time * .35) + .3) * (p - vec2(0., 60.)) / 120.; vec2 i = floor(g); float odd = mod(i.x + i.y, 2.);
    vec3 c = mix(vec3(.035, .015, .075), vec3(.36, .3, .4), odd) * (.75 + .4 * fbm(p * .02));
    c = mix(c, mix(vec3(.2, .06, .34), vec3(.12, .04, .2), odd), in_(pip(fract(g) - .5, mod(i.x * 3. + i.y * 5., 4.)), .01) * .8);
    return vec4(c, 0.);
  }
  vec3 sky(vec2 q) {
    float soft = 1. - .75 * calm; vec2 s = q - vec2(0., .27); float r = length(s) + .0001, a = atan(s.y, s.x);
    // one hand of cards inside the other, for ever
    float turnR = .42 * sin(time * .23) * soft, l = log(r) * 1.9 - time * .3 * soft - beat * .3 * soft; vec2 g = vec2(a / TAU * 12. + l * .5 + turnR * 3., l * 1.0);
    vec2 i = floor(g), f = fract(g) - .5; float id = h(vec2(mod(i.x, 12.), mod(i.y, 9.))), odd = mod(i.x + i.y, 2.);
    float flip = cos(clamp(sin(time * .9 + id * 30.) * 3. + 2.2, 0., 1.) * 3.1416), wide = max(.06, abs(flip)); vec2 c2 = vec2(f.x / wide, f.y);
    float card = max(abs(c2.x) - .4, abs(c2.y) - .44); bool face = flip > 0.;
    vec3 c = mix(vec3(.03, .008, .07), vec3(.1, .02, .16), odd);
    float suit = floor(id * 3.999); vec3 ink = mod(suit, 3.) < .5 ? vec3(.6, .01, .05) : vec3(.02, .01, .04);
    vec3 front = mix(vec3(.62, .57, .5), ink, in_(pip(c2 * 1.25, suit), .02)); front = mix(front, ink, in_(pip((c2 - vec2(-.29, .31)) * 5., suit), .06));
    vec2 w = abs(fract(c2 * 7. + .5) - .5); vec3 back = mix(vec3(.28, .03, .38), vec3(.7, .45, .1), smoothstep(.06, .0, abs(w.x + w.y - .5)));
    back = mix(back, vec3(.75, .5, .14), in_(abs(max(abs(c2.x) - .34, abs(c2.y) - .38)) - .012, .01));
    c = mix(c, (face ? front : back) * (.5 + .5 * wide), in_(card, .015));
    c *= smoothstep(.01, .35, r) * mix(.85, .5, smoothstep(.4, 1.3, r)) * (.72 + .35 * beat * soft); c += vec3(.7, .4, .05) * .012 / (r + .03);
    if (q.y < 0.) c = mix(c, ground(vec2(q.x, -1.) * 170. / (-q.y + .02)).rgb * .5, smoothstep(0., -.06, q.y));
    return c;
  }`;

export const TRIPS = {
  /** A desert of raw meat, under a sun that is a clock. */
  noon: {
    glsl: noon,
    edge: [2.4, 0.7, 0.08],
    // whoever was here before
    set: () => [
      { id: 'skull', x: -430, y: -52, z: -330, s: 4.6, ry: -1.1, rz: 0.22 },
      { id: 'skull', x: 640, y: -30, z: -360, s: 3.4, ry: -2.2, rz: -0.3 },
      { id: 'cage', x: 150, y: 0, z: -330, ry: 0.16 },
      { id: 'cage', x: -820, y: 6, z: -340, s: 0.9, ry: -0.3 },
      { id: 'bone', x: 420, y: -4, z: -300, s: 2.4, rz: 1.45, ry: 0.5 },
    ],
  },
  /** A ballpark in space, where everyone in the stands is an eye. */
  ballpark: { glsl: ballpark, edge: [0.4, 0.9, 2.4] },
  /** A boxing ring inside somebody's chest. */
  funeral: {
    glsl: funeral,
    edge: [0.3, 2, 0.6],
    set: (t) => [
      ...[-960, -480, 0, 480, 960].flatMap((x, i): Placed[] => [
        { id: 'spine', x, y: 0, z: -235, ry: i * 0.5 - 1 },
        { id: 'skull', x, y: -292, z: -232, s: 1.35, ry: -Math.PI / 2 + Math.sin(i * 3) * 0.4 },
      ]),
      ...[-720, -240, 240, 720].flatMap((x, i) =>
        [84, 152, 220].map((h, k): Placed => ({
          id: 'entrail',
          x,
          y: -h + Math.sin(t * 0.05 + i + k * 2) * 2.5,
          z: -226,
          s: [i % 2 ? -1 : 1, 1, 1],
        })),
      ),
    ],
  },
  /** Asleep, among melting clocks. It `turns` when the alarm goes off. */
  slumber: {
    glsl: slumber,
    edge: [1, 0.6, 2.2],
    set: (t, turn) => adrift('clock', 5, 1.1, t, 1, turn),
  },
  /** Teeth, all the way down. */
  jaws: { glsl: jaws, edge: [2, 0.4, 1.8] },
  /** A house of cards that is inside itself. */
  cards: { glsl: cards, edge: [1.8, 1, 0.2], set: (t) => adrift('card', 11, 1.6, t, 2.2) },
} satisfies Record<string, Trip>;
export type TripId = keyof typeof TRIPS;
/** The solid part of a world that is `gone` of the way open. */
export function solids(id: TripId, gone: number, t: number, turn: number): Placed[] {
  const { set }: Trip = TRIPS[id],
    k = Math.min(1, Math.max(0, gone * 1.6 - 0.6)),
    sunk = (1 - k * k * (3 - 2 * k)) * 420;
  return k ? (set?.(t, turn) ?? []).map((p) => ({ ...p, y: p.y + sunk })) : [];
}
