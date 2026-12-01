"use client";

import Script from "next/script";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { formatPaiseAsRupees } from "@/lib/experiences";
import type {
  PackQuote,
  PackRecord,
  UserCapacity,
} from "@/lib/plan-server";

export type PricingPackCardData = {
  pack: PackRecord;
  quote: PackQuote | null;
  quoteError: string | null;
};

type RazorpaySuccessResponse = {
  razorpay_payment_id: string;
  razorpay_order_id: string;
  razorpay_signature: string;
};

type RazorpayFailureResponse = {
  error?: {
    description?: string;
    reason?: string;
  };
};

type RazorpayInstance = {
  open: () => void;
  on: (
    event: "payment.failed",
    handler: (response: RazorpayFailureResponse) => void,
  ) => void;
};

type RazorpayConstructor = new (options: {
  key: string;
  amount: number;
  currency: string;
  name: string;
  description: string;
  order_id: string;
  prefill?: { email?: string };
  handler: (response: RazorpaySuccessResponse) => void;
  modal?: { ondismiss?: () => void };
}) => RazorpayInstance;

declare global {
  interface Window {
    Razorpay?: RazorpayConstructor;
  }
}

const CHECKOUT_SCRIPT_SRC = "https://checkout.razorpay.com/v1/checkout.js";
const POLL_INTERVAL_MS = 2000;
const MAX_POLL_ATTEMPTS = 30;

function sleep(ms: number, signal: AbortSignal): Promise<boolean> {
  return new Promise((resolve) => {
    if (signal.aborted) {
      resolve(false);
      return;
    }
    const timer = window.setTimeout(() => {
      signal.removeEventListener("abort", onAbort);
      resolve(true);
    }, ms);
    const onAbort = () => {
      window.clearTimeout(timer);
      resolve(false);
    };
    signal.addEventListener("abort", onAbort, { once: true });
  });
}

async function waitForRazorpayGlobal(timeoutMs = 8000): Promise<RazorpayConstructor> {
  if (typeof window !== "undefined" && window.Razorpay) {
    return window.Razorpay;
  }

  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    await new Promise((resolve) => window.setTimeout(resolve, 100));
    if (window.Razorpay) {
      return window.Razorpay;
    }
  }

  throw new Error("Could not load payment checkout. Please refresh and try again.");
}

export function PricingClient({
  initialCapacity,
  packCards,
  userEmail,
}: {
  initialCapacity: UserCapacity;
  packCards: PricingPackCardData[];
  userEmail: string;
}) {
  const router = useRouter();
  const [capacityOverride, setCapacityOverride] = useState<UserCapacity | null>(
    null,
  );
  const [activePackId, setActivePackId] = useState<string | null>(null);
  const [isPolling, setIsPolling] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const pollAbortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    return () => {
      pollAbortRef.current?.abort();
    };
  }, []);

  const cap = capacityOverride ?? initialCapacity;
  const capUnit = cap.capacity === 1 ? "experience" : "experiences";

  async function pollForUpdatedCapacity(previousCapacity: number) {
    pollAbortRef.current?.abort();
    const controller = new AbortController();
    pollAbortRef.current = controller;

    setIsPolling(true);
    setErrorMessage(null);
    setStatusMessage("Payment received. Adding your experiences...");

    try {
      for (
        let attempt = 0;
        !controller.signal.aborted && attempt < MAX_POLL_ATTEMPTS;
        attempt += 1
      ) {
        try {
          const res = await fetch("/api/me/plan", {
            method: "GET",
            cache: "no-store",
            signal: controller.signal,
          });
          if (res.ok) {
            const latest = (await res.json()) as UserCapacity;
            if (latest.capacity > previousCapacity) {
              setCapacityOverride(latest);
              setStatusMessage(
                `Added! You now have ${latest.capacity} ${
                  latest.capacity === 1 ? "experience" : "experiences"
                }.`,
              );
              setIsPolling(false);
              setActivePackId(null);
              router.refresh();
              return;
            }
          }
        } catch {
          if (controller.signal.aborted) {
            return;
          }
        }

        if (attempt + 1 < MAX_POLL_ATTEMPTS) {
          const shouldContinue = await sleep(
            POLL_INTERVAL_MS,
            controller.signal,
          );
          if (!shouldContinue) {
            return;
          }
        }
      }

      if (!controller.signal.aborted) {
        setStatusMessage(
          "Payment received. Your experiences are still being added—refresh in a moment or check your Account page.",
        );
        setIsPolling(false);
        setActivePackId(null);
        router.refresh();
      }
    } finally {
      if (pollAbortRef.current === controller) {
        pollAbortRef.current = null;
      }
    }
  }

  async function handleBuy(pack: PackRecord) {
    if (activePackId || isPolling) {
      return;
    }

    const startingCapacity = cap.capacity;
    setErrorMessage(null);
    setStatusMessage(null);
    setActivePackId(pack.id);

    try {
      const [checkoutRes, RazorpayCtor] = await Promise.all([
        fetch("/api/billing/checkout", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ packId: pack.id }),
        }),
        waitForRazorpayGlobal(),
      ]);

      const checkoutBody = (await checkoutRes.json().catch(() => null)) as
        | {
            orderId?: string;
            amountPaise?: number;
            keyId?: string;
            error?: string;
          }
        | null;

      if (
        !checkoutRes.ok ||
        !checkoutBody?.orderId ||
        typeof checkoutBody.amountPaise !== "number" ||
        !checkoutBody.keyId
      ) {
        throw new Error(
          checkoutBody?.error ||
            "Could not start checkout right now. Please try again.",
        );
      }

      const slotsUnit = pack.slots === 1 ? "experience" : "experiences";
      let handledCompletion = false;

      const rzp = new RazorpayCtor({
        key: checkoutBody.keyId,
        amount: checkoutBody.amountPaise,
        currency: "INR",
        name: "Alive",
        description: `${pack.name} (+${pack.slots} ${slotsUnit})`,
        order_id: checkoutBody.orderId,
        prefill: userEmail ? { email: userEmail } : undefined,
        handler: async (response) => {
          handledCompletion = true;
          setErrorMessage(null);
          setStatusMessage("Payment received. Adding your experiences...");
          setIsPolling(true);

          try {
            const verifyRes = await fetch("/api/billing/verify", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                orderId: response.razorpay_order_id,
                paymentId: response.razorpay_payment_id,
                signature: response.razorpay_signature,
              }),
            });

            if (!verifyRes.ok) {
              const verifyErr = (await verifyRes.json().catch(() => null)) as {
                error?: string;
              } | null;
              throw new Error(
                verifyErr?.error ||
                  "Payment was received, but verification is pending. Checking your capacity...",
              );
            }
          } catch (err) {
            setErrorMessage(
              err instanceof Error
                ? err.message
                : "Could not verify payment immediately. Checking your capacity...",
            );
          }

          await pollForUpdatedCapacity(startingCapacity);
        },
        modal: {
          ondismiss: () => {
            if (!handledCompletion) {
              setActivePackId(null);
            }
          },
        },
      });

      rzp.on("payment.failed", (response) => {
        if (!handledCompletion) {
          setActivePackId(null);
          setErrorMessage(
            response?.error?.description ||
              "Payment did not complete. No charge was applied.",
          );
        }
      });

      rzp.open();
    } catch (err) {
      setActivePackId(null);
      setErrorMessage(
        err instanceof Error
          ? err.message
          : "Could not start checkout right now. Please try again.",
      );
    }
  }

  return (
    <>
      <Script src={CHECKOUT_SCRIPT_SRC} strategy="afterInteractive" />

      <div className="space-y-1.5">
        <h1 className="text-2xl font-semibold tracking-tight">
          Buy more experiences
        </h1>
        <p className="text-sm text-zinc-700 dark:text-zinc-300">
          You have{" "}
          <span className="font-semibold text-zinc-950 dark:text-zinc-50">
            {cap.capacity} {capUnit}
          </span>{" "}
          ({cap.freeBase} free + {cap.purchasedSlots} purchased), {cap.used} used
        </p>
        <p className="text-xs text-zinc-500 dark:text-zinc-400">
          One-time packs add permanent slots that stack and never expire. Each
          pack can be bought again at any time.
        </p>
      </div>

      {statusMessage ? (
        <div
          role="status"
          className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900 dark:border-emerald-900/50 dark:bg-emerald-950/40 dark:text-emerald-200"
        >
          {statusMessage}
        </div>
      ) : null}

      {errorMessage ? (
        <div
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-900 dark:border-red-900/50 dark:bg-red-950/40 dark:text-red-200"
        >
          {errorMessage}
        </div>
      ) : null}

      <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        {packCards.map(({ pack, quote, quoteError }) => {
          const slotsUnit = pack.slots === 1 ? "experience" : "experiences";
          const isThisPackActive = activePackId === pack.id;
          const isDisabled = Boolean(quoteError) || !quote || Boolean(activePackId) || isPolling;
          const projectedCapacity = quote
            ? cap.capacity + pack.slots
            : null;

          return (
            <li
              key={pack.id}
              className="flex flex-col justify-between gap-5 rounded-2xl border border-zinc-200 bg-white p-5 shadow-xs dark:border-zinc-800 dark:bg-zinc-900"
            >
              <div className="space-y-2">
                <div className="flex items-baseline justify-between gap-2">
                  <h2 className="text-lg font-semibold tracking-tight">
                    {pack.name}
                  </h2>
                  <div className="flex flex-col items-end text-right">
                    <span className="text-xl font-semibold tracking-tight">
                      {formatPaiseAsRupees(pack.price_paise)}
                    </span>
                    <span className="text-[11px] text-zinc-500 dark:text-zinc-400">
                      Prices include all applicable taxes
                    </span>
                  </div>
                </div>
                <p className="text-sm font-medium text-zinc-800 dark:text-zinc-200">
                  +{pack.slots} {slotsUnit}
                </p>
                {projectedCapacity !== null && !quoteError ? (
                  <p className="text-xs text-zinc-600 dark:text-zinc-400">
                    You&apos;ll have {projectedCapacity} experiences
                  </p>
                ) : quoteError ? (
                  <p className="text-xs text-amber-700 dark:text-amber-300">
                    {quoteError}
                  </p>
                ) : null}
              </div>

              <button
                type="button"
                disabled={isDisabled}
                onClick={() => void handleBuy(pack)}
                className="inline-flex h-10 w-full items-center justify-center rounded-xl bg-zinc-950 px-4 text-sm font-semibold text-white transition hover:bg-zinc-800 disabled:cursor-not-allowed disabled:bg-zinc-200 disabled:text-zinc-500 dark:bg-white dark:text-zinc-950 dark:hover:bg-zinc-200 dark:disabled:bg-zinc-800 dark:disabled:text-zinc-400"
              >
                {isThisPackActive
                  ? isPolling
                    ? "Adding experiences..."
                    : "Opening checkout..."
                  : quoteError
                    ? "Limit reached"
                    : `Buy ${pack.name}`}
              </button>
            </li>
          );
        })}
      </ul>
    </>
  );
}
