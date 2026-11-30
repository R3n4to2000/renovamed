import { timingSafeEqual } from "node:crypto";
import { withContext } from "@/lib/db";
import { outboxService } from "@/modules/camilla/application/outbox.service";

export const runtime = "nodejs";
export const maxDuration = 30;

function authorized(header: string | null): boolean {
  const secret = process.env.CRON_SECRET;
  if (!secret || secret.length < 32 || !header?.startsWith("Bearer ")) return false;
  const supplied = Buffer.from(header.slice(7));
  const expected = Buffer.from(secret);
  return supplied.length === expected.length && timingSafeEqual(supplied, expected);
}

export async function POST(request: Request): Promise<Response> {
  if (!authorized(request.headers.get("authorization"))) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }
  // O único adapter de entrega atual é simulado. Produção permanece fechada.
  if (process.env.APP_ENV !== "staging" || process.env.OUTBOX_SIMULATION_ENABLED !== "true") {
    return Response.json({ error: "Dispatcher indisponível neste ambiente" }, { status: 503 });
  }
  const recovered = await outboxService.recoverStuckEvents();
  const delivered = await outboxService.dispatchPending(10);
  const backlog = await withContext({ userId: null, role: "SYSTEM", correlationId: "outbox-health" }, async (client) => {
    const { rows } = await client.query<{ pending: number; dead_letter: number }>(
      `SELECT count(*) FILTER (WHERE status IN ('PENDING','FAILED'))::int AS pending,
              count(*) FILTER (WHERE status = 'DEAD_LETTER')::int AS dead_letter
       FROM outbox_events`
    );
    return rows[0];
  });
  return Response.json({ recovered, ...delivered, backlog }, { headers: { "Cache-Control": "no-store" } });
}

// Vercel Cron invoca GET; a mesma autorização é exigida em ambos os métodos.
export const GET = POST;
