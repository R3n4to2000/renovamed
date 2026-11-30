import { requestPasswordReset } from "@/app/auth/actions";

export default async function RecuperarSenhaPage({ searchParams }: { searchParams: Promise<{ sent?: string }> }) {
  const query = await searchParams;
  return <main style={{ maxWidth: 420, margin: "64px auto", fontFamily: "sans-serif" }}>
    <h1>Recuperar senha</h1>
    {query.sent && <p>Se houver uma conta para esse e-mail, enviamos um link de recuperação.</p>}
    <form action={requestPasswordReset}>
      <label>E-mail<input name="email" type="email" autoComplete="email" required /></label>
      <button type="submit">Enviar link</button>
    </form>
    <a href="/login">Voltar</a>
  </main>;
}
