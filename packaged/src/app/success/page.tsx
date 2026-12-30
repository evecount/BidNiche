import { SiteFooter } from "@/components/SiteFooter";
import { PRODUCT_NAME } from "@/lib/config";
import { SuccessClient } from "./SuccessClient";

export default async function SuccessPage({
  searchParams,
}: {
  searchParams: Promise<{ session_id?: string }>;
}) {
  const params = await searchParams;
  const sessionId = params.session_id?.trim() || "";
  return (
    <div className="flex min-h-screen flex-col">
      <header className="border-b border-line bg-white/80">
        <div className="mx-auto flex max-w-3xl items-center justify-between px-4 py-4">
          <a href="/" className="font-serif text-xl">
            {PRODUCT_NAME}
          </a>
          <p className="text-sm text-stone-500">Your brief</p>
        </div>
      </header>
      <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-10">
        <SuccessClient sessionId={sessionId} />
      </main>
      <SiteFooter />
    </div>
  );
}
