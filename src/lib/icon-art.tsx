/** Arte del ícono de la app (usado por next/og para generar PNG). */
export function IconArt({ size, maskable = false }: { size: number; maskable?: boolean }) {
  const pad = maskable ? size * 0.2 : size * 0.12;
  const inner = size - pad * 2;
  return (
    <div
      style={{
        width: size,
        height: size,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        background: "radial-gradient(circle at 50% 30%, #23201a 0%, #0b0b0a 62%, #050505 100%)",
      }}
    >
      <div style={{ width: inner, height: inner, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center" }}>
        <svg width={inner * 0.86} height={inner * 0.62} viewBox="0 0 100 72">
          <defs>
            <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0" stopColor="#f6e6bb" />
              <stop offset="0.45" stopColor="#d2ad66" />
              <stop offset="1" stopColor="#8d6b2f" />
            </linearGradient>
          </defs>
          <path d="M4 6c8 26 26 30 46 22 20 8 38 4 46-22-11 16-27 19-46 12C31 25 15 22 4 6z" fill="url(#g)" />
          <path d="M38 32h24l-4 30c-2 8-14 8-16 0z" fill="url(#g)" />
        </svg>
        <div
          style={{
            marginTop: inner * 0.05,
            fontSize: inner * 0.15,
            letterSpacing: inner * 0.02,
            color: "#e6cc95",
            fontWeight: 700,
          }}
        >
          LC
        </div>
      </div>
    </div>
  );
}
