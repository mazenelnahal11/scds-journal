/** A small readable PDF for the local presentation manuscripts. */
export function presentationPdf(title: string) {
  const lines=["SCDS Journal - Presentation Manuscript",title,"","Purpose","This sample illustrates manuscript submission and peer review.","It supplies a readable PDF for the local journal presentation.","","Workflow","An author uploads a manuscript. Two reviewers assess it independently.","An editor makes a decision and publishes the accepted article.","","Data and AI research","The associated project studies citation evidence and trustworthy AI.","The presentation journal runs with citation auditing in concept mode."];
  const escape=(s:string)=>s.replace(/([\\()])/g,"\\$1");
  const stream="BT /F1 12 Tf 50 740 Td 20 TL "+lines.map((line,index)=>(index?"T* ":"")+"("+escape(line)+") Tj").join("\n")+" ET";
  const objects=["<< /Type /Catalog /Pages 2 0 R >>","<< /Type /Pages /Kids [3 0 R] /Count 1 >>","<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>","<< /Length "+Buffer.byteLength(stream)+" >>\nstream\n"+stream+"\nendstream","<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>"];
  let pdf="%PDF-1.4\n";const offsets=[0];
  objects.forEach((object,i)=>{offsets.push(Buffer.byteLength(pdf));pdf+=(i+1)+" 0 obj\n"+object+"\nendobj\n";});
  const xref=Buffer.byteLength(pdf);pdf+="xref\n0 6\n0000000000 65535 f \n"+offsets.slice(1).map(o=>String(o).padStart(10,"0")+" 00000 n \n").join("")+"trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n"+xref+"\n%%EOF\n";
  return Buffer.from(pdf);
}
