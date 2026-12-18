/** Generate readable, text-extractable PDFs for local presentation and live AI citation demos. */
export function buildTextPdf(title: string, paragraphs: string[]): Buffer {
  const escape = (s: string) => s.replace(/([\\()])/g, "\\$1");
  const wrapped: string[] = [];
  for (const para of paragraphs) {
    if (!para.trim()) {
      wrapped.push("");
      continue;
    }
    const words = para.split(/\s+/);
    let current = "";
    for (const word of words) {
      if ((current + " " + word).trim().length > 78) {
        wrapped.push(current.trim());
        current = word;
      } else {
        current = (current + " " + word).trim();
      }
    }
    if (current.trim()) wrapped.push(current.trim());
  }

  const stream =
    "BT /F1 11 Tf 48 750 Td 15 TL " +
    wrapped.map((line, index) => (index ? "T* " : "") + `(${escape(line)}) Tj`).join("\n") +
    " ET";

  const infoObj = `<< /Title (${escape(title)}) /Author (SCDS Journal Presentation Suite) >>`;
  const objects = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>",
    `<< /Length ${Buffer.byteLength(stream)} >>\nstream\n${stream}\nendstream`,
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
    infoObj,
  ];
  let pdf = "%PDF-1.4\n";
  const offsets = [0];
  objects.forEach((object, i) => {
    offsets.push(Buffer.byteLength(pdf));
    pdf += `${i + 1} 0 obj\n${object}\nendobj\n`;
  });
  const xref = Buffer.byteLength(pdf);
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  pdf += offsets.slice(1).map((o) => String(o).padStart(10, "0") + " 00000 n \n").join("");
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R /Info 6 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  return Buffer.from(pdf);
}

export function presentationPdf(title: string): Buffer {
  return buildTextPdf(title, [
    "SCDS Journal - Presentation Manuscript.",
    title + ".",
    "",
    "1. Introduction.",
    "Modern scientific publishing relies on rigorous peer review and verifiable citation claims. Automated citation evidence auditing helps editors verify whether cited papers actually support manuscript claims.",
    "",
    "2. Key Cited Claims.",
    "Adaptive structured pruning reduced transformer inference latency by 41 percent on edge GPUs while maintaining full classification accuracy [1].",
    "",
    "Clinical trials demonstrated that synthetic data augmentation completely eliminated diagnostic bias across all demographic subgroups (Patel et al., 2024).",
    "",
    "3. Editorial Workflow.",
    "An author uploads a manuscript PDF, two independent reviewers submit blinded evaluations, and the editorial board verifies citation integrity before making a publication decision.",
  ]);
}
