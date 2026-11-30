"use client";

import { useEffect, useState } from "react";

type MfaState = { factorId?: string; enrolled?: boolean; qrCode?: string; secret?: string; error?: string; complete?: boolean; role?: string };

export default function MfaPage() {
  const [state, setState] = useState<MfaState>({});
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    fetch("/api/auth/mfa", { cache: "no-store" }).then((response) => response.json()).then(setState)
      .catch(() => setState({ error: "MFA indisponível" }));
  }, []);
  useEffect(() => {
    if (state.complete) window.location.assign(state.role === "DOCTOR" ? "/medico/fila" : "/admin");
  }, [state.complete, state.role]);
  async function verify(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    try {
      const response = await fetch("/api/auth/mfa", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ factorId: state.factorId, code }),
      });
      setState(await response.json());
    } catch {
      setState({ ...state, error: "Não foi possível verificar o código" });
    } finally {
      setBusy(false);
    }
  }
  return <main style={{ maxWidth: 440, margin: "64px auto", fontFamily: "sans-serif" }}>
    <h1>Verificação em duas etapas</h1>
    {state.error && <p role="alert">{state.error}</p>}
    {!state.enrolled && state.qrCode && <>
      <p>Escaneie o código no aplicativo autenticador. A chave abaixo deve permanecer privada.</p>
      {/* QR SVG é fornecido pelo Supabase para o usuário autenticado. */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={`data:image/svg+xml,${encodeURIComponent(state.qrCode)}`} alt="Código QR para configurar TOTP" />
      <p>Chave manual: <code>{state.secret}</code></p>
    </>}
    {state.factorId && <form onSubmit={verify}>
      <label>Código de seis dígitos<input value={code} onChange={(event) => setCode(event.target.value)} inputMode="numeric" pattern="[0-9]{6}" required /></label>
      <button type="submit" disabled={busy}>Verificar</button>
    </form>}
  </main>;
}
