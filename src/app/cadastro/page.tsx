import { signup } from "@/app/auth/actions";

export default async function CadastroPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const query = await searchParams;
  return <main style={{ maxWidth: 420, margin: "64px auto", fontFamily: "sans-serif" }}>
    <h1>Criar conta de paciente</h1>
    <p>Contas de médicos e administradores são criadas somente pelo processo administrativo autorizado.</p>
    {query.error && <p role="alert">Não foi possível criar a conta. Verifique e-mail e senha de pelo menos 12 caracteres.</p>}
    <form action={signup}>
      <label>E-mail<input name="email" type="email" autoComplete="email" required /></label>
      <label>Senha<input name="password" type="password" minLength={12} autoComplete="new-password" required /></label>
      <button type="submit">Criar conta</button>
    </form>
    <p><a href="/login">Já tenho conta</a></p>
  </main>;
}
