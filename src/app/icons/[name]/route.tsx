import { ImageResponse } from "next/og";
import { IconArt } from "@/lib/icon-art";

const sizes: Record<string, { size: number; maskable?: boolean }> = {
  "icon-192.png": { size: 192 },
  "icon-512.png": { size: 512 },
  "maskable-512.png": { size: 512, maskable: true },
  "apple-touch-icon.png": { size: 180 },
};

export async function GET(_req: Request, ctx: RouteContext<"/icons/[name]">) {
  const { name } = await ctx.params;
  const spec = sizes[name];
  if (!spec) return new Response("Not found", { status: 404 });
  return new ImageResponse(<IconArt size={spec.size} maskable={spec.maskable} />, {
    width: spec.size,
    height: spec.size,
    headers: { "Cache-Control": "public, max-age=604800, immutable" },
  });
}
