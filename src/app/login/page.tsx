import { login } from "@/app/auth/actions";

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ error?: string; reset?: string }> }) {
  const query = await searchParams;
  return <main style={{ maxWidth: 420, margin: "64px auto", fontFamily: "sans-serif" }}>
    <h1>Entrar no Renovamed</h1>
    {query.error && <p role="alert">Não foi possível entrar. Confira suas credenciais e a confirmação de e-mail.</p>}
    {query.reset && <p>Senha atualizada. Entre novamente.</p>}
    <form action={login}>
      <label>E-mail<input name="email" type="email" autoComplete="email" required /></label>
      <label>Senha<input name="password" type="password" autoComplete="current-password" required /></label>
      <button type="submit">Entrar</button>
    </form>
    <p><a href="/cadastro">Criar conta de paciente</a></p>
    <p><a href="/recuperar-senha">Esqueci a senha</a></p>
  </main>;
}
