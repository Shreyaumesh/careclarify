import { NextResponse } from "next/server";
import { canAccessDocument, requireSession } from "@/lib/auth";
import prisma from "@/lib/prisma";
import { XrayAnalysisResponseSchema } from "@/lib/xray-schema";

function pdfText(value: string) { return value.replace(/[\\()]/g, "\\$&").replace(/[\r\n\t]/g, " ").replace(/[^\x20-\x7E]/g, "?"); }
function wrap(text: string, width = 88) { const words = pdfText(text).split(/\s+/); const lines: string[] = []; let line = ""; for (const word of words) { if ((line + " " + word).trim().length > width && line) { lines.push(line); line = word; } else line = `${line} ${word}`.trim(); } if (line) lines.push(line); return lines; }
function buildPdf(lines: string[]) {
  const pages = Array.from({ length: Math.max(1, Math.ceil(lines.length / 46)) }, (_, index) => lines.slice(index * 46, index * 46 + 46));
  const objects: string[] = ["<< /Type /Catalog /Pages 2 0 R >>", `<< /Type /Pages /Kids [${pages.map((_, index) => `${4 + index * 2} 0 R`).join(" ")}] /Count ${pages.length} >>`, "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>"];
  pages.forEach((page, index) => {
    const pageObject = 4 + index * 2; const contentObject = pageObject + 1;
    const stream = ["BT", "/F1 10 Tf", "50 760 Td", "14 TL", ...page.flatMap((line, lineIndex) => [lineIndex ? "T*" : "", `(${line}) Tj`]).filter(Boolean), "ET"].join("\n");
    objects[pageObject - 1] = `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 3 0 R >> >> /Contents ${contentObject} 0 R >>`;
    objects[contentObject - 1] = `<< /Length ${Buffer.byteLength(stream, "utf8")} >>\nstream\n${stream}\nendstream`;
  });
  let output = "%PDF-1.4\n"; const offsets = [0]; objects.forEach((object, index) => { offsets.push(Buffer.byteLength(output, "utf8")); output += `${index + 1} 0 obj\n${object}\nendobj\n`; });
  const startXref = Buffer.byteLength(output, "utf8"); output += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n${offsets.slice(1).map((offset) => `${String(offset).padStart(10, "0")} 00000 n \n`).join("")}trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${startXref}\n%%EOF`;
  return Buffer.from(output, "utf8");
}
export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireSession(); if (auth.error) return auth.error;
  const id = Number((await params).id); if (!Number.isSafeInteger(id) || id <= 0) return NextResponse.json({ error: "Invalid examination." }, { status: 400 });
  const document = await prisma.orm.Document.where({ id }).first();
  if (!document || !canAccessDocument(document.userId, auth.userId)) return NextResponse.json({ error: "Examination not found." }, { status: 404 });
  const extracted = document.extracted && typeof document.extracted === "object" ? document.extracted as Record<string, unknown> : {};
  const analysis = XrayAnalysisResponseSchema.safeParse(extracted.xrayAnalysis);
  if (extracted.documentType !== "xray" || !analysis.success) return NextResponse.json({ error: "A saved X-ray understanding is required before downloading a report." }, { status: 400 });
  const a = analysis.data; const lines = ["CareClarify X-Ray Educational Summary", "", `Examination: ${a.examinationType || extracted.examinationType || "Not recorded"}`, `Uploaded: ${new Date(document.createdAt).toLocaleDateString("en-IN")}`, "", "Image quality", `Rating: ${a.imageQuality.rating}`, `View: ${a.imageQuality.view}`, ...a.imageQuality.technicalLimitations.flatMap((item) => wrap(`Limitation: ${item}`)), "", "Educational summary", ...wrap(a.summary), "", "Saved anatomical observations", ...a.anatomicalObservations.flatMap((item) => [...wrap(`${item.label} (${item.status}): ${item.observation}`), ...wrap(`Plain explanation: ${item.plainLanguageExplanation}`)]), "", "Uncertainty and limits", ...a.uncertainties.flatMap((item) => wrap(item)), ...a.unreliableOrObscuredAreas.flatMap((item) => wrap(`Obscured or unreliable area: ${item}`)), "", "Questions to ask a clinician", ...a.doctorQuestions.flatMap((item) => wrap(`- ${item}`)), "", "Medical disclaimer", ...wrap(a.educationalDisclaimer || "This educational summary is not a diagnosis and cannot replace a qualified radiologist or clinician.")];
  const filename = `careclarify-xray-${id}.pdf`;
  return new NextResponse(buildPdf(lines), { headers: { "Content-Type": "application/pdf", "Content-Disposition": `attachment; filename=\"${filename}\"`, "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" } });
}
