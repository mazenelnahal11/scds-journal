import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { buildTextPdf, presentationPdf } from "./presentation-pdf";

async function main() {
  const outDir = path.join(process.cwd(), "presentation", "sample-pdfs");
  await mkdir(outDir, { recursive: true });

  const manuscript = presentationPdf(
    "Evaluating Adaptive Edge Transformers and Clinical Fairness Claims",
  );
  await writeFile(path.join(outDir, "sample-manuscript.pdf"), manuscript);

  const supporting = buildTextPdf(
    "Adaptive Structured Pruning for Low-Latency Edge Transformers (2024)",
    [
      "Adaptive Structured Pruning for Low-Latency Edge Transformers",
      "Authors: L. Chen, M. Hassan, R. Sato (IEEE Edge Systems 2024)",
      "",
      "Abstract",
      "Deploying transformer models on resource-constrained edge GPUs remains challenging due to memory bandwidth bottlenecks and strict latency budgets.",
      "",
      "Experimental Results",
      "We evaluated our adaptive structured pruning schedule across three edge GPU platforms. Adaptive structured pruning reduced transformer inference latency by 41 percent on edge GPUs while maintaining full classification accuracy compared with the unpruned dense baseline.",
      "",
      "Power telemetry confirmed a 34 percent reduction in energy per query without any degradation in macro-F1 score across all six benchmark datasets.",
    ],
  );
  await writeFile(path.join(outDir, "cited-source-supporting.pdf"), supporting);

  const contradicting = buildTextPdf(
    "Patel et al. (2024) - Limits of Synthetic Data Augmentation in Clinical Diagnostics",
    [
      "Limits of Synthetic Data Augmentation in Clinical Diagnostics",
      "Authors: A. Patel, S. El-Sayed, K. Morales (Journal of Biomedical AI, 2024)",
      "",
      "Abstract",
      "Synthetic data augmentation is widely proposed to mitigate class imbalance in clinical diagnostic models, yet its impact on demographic fairness remains poorly understood.",
      "",
      "Clinical Trial Findings",
      "Across four multi-center clinical trials, synthetic data augmentation failed to eliminate diagnostic bias and instead increased false-negative disparities in underrepresented demographic subgroups by 11.4 percentage points.",
      "",
      "Conclusion",
      "We strongly caution against assuming that synthetic data augmentation removes demographic bias in clinical deployment without prospective subgroup calibration.",
    ],
  );
  await writeFile(path.join(outDir, "cited-source-contradicting.pdf"), contradicting);

  console.log("Generated 3 drag-and-drop sample PDFs in presentation/sample-pdfs/");
}

main().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
