"use client";

import { useState } from "react";

type DeleteAccountClientProps = {
  userEmail: string;
};

export function DeleteAccountClient({ userEmail }: DeleteAccountClientProps) {
  const [confirmEmail, setConfirmEmail] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const matches =
    confirmEmail.trim().toLowerCase() === userEmail.trim().toLowerCase();

  async function handleDelete(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (!matches) {
      setError("Please type your exact account email to confirm.");
      return;
    }

    setIsDeleting(true);
    try {
      const res = await fetch("/api/account/delete", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: confirmEmail.trim() }),
      });

      const data = (await res.json().catch(() => ({}))) as {
        error?: string;
        redirectTo?: string;
      };

      if (!res.ok) {
        setError(data.error ?? "Could not delete your account. Please try again.");
        setIsDeleting(false);
        return;
      }

      window.location.assign(data.redirectTo ?? "/");
    } catch {
      setError("Network error while deleting account. Please try again.");
      setIsDeleting(false);
    }
  }

  return (
    <section className="space-y-4 rounded-2xl border border-red-200 bg-red-50/60 p-5 dark:border-red-900/60 dark:bg-red-950/20">
      <div className="space-y-1.5">
        <h2 className="text-base font-semibold text-red-950 dark:text-red-200">
          Delete account
        </h2>
        <p className="text-sm leading-relaxed text-red-800 dark:text-red-300">
          Warning: this permanently deletes all your uploads, share links, and
          files. This action cannot be undone.
        </p>
      </div>

      <form onSubmit={handleDelete} className="space-y-3">
        <div className="space-y-1.5">
          <label
            htmlFor="confirm-email"
            className="block text-xs font-medium text-red-900 dark:text-red-200"
          >
            Type <span className="font-semibold">{userEmail}</span> to confirm
          </label>
          <input
            id="confirm-email"
            type="email"
            value={confirmEmail}
            onChange={(e) => setConfirmEmail(e.target.value)}
            placeholder={userEmail}
            autoComplete="off"
            required
            disabled={isDeleting}
            className="h-11 w-full rounded-xl border border-red-300 bg-white px-3.5 text-base text-zinc-950 outline-none transition placeholder:text-zinc-400 focus:border-red-600 focus:ring-2 focus:ring-red-600/15 disabled:opacity-60 dark:border-red-800 dark:bg-zinc-950 dark:text-zinc-50 dark:placeholder:text-zinc-500"
          />
        </div>

        {error && (
          <p
            role="alert"
            className="rounded-lg border border-red-300 bg-red-100 px-3 py-2 text-xs text-red-900 dark:border-red-900 dark:bg-red-950 dark:text-red-200"
          >
            {error}
          </p>
        )}

        <button
          type="submit"
          disabled={!matches || isDeleting}
          className="inline-flex h-11 w-full items-center justify-center rounded-xl bg-red-600 px-4 text-sm font-semibold text-white transition hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {isDeleting ? "Deleting account..." : "Permanently delete account"}
        </button>
      </form>
    </section>
  );
}
