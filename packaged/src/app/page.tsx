import { IntakeApp } from "@/components/IntakeApp";
import { SiteFooter } from "@/components/SiteFooter";
import { PRODUCT_NAME } from "@/lib/config";

export default function HomePage() {
  return (
    <div className="flex min-h-screen flex-col">
      <header className="border-b border-line bg-white/80">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-4">
          <p className="font-serif text-xl">{PRODUCT_NAME}</p>
          <p className="text-sm text-stone-500">One-time RFP brief · US$12</p>
        </div>
      </header>
      <main className="flex-1">
        <IntakeApp />
      </main>
      <SiteFooter />
    </div>
  );
}
