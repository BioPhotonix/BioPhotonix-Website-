/**
 * The 3D eye behind RetinaExplainer3D: the three.js scene, and nothing else.
 *
 * It is a module of its own for two reasons. The component loads it with a
 * dynamic import, so three.js is never in the page's own JavaScript; and it
 * names the parts of three.js it uses, so the bundler can leave out the rest
 * (a third of the library; importing the whole namespace kept all of it).
 *
 * It draws straight to the canvas. An earlier version drew through a bloom
 * pass, which needed half-float render targets, a dozen extra full-screen
 * passes a frame and a CSS mask to hide its edges, and could not be
 * anti-aliased. The glow is now in the materials themselves: the rays are
 * soft-edged tubes, the hot spots are sprites. The edges of the picture are
 * painted over with the section's background colour by a last full-screen
 * layer, so the canvas has no visible boundary and needs no mask.
 *
 * Colours are the site's own (globals.css @theme), written exactly: colour
 * management is off, so 0x080f12 on the canvas is the section's #080f12.
 */
import {
  AdditiveBlending,
  BackSide,
  BufferAttribute,
  BufferGeometry,
  CanvasTexture,
  Color,
  ColorManagement,
  CurvePath,
  CylinderGeometry,
  DoubleSide,
  FrontSide,
  Group,
  Line,
  LineBasicMaterial,
  LineCurve3,
  LinearSRGBColorSpace,
  Mesh,
  MeshBasicMaterial,
  NoToneMapping,
  PerspectiveCamera,
  PlaneGeometry,
  RingGeometry,
  Scene,
  ShaderMaterial,
  SphereGeometry,
  Sprite,
  SpriteMaterial,
  TorusGeometry,
  TubeGeometry,
  Vector3,
  WebGLRenderer,
  type Material,
  type Side,
} from "three";

const INK_900 = 0x080f12; // the section's background
const FOG = 0xe8f1f3;
const TEAL_300 = 0x6fe3ea;
const TEAL_400 = 0x1bc3cd;
const EMBER = 0xff5a3c;
const EMBER_DEEP = 0xe0503a;

/** Seconds for one turn of the eye and four pulses of light. */
const LOOP = 8;

/**
 * How the eye sits in its box. The box is taller than wide on a phone and
 * wider than tall everywhere else (the component sets the aspect), and the
 * eye is drawn as large as each leaves room for: `size` is its diameter as a
 * share of the box's height, `at` where its centre goes. The camera only
 * moves back and forth for this; the view is shifted rather than turned, so
 * the eye looks the same in both.
 */
const FRAMINGS = {
  wide: { fov: 26, size: 0.68, at: [0.6, 0.42] },
  tall: { fov: 26, size: 0.6, at: [0.56, 0.39] },
} as const;
export type Framing = keyof typeof FRAMINGS;

/** Where the labels go, as shares of the box's width and height, and how far the light has arrived (0 to 1). */
export type Anchors = { retina: [number, number]; pupil: [number, number]; macula: [number, number]; arrive: number };

/**
 * The order things are painted in, lowest first. Without it three.js orders
 * see-through objects by how far away each one's middle is, and the middle
 * of a ray is further off than the iris: the iris, the one part that is not
 * simply added to what is behind it, was painted over the incoming rays, so
 * the light vanished behind it and reappeared at the pupil. The light is
 * painted after the iris. The pupil's ring is solid and painted before the
 * light, so a ray is hidden only where it really passes behind the ring: it
 * goes in behind the near edge and comes out in front of the far one, which
 * is what makes it read as passing through.
 */
const LAYER = { iris: 1, pupil: 2, light: 3, glow: 4, edge: 1000 } as const;

/** From which side the camera looks: a little above, a little to the right. */
const VIEW = new Vector3(0.04, 0.135, 0.99).normalize();

export function createRetinaScene(canvas: HTMLCanvasElement) {
  // Colours exactly as written: no sRGB conversion anywhere.
  ColorManagement.enabled = false;
  const renderer = new WebGLRenderer({ canvas, antialias: true });
  renderer.outputColorSpace = LinearSRGBColorSpace;
  renderer.toneMapping = NoToneMapping;
  renderer.setClearColor(INK_900, 1);

  const scene = new Scene();
  const camera = new PerspectiveCamera(26, 1, 0.1, 50);
  const eye = new Group();
  scene.add(eye);

  const disposables: { dispose: () => void }[] = [];
  const keep = <T extends { dispose: () => void }>(x: T) => (disposables.push(x), x);
  const mesh = (g: BufferGeometry, m: Material) => new Mesh(keep(g), m);

  // ---- shaders -------------------------------------------------------------
  const viewVert = `
    varying vec3 vN; varying vec3 vV; varying vec3 vL;
    void main(){ vL = position; vec4 wp = modelMatrix * vec4(position,1.0);
      vN = normalize(mat3(modelMatrix) * normal); vV = normalize(cameraPosition - wp.xyz);
      gl_Position = projectionMatrix * viewMatrix * wp; }`;
  const rimFrag = `
    uniform vec3 uColor; uniform float uPow; uniform float uAmt; uniform float uBase;
    varying vec3 vN; varying vec3 vV;
    void main(){ float r = pow(1.0 - abs(dot(normalize(vN), normalize(vV))), uPow);
      float a = clamp(r * uAmt + uBase, 0.0, 1.0); gl_FragColor = vec4(uColor * a, a); }`;
  const rimMat = (color: number, pow: number, amt: number, base: number, side: Side = FrontSide) =>
    keep(
      new ShaderMaterial({
        vertexShader: viewVert,
        fragmentShader: rimFrag,
        transparent: true,
        depthWrite: false,
        blending: AdditiveBlending,
        side,
        uniforms: { uColor: { value: new Color(color) }, uPow: { value: pow }, uAmt: { value: amt }, uBase: { value: base } },
      }),
    );

  // ---- eyeball: a fog rim, with a faint globe of lines for depth --------------
  eye.add(mesh(new SphereGeometry(1, 96, 48), rimMat(FOG, 3.0, 0.9, 0)));
  eye.add(mesh(new SphereGeometry(0.998, 64, 32), rimMat(TEAL_300, 2.0, 0.07, 0, BackSide)));
  const lineMat = keep(new LineBasicMaterial({ color: FOG, transparent: true, opacity: 0.075, blending: AdditiveBlending, depthWrite: false }));
  const circle = (at: (t: number) => Vector3) => {
    const pts: Vector3[] = [];
    for (let i = 0; i <= 96; i++) pts.push(at((i / 96) * Math.PI * 2));
    eye.add(new Line(keep(new BufferGeometry().setFromPoints(pts)), lineMat));
  };
  for (let k = 0; k < 8; k++) {
    const a = (k * Math.PI) / 8;
    circle((t) => new Vector3(Math.cos(t), Math.sin(t) * Math.cos(a), Math.sin(t) * Math.sin(a)));
  }
  for (let k = 1; k < 6; k++) {
    const x = -1 + k / 3;
    const r = Math.sqrt(Math.max(0, 1 - x * x));
    circle((t) => new Vector3(x, r * Math.cos(t), r * Math.sin(t)));
  }

  // ---- cornea ---------------------------------------------------------------
  {
    const g = new SphereGeometry(0.632, 64, 32, 0, Math.PI * 2, 0, 0.974);
    g.rotateZ(Math.PI / 2);
    const m = mesh(g, rimMat(FOG, 2.6, 0.6, 0));
    m.position.x = -0.498;
    eye.add(m);
  }

  // ---- iris and pupil ---------------------------------------------------------
  {
    const c = document.createElement("canvas");
    c.width = c.height = 512;
    const x = c.getContext("2d")!;
    const grad = x.createRadialGradient(256, 256, 70, 256, 256, 256);
    grad.addColorStop(0, "#07383e");
    grad.addColorStop(0.55, "#0c7079");
    grad.addColorStop(1, "#07383e");
    x.fillStyle = grad;
    x.fillRect(0, 0, 512, 512);
    let seed = 7;
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 260; i++) {
      const a = rnd() * Math.PI * 2;
      const r0 = 80 + rnd() * 30;
      const r1 = 200 + rnd() * 56;
      x.strokeStyle = `rgba(111,227,234,${0.1 + rnd() * 0.18})`;
      x.lineWidth = 1 + rnd() * 2;
      x.beginPath();
      x.moveTo(256 + Math.cos(a) * r0, 256 + Math.sin(a) * r0);
      const a2 = a + (rnd() - 0.5) * 0.15;
      x.lineTo(256 + Math.cos(a2) * r1, 256 + Math.sin(a2) * r1);
      x.stroke();
    }
    const tex = keep(new CanvasTexture(c));
    const g = new RingGeometry(0.17, 0.52, 96, 1);
    g.rotateY(-Math.PI / 2);
    const pos = g.attributes.position;
    const uv = g.attributes.uv;
    for (let i = 0; i < pos.count; i++) uv.setXY(i, 0.5 - pos.getZ(i) / 1.04, 0.5 + pos.getY(i) / 1.04);
    const iris = mesh(g, keep(new MeshBasicMaterial({ map: tex, transparent: true, opacity: 0.9, side: DoubleSide, depthWrite: false })));
    iris.position.x = -0.8;
    iris.renderOrder = LAYER.iris;
    eye.add(iris);
    const rg = new TorusGeometry(0.17, 0.011, 12, 96);
    rg.rotateY(Math.PI / 2);
    const ring = mesh(rg, keep(new MeshBasicMaterial({ color: TEAL_300, transparent: true, opacity: 0.95 })));
    ring.position.x = -0.8;
    ring.renderOrder = LAYER.pupil;
    eye.add(ring);
  }

  // ---- lens -------------------------------------------------------------------
  {
    const g = new SphereGeometry(0.34, 48, 24);
    g.scale(0.42, 1, 1);
    const m = mesh(g, rimMat(TEAL_300, 2.2, 0.36, 0));
    m.position.x = -0.64;
    eye.add(m);
  }

  // ---- retina, with the light landing on the macula -----------------------------
  const retinaMat = keep(
    new ShaderMaterial({
      vertexShader: viewVert,
      fragmentShader: `
        uniform float uPulse; uniform vec3 uTeal; uniform vec3 uEmber;
        varying vec3 vN; varying vec3 vV; varying vec3 vL;
        void main(){ float ang = acos(clamp(normalize(vL).x, -1.0, 1.0));
          float edge = 1.0 - smoothstep(0.95, 1.22, ang);
          float rim = pow(1.0 - abs(dot(normalize(vN), normalize(vV))), 1.6);
          float spot = exp(-pow(ang / 0.34, 2.0));
          vec3 col = uTeal * (0.14 + 0.36 * rim) * edge + uEmber * spot * (0.3 + 0.5 * uPulse);
          float a = clamp((0.3 + 0.4 * rim) * edge + spot * (0.45 + 0.4 * uPulse), 0.0, 1.0);
          gl_FragColor = vec4(col, a); }`,
      transparent: true,
      depthWrite: false,
      blending: AdditiveBlending,
      side: BackSide,
      uniforms: { uPulse: { value: 0 }, uTeal: { value: new Color(TEAL_400) }, uEmber: { value: new Color(EMBER) } },
    }),
  );
  {
    const g = new SphereGeometry(0.975, 96, 48, 0, Math.PI * 2, 0, 1.25);
    g.rotateZ(-Math.PI / 2);
    eye.add(mesh(g, retinaMat));
    const g2 = new SphereGeometry(1.085, 96, 48, 0, Math.PI * 2, 0, 1.0);
    g2.rotateZ(-Math.PI / 2);
    eye.add(mesh(g2, rimMat(TEAL_400, 1.6, 0.95, 0.06)));
    const g3 = new TorusGeometry(0.06, 0.011, 12, 64);
    g3.rotateY(Math.PI / 2);
    const mac = mesh(g3, keep(new MeshBasicMaterial({ color: TEAL_300 })));
    mac.position.x = 0.962;
    eye.add(mac);
  }

  // ---- light: rays with travelling pulses, and soft beams ----------------------------
  // Each ray is a tube several pixels wide whose brightness falls away towards
  // its sides: a bright core with its own glow, where a hairline needed bloom
  // to be seen at all, and stair-stepped without it.
  const F = new Vector3(-0.7, 0, 0);
  const rays: ShaderMaterial[] = [];
  const srcX = -3.4;
  const srcR = 0.62;
  const N = 18;
  for (let i = 0; i < N; i++) {
    const a = (i / N) * Math.PI * 2 + 0.17;
    const rr = srcR * (0.55 + (0.45 * ((i * 7) % 5)) / 4);
    const S = new Vector3(srcX, Math.cos(a) * rr, Math.sin(a) * rr);
    const d = F.clone().sub(S).normalize();
    const b = F.dot(d);
    const cc = F.lengthSq() - 0.965 * 0.965;
    const s = -b + Math.sqrt(b * b - cc);
    const P = F.clone().add(d.clone().multiplyScalar(s));
    const L1 = S.distanceTo(F);
    const L = L1 + F.distanceTo(P);
    const path = new CurvePath<Vector3>();
    path.add(new LineCurve3(S, F));
    path.add(new LineCurve3(F, P));
    const g = new TubeGeometry(path, 48, 0.027, 8, false);
    const pos = g.attributes.position;
    const u = new Float32Array(pos.count);
    const v = new Vector3();
    for (let k = 0; k < pos.count; k++) {
      v.fromBufferAttribute(pos, k);
      const along = v.x < F.x ? v.clone().sub(S).dot(d) : L1 + v.clone().sub(F).dot(d);
      u[k] = Math.min(1, Math.max(0, along / L));
    }
    g.setAttribute("u", new BufferAttribute(u, 1));
    const m = keep(
      new ShaderMaterial({
        vertexShader: `
          attribute float u; varying float vU; varying vec3 vN; varying vec3 vV;
          void main(){ vU = u; vec4 wp = modelMatrix * vec4(position,1.0);
            vN = normalize(mat3(modelMatrix) * normal); vV = normalize(cameraPosition - wp.xyz);
            gl_Position = projectionMatrix * viewMatrix * wp; }`,
        fragmentShader: `
          uniform vec3 uColor; uniform float uTime; uniform float uPhase;
          varying float vU; varying vec3 vN; varying vec3 vV;
          void main(){ float f = abs(dot(normalize(vN), normalize(vV)));
            float across = 0.9 * pow(f, 4.0) + 0.38 * pow(f, 1.2);
            float p = fract(vU * 2.2 - uTime * 2.0 + uPhase);
            float pulse = exp(-pow((p - 0.5) * 7.0, 2.0));
            float a = min(1.25, smoothstep(0.0, 0.14, vU) * (0.62 + 0.75 * pulse) * across);
            gl_FragColor = vec4(uColor * a, a); }`,
        transparent: true,
        depthWrite: false,
        blending: AdditiveBlending,
        uniforms: { uColor: { value: new Color(i % 2 ? EMBER_DEEP : EMBER) }, uTime: { value: 0 }, uPhase: { value: (i * 0.37) % 1 } },
      }),
    );
    const ray = mesh(g, m);
    ray.renderOrder = LAYER.light;
    eye.add(ray);
    rays.push(m);
  }
  const beam = (x0: number, r0: number, x1: number, r1: number, amt: number, fx0: number, fx1: number) => {
    const len = x1 - x0;
    const g = new CylinderGeometry(r1, r0, len, 48, 16, true);
    g.rotateZ(-Math.PI / 2);
    g.translate(x0 + len / 2, 0, 0);
    const m = keep(
      new ShaderMaterial({
        vertexShader: viewVert,
        fragmentShader: `
          uniform vec3 uColor; uniform float uAmt; uniform float uX0; uniform float uX1;
          varying vec3 vN; varying vec3 vV; varying vec3 vL;
          void main(){ float f = pow(abs(dot(normalize(vN), normalize(vV))), 1.4);
            float a = f * uAmt * smoothstep(uX0, uX1, vL.x); gl_FragColor = vec4(uColor * a, a); }`,
        transparent: true,
        depthWrite: false,
        blending: AdditiveBlending,
        side: DoubleSide,
        uniforms: { uColor: { value: new Color(EMBER) }, uAmt: { value: amt }, uX0: { value: fx0 }, uX1: { value: fx1 } },
      }),
    );
    const cone = mesh(g, m);
    cone.renderOrder = LAYER.light;
    eye.add(cone);
  };
  beam(srcX, srcR * 1.05, F.x, 0.006, 0.16, srcX, srcX + 1.0);
  beam(F.x, 0.006, 0.93, 0.4, 0.13, F.x - 0.2, F.x + 0.1);

  const glowTex = (c0: string, c1: string) => {
    const c = document.createElement("canvas");
    c.width = c.height = 256;
    const x = c.getContext("2d")!;
    const g = x.createRadialGradient(128, 128, 0, 128, 128, 128);
    g.addColorStop(0, c0);
    g.addColorStop(0.35, c1);
    g.addColorStop(1, "rgba(0,0,0,0)");
    x.fillStyle = g;
    x.fillRect(0, 0, 256, 256);
    return keep(new CanvasTexture(c));
  };
  const glow = (c0: string, c1: string) =>
    new Sprite(keep(new SpriteMaterial({ map: glowTex(c0, c1), blending: AdditiveBlending, transparent: true, depthWrite: false })));
  const focus = glow("rgba(255,210,176,1)", "rgba(255,90,60,0.55)");
  focus.position.copy(F);
  focus.scale.set(0.5, 0.5, 1);
  focus.renderOrder = LAYER.glow;
  eye.add(focus);
  const hit = glow("rgba(255,200,170,1)", "rgba(255,90,60,0.5)");
  hit.position.set(0.93, 0, 0);
  hit.renderOrder = LAYER.glow;
  eye.add(hit);

  // ---- the edges of the picture, painted back to the section's colour ----------------
  {
    const m = keep(
      new ShaderMaterial({
        vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`,
        fragmentShader: `
          uniform vec3 uBg; varying vec2 vUv;
          void main(){ vec2 e = min(vUv, 1.0 - vUv);
            float a = 1.0 - smoothstep(0.0, 0.085, e.x) * smoothstep(0.0, 0.06, e.y);
            gl_FragColor = vec4(uBg, a); }`,
        transparent: true,
        depthTest: false,
        depthWrite: false,
        uniforms: { uBg: { value: new Color(INK_900) } },
      }),
    );
    const edge = mesh(new PlaneGeometry(2, 2), m);
    edge.frustumCulled = false;
    edge.renderOrder = LAYER.edge;
    scene.add(edge);
  }

  // ---- size, and the framing that goes with it ---------------------------------------
  const setSize = (w: number, h: number, dpr: number) => {
    const f = FRAMINGS[h > w ? "tall" : "wide"];
    renderer.setPixelRatio(dpr);
    renderer.setSize(w, h, false);
    camera.fov = f.fov;
    // Far enough back for the eye to be `size` of the box's height.
    camera.position.copy(VIEW).multiplyScalar(1 / (f.size * Math.tan((f.fov * Math.PI) / 360)));
    camera.lookAt(0, 0, 0);
    // The eye stays in the middle of the camera's view; the view is slid so
    // that middle lands at `at`. (Given in the box's own size: setViewOffset
    // also sets the camera's aspect from it, and 1 by 1 drew the eye as an egg.)
    camera.setViewOffset(w, h, (0.5 - f.at[0]) * w, (0.5 - f.at[1]) * h, w, h);
  };

  // ---- one frame at time t (seconds) --------------------------------------------
  const RETINA = new Vector3(0.62, 0.86, 0);
  const PUPIL = new Vector3(-0.84, -0.6, 0);
  const MACULA = new Vector3(0.962, 0, 0);
  const q = new Vector3();
  const toBox = (p: Vector3): [number, number] => {
    q.copy(p).applyMatrix4(eye.matrixWorld).project(camera);
    return [q.x * 0.5 + 0.5, -q.y * 0.5 + 0.5];
  };
  const render = (t: number): Anchors => {
    const ph = (t % LOOP) / LOOP;
    eye.rotation.y = -0.62 + 0.26 * Math.sin(ph * Math.PI * 2);
    eye.rotation.x = 0.06 * Math.sin(ph * Math.PI * 2 + 1.1);
    eye.updateMatrixWorld(true);
    for (const m of rays) m.uniforms.uTime.value = ph * 4;
    const arrive = 0.5 + 0.5 * Math.cos((ph * 4 - 0.15) * Math.PI * 2);
    retinaMat.uniforms.uPulse.value = arrive;
    hit.material.opacity = 0.6 + 0.4 * arrive;
    const hs = 0.7 + 0.18 * arrive;
    hit.scale.set(hs, hs, 1);
    focus.material.opacity = 0.85 + 0.15 * Math.sin(ph * Math.PI * 8);
    renderer.render(scene, camera);
    return { retina: toBox(RETINA), pupil: toBox(PUPIL), macula: toBox(MACULA), arrive };
  };

  const dispose = () => {
    disposables.forEach((d) => d.dispose());
    renderer.dispose();
    // dispose() keeps the context alive until the canvas is collected, and a
    // browser allows about sixteen: hand it back.
    renderer.forceContextLoss();
  };

  return { setSize, render, dispose };
}
