"use server";

import { redirect } from "next/navigation";
import { cookies } from "next/headers";
import { randomUUID } from "node:crypto";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { supabaseAuthEnabled } from "@/lib/supabase/config";
import { withContext } from "@/lib/db";
import { runAuditedCommand } from "@/lib/audited-command";
import { identityService } from "@/modules/identity/application/identity.service";
import { patientService } from "@/modules/patient/application/patient.service";
import { SESSION_COOKIE_NAME } from "@/lib/session-cookie";

function appUrl(path: string): string {
  const base = process.env.APP_BASE_URL;
  if (!base) throw new Error("APP_BASE_URL não configurada para callbacks Auth");
  const url = new URL(base);
  if (url.protocol !== "https:" && !((process.env.APP_ENV === "development" || process.env.NODE_ENV === "development") && url.hostname === "localhost")) {
    throw new Error("APP_BASE_URL deve usar HTTPS");
  }
  return new URL(path, url).toString();
}

export async function login(formData: FormData) {
  const email = String(formData.get("email") ?? "").trim();
  const password = String(formData.get("password") ?? "");
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.auth.signInWithPassword({ email, password });
  if (error || !data.user) redirect("/login?error=invalid");
  const user = await withContext({ userId: null, role: "SYSTEM", correlationId: randomUUID() },
    (client) => identityService.getByAuthUserId(client, data.user.id));
  if (!user) redirect("/cadastro/perfil");
  if (user.role === "DOCTOR" || user.role === "ADMIN") {
    const { data: level } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
    if (level?.currentLevel !== "aal2") redirect("/auth/mfa");
  }
  redirect(user.role === "PATIENT" ? "/paciente/dashboard" : user.role === "DOCTOR" ? "/medico/fila" : "/admin");
}

export async function signup(formData: FormData) {
  const email = String(formData.get("email") ?? "").trim();
  const password = String(formData.get("password") ?? "");
  if (!/^\S+@\S+\.\S+$/.test(email) || password.length < 12) redirect("/cadastro?error=invalid");
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.auth.signUp({
    email, password,
    options: { emailRedirectTo: appUrl("/auth/confirm?next=/cadastro/perfil") },
  });
  if (error) redirect("/cadastro?error=failed");
  redirect("/auth/confirmado");
}

export async function completePatientProfile(formData: FormData) {
  const supabase = await createSupabaseServerClient();
  const { data } = await supabase.auth.getUser();
  const authUser = data.user;
  if (!authUser?.id || !authUser.email || !authUser.email_confirmed_at) redirect("/login");
  const fullName = String(formData.get("fullName") ?? "").trim();
  const cpf = String(formData.get("cpf") ?? "").replace(/\D/g, "");
  const birthDate = String(formData.get("birthDate") ?? "");
  const whatsapp = String(formData.get("whatsapp") ?? "").trim();
  if (fullName.length < 3 || fullName.length > 200 || !/^\d{11}$/.test(cpf) ||
      !/^\d{4}-\d{2}-\d{2}$/.test(birthDate) || whatsapp.replace(/\D/g, "").length < 10) {
    redirect("/cadastro/perfil?error=invalid");
  }
  await runAuditedCommand({ userId: null, role: "SYSTEM", correlationId: randomUUID(), origin: "patient-signup" },
    { action: "PATIENT_SELF_REGISTERED", entityType: "User" }, async (client) => {
      const existing = await identityService.getByAuthUserId(client, authUser.id);
      if (existing) throw new Error("Identidade já vinculada");
      const user = await identityService.createUser(client, { authUserId: authUser.id, email: authUser.email!, role: "PATIENT" });
      await patientService.createPatient(client, { userId: user.id, fullName, cpf, birthDate, whatsapp });
      return { result: user.id, entityId: user.id };
    });
  redirect("/paciente/dashboard");
}

export async function requestPasswordReset(formData: FormData) {
  const email = String(formData.get("email") ?? "").trim();
  if (email) {
    const supabase = await createSupabaseServerClient();
    await supabase.auth.resetPasswordForEmail(email, { redirectTo: appUrl("/auth/confirm?next=/auth/update-password") });
  }
  redirect("/recuperar-senha?sent=1");
}

export async function updatePassword(formData: FormData) {
  const password = String(formData.get("password") ?? "");
  if (password.length < 12) redirect("/auth/update-password?error=invalid");
  const supabase = await createSupabaseServerClient();
  const { data } = await supabase.auth.getUser();
  if (!data.user) redirect("/login");
  const { error } = await supabase.auth.updateUser({ password });
  if (error) redirect("/auth/update-password?error=failed");
  redirect("/login?reset=1");
}

export async function logout() {
  if (supabaseAuthEnabled()) {
    const supabase = await createSupabaseServerClient();
    await supabase.auth.signOut({ scope: "global" });
  }
  (await cookies()).delete(SESSION_COOKIE_NAME);
  redirect(supabaseAuthEnabled() ? "/login" : "/dev-login");
}
