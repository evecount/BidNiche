"use client";

import { FormEvent, useMemo, useState } from "react";
import { INTAKE_LIMITS, PRODUCT_NAME, REFUND_COPY } from "@/lib/config";

type Preview = {
  title: string;
  overview: string;
  goal: string;
  scope: string;
  budgetRange: string;
  deadline: string;
  constraints: string;
  markdown: string;
};

const empty = {
  title: "",
  goal: "",
  scope: "",
  budgetRange: "",
  deadline: "",
  constraints: "",
};

export function IntakeApp() {
  const [form, setForm] = useState(empty);
  const [preview, setPreview] = useState<Preview | null>(null);
  const [orderId, setOrderId] = useState<string | null>(null);
  const [busy, setBusy] = useState<"preview" | "checkout" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [checkoutError, setCheckoutError] = useState<string | null>(null);

  const remaining = useMemo(
    () => ({
      title: INTAKE_LIMITS.title - form.title.length,
      goal: INTAKE_LIMITS.goal - form.goal.length,
      scope: INTAKE_LIMITS.scope - form.scope.length,
      constraints: INTAKE_LIMITS.constraints - form.constraints.length,
    }),
    [form],
  );

  async function onPreview(event: FormEvent) {
    event.preventDefault();
    setBusy("preview");
    setError(null);
    setCheckoutError(null);
    try {
      const response = await fetch("/api/preview", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const data = (await response.json()) as { error?: string; orderId?: string; preview?: Preview };
      if (!response.ok || !data.preview || !data.orderId) {
        throw new Error(data.error || "The preview could not be created.");
      }
      setPreview(data.preview);
      setOrderId(data.orderId);
    } catch (err) {
      setError(err instanceof Error ? err.message : "The preview could not be created.");
    } finally {
      setBusy(null);
    }
  }

  async function onCheckout() {
    if (!orderId) return;
    setBusy("checkout");
    setCheckoutError(null);
    try {
      const response = await fetch("/api/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ orderId }),
      });
      const data = (await response.json()) as { error?: string; url?: string };
      if (!response.ok || !data.url) {
        throw new Error(data.error || "Checkout could not be started.");
      }
      window.location.href = data.url;
    } catch (err) {
      setCheckoutError(err instanceof Error ? err.message : "Checkout could not be started.");
      setBusy(null);
    }
  }

  return (
    <div className="mx-auto grid max-w-5xl gap-8 px-4 py-10 lg:grid-cols-[1.05fr_0.95fr]">
      <section className="space-y-6">
        <div className="space-y-3">
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-brand">
            Single-use RFP brief · US$12
          </p>
          <h1 className="font-serif text-4xl leading-tight text-ink sm:text-5xl">
            Write a bidder-ready RFP from a short intake.
          </h1>
          <p className="max-w-xl text-base leading-7 text-stone-600">
            {PRODUCT_NAME} formats your project details into a free Scope & Overview preview. After a
            one-time payment, it writes a structured brief you can download as PDF and Markdown and
            send to vendors you choose. No account. No subscription.
          </p>
        </div>

        <form onSubmit={onPreview} className="space-y-4 rounded-2xl border border-line bg-card p-6 shadow-card">
          <Field
            label="Project title"
            value={form.title}
            max={INTAKE_LIMITS.title}
            remaining={remaining.title}
            onChange={(title) => setForm({ ...form, title })}
            placeholder="Customer support knowledge base rebuild"
          />
          <Area
            label="Goal"
            value={form.goal}
            max={INTAKE_LIMITS.goal}
            remaining={remaining.goal}
            onChange={(goal) => setForm({ ...form, goal })}
            placeholder="What outcome should this project achieve?"
          />
          <Area
            label="Scope and requirements"
            value={form.scope}
            max={INTAKE_LIMITS.scope}
            remaining={remaining.scope}
            rows={7}
            onChange={(scope) => setForm({ ...form, scope })}
            placeholder="What must be included, delivered, or decided?"
          />
          <div className="grid gap-4 sm:grid-cols-2">
            <Field
              label="Budget range"
              value={form.budgetRange}
              max={INTAKE_LIMITS.budgetRange}
              onChange={(budgetRange) => setForm({ ...form, budgetRange })}
              placeholder="US$15,000–25,000"
            />
            <Field
              label="Target deadline"
              value={form.deadline}
              max={INTAKE_LIMITS.deadline}
              onChange={(deadline) => setForm({ ...form, deadline })}
              placeholder="12 weeks from kickoff"
            />
          </div>
          <Area
            label="Constraints"
            value={form.constraints}
            max={INTAKE_LIMITS.constraints}
            remaining={remaining.constraints}
            onChange={(constraints) => setForm({ ...form, constraints })}
            placeholder="Tools, compliance, languages, locations, or anything vendors must respect."
          />
          {error ? <p className="text-sm text-red-700">{error}</p> : null}
          <button
            type="submit"
            disabled={busy !== null}
            className="h-12 w-full rounded-xl bg-brand px-4 text-sm font-semibold text-white hover:bg-brand-dark disabled:opacity-60"
          >
            {busy === "preview" ? "Preparing preview…" : "See free Scope & Overview preview"}
          </button>
        </form>
      </section>

      <aside className="space-y-4 lg:sticky lg:top-8 lg:self-start">
        <div className="rounded-2xl border border-line bg-card p-6 shadow-card">
          <h2 className="font-serif text-2xl">Free preview</h2>
          <p className="mt-2 text-sm leading-6 text-stone-600">
            The preview is assembled from your intake only. The paid brief is written after payment is
            verified.
          </p>
          {!preview ? (
            <div className="mt-6 rounded-xl border border-dashed border-line bg-paper px-4 py-10 text-center text-sm text-stone-500">
              Complete the intake to see the Scope & Overview section.
            </div>
          ) : (
            <div className="mt-6 space-y-4">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.16em] text-stone-500">
                  Scope & Overview
                </p>
                <h3 className="mt-2 font-serif text-xl">{preview.title}</h3>
                <p className="mt-2 text-sm leading-6 text-stone-700">{preview.overview}</p>
              </div>
              <PreviewBlock label="Goal" value={preview.goal} />
              <PreviewBlock label="Requirements" value={preview.scope} />
              <div className="grid gap-3 sm:grid-cols-2">
                <PreviewBlock label="Budget range" value={preview.budgetRange} />
                <PreviewBlock label="Target deadline" value={preview.deadline} />
              </div>
              <PreviewBlock label="Constraints" value={preview.constraints} />
              {checkoutError ? <p className="text-sm text-red-700">{checkoutError}</p> : null}
              <button
                type="button"
                onClick={onCheckout}
                disabled={busy !== null}
                className="h-12 w-full rounded-xl bg-accent px-4 text-sm font-semibold text-white hover:opacity-90 disabled:opacity-60"
              >
                {busy === "checkout" ? "Opening Checkout…" : "Pay US$12 and generate the brief"}
              </button>
              <p className="text-xs leading-5 text-stone-500">{REFUND_COPY}</p>
            </div>
          )}
        </div>
        <ol className="space-y-3 rounded-2xl border border-line bg-white p-6 text-sm text-stone-600">
          <li>1. Describe the project.</li>
          <li>2. Review the free Scope & Overview preview.</li>
          <li>3. Pay once. Download the PDF and Markdown brief.</li>
        </ol>
      </aside>
    </div>
  );
}

function Field(props: {
  label: string;
  value: string;
  max: number;
  remaining?: number;
  placeholder: string;
  onChange: (value: string) => void;
}) {
  return (
    <label className="block space-y-1.5">
      <span className="text-sm font-medium">{props.label}</span>
      <input
        required
        maxLength={props.max}
        value={props.value}
        placeholder={props.placeholder}
        onChange={(event) => props.onChange(event.target.value)}
        className="h-11 w-full rounded-xl border border-line bg-white px-3 outline-none ring-brand/30 focus:ring-2"
      />
    </label>
  );
}

function Area(props: {
  label: string;
  value: string;
  max: number;
  remaining?: number;
  rows?: number;
  placeholder: string;
  onChange: (value: string) => void;
}) {
  return (
    <label className="block space-y-1.5">
      <span className="flex items-center justify-between text-sm font-medium">
        {props.label}
        {typeof props.remaining === "number" ? (
          <span className="text-xs font-normal text-stone-400">{props.remaining} left</span>
        ) : null}
      </span>
      <textarea
        required
        maxLength={props.max}
        rows={props.rows ?? 4}
        value={props.value}
        placeholder={props.placeholder}
        onChange={(event) => props.onChange(event.target.value)}
        className="w-full rounded-xl border border-line bg-white px-3 py-2 outline-none ring-brand/30 focus:ring-2"
      />
    </label>
  );
}

function PreviewBlock({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="text-xs font-semibold uppercase tracking-[0.16em] text-stone-500">{label}</p>
      <p className="mt-1 whitespace-pre-wrap text-sm leading-6 text-stone-700">{value}</p>
    </div>
  );
}
