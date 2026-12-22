"use client";
import { useEffect, useRef } from "react";

/**
 * Doble hélice de ADN en partículas doradas (canvas). Ligera, responsiva y
 * en pausa cuando no es visible. Reacciona suavemente al scroll.
 */
export function DnaHelix({ className = "" }: { className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current!;
    const ctx = canvas.getContext("2d")!;
    const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
    let w = 0, h = 0, dpr = 1, raf = 0, visible = true, t = 0;

    const resize = () => {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      w = canvas.clientWidth;
      h = canvas.clientHeight;
      canvas.width = w * dpr;
      canvas.height = h * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(canvas);
    const io = new IntersectionObserver(([e]) => {
      visible = e.isIntersecting;
      if (visible && !reduce) loop();
    });
    io.observe(canvas);

    const draw = () => {
      ctx.clearRect(0, 0, w, h);
      const mobile = w < 640;
      const steps = mobile ? 34 : 54;
      const amp = Math.min(w * (mobile ? 0.32 : 0.16), 220);
      const cx = w * (mobile ? 0.5 : 0.68);
      const scroll = window.scrollY * 0.0025;
      const tilt = -0.32;
      for (let i = 0; i < steps; i++) {
        const p = i / (steps - 1);
        const y = -h * 0.1 + p * h * 1.2;
        const a = p * Math.PI * 4.2 + t + scroll;
        const x1 = cx + Math.sin(a) * amp + (y - h / 2) * tilt;
        const x2 = cx + Math.sin(a + Math.PI) * amp + (y - h / 2) * tilt;
        const z1 = (Math.cos(a) + 1) / 2;
        const z2 = (Math.cos(a + Math.PI) + 1) / 2;
        // Peldaño (par de bases)
        if (i % 2 === 0) {
          const g = ctx.createLinearGradient(x1, y, x2, y);
          g.addColorStop(0, `rgba(230,204,149,${0.05 + z1 * 0.22})`);
          g.addColorStop(1, `rgba(200,161,90,${0.05 + z2 * 0.22})`);
          ctx.strokeStyle = g;
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(x1, y);
          ctx.lineTo(x2, y);
          ctx.stroke();
        }
        for (const [x, z] of [[x1, z1], [x2, z2]] as const) {
          const r = 1.2 + z * (mobile ? 3 : 4.2);
          const grd = ctx.createRadialGradient(x, y, 0, x, y, r * 4);
          grd.addColorStop(0, `rgba(246,231,193,${0.25 + z * 0.75})`);
          grd.addColorStop(0.3, `rgba(200,161,90,${0.12 + z * 0.35})`);
          grd.addColorStop(1, "rgba(200,161,90,0)");
          ctx.fillStyle = grd;
          ctx.beginPath();
          ctx.arc(x, y, r * 4, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    };

    const loop = () => {
      cancelAnimationFrame(raf);
      const step = () => {
        if (!visible) return;
        t += 0.0045;
        draw();
        raf = requestAnimationFrame(step);
      };
      raf = requestAnimationFrame(step);
    };

    if (reduce) draw();
    else loop();

    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      io.disconnect();
    };
  }, []);

  return <canvas ref={ref} aria-hidden className={className} />;
}
