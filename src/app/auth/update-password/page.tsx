import { updatePassword } from "@/app/auth/actions";

export default async function UpdatePasswordPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const query = await searchParams;
  return <main style={{ maxWidth: 420, margin: "64px auto", fontFamily: "sans-serif" }}>
    <h1>Definir nova senha</h1>
    {query.error && <p role="alert">Não foi possível atualizar a senha.</p>}
    <form action={updatePassword}>
      <label>Nova senha<input name="password" type="password" minLength={12} autoComplete="new-password" required /></label>
      <button type="submit">Atualizar senha</button>
    </form>
  </main>;
}
