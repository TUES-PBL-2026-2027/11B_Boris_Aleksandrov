// Voice field: a 3D sound-wave of dots behind the hero's call card (three.js).
// The waves swell while the call card is speaking (.ui-voice.is-talking), the pointer lifts the
// field under it, scrolling tilts the camera, and a click sends a ring through the dots.
// Reduced motion: one still frame. No WebGL: the panel keeps its flat ground.
import * as THREE from './vendor/three.module.min.js';

const host = document.querySelector('.hero-call');
const canvas = host && host.querySelector('canvas.field');
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

if (canvas) {
  let renderer;
  try { renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'low-power' }); }
  catch { renderer = null; }
  if (renderer) start(renderer);
}

function start(renderer) {
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 1.5));
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 60);

  const small = innerWidth < 640;
  const cols = small ? 100 : 170, rows = small ? 80 : 130, w = 18, d = 16;
  const pos = new Float32Array(cols * rows * 3);
  for (let j = 0, k = 0; j < rows; j++) for (let i = 0; i < cols; i++, k += 3) {
    pos[k] = (i / (cols - 1) - 0.5) * w;
    pos[k + 1] = 0;
    pos[k + 2] = (j / (rows - 1) - 0.5) * d - 3;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));

  const ripples = Array.from({ length: 4 }, () => new THREE.Vector4(0, 0, -99, 0));
  const uniforms = {
    uTime: { value: 0 }, uAmp: { value: 0.35 }, uSize: { value: small ? 1.6 : 1.4 },
    uPtr: { value: new THREE.Vector2(99, 99) }, uRip: { value: ripples },
    uBase: { value: new THREE.Color('#bdb8b3') }, uHot: { value: new THREE.Color('#d81b56') }, uFar: { value: 26 },
  };
  const mat = new THREE.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false,
    vertexShader: `
      uniform float uTime, uAmp, uSize;
      uniform vec2 uPtr;
      uniform vec4 uRip[4];
      varying float vH;
      varying float vD;
      void main() {
        vec3 p = position;
        float t = uTime;
        float band = exp(-pow(p.z * 0.32, 2.0));
        float h = sin(p.x * 0.9 - t * 2.2) * 0.35 + sin(p.x * 2.3 + t * 3.1 + p.z * 0.6) * 0.18 + sin(p.x * 0.35 + t * 0.7 + p.z * 0.2) * 0.25;
        h *= (0.3 + uAmp * 1.2) * (0.35 + band);
        for (int i = 0; i < 4; i++) {
          vec4 r = uRip[i];
          float age = t - r.z;
          if (r.w > 0.5 && age > 0.0) {
            float dist = distance(p.xz, r.xy);
            h += exp(-pow((dist - age * 6.5) * 1.3, 2.0)) * exp(-age * 0.8) * 1.6;
          }
        }
        float pd = distance(p.xz, uPtr);
        h += exp(-pd * pd * 0.22) * 0.7;
        p.y += h;
        vH = h;
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        vD = -mv.z;
        gl_PointSize = uSize * (1.0 + max(h, 0.0) * 0.7) * (16.0 / -mv.z);
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `
      uniform vec3 uBase, uHot;
      uniform float uFar;
      varying float vH;
      varying float vD;
      void main() {
        vec2 c = gl_PointCoord - 0.5;
        if (length(c) > 0.5) discard;
        float k = smoothstep(0.2, 1.1, vH);
        float fade = 1.0 - smoothstep(uFar * 0.5, uFar, vD);
        gl_FragColor = vec4(mix(uBase, uHot, k), (0.5 + 0.5 * k) * fade);
      }`,
  });
  scene.add(new THREE.Points(geo, mat));

  function size() {
    const r = canvas.getBoundingClientRect();
    if (!r.width || !r.height) return;
    renderer.setSize(r.width, r.height, false);
    camera.aspect = r.width / r.height;
    camera.updateProjectionMatrix();
  }
  new ResizeObserver(size).observe(canvas);
  size();

  const voice = host.querySelector('.ui-voice');
  const ray = new THREE.Raycaster(), ground = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), hit = new THREE.Vector3();
  const toGround = (e) => {
    const r = canvas.getBoundingClientRect();
    ray.setFromCamera(new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1), camera);
    return ray.ray.intersectPlane(ground, hit) ? hit : null;
  };
  let look = { x: 0, y: 0 }, aim = { x: 0, y: 0 }, next = 0;
  host.addEventListener('pointermove', (e) => {
    const r = host.getBoundingClientRect();
    aim = { x: (e.clientX - r.left) / r.width - 0.5, y: (e.clientY - r.top) / r.height - 0.5 };
    const g = toGround(e);
    if (g) uniforms.uPtr.value.set(g.x, g.z);
  });
  host.addEventListener('pointerleave', () => { aim = { x: 0, y: 0 }; uniforms.uPtr.value.set(99, 99); });
  host.addEventListener('click', (e) => {
    const g = toGround(e);
    if (!g) return;
    ripples[next].set(g.x, g.z, uniforms.uTime.value, 1);
    next = (next + 1) % ripples.length;
  });

  const clock = new THREE.Clock();
  function frame() {
    uniforms.uTime.value = reduce ? 1.2 : clock.getElapsedTime();
    const talking = voice && voice.classList.contains('is-talking');
    uniforms.uAmp.value += ((talking ? 1 : 0.3) - uniforms.uAmp.value) * 0.05;
    look.x += (aim.x - look.x) * 0.05; look.y += (aim.y - look.y) * 0.05;
    const hp = parseFloat(host.style.getPropertyValue('--hp')) || 0;
    camera.position.set(look.x * 3, 5 - look.y * 1.2 + hp * 3, 7.5 - hp * 2);
    camera.lookAt(look.x, 0, -2.5 + hp * 2);
    renderer.render(scene, camera);
  }

  if (reduce) { frame(); return; }
  let on = true, raf = 0;
  const loop = () => { frame(); raf = requestAnimationFrame(loop); };
  const sync = () => {
    const run = on && !document.hidden;
    if (run && !raf) raf = requestAnimationFrame(loop);
    if (!run && raf) { cancelAnimationFrame(raf); raf = 0; }
  };
  new IntersectionObserver(([e]) => { on = e.isIntersecting; sync(); }).observe(host);
  document.addEventListener('visibilitychange', sync);
  sync();
}
