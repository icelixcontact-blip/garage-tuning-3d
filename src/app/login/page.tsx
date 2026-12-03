"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [isSignUp, setIsSignUp] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    const supabase = createClient();

    const { error: authError } = isSignUp
      ? await supabase.auth.signUp({ email, password })
      : await supabase.auth.signInWithPassword({ email, password });

    setLoading(false);
    if (authError) {
      setError(authError.message);
      return;
    }
    router.push("/garage");
    router.refresh();
  }

  return (
    <main className="flex min-h-dvh items-center justify-center bg-[#09090B] px-4">
      <div className="w-full max-w-sm rounded-xl border border-[#27272A] bg-[#18181B] p-6">
        <Link href="/garage" className="text-xs text-[#A1A1AA] hover:text-[#F4F4F5]">
          ← Retour au garage
        </Link>
        <h1 className="mt-4 text-xl font-bold text-[#F4F4F5]">
          {isSignUp ? "Créer un compte" : "Connexion"}
        </h1>
        <form onSubmit={handleSubmit} className="mt-5 flex flex-col gap-3">
          <input
            type="email"
            required
            placeholder="Email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="rounded-lg border border-[#27272A] bg-[#09090B] px-3.5 py-2.5 text-sm text-[#F4F4F5] outline-none focus:border-[#0EA5E9]"
          />
          <input
            type="password"
            required
            minLength={6}
            placeholder="Mot de passe (6+ caractères)"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="rounded-lg border border-[#27272A] bg-[#09090B] px-3.5 py-2.5 text-sm text-[#F4F4F5] outline-none focus:border-[#0EA5E9]"
          />
          {error && <p className="text-xs text-[#0EA5E9]">{error}</p>}
          <button
            type="submit"
            disabled={loading}
            className="mt-2 rounded-lg bg-[#0EA5E9] py-2.5 text-sm font-semibold text-[#F4F4F5] hover:bg-[#38BDF8] disabled:opacity-50"
          >
            {loading ? "Chargement..." : isSignUp ? "Créer mon compte" : "Se connecter"}
          </button>
        </form>
        <button
          type="button"
          onClick={() => setIsSignUp(!isSignUp)}
          className="mt-4 w-full text-center text-xs text-[#A1A1AA] hover:text-[#F4F4F5]"
        >
          {isSignUp ? "Déjà un compte ? Se connecter" : "Pas encore de compte ? S'inscrire"}
        </button>
      </div>
    </main>
  );
}
