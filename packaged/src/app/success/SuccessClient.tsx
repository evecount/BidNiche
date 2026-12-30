"use client";

import { useEffect, useState } from "react";
import { REFUND_COPY } from "@/lib/config";

type Result = {
  orderId: string;
  status: string;
  title: string;
  markdown: string | null;
  downloadToken: string | null;
  error: string | null;
  retryable: boolean;
};

export function SuccessClient({ sessionId }: { sessionId: string }) {
  const [result, setResult] = useState<Result | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function load() {
    setBusy(true);
    setError(null);
    try {
      const response = await fetch(`/api/fulfill?session_id=${encodeURIComponent(sessionId)}`);
      const data = (await response.json()) as Result & { error?: string };
      if (!response.ok) throw new Error(data.error || "Payment could not be verified.");
      setResult(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Payment could not be verified.");
    } finally {
      setBusy(false);
    }
  }

  async function retry() {
    setBusy(true);
    setError(null);
    try {
      const response = await fetch("/api/retry", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sessionId }),
      });
      const data = (await response.json()) as Result & { error?: string };
      if (!response.ok) throw new Error(data.error || "Retry failed.");
      setResult(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Retry failed.");
    } finally {
      setBusy(false);
    }
  }

  useEffect(() => {
    void load();
    // sessionId is the only input for the first verification.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sessionId]);

  if (!sessionId) {
    return <p className="text-sm text-red-700">This success page is missing a Checkout session.</p>;
  }

  return (
    <div className="space-y-6">
      {busy && !result ? <p className="text-sm text-stone-600">Verifying payment and preparing your brief…</p> : null}
      {error ? <p className="text-sm text-red-700">{error}</p> : null}
      {result ? (
        <div className="space-y-5 rounded-2xl border border-line bg-white p-6 shadow-card">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-brand">Payment verified</p>
            <h1 className="mt-2 font-serif text-3xl">{result.title}</h1>
          </div>
          {result.markdown && result.downloadToken ? (
            <>
              <p className="text-sm leading-6 text-stone-600">
                Your bidder-ready RFP brief is ready. Download both files and keep a copy.
              </p>
              <div className="flex flex-col gap-3 sm:flex-row">
                <a
                  className="inline-flex h-11 items-center justify-center rounded-xl bg-brand px-4 text-sm font-semibold text-white"
                  href={`/api/download?format=pdf&token=${encodeURIComponent(result.downloadToken)}`}
                >
                  Download PDF
                </a>
                <a
                  className="inline-flex h-11 items-center justify-center rounded-xl border border-line px-4 text-sm font-semibold"
                  href={`/api/download?format=md&token=${encodeURIComponent(result.downloadToken)}`}
                >
                  Download Markdown
                </a>
              </div>
              <pre className="max-h-[28rem] overflow-auto whitespace-pre-wrap rounded-xl bg-paper p-4 text-sm leading-6 text-stone-700">
                {result.markdown}
              </pre>
            </>
          ) : (
            <div className="space-y-3">
              <p className="text-sm leading-6 text-stone-700">
                {result.error || "The brief is not ready yet."}
              </p>
              {result.retryable ? (
                <button
                  type="button"
                  onClick={retry}
                  disabled={busy}
                  className="h-11 rounded-xl bg-accent px-4 text-sm font-semibold text-white disabled:opacity-60"
                >
                  {busy ? "Retrying…" : "Retry generation without paying again"}
                </button>
              ) : null}
            </div>
          )}
          <p className="text-xs leading-5 text-stone-500">{REFUND_COPY}</p>
        </div>
      ) : null}
    </div>
  );
}
