import { loadPaidDownload } from "@/lib/download";
import { jsonError } from "@/lib/http";

export const runtime = "nodejs";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const token = url.searchParams.get("token")?.trim() || "";
  const format = url.searchParams.get("format") === "md" ? "md" : "pdf";
  if (!token) return jsonError("Missing download token.", 400);
  try {
    const file = await loadPaidDownload(token, format);
    return new Response(new Uint8Array(file.body), {
      headers: {
        "Content-Type": file.contentType,
        "Content-Disposition": `attachment; filename="${file.filename}"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    const status = typeof error === "object" && error && "status" in error ? Number(error.status) : 500;
    const message = error instanceof Error ? error.message : "Download failed";
    return jsonError(message, status || 500);
  }
}
