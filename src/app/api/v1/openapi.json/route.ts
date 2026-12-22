import { NextResponse } from "next/server";
import { openapiSpec } from "@/lib/openapi";

export function GET() {
  return NextResponse.json(openapiSpec(), { headers: { "Cache-Control": "public, max-age=300" } });
}
