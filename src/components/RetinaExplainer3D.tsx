"use client";

import { useEffect, useRef, useState } from "react";
import { useReducedMotion } from "motion/react";
import type { BufferGeometry, Material } from "three";
import RetinaExplainer from "@/components/RetinaExplainer";
import { retina } from "@/content/site";

/**
 * The mechanism graphic in 3D: a see-through eye that turns slowly while red and
 * near-infrared light pulses through the pupil, crosses, and lands on the macula,
 * where mitochondria in the retinal cells take it up. Same story, labels and steps
 * as the 2D RetinaExplainer, in the site's own colours (ink page, fog lines, teal
 * retina, ember light).
 *
 * three.js loads only on this page, after hydration. The 2D graphic is shown
 * instead where the browser has no WebGL 2, or reports that it would draw it
 * in software: without a graphics card the bloom ran at about 15 frames a second
 * and kept the processor busy for as long as the section was on screen. With
 * reduced motion one still frame is drawn. The loop pauses while the graphic is
 * off screen or the tab is hidden.
 */

// Site palette (globals.css @theme), as numbers for three.js.
const INK_900 = 0x080f12; // the section's background
const FOG = 0xe8f1f3;
const TEAL_300 = 0x6fe3ea;
const TEAL_400 = 0x1bc3cd;
const EMBER = 0xff5a3c;
const EMBER_DEEP = 0xe0503a;

const W = 1000; // overlay units; the canvas keeps this aspect
const H = 860;
const LOOP = 8; // seconds

const CAP = "text-[40px] font-semibold tracking-[0.09em] md:text-[27px]";
const CAP_SM = "text-[36px] font-semibold tracking-[0.09em] md:text-[25px]";

export default function RetinaExplainer3D() {
  const reduce = useReducedMotion();
  const wrapRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const retinaLabel = useRef<SVGTextElement>(null);
  const pupilLabel = useRef<SVGTextElement>(null);
  const leader = useRef<SVGPathElement>(null);
  const leaderDot = useRef<SVGCircleElement>(null);
  const cells = useRef<SVGGElement>(null);
  const [failed, setFailed] = useState(false);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let disposed = false;
    let raf = 0;
    let cleanup: (() => void) | undefined;

    (async () => {
      const canvas = canvasRef.current;
      const wrap = wrapRef.current;
      if (!canvas || !wrap) return;
      // WebGL 2, and not software-rendered: the composer draws to half-float
      // targets, which WebGL 1 does not promise, and a software renderer is too
      // slow for the bloom. Anything else gets the 2D graphic.
      const probe = document.createElement("canvas").getContext("webgl2", { failIfMajorPerformanceCaveat: true });
      if (!probe) {
        setFailed(true);
        return;
      }
      // Browsers allow about sixteen live contexts a page; hand this one back.
      probe.getExtension("WEBGL_lose_context")?.loseContext();

      const THREE = await import("three");
      const { EffectComposer } = await import("three/examples/jsm/postprocessing/EffectComposer.js");
      const { RenderPass } = await import("three/examples/jsm/postprocessing/RenderPass.js");
      const { UnrealBloomPass } = await import("three/examples/jsm/postprocessing/UnrealBloomPass.js");
      if (disposed) return;

      // Colours exactly as written: no sRGB conversion anywhere.
      THREE.ColorManagement.enabled = false;
      let renderer: InstanceType<typeof THREE.WebGLRenderer>;
      try {
        renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
      } catch {
        setFailed(true);
        return;
      }
      renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
      renderer.toneMapping = THREE.NoToneMapping;
      renderer.setClearColor(INK_900, 1);

      const scene = new THREE.Scene();
      const camera = new THREE.PerspectiveCamera(30, W / H, 0.1, 50);
      camera.position.set(0.3, 1.0, 7.3);
      camera.lookAt(-0.22, -0.22, 0);
      const eye = new THREE.Group();
      scene.add(eye);
      const disposables: { dispose: () => void }[] = [];
      const keep = <T extends { dispose: () => void }>(x: T) => (disposables.push(x), x);

      // ---- shaders ---------------------------------------------------------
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
      const rimMat = (color: number, pow: number, amt: number, base: number, side: number = THREE.FrontSide) =>
        keep(
          new THREE.ShaderMaterial({
            vertexShader: viewVert,
            fragmentShader: rimFrag,
            transparent: true,
            depthWrite: false,
            blending: THREE.AdditiveBlending,
            side: side as typeof THREE.FrontSide,
            uniforms: {
              uColor: { value: new THREE.Color(color) },
              uPow: { value: pow },
              uAmt: { value: amt },
              uBase: { value: base },
            },
          }),
        );
      const mesh = (g: BufferGeometry, m: Material) =>
        new THREE.Mesh(keep(g), m);

      // ---- eyeball: fog rim, with a faint globe of lines for depth ----------------
      eye.add(mesh(new THREE.SphereGeometry(1, 128, 64), rimMat(FOG, 3.6, 0.62, 0)));
      eye.add(mesh(new THREE.SphereGeometry(0.998, 96, 48), rimMat(TEAL_300, 2.0, 0.05, 0, THREE.BackSide)));
      const lineMat = keep(
        new THREE.LineBasicMaterial({ color: FOG, transparent: true, opacity: 0.05, blending: THREE.AdditiveBlending, depthWrite: false }),
      );
      for (let k = 0; k < 8; k++) {
        const pts: InstanceType<typeof THREE.Vector3>[] = [];
        const a = (k * Math.PI) / 8;
        for (let i = 0; i <= 128; i++) {
          const t = (i / 128) * Math.PI * 2;
          pts.push(new THREE.Vector3(Math.cos(t), Math.sin(t) * Math.cos(a), Math.sin(t) * Math.sin(a)));
        }
        eye.add(new THREE.Line(keep(new THREE.BufferGeometry().setFromPoints(pts)), lineMat));
      }
      for (let k = 1; k < 6; k++) {
        const x = -1 + k / 3;
        const r = Math.sqrt(Math.max(0, 1 - x * x));
        const pts: InstanceType<typeof THREE.Vector3>[] = [];
        for (let i = 0; i <= 128; i++) {
          const t = (i / 128) * Math.PI * 2;
          pts.push(new THREE.Vector3(x, r * Math.cos(t), r * Math.sin(t)));
        }
        eye.add(new THREE.Line(keep(new THREE.BufferGeometry().setFromPoints(pts)), lineMat));
      }

      // ---- cornea ---------------------------------------------------------------
      {
        const g = new THREE.SphereGeometry(0.632, 96, 48, 0, Math.PI * 2, 0, 0.974);
        g.rotateZ(Math.PI / 2);
        const m = mesh(g, rimMat(FOG, 3.0, 0.42, 0));
        m.position.x = -0.498;
        eye.add(m);
      }

      // ---- iris and pupil ---------------------------------------------------------
      {
        const c = document.createElement("canvas");
        c.width = c.height = 512;
        const x = c.getContext("2d")!;
        const grad = x.createRadialGradient(256, 256, 70, 256, 256, 256);
        grad.addColorStop(0, "#062f34");
        grad.addColorStop(0.55, "#0a5f66");
        grad.addColorStop(1, "#062f34");
        x.fillStyle = grad;
        x.fillRect(0, 0, 512, 512);
        let seed = 7;
        const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
        for (let i = 0; i < 260; i++) {
          const a = rnd() * Math.PI * 2;
          const r0 = 80 + rnd() * 30;
          const r1 = 200 + rnd() * 56;
          x.strokeStyle = `rgba(111,227,234,${0.08 + rnd() * 0.16})`;
          x.lineWidth = 1 + rnd() * 2;
          x.beginPath();
          x.moveTo(256 + Math.cos(a) * r0, 256 + Math.sin(a) * r0);
          const a2 = a + (rnd() - 0.5) * 0.15;
          x.lineTo(256 + Math.cos(a2) * r1, 256 + Math.sin(a2) * r1);
          x.stroke();
        }
        const tex = keep(new THREE.CanvasTexture(c));
        const g = new THREE.RingGeometry(0.17, 0.52, 96, 1);
        g.rotateY(-Math.PI / 2);
        const pos = g.attributes.position;
        const uv = g.attributes.uv;
        for (let i = 0; i < pos.count; i++) uv.setXY(i, 0.5 - pos.getZ(i) / 1.04, 0.5 + pos.getY(i) / 1.04);
        const iris = mesh(g, keep(new THREE.MeshBasicMaterial({ map: tex, transparent: true, opacity: 0.85, side: THREE.DoubleSide, depthWrite: false })));
        iris.position.x = -0.8;
        eye.add(iris);
        const rg = new THREE.TorusGeometry(0.17, 0.008, 12, 96);
        rg.rotateY(Math.PI / 2);
        const ring = mesh(rg, keep(new THREE.MeshBasicMaterial({ color: TEAL_300, transparent: true, opacity: 0.9 })));
        ring.position.x = -0.8;
        eye.add(ring);
      }

      // ---- lens -------------------------------------------------------------------
      {
        const g = new THREE.SphereGeometry(0.34, 64, 32);
        g.scale(0.42, 1, 1);
        const m = mesh(g, rimMat(TEAL_300, 2.4, 0.28, 0));
        m.position.x = -0.64;
        eye.add(m);
      }

      // ---- retina, with the light landing on the macula -----------------------------
      const retinaMat = keep(
        new THREE.ShaderMaterial({
          vertexShader: viewVert,
          fragmentShader: `
            uniform float uPulse; uniform vec3 uTeal; uniform vec3 uEmber;
            varying vec3 vN; varying vec3 vV; varying vec3 vL;
            void main(){ float ang = acos(clamp(normalize(vL).x, -1.0, 1.0));
              float edge = 1.0 - smoothstep(0.95, 1.22, ang);
              float rim = pow(1.0 - abs(dot(normalize(vN), normalize(vV))), 1.6);
              float spot = exp(-pow(ang / 0.30, 2.0));
              vec3 col = uTeal * (0.10 + 0.30 * rim) * edge + uEmber * spot * (0.25 + 0.45 * uPulse);
              float a = clamp((0.25 + 0.4 * rim) * edge + spot * (0.4 + 0.4 * uPulse), 0.0, 1.0);
              gl_FragColor = vec4(col, a); }`,
          transparent: true,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
          side: THREE.BackSide,
          uniforms: { uPulse: { value: 0 }, uTeal: { value: new THREE.Color(TEAL_400) }, uEmber: { value: new THREE.Color(EMBER) } },
        }),
      );
      {
        const g = new THREE.SphereGeometry(0.975, 128, 64, 0, Math.PI * 2, 0, 1.25);
        g.rotateZ(-Math.PI / 2);
        eye.add(mesh(g, retinaMat));
        const g2 = new THREE.SphereGeometry(1.085, 128, 64, 0, Math.PI * 2, 0, 1.0);
        g2.rotateZ(-Math.PI / 2);
        eye.add(mesh(g2, rimMat(TEAL_400, 1.6, 0.85, 0.05)));
        const g3 = new THREE.TorusGeometry(0.055, 0.009, 12, 64);
        g3.rotateY(Math.PI / 2);
        const mac = mesh(g3, keep(new THREE.MeshBasicMaterial({ color: TEAL_300 })));
        mac.position.x = 0.962;
        eye.add(mac);
      }

      // ---- light: rays with travelling pulses, and soft beams ----------------------------
      const F = new THREE.Vector3(-0.7, 0, 0);
      const rays: InstanceType<typeof THREE.ShaderMaterial>[] = [];
      const srcX = -3.4;
      const srcR = 0.62;
      const N = 18;
      for (let i = 0; i < N; i++) {
        const a = (i / N) * Math.PI * 2 + 0.17;
        const rr = srcR * (0.55 + (0.45 * ((i * 7) % 5)) / 4);
        const S = new THREE.Vector3(srcX, Math.cos(a) * rr, Math.sin(a) * rr);
        const d = F.clone().sub(S).normalize();
        const b = F.dot(d);
        const cc = F.lengthSq() - 0.965 * 0.965;
        const s = -b + Math.sqrt(b * b - cc);
        const P = F.clone().add(d.clone().multiplyScalar(s));
        const L1 = S.distanceTo(F);
        const L = L1 + F.distanceTo(P);
        const path = new THREE.CurvePath<InstanceType<typeof THREE.Vector3>>();
        path.add(new THREE.LineCurve3(S, F));
        path.add(new THREE.LineCurve3(F, P));
        const g = new THREE.TubeGeometry(path, 160, 0.0085, 6, false);
        const pos = g.attributes.position;
        const u = new Float32Array(pos.count);
        const v = new THREE.Vector3();
        for (let k = 0; k < pos.count; k++) {
          v.fromBufferAttribute(pos, k);
          const along = v.x < F.x ? v.clone().sub(S).dot(d) : L1 + v.clone().sub(F).dot(d);
          u[k] = Math.min(1, Math.max(0, along / L));
        }
        g.setAttribute("u", new THREE.BufferAttribute(u, 1));
        const m = keep(
          new THREE.ShaderMaterial({
            vertexShader: `attribute float u; varying float vU; void main(){ vU = u; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
            fragmentShader: `
              uniform vec3 uColor; uniform float uTime; uniform float uPhase; varying float vU;
              void main(){ float p = fract(vU * 2.2 - uTime * 2.0 + uPhase);
                float pulse = exp(-pow((p - 0.5) * 9.0, 2.0));
                float a = smoothstep(0.0, 0.18, vU) * (0.28 + 0.9 * pulse);
                gl_FragColor = vec4(uColor * a, a); }`,
            transparent: true,
            depthWrite: false,
            blending: THREE.AdditiveBlending,
            uniforms: { uColor: { value: new THREE.Color(i % 2 ? EMBER_DEEP : EMBER) }, uTime: { value: 0 }, uPhase: { value: (i * 0.37) % 1 } },
          }),
        );
        eye.add(mesh(g, m));
        rays.push(m);
      }
      const beam = (x0: number, r0: number, x1: number, r1: number, amt: number, fx0: number, fx1: number) => {
        const len = x1 - x0;
        const g = new THREE.CylinderGeometry(r1, r0, len, 64, 32, true);
        g.rotateZ(-Math.PI / 2);
        g.translate(x0 + len / 2, 0, 0);
        const m = keep(
          new THREE.ShaderMaterial({
            vertexShader: viewVert,
            fragmentShader: `
              uniform vec3 uColor; uniform float uAmt; uniform float uX0; uniform float uX1;
              varying vec3 vN; varying vec3 vV; varying vec3 vL;
              void main(){ float f = pow(abs(dot(normalize(vN), normalize(vV))), 1.4);
                float a = f * uAmt * smoothstep(uX0, uX1, vL.x); gl_FragColor = vec4(uColor * a, a); }`,
            transparent: true,
            depthWrite: false,
            blending: THREE.AdditiveBlending,
            side: THREE.DoubleSide,
            uniforms: { uColor: { value: new THREE.Color(EMBER) }, uAmt: { value: amt }, uX0: { value: fx0 }, uX1: { value: fx1 } },
          }),
        );
        eye.add(mesh(g, m));
      };
      beam(srcX, srcR * 1.05, F.x, 0.006, 0.07, srcX, srcX + 1.0);
      beam(F.x, 0.006, 0.93, 0.4, 0.06, F.x - 0.2, F.x + 0.1);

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
        return keep(new THREE.CanvasTexture(c));
      };
      const focus = new THREE.Sprite(
        keep(new THREE.SpriteMaterial({ map: glowTex("rgba(255,210,176,1)", "rgba(255,90,60,0.55)"), blending: THREE.AdditiveBlending, transparent: true, depthWrite: false })),
      );
      focus.position.copy(F);
      focus.scale.set(0.42, 0.42, 1);
      eye.add(focus);
      const hit = new THREE.Sprite(
        keep(new THREE.SpriteMaterial({ map: glowTex("rgba(255,200,170,1)", "rgba(255,90,60,0.5)"), blending: THREE.AdditiveBlending, transparent: true, depthWrite: false })),
      );
      hit.position.set(0.93, 0, 0);
      eye.add(hit);

      // ---- bloom ----------------------------------------------------------------
      const composer = new EffectComposer(renderer);
      composer.addPass(new RenderPass(scene, camera));
      const bloom = new UnrealBloomPass(new THREE.Vector2(W, H), 0.55, 0.45, 0.3);
      composer.addPass(bloom);

      // ---- one frame at time t (seconds) --------------------------------------------
      const toView = (p: InstanceType<typeof THREE.Vector3>) => {
        const q = p.clone().applyMatrix4(eye.matrixWorld).project(camera);
        return [(q.x * 0.5 + 0.5) * W, (-q.y * 0.5 + 0.5) * H];
      };
      let last: number | null = null; // the time of the frame now on the canvas
      const draw = (t: number) => {
        last = t;
        const ph = (t % LOOP) / LOOP;
        eye.rotation.y = -0.62 + 0.26 * Math.sin(ph * Math.PI * 2);
        eye.rotation.x = 0.06 * Math.sin(ph * Math.PI * 2 + 1.1);
        eye.updateMatrixWorld(true);
        rays.forEach((m) => (m.uniforms.uTime.value = ph * 4));
        const arrive = 0.5 + 0.5 * Math.cos((ph * 4 - 0.15) * Math.PI * 2);
        retinaMat.uniforms.uPulse.value = arrive;
        hit.material.opacity = 0.55 + 0.45 * arrive;
        const hs = 0.62 + 0.16 * arrive;
        hit.scale.set(hs, hs, 1);
        focus.material.opacity = 0.8 + 0.2 * Math.sin(ph * Math.PI * 8);
        composer.render();
        const [rx, ry] = toView(new THREE.Vector3(0.62, 0.86, 0));
        retinaLabel.current?.setAttribute("x", rx.toFixed(1));
        retinaLabel.current?.setAttribute("y", (ry - 34).toFixed(1));
        const [px, py] = toView(new THREE.Vector3(-0.86, -0.64, 0));
        pupilLabel.current?.setAttribute("x", px.toFixed(1));
        pupilLabel.current?.setAttribute("y", (py + 62).toFixed(1));
        const [mx, my] = toView(new THREE.Vector3(0.962, 0, 0));
        leader.current?.setAttribute("d", `M${mx.toFixed(1)} ${my.toFixed(1)} C ${(mx + 30).toFixed(1)} ${(my + 90).toFixed(1)}, 790 640, 800 668`);
        leaderDot.current?.setAttribute("cx", mx.toFixed(1));
        leaderDot.current?.setAttribute("cy", my.toFixed(1));
        cells.current?.setAttribute("opacity", (0.55 + 0.45 * arrive).toFixed(3));
      };

      // Resizing empties the canvas. The loop would fill it again on its next
      // frame, but with reduced motion, or while the loop is paused, nothing
      // would: the eye vanished and left its labels behind. So redraw at once.
      const resize = () => {
        const w = wrap.clientWidth;
        const h = (w * H) / W;
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        renderer.setPixelRatio(dpr);
        renderer.setSize(w, h, false);
        composer.setPixelRatio(dpr);
        composer.setSize(w, h);
        if (last !== null) draw(last);
      };
      resize();
      const ro = new ResizeObserver(resize);
      ro.observe(wrap);

      let visible = true;
      const io = new IntersectionObserver(([e]) => {
        visible = e.isIntersecting;
        if (visible && !reduce && !raf) raf = requestAnimationFrame(loop);
      });
      io.observe(wrap);
      const start = performance.now();
      const loop = (now: number) => {
        raf = 0;
        if (disposed) return;
        draw((now - start) / 1000);
        if (visible && !document.hidden) raf = requestAnimationFrame(loop);
      };
      const onVis = () => {
        if (!document.hidden && visible && !reduce && !raf) raf = requestAnimationFrame(loop);
      };
      document.addEventListener("visibilitychange", onVis);

      if (reduce) draw(1.5);
      else raf = requestAnimationFrame(loop);
      setReady(true);

      cleanup = () => {
        cancelAnimationFrame(raf);
        ro.disconnect();
        io.disconnect();
        document.removeEventListener("visibilitychange", onVis);
        composer.dispose();
        bloom.dispose();
        disposables.forEach((d) => d.dispose());
        renderer.dispose();
        // dispose() keeps the context alive until the canvas is collected; after
        // a few visits to this page the browser warned of too many contexts.
        renderer.forceContextLoss();
      };
    })().catch(() => setFailed(true));

    return () => {
      disposed = true;
      cleanup?.();
    };
  }, [reduce]);

  if (failed) return <RetinaExplainer />;

  return (
    <div>
      <div
        ref={wrapRef}
        className="relative w-full"
        style={{ aspectRatio: `${W} / ${H}` }}
        role="img"
        aria-label="A 3D eye. Red and near-infrared light enters through the pupil, crosses, and spreads across the retina at the back, where it is absorbed by mitochondria inside the retinal cells."
      >
        <canvas
          ref={canvasRef}
          className="absolute inset-0 h-full w-full transition-opacity duration-700"
          style={{
            opacity: ready ? 1 : 0,
            // Fade the canvas into the section so the bloom's haze has no edge.
            maskImage: "radial-gradient(ellipse 70% 68% at 54% 46%, #000 58%, transparent 100%)",
            WebkitMaskImage: "radial-gradient(ellipse 70% 68% at 54% 46%, #000 58%, transparent 100%)",
          }}
        />
        {/* Hidden until the eye is drawn: while three.js was still downloading,
            the box of mitochondria and two labels stood alone in an empty space. */}
        <svg
          viewBox={`0 0 ${W} ${H}`}
          className="pointer-events-none absolute inset-0 h-full w-full transition-opacity duration-700"
          style={{ opacity: ready ? 1 : 0 }}
          aria-hidden="true"
        >
          <path ref={leader} d="" fill="none" stroke="#6fe3ea" strokeWidth="2" strokeDasharray="6 7" opacity="0.5" />
          <circle ref={leaderDot} r="7" fill="#6fe3ea" opacity={ready ? 1 : 0} />
          <g transform="translate(730, 668)">
            <rect x="0" y="0" width="230" height="124" rx="30" fill="#0d1519" stroke="#6fe3ea" strokeOpacity="0.7" strokeWidth="2" />
            <g ref={cells}>
              {[
                { x: 56, y: 42 },
                { x: 118, y: 82 },
                { x: 172, y: 38 },
              ].map((m) => (
                <g key={`${m.x}-${m.y}`}>
                  <ellipse cx={m.x} cy={m.y} rx="25" ry="14" fill="#ff5a3c" opacity="0.3" />
                  <ellipse cx={m.x} cy={m.y} rx="17" ry="8.5" fill="#ff5a3c" />
                </g>
              ))}
            </g>
          </g>
          <text x="845" y="840" textAnchor="middle" className={CAP_SM} fill="#e8f1f3" opacity="0.85" fontFamily="var(--font-sans)">
            MITOCHONDRIA
          </text>
          <text x="20" y="760" className={CAP} fill="#e8f1f3" opacity="0.8" fontFamily="var(--font-sans)">
            RED + NEAR-INFRARED
          </text>
          <text x="20" y="804" className={CAP_SM} fill="#e8f1f3" opacity="0.7" fontFamily="var(--font-sans)">
            CONTROLLED DOSE
          </text>
          <text ref={retinaLabel} x="860" y="120" textAnchor="middle" className={CAP} fill="#6fe3ea" fontFamily="var(--font-sans)" opacity={ready ? 1 : 0}>
            RETINA
          </text>
          <text ref={pupilLabel} x="420" y="560" textAnchor="middle" className={CAP_SM} fill="#e8f1f3" fontFamily="var(--font-sans)" opacity={ready ? 0.7 : 0}>
            PUPIL
          </text>
        </svg>
      </div>

      <ol className="mt-10 grid gap-x-8 gap-y-7 sm:grid-cols-3">
        {retina.steps.map((s, i) => (
          <li key={s.title} className="flex gap-4">
            <span className="figure mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-teal-400/50 text-xs text-teal-300">
              {i + 1}
            </span>
            <div>
              <h3 className="font-display text-lg font-semibold leading-snug text-fog">{s.title}</h3>
              <p className="mt-1.5 text-sm leading-relaxed text-fog">{s.body}</p>
            </div>
          </li>
        ))}
      </ol>
    </div>
  );
}
