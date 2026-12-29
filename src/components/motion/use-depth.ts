"use client";
import { useCallback, useEffect, useState, type RefObject } from "react";
import { gsap } from "gsap";

/** iOS pide permiso para leer la inclinación, y solo deja pedirlo tras un toque. */
type OrientationEvent = typeof DeviceOrientationEvent & { requestPermission?: () => Promise<"granted" | "denied"> };
const orientation = () => (typeof window === "undefined" ? undefined : (window.DeviceOrientationEvent as OrientationEvent | undefined));

/** % que se corre el fondo hacia cada lado. Debe caber en lo que el fondo va ampliado (ver Hero): 20 % en celular, 12 % en computador. */
const range = () => (innerWidth < 768 ? 8.5 : 4);
const clamp = gsap.utils.clamp(-1, 1);

/**
 * Profundidad como la de la pantalla de inicio del iPhone: el sujeto queda quieto y el fondo
 * (`target`) se corre según el ángulo del teléfono o la posición del mouse.
 * Mientras no haya sensor ni mouse, el fondo se mece solo, muy despacio.
 */
export function useDepth(area: RefObject<HTMLElement | null>, target: RefObject<HTMLElement | null>) {
  const [canAsk, setCanAsk] = useState(false);

  useEffect(() => {
    const el = target.current;
    const root = area.current;
    if (!el || !root || matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const x = gsap.quickTo(el, "xPercent", { duration: 0.9, ease: "power3" });
    const y = gsap.quickTo(el, "yPercent", { duration: 0.9, ease: "power3" });
    const drift = { x: -0.5, y: -0.2 };
    let idle: gsap.core.Tween | null = gsap.to(drift, { x: 0.5, y: 0.2, duration: 7, ease: "sine.inOut", yoyo: true, repeat: -1, onUpdate: () => { move(drift.x, drift.y); } });
    let visible = true;
    const move = (h: number, v: number) => { x(clamp(h) * range()); y(clamp(v) * range() * 0.5); };
    const stopIdle = () => { idle?.kill(); idle = null; };

    const io = new IntersectionObserver(([e]) => {
      visible = e.isIntersecting;
      idle?.paused(!visible);
    });
    io.observe(root);

    const onPointer = (e: PointerEvent) => {
      if (e.pointerType !== "mouse" || !visible) return;
      stopIdle();
      move(1 - (2 * e.clientX) / innerWidth, 1 - (2 * e.clientY) / innerHeight);
    };

    let rest: { h: number; v: number } | null = null;
    const onTilt = (e: DeviceOrientationEvent) => {
      if (e.beta == null || e.gamma == null || !visible) return;
      stopIdle();
      // Con la gravedad en vez de los ángulos: no da saltos cuando el teléfono está casi vertical.
      const b = (e.beta * Math.PI) / 180;
      const g = (e.gamma * Math.PI) / 180;
      const a = ((screen.orientation?.angle ?? 0) * Math.PI) / 180;
      const h = Math.cos(b) * Math.sin(g) * Math.cos(a) + Math.sin(b) * Math.sin(a);
      const v = Math.cos(b) * Math.cos(g);
      // El centro es la forma en que cada quien sostiene el teléfono, y se reajusta poco a poco.
      rest ??= { h, v };
      rest.h += (h - rest.h) * 0.008;
      rest.v += (v - rest.v) * 0.008;
      move((h - rest.h) / 0.3, (rest.v - v) / 0.3);
    };
    const recenter = () => { rest = null; };

    let alive = true;
    // Escuchar siempre es inofensivo: sin permiso, simplemente no llega ninguna lectura.
    window.addEventListener("deviceorientation", onTilt);
    window.addEventListener("pointermove", onPointer, { passive: true });
    screen.orientation?.addEventListener?.("change", recenter);

    // iOS: si ya lo permitió, responde sin preguntar; si falta el toque, falla y se muestra el botón.
    if (navigator.maxTouchPoints > 0) orientation()?.requestPermission?.().catch(() => { if (alive && !rest) setCanAsk(true); });

    return () => {
      alive = false;
      stopIdle();
      io.disconnect();
      window.removeEventListener("pointermove", onPointer);
      window.removeEventListener("deviceorientation", onTilt);
      screen.orientation?.removeEventListener?.("change", recenter);
      gsap.killTweensOf(el);
    };
  }, [area, target]);

  const ask = useCallback(() => {
    void orientation()?.requestPermission?.().catch(() => {}).finally(() => setCanAsk(false));
  }, []);

  return { canAsk, ask };
}
