import type { Cv } from "./types.ts";

const contact = (c: Cv) => [c.email, c.phone, c.location, ...c.links].filter(Boolean).join("  |  ");
export const fileBase = (name: string, job?: { title: string; company: string }) => [name || "Resume", job ? [job.title, job.company].filter(Boolean).join(" ") : "Resume"].join(" - ").normalize("NFKD").replace(/[^\w .-]+/g, " ").replace(/\s+/g, " ").trim().slice(0, 110);

export async function docx(c: Cv): Promise<Buffer> {
  const D = await import("docx");
  const T = (text: string, o = {}) => new D.TextRun({ text, font: "Arial", size: 21, ...o });
  const P = (children: InstanceType<typeof D.TextRun>[], o = {}) => new D.Paragraph({ children, spacing: { after: 60 }, ...o });
  const H = (t: string) => new D.Paragraph({ heading: D.HeadingLevel.HEADING_2, spacing: { before: 220, after: 80 }, border: { bottom: { style: D.BorderStyle.SINGLE, size: 6, color: "222222", space: 2 } }, children: [T(t, { bold: true, size: 23, color: "000000" })] });
  const out = [P([T(c.name, { bold: true, size: 34 })])];
  if (c.headline) out.push(P([T(c.headline, { size: 23 })]));
  out.push(P([T(contact(c), { size: 19 })]));
  if (c.summary) out.push(H("Summary"), P([T(c.summary)]));
  if (c.skills.length) out.push(H("Skills"), P([T(c.skills.join(", "))]));
  if (c.experience.length) out.push(H("Experience"));
  for (const e of c.experience) {
    out.push(P([T([e.title, e.company].filter(Boolean).join(", "), { bold: true })], { keepNext: true, spacing: { before: 100, after: 20 } }));
    const m = [e.location, e.dates].filter(Boolean).join("  |  ");
    if (m) out.push(P([T(m, { size: 19 })], { keepNext: true }));
    for (const b of e.bullets) out.push(new D.Paragraph({ bullet: { level: 0 }, spacing: { after: 40 }, children: [T(b)] }));
  }
  if (c.projects.length) out.push(H("Projects"), ...c.projects.map(p => P([T(p.name, { bold: true }), T(p.detail ? ": " + p.detail : "")])));
  if (c.education.length) out.push(H("Education"), ...c.education.map(e => P([T([e.degree, e.school].filter(Boolean).join(", "), { bold: true }), T([e.dates, e.detail].filter(Boolean).map(x => "  |  " + x).join(""))])));
  if (c.certifications.length) out.push(H("Certifications"), ...c.certifications.map(x => P([T(x)])));
  return D.Packer.toBuffer(new D.Document({ sections: [{ properties: { page: { size: { width: 11906, height: 16838 }, margin: { top: 1000, bottom: 1000, left: 1000, right: 1000 } } }, children: out }] }));
}

export async function pdf(c: Cv): Promise<Buffer> {
  const { jsPDF } = await import("jspdf");
  const d = new jsPDF({ unit: "pt", format: "a4" }), M = 50, W = 595 - 2 * M;
  let y = 56;
  const room = (n: number) => { if (y > 842 - 50 - n) { d.addPage(); y = 56; } };
  // The built-in PDF fonts hold Latin letters only.
  const clean = (t: string) => t.replace(/₹/g, "INR ").replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/[–—]/g, "-").replace(/[•●▪]/g, "-").replace(/…/g, "...").normalize("NFC").replace(/[^\x20-\x7e\u00a0-\u00ff]/g, x => x.normalize("NFKD").replace(/[^\x20-\x7e]/g, ""));
  const put = (t: string, z = 10.5, bold = false, indent = 0, gap = 3, mark = "") => {
    t = clean(t); if (!t.trim()) return;
    d.setFont("helvetica", bold ? "bold" : "normal"); d.setFontSize(z);
    (d.splitTextToSize(t, W - indent) as string[]).forEach((l, i) => { room(0); if (mark && !i) d.text(mark, M + 3, y); d.text(l, M + indent, y); y += z * 1.32; });
    y += gap;
  };
  const H = (t: string) => { y += 8; room(40); put(t, 12, true, 0, 0); d.setLineWidth(0.7); d.line(M, y - 9, M + W, y - 9); y += 6; };
  put(c.name, 18, true); put(c.headline, 11.5); put(contact(c), 9.5);
  if (c.summary) { H("Summary"); put(c.summary); }
  if (c.skills.length) { H("Skills"); put(c.skills.join(", ")); }
  if (c.experience.length) H("Experience");
  for (const e of c.experience) { room(45); put([e.title, e.company].filter(Boolean).join(", "), 10.5, true, 0, 0); put([e.location, e.dates].filter(Boolean).join("  |  "), 9.5); for (const b of e.bullets) put(b, 10.5, false, 14, 1, "-"); y += 5; }
  if (c.projects.length) { H("Projects"); for (const p of c.projects) { room(25); put(p.name, 10.5, true, 0, 0); put(p.detail); } }
  if (c.education.length) { H("Education"); for (const e of c.education) { room(25); put([e.degree, e.school].filter(Boolean).join(", "), 10.5, true, 0, 0); put([e.dates, e.detail].filter(Boolean).join("  |  "), 9.5); } }
  if (c.certifications.length) { H("Certifications"); c.certifications.forEach(x => put(x)); }
  return Buffer.from(d.output("arraybuffer"));
}

export async function readUpload(name: string, data: ArrayBuffer): Promise<string> {
  if (/\.pdf$/i.test(name)) {
    const { extractText, getDocumentProxy } = await import("unpdf");
    return (await extractText(await getDocumentProxy(new Uint8Array(data)), { mergePages: false })).text.join("\n");
  }
  if (/\.docx$/i.test(name)) { const m = await import("mammoth"); return (await (m.default || m).extractRawText({ buffer: Buffer.from(data) })).value; }
  return new TextDecoder().decode(data);
}
