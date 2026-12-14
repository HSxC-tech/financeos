import { redirect } from "next/navigation";
import { loginWithFamilyCredentials, getFamilySessionUser } from "@/lib/auth/family-auth";

export const dynamic = "force-dynamic";

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; from?: string }>;
}) {
  const existingUser = await getFamilySessionUser();
  const params = await searchParams;

  if (existingUser) {
    redirect(params.from || "/dashboard");
  }

  async function handleLogin(formData: FormData) {
    "use server";
    const name = String(formData.get("name") || "");
    const password = String(formData.get("password") || "");
    const from = String(formData.get("from") || "/dashboard");

    const result = await loginWithFamilyCredentials({ name, password });
    if (!result.success) {
      redirect(`/login?error=${encodeURIComponent(result.error || "Erro ao entrar")}&from=${encodeURIComponent(from)}`);
    }

    redirect(from);
  }

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col items-center justify-center p-4">
      <div className="w-full max-w-md bg-white rounded-2xl border border-slate-200 shadow-sm p-6 sm:p-8">
        <div className="text-center mb-6">
          <h1 className="text-2xl font-black text-slate-900 tracking-tight">FinanceOS</h1>
          <p className="text-sm text-slate-500 mt-1">Acesso do controle financeiro familiar</p>
        </div>

        {params.error && (
          <div
            role="alert"
            className="mb-5 p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-semibold text-center"
          >
            {params.error}
          </div>
        )}

        <form action={handleLogin} className="grid gap-4">
          <input type="hidden" name="from" value={params.from || "/dashboard"} />

          <div className="grid gap-1.5">
            <label className="text-xs font-bold uppercase tracking-wider text-slate-600" htmlFor="user-name">
              Seu primeiro nome
            </label>
            <input
              id="user-name"
              name="name"
              type="text"
              required
              placeholder="Ex.: Maria"
              autoComplete="given-name"
              className="h-11 rounded-xl border border-slate-300 bg-white px-3.5 text-sm text-slate-900 focus:border-slate-950 focus:outline-none focus:ring-1 focus:ring-slate-950"
            />
          </div>

          <div className="grid gap-1.5">
            <label className="text-xs font-bold uppercase tracking-wider text-slate-600" htmlFor="user-password">
              Senha de acesso
            </label>
            <input
              id="user-password"
              name="password"
              type="password"
              required
              placeholder="Digite a senha da família"
              autoComplete="current-password"
              className="h-11 rounded-xl border border-slate-300 bg-white px-3.5 text-sm text-slate-900 focus:border-slate-950 focus:outline-none focus:ring-1 focus:ring-slate-950"
            />
          </div>

          <button
            type="submit"
            className="mt-2 h-11 w-full rounded-xl bg-slate-950 text-white font-bold text-sm hover:bg-slate-800 active:scale-[0.99] transition cursor-pointer"
          >
            Entrar no FinanceOS
          </button>
        </form>

        <p className="text-center text-xs text-slate-400 mt-6">
          Acesso restrito para uso interno e familiar.
        </p>
      </div>
    </div>
  );
}
