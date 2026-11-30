"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

type DeleteExperienceButtonProps = {
  experienceId: string;
  title: string;
};

export function DeleteExperienceButton({
  experienceId,
  title,
}: DeleteExperienceButtonProps) {
  const router = useRouter();
  const [isDeleting, setIsDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleDelete() {
    setIsDeleting(true);
    setError(null);
    try {
      const res = await fetch(`/api/experiences/${experienceId}`, {
        method: "DELETE",
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        setError(data.error ?? "Could not delete item.");
        setIsDeleting(false);
        return;
      }
      router.refresh();
    } catch {
      setError("Network error while deleting. Please try again.");
      setIsDeleting(false);
    }
  }

  return (
    <div className="space-y-1.5">
      <button
        type="button"
        onClick={handleDelete}
        disabled={isDeleting}
        aria-label={`Delete ${title}`}
        className="inline-flex h-9 items-center justify-center rounded-lg border border-red-200 bg-red-50 px-3 text-xs font-semibold text-red-700 transition hover:bg-red-100 disabled:cursor-not-allowed disabled:opacity-60 dark:border-red-900/60 dark:bg-red-950/50 dark:text-red-300 dark:hover:bg-red-950"
      >
        {isDeleting ? "Deleting..." : "Delete"}
      </button>
      {error && (
        <p className="text-xs text-red-600 dark:text-red-400">{error}</p>
      )}
    </div>
  );
}
