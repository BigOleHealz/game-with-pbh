// Art for the blood lake: the giant eye, its reflection, and silhouettes standing in the water.
import { GROW, type StageObject } from './arena.ts';
import type { Backdrop, C2 } from './backdrops.ts';

const r = (n: number) => {
  const s = Math.sin(n * 91.7) * 4375.5;
  return s - Math.floor(s);
};

function torii(c: C2, x: number, w: number, h: number, col: string, lit: string) {
  c.fillStyle = col;
  const p = (d: [number, number][]) => {
    c.beginPath();
    d.forEach(([a, b]) => c.lineTo(x + a, -b));
    c.fill();
  };
  p([
    [-w * 0.4, 0],
    [-w * 0.33, h * 0.95],
    [-w * 0.26, h * 0.95],
    [-w * 0.29, 0],
  ]);
  p([
    [w * 0.4, 0],
    [w * 0.33, h * 0.95],
    [w * 0.26, h * 0.95],
    [w * 0.29, 0],
  ]);
  p([
    [-w * 0.43, h * 0.67],
    [w * 0.43, h * 0.67],
    [w * 0.43, h * 0.74],
    [-w * 0.43, h * 0.74],
  ]);
  c.beginPath();
  c.moveTo(x - w * 0.62, -h * 1.08);
  c.quadraticCurveTo(x, -h * 0.9, x + w * 0.62, -h * 1.08);
  c.lineTo(x + w * 0.57, -h * 0.95);
  c.quadraticCurveTo(x, -h * 0.82, x - w * 0.57, -h * 0.95);
  c.fill();
  c.strokeStyle = lit;
  c.lineWidth = 3;
  c.beginPath();
  c.moveTo(x - w * 0.62, -h * 1.08);
  c.quadraticCurveTo(x, -h * 0.9, x + w * 0.62, -h * 1.08);
  c.stroke();
}
function pagoda(c: C2, x: number, w: number, n: number, col: string, win: string, seed: number) {
  let y = 0;
  c.save();
  c.translate(x, 0);
  c.rotate((r(seed) - 0.5) * 0.12);
  for (let i = 0; i < n; i++) {
    const k = 1 - i / (n + 1.4),
      W = w * k,
      H = 62 * k + 16;
    c.fillStyle = col;
    c.fillRect(-W * 0.36, -y - H, W * 0.72, H + 2);
    c.beginPath();
    c.moveTo(-W * 0.72, -y - H - 12);
    c.quadraticCurveTo(-W * 0.35, -y - H + 6, 0, -y - H - 24 * k);
    c.quadraticCurveTo(W * 0.35, -y - H + 6, W * 0.72, -y - H - 12);
    c.lineTo(W * 0.4, -y - H + 8);
    c.lineTo(-W * 0.4, -y - H + 8);
    c.fill();
    c.fillStyle = win;
    for (let j = -1; j <= 1; j++)
      if (r(seed + i * 7 + j) > 0.35) c.fillRect(j * W * 0.2 - 5, -y - H * 0.62, 10, H * 0.32);
    y += H;
  }
  c.fillStyle = col;
  c.fillRect(-3, -y - 80, 6, 80);
  c.restore();
}

/** Outline of the boulder around its own middle, as angle steps with a radius each. */
const CRAGS = [60, 55, 62, 57, 64, 56, 61, 54, 63, 58, 60, 55];
/** A sacred stone, tied with a rope, that has opened one eye about being picked up. */
function boulder(c: C2, o: StageObject, t: number) {
  const rise = o.age / GROW;
  c.translate(0, -o.spec.height / 2 + (1 - rise) * 40);
  c.scale(0.4 + rise * 0.6, rise);
  c.rotate(o.rot);
  c.lineJoin = c.lineCap = 'round';
  const p = new Path2D();
  CRAGS.forEach((q, i) => {
    const a = (i / CRAGS.length) * Math.PI * 2;
    p.lineTo(Math.cos(a) * q, Math.sin(a) * q);
  });
  p.closePath();
  c.strokeStyle = '#07020f';
  c.lineWidth = 11;
  c.stroke(p);
  c.fillStyle = '#6f5a80';
  c.fill(p);
  c.save();
  c.clip(p);
  const blob = (x: number, y: number, a: number, b: number, col: string) => {
    c.fillStyle = col;
    c.beginPath();
    c.ellipse(x, y, a, b, 0.3, 0, 7);
    c.fill();
  };
  // lit from above whichever way it has rolled
  c.save();
  c.rotate(-o.rot);
  blob(14, 34, 78, 42, '#43305c');
  blob(-18, -40, 40, 20, '#a58fb4');
  c.restore();
  blob(-34, 22, 13, 9, '#352448');
  blob(38, -30, 9, 7, '#352448');
  // eye: shut at rest, wide open once someone touches it
  const awake = o.by !== null || o.y < 0,
    open = awake ? 15 : 2;
  c.fillStyle = '#07020f';
  c.beginPath();
  c.ellipse(4, -22, 25, open + 4, 0, 0, 7);
  c.fill();
  if (awake) {
    blob(4, -22, 20, 14, '#fff0e6');
    blob(4 + Math.sin(t * 0.9) * 5, -22, 8, 8, '#e3002f');
    blob(4 + Math.sin(t * 0.9) * 5, -22, 3, 5, '#000');
  }
  // rope and paper charms
  for (const [w, col] of [
    [19, '#07020f'],
    [12, '#e9d3a0'],
  ] as const) {
    c.strokeStyle = col;
    c.lineWidth = w;
    c.beginPath();
    c.moveTo(-70, 6);
    c.quadraticCurveTo(0, 28, 70, 6);
    c.stroke();
  }
  for (const x of [-30, 2, 34]) {
    c.fillStyle = '#fff';
    c.fillRect(x - 6, 22, 11, 14);
    c.fillRect(x - 1, 34, 11, 13);
  }
  if (o.hp < (o.spec.hp ?? 0)) {
    c.strokeStyle = '#07020f';
    c.lineWidth = 5;
    c.stroke(new Path2D('M-10,-64 L4,-44 L-14,-30 L-30,-2 L-20,20 L-38,50 M-14,-30 L-44,-34 M4,-44 L34,-50'));
  }
  c.restore();
}

const SKY = `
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
`;

export const lake: Backdrop = {
  sky: SKY,
  layers: [
    {
      width: 2600,
      depth: 0.18,
      scale: 0.62,
      y: 0,
      haze: 'rgba(255,70,130,.5)',
      draw(c) {
        for (let i = 0; i < 13; i++)
          pagoda(
            c,
            90 + i * 205 + r(i) * 80,
            110 + r(i + 5) * 80,
            3 + Math.floor(r(i + 9) * 4),
            '#1b0a3a',
            'rgba(255,90,140,.75)',
            i * 3,
          );
      },
    },
    {
      width: 3200,
      depth: 0.42,
      scale: 0.8,
      y: 6,
      haze: 'rgba(190,20,80,.28)',
      draw(c) {
        for (const [x, w, h] of [
          [420, 300, 330],
          [1080, 220, 250],
          [1620, 460, 430],
          [2230, 230, 270],
          [2800, 320, 340],
        ])
          torii(c, x, w, h, '#12041f', '#ff2f6a');
        c.strokeStyle = '#12041f';
        c.fillStyle = '#12041f'; // impaled skulls on poles
        for (let i = 0; i < 22; i++) {
          const x = 60 + i * 145 + r(i * 2) * 60,
            h = 60 + r(i * 3) * 110;
          c.lineWidth = 5;
          c.beginPath();
          c.moveTo(x, 0);
          c.lineTo(x + (r(i) - 0.5) * 24, -h);
          c.stroke();
          const X = x + (r(i) - 0.5) * 24;
          c.fillStyle = '#2a1238';
          c.beginPath();
          c.arc(X, -h - 8, 13, 0, 7);
          c.fill();
          c.fillRect(X - 7, -h, 14, 12);
          c.fillStyle = '#ff2f6a';
          c.beginPath();
          c.arc(X - 5, -h - 7, 3, 0, 7);
          c.arc(X + 5, -h - 7, 3, 0, 7);
          c.fill();
        }
      },
    },
  ],
  objects: { boulder },
  hazards: {},
};
