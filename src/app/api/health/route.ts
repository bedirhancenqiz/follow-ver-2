import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { log } from "@/lib/log";

export const dynamic = "force-dynamic";

// Oturum gerektirmez (proxy matcher'da haric tutulur). Veritabanina baglanamazsa 503.
export async function GET() {
  try {
    await prisma.$queryRaw`SELECT 1`;
    return NextResponse.json({ status: "ok", db: "ok", time: new Date().toISOString() });
  } catch (err) {
    log.error("health: veritabanı erişilemiyor", { err });
    return NextResponse.json({ status: "error", db: "unreachable" }, { status: 503 });
  }
}
