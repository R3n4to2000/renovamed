import { redirect } from "next/navigation";
import { completePatientProfile } from "@/app/auth/actions";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export default async function PerfilPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const supabase = await createSupabaseServerClient();
  const { data } = await supabase.auth.getUser();
  if (!data.user?.email_confirmed_at) redirect("/login");
  const query = await searchParams;
  return <main style={{ maxWidth: 460, margin: "64px auto", fontFamily: "sans-serif" }}>
    <h1>Complete seu cadastro de paciente</h1>
    {query.error && <p role="alert">Confira os dados informados.</p>}
    <form action={completePatientProfile}>
      <label>Nome completo<input name="fullName" required minLength={3} maxLength={200} /></label>
      <label>CPF<input name="cpf" inputMode="numeric" required /></label>
      <label>Data de nascimento<input name="birthDate" type="date" required /></label>
      <label>WhatsApp<input name="whatsapp" type="tel" required /></label>
      <button type="submit">Concluir cadastro</button>
    </form>
  </main>;
}
