import { PRODUCT_NAME, REFUND_COPY, SUPPORT_EMAIL } from "@/lib/config";

export function SiteFooter() {
  return (
    <footer className="border-t border-line bg-white/70">
      <div className="mx-auto flex max-w-5xl flex-col gap-3 px-4 py-8 text-sm text-stone-600">
        <p>{REFUND_COPY}</p>
        <p>
          {PRODUCT_NAME} is a single-use writing tool. It produces a brief you can send to vendors you
          choose. Support: {SUPPORT_EMAIL}
        </p>
      </div>
    </footer>
  );
}
