"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import { useReducedMotion } from "motion/react";
import MECHANISM from "@/content/mechanism.json";
import { retina } from "@/content/site";

/**
 * The mechanism graphic: a see-through eye that turns slowly while red and
 * near-infrared light pulses through the pupil, crosses, and lands on the
 * macula, where mitochondria in the retinal cells take it up. In the site's
 * own colours (ink page, fog lines, teal retina, ember light).
 *
 * It is there from the first paint. A still of the scene (the poster) is in
 * the page's own HTML with its labels already in place, so nothing waits for
 * JavaScript. The moving version is then laid over it: three.js is fetched
 * only once the graphic is within a screen of the viewport, the first frame
 * it draws is the very frame the poster shows, and the canvas fades in over
 * it, so the picture starts to move rather than appearing. Before this the
 * space stood empty until three.js had arrived, about eight seconds into a
 * visit on a mid-range phone on slow 4G.
 *
 * The poster is also the whole graphic wherever the moving one is not wanted
 * or cannot run: with reduced motion (three.js is then never fetched), with
 * no JavaScript, where the browser has no WebGL 2 or reports that it would
 * draw it in software (about 15 frames a second without a graphics card),
 * and if anything in the 3D set-up fails. Nothing has to be swapped in.
 *
 * The eye is drawn as large as its box allows, and the box is taller than
 * wide on a phone, so that it is about two thirds of the screen's width
 * there. The labels are ordinary text over the picture, at sizes that do not
 * shrink with it: drawn into the picture they were under 13px on a phone.
 *
 * The posters and the label positions in src/content/mechanism.json are made
 * from the scene itself by scripts/build-mechanism-poster.mjs. Run it again
 * after changing anything in retina-scene.ts or the framing here, or the
 * poster and the moving picture will no longer line up.
 */

type Point = readonly [number, number] | number[];

/** The moment the poster shows, in seconds into the loop: the light has just arrived. */
const T0 = MECHANISM.t0;

/** The mitochondria box, as percentages of the picture: its right edge, width and top. */
const CALLOUT = {
  tall: { right: 3, width: 31, top: 76.5 },
  wide: { right: 3, width: 23, top: 76 },
} as const;
type Framing = keyof typeof CALLOUT;

const pct = (n: number) => `${(n * 100).toFixed(2)}%`;

/** The dashed line from the macula to the middle of the box's top edge, in percentages of the picture. */
const leaderPath = (macula: Point, framing: Framing) => {
  const c = CALLOUT[framing];
  const [mx, my] = [macula[0] * 100, macula[1] * 100];
  const [cx, cy] = [100 - c.right - c.width / 2, c.top];
  return `M${mx.toFixed(2)} ${my.toFixed(2)} C ${(mx + 2).toFixed(2)} ${(my + (cy - my) * 0.5).toFixed(2)}, ${(cx - 1).toFixed(2)} ${(cy - (cy - my) * 0.3).toFixed(2)}, ${cx.toFixed(2)} ${cy.toFixed(2)}`;
};

/** Where everything stands in the poster, as CSS variables: `t` for the tall box, `w` for the wide one. */
const START = Object.fromEntries(
  (["tall", "wide"] as const).flatMap((f) => {
    const k = f[0];
    const m = MECHANISM[f];
    const c = CALLOUT[f];
    return [
      [`--${k}-rx`, pct(m.retina[0])],
      [`--${k}-ry`, pct(m.retina[1])],
      [`--${k}-px`, pct(m.pupil[0])],
      [`--${k}-py`, pct(m.pupil[1])],
      [`--${k}-mx`, pct(m.macula[0])],
      [`--${k}-my`, pct(m.macula[1])],
      [`--${k}-cr`, `${c.right}%`],
      [`--${k}-cw`, `${c.width}%`],
      [`--${k}-ct`, `${c.top}%`],
    ];
  }),
) as CSSProperties;

const LABEL = "absolute whitespace-nowrap font-sans text-[14px] font-semibold uppercase leading-tight tracking-[0.09em] sm:text-[15px] lg:text-base";

/* The poster's own edges fade out, so that a compressed image of a flat dark
   colour cannot show as a faint rectangle against the section behind it. The
   scene paints its edges to that colour, so nothing is lost. */
const POSTER_EDGES = "linear-gradient(to right, transparent, #000 5%, #000 95%, transparent), linear-gradient(to bottom, transparent, #000 4%, #000 96%, transparent)";

export default function RetinaExplainer3D() {
  const reduce = useReducedMotion();
  const wrapRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const retinaLabel = useRef<HTMLSpanElement>(null);
  const pupilLabel = useRef<HTMLSpanElement>(null);
  const maculaDot = useRef<HTMLSpanElement>(null);
  const leaderTall = useRef<SVGPathElement>(null);
  const leaderWide = useRef<SVGPathElement>(null);
  const cells = useRef<SVGGElement>(null);
  /** True once the canvas has the poster's frame on it and can take over. */
  const [live, setLive] = useState(false);

  useEffect(() => {
    const wrap = wrapRef.current;
    const canvas = canvasRef.current;
    if (!wrap || !canvas) return;
    /* Set by scripts/build-mechanism-poster.mjs, which needs the scene drawn
       once, at T0, and left alone. */
    const still = "__MECHANISM_STILL__" in window;
    // With reduced motion the poster is the graphic.
    if (reduce && !still) return;

    let disposed = false;
    let cleanup: (() => void) | undefined;

    const begin = async () => {
      // WebGL 2, and not software-rendered; anything else keeps the poster.
      const probe = document.createElement("canvas").getContext("webgl2", { failIfMajorPerformanceCaveat: true });
      if (!probe) return;
      // Browsers allow about sixteen live contexts a page; hand this one back.
      probe.getExtension("WEBGL_lose_context")?.loseContext();

      const { createRetinaScene } = await import("./retina-scene");
      if (disposed) return;
      const scene = createRetinaScene(canvas);

      let last = T0; // the time of the frame now on the canvas
      const frame = (t: number) => {
        last = t;
        const a = scene.render(t);
        const set = (el: HTMLElement | null, p: [number, number]) => {
          if (!el) return;
          el.style.left = pct(p[0]);
          el.style.top = pct(p[1]);
        };
        set(retinaLabel.current, a.retina);
        set(pupilLabel.current, a.pupil);
        set(maculaDot.current, a.macula);
        leaderTall.current?.setAttribute("d", leaderPath(a.macula, "tall"));
        leaderWide.current?.setAttribute("d", leaderPath(a.macula, "wide"));
        if (cells.current) cells.current.style.opacity = (0.55 + 0.45 * a.arrive).toFixed(3);
      };

      /* Resizing empties the canvas. The loop fills it again on its next
         frame, but a still, or a loop paused off screen, would not, so the
         frame is drawn again at once. */
      const resize = () => {
        scene.setSize(wrap.clientWidth, wrap.clientHeight, Math.min(window.devicePixelRatio || 1, 2));
        frame(last);
      };
      resize();
      const ro = new ResizeObserver(resize);
      ro.observe(wrap);

      let raf = 0;
      let visible = true;
      // Time runs from T0, so the first moving frame is the poster's.
      const start = performance.now();
      const loop = (now: number) => {
        raf = 0;
        if (disposed) return;
        frame(T0 + (now - start) / 1000);
        if (visible && !document.hidden) raf = requestAnimationFrame(loop);
      };
      const run = () => {
        if (!still && visible && !document.hidden && !raf) raf = requestAnimationFrame(loop);
      };
      const io = new IntersectionObserver(([e]) => {
        visible = e.isIntersecting;
        run();
      });
      io.observe(wrap);
      document.addEventListener("visibilitychange", run);

      /* A phone can take the graphics context away while the page is in the
         background. The poster is still underneath: show it until the context
         is back. */
      const lost = () => setLive(false);
      const restored = () => {
        frame(last);
        setLive(true);
      };
      canvas.addEventListener("webglcontextlost", lost);
      canvas.addEventListener("webglcontextrestored", restored);

      setLive(true);
      run();

      cleanup = () => {
        cancelAnimationFrame(raf);
        ro.disconnect();
        io.disconnect();
        document.removeEventListener("visibilitychange", run);
        canvas.removeEventListener("webglcontextlost", lost);
        canvas.removeEventListener("webglcontextrestored", restored);
        scene.dispose();
      };
    };

    /* Nothing is fetched until the graphic is within a screen of being seen:
       a visitor who never scrolls this far never downloads three.js. */
    const near = new IntersectionObserver(
      ([e]) => {
        if (!e.isIntersecting) return;
        near.disconnect();
        // Whatever goes wrong, the poster is already there.
        begin().catch(() => {});
      },
      { rootMargin: "100% 0px" },
    );
    near.observe(wrap);

    return () => {
      disposed = true;
      near.disconnect();
      cleanup?.();
    };
  }, [reduce]);

  return (
    <div>
      <div
        ref={wrapRef}
        data-live={live}
        className="relative aspect-[10/11] w-full sm:aspect-[100/78]"
        style={START}
        role="img"
        aria-label="A 3D eye. Red and near-infrared light enters through the pupil, crosses, and spreads across the retina at the back, where it is absorbed by mitochondria inside the retinal cells."
      >
        <picture>
          <source media="(min-width: 40rem)" srcSet="/images/mechanism/poster-wide.webp" width={MECHANISM.wide.size[0]} height={MECHANISM.wide.size[1]} />
          <img
            src="/images/mechanism/poster-tall.webp"
            alt=""
            width={MECHANISM.tall.size[0]}
            height={MECHANISM.tall.size[1]}
            loading="lazy"
            decoding="async"
            data-mechanism-poster
            className="absolute inset-0 h-full w-full"
            style={{ maskImage: POSTER_EDGES, WebkitMaskImage: POSTER_EDGES, maskComposite: "intersect", WebkitMaskComposite: "source-in" }}
          />
        </picture>
        <canvas ref={canvasRef} className="absolute inset-0 h-full w-full transition-opacity duration-500" style={{ opacity: live ? 1 : 0 }} />

        <div data-mechanism-labels className="pointer-events-none absolute inset-0" aria-hidden="true">
          {/* One line for each shape of box; only the one that fits is shown. */}
          <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 h-full w-full" fill="none">
            {(["tall", "wide"] as const).map((f) => (
              <path
                key={f}
                ref={f === "tall" ? leaderTall : leaderWide}
                d={leaderPath(MECHANISM[f].macula, f)}
                className={f === "tall" ? "sm:hidden" : "hidden sm:block"}
                stroke="#6fe3ea"
                strokeOpacity="0.6"
                strokeWidth="1.5"
                strokeDasharray="4 5"
                vectorEffect="non-scaling-stroke"
              />
            ))}
          </svg>
          <span
            ref={maculaDot}
            data-anchor="macula"
            className="absolute left-[var(--t-mx)] top-[var(--t-my)] h-2 w-2 -translate-x-1/2 -translate-y-1/2 rounded-full bg-teal-300 sm:left-[var(--w-mx)] sm:top-[var(--w-my)]"
          />
          <span
            ref={retinaLabel}
            data-anchor="retina"
            className={`${LABEL} left-[var(--t-rx)] top-[var(--t-ry)] -translate-x-1/2 -translate-y-[calc(100%+0.6rem)] text-teal-300 sm:left-[var(--w-rx)] sm:top-[var(--w-ry)]`}
          >
            Retina
          </span>
          <span
            ref={pupilLabel}
            data-anchor="pupil"
            className={`${LABEL} left-[var(--t-px)] top-[var(--t-py)] -translate-x-1/2 translate-y-2 text-fog/75 sm:left-[var(--w-px)] sm:top-[var(--w-py)]`}
          >
            Pupil
          </span>

          <p className={`${LABEL} bottom-[4%] left-[2%] text-fog/85`}>
            Red + near-infrared
            <span className="mt-1.5 block text-fog/70">Controlled dose</span>
          </p>

          <div className="absolute right-[var(--t-cr)] top-[var(--t-ct)] w-[var(--t-cw)] sm:right-[var(--w-cr)] sm:top-[var(--w-ct)] sm:w-[var(--w-cw)]">
            <svg viewBox="0 0 230 124" className="block h-auto w-full">
              <rect x="1" y="1" width="228" height="122" rx="30" fill="#0d1519" stroke="#6fe3ea" strokeOpacity="0.7" strokeWidth="2" />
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
            </svg>
            <span className={`${LABEL} left-1/2 top-full mt-2 -translate-x-1/2 text-fog/85`}>Mitochondria</span>
          </div>
        </div>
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
