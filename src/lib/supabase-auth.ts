import { createRemoteJWKSet, jwtVerify } from "jose";

const jwksCache = new Map<string, ReturnType<typeof createRemoteJWKSet>>();

/** Verificação de JWTs do projeto Supabase configurado, sem confiar em claims do cliente. */
export interface SupabaseJwtPayload {
  sub: string;
  aud: string;
  role: "authenticated";
  aal: "aal1" | "aal2";
  exp: number;
}

export class InvalidSupabaseTokenError extends Error {
  constructor() {
    super("Token Supabase inválido");
    this.name = "InvalidSupabaseTokenError";
  }
}

function projectUrl(): URL {
  const raw = process.env.SUPABASE_URL;
  if (!raw) throw new Error("SUPABASE_URL não configurada");
  const url = new URL(raw);
  if (url.protocol !== "https:" || url.pathname !== "/" || url.search || url.hash || url.username || url.password) {
    throw new Error("SUPABASE_URL deve ser a origem HTTPS do projeto");
  }
  return url;
}

export async function verifySupabaseAccessToken(token: string): Promise<SupabaseJwtPayload> {
  const origin = projectUrl().origin;
  const issuer = `${origin}/auth/v1`;
  const mode = process.env.SUPABASE_JWT_MODE ?? "jwks";
  let key;
  let algorithms: string[];
  if (mode === "jwks") {
    let jwks = jwksCache.get(issuer);
    if (!jwks) {
      jwks = createRemoteJWKSet(new URL(`${issuer}/.well-known/jwks.json`));
      jwksCache.set(issuer, jwks);
    }
    key = jwks;
    algorithms = ["RS256", "ES256", "EdDSA"];
  } else if (mode === "legacy-hs256") {
    const secret = process.env.SUPABASE_JWT_SECRET;
    if (!secret || secret.startsWith("CHANGE_ME")) throw new Error("SUPABASE_JWT_SECRET não configurada");
    key = new TextEncoder().encode(secret);
    algorithms = ["HS256"];
  } else {
    throw new Error("SUPABASE_JWT_MODE inválido");
  }

  try {
    const { payload } = await jwtVerify(token, key, { issuer, audience: "authenticated", algorithms });
    if (typeof payload.sub !== "string" || !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(payload.sub) ||
        payload.role !== "authenticated" || typeof payload.exp !== "number" ||
        (payload.aal !== undefined && payload.aal !== "aal1" && payload.aal !== "aal2")) {
      throw new InvalidSupabaseTokenError();
    }
    return { sub: payload.sub, aud: "authenticated", role: "authenticated", aal: payload.aal === "aal2" ? "aal2" : "aal1", exp: payload.exp };
  } catch {
    throw new InvalidSupabaseTokenError();
  }
}
