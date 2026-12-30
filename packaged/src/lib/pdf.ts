import PDFDocument from "pdfkit";
import type { Brief } from "./brief";
import type { Intake } from "./intake";
import { PRODUCT_NAME } from "./config";

export async function briefToPdf(intake: Intake, brief: Brief): Promise<Buffer> {
  const doc = new PDFDocument({ size: "LETTER", margin: 56 });
  const chunks: Buffer[] = [];
  doc.on("data", (chunk: Buffer) => chunks.push(chunk));

  const done = new Promise<Buffer>((resolve, reject) => {
    doc.on("end", () => resolve(Buffer.concat(chunks)));
    doc.on("error", reject);
  });

  doc.fillColor("#3f3a8c").fontSize(11).text(PRODUCT_NAME.toUpperCase(), { characterSpacing: 1.2 });
  doc.moveDown(0.4);
  doc.fillColor("#1c1917").fontSize(22).text(`RFP Brief: ${intake.title}`);
  doc.moveDown(0.3);
  doc
    .fillColor("#57534e")
    .fontSize(10)
    .text("Prepared from the buyer's intake for vendors to respond with comparable proposals.");
  doc.moveDown(1);

  section(doc, "Background", brief.background);
  section(doc, "Scope", brief.scope);
  heading(doc, "Deliverables");
  brief.deliverables.forEach((item) => bullet(doc, item));
  doc.moveDown(0.6);
  section(doc, "Timeline", brief.timeline);
  section(
    doc,
    "Budget guidance",
    `${brief.budgetGuidance}\n\nBuyer-stated budget range: ${intake.budgetRange}\nBuyer-stated deadline: ${intake.deadline}`,
  );
  heading(doc, "Evaluation criteria");
  brief.evaluationCriteria.forEach((item) => {
    doc.fillColor("#1c1917").fontSize(12).text(`${item.criterion} (${item.weight})`);
    doc.fillColor("#44403c").fontSize(11).text(item.whatGoodLooksLike);
    doc.moveDown(0.4);
  });
  heading(doc, "Risks");
  brief.risks.forEach((item) => bullet(doc, `${item.risk} — ${item.mitigation}`));
  doc.moveDown(0.6);
  heading(doc, "Questions for bidders");
  brief.questionsForBidders.forEach((item, index) => bullet(doc, `${index + 1}. ${item}`));
  doc.moveDown(0.6);
  section(doc, "Constraints from intake", intake.constraints);

  doc.end();
  return done;
}

function heading(doc: PDFKit.PDFDocument, title: string) {
  doc.fillColor("#3f3a8c").fontSize(14).text(title);
  doc.moveDown(0.3);
}

function section(doc: PDFKit.PDFDocument, title: string, body: string) {
  heading(doc, title);
  doc.fillColor("#1c1917").fontSize(11).text(body, { align: "left" });
  doc.moveDown(0.8);
}

function bullet(doc: PDFKit.PDFDocument, text: string) {
  doc.fillColor("#1c1917").fontSize(11).text(`•  ${text}`);
  doc.moveDown(0.2);
}
