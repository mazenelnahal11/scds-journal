/**
 * Intro to Machine Learning: Multinomial Naive Bayes Research Cluster Classifier
 * with Laplace smoothing (alpha = 1.0) over SCDS Journal's 8 Research Clusters.
 */

import { RESEARCH_CLUSTERS } from "../journal";

export interface ClusterPrediction {
  slug: string;
  name: string;
  probability: number;
  matchedTerms: string[];
}

export interface ClassificationResult {
  topCluster: ClusterPrediction;
  predictions: ClusterPrediction[];
  tokensAnalyzed: number;
  model: string;
}

const STOP_WORDS = new Set([
  "the", "and", "for", "with", "that", "this", "from", "are", "was", "were",
  "have", "has", "using", "based", "into", "over", "their", "paper", "study",
  "approach", "method", "results", "system", "model", "models", "data",
]);

/** Domain training corpus for each of the 8 SCDS Journal research clusters. */
const CLUSTER_TRAINING_CORPUS: Record<string, string[]> = {
  "ai-ml": [
    "deep learning neural network transformer attention reinforcement learning classification gradient descent fine-tuning llm language model citation verification nlp inference pruning quantization machine learning",
    "supervised unsupervised semi-supervised training loss function embedding backpropagation generalization benchmark accuracy f1 score",
  ],
  "data-science": [
    "big data analytics data mining warehouse lakehouse statistical inference regression clustering forecasting time series pandas spark streaming etl pipeline visualization",
    "predictive modeling cohort analysis anomaly detection feature engineering tabular dataset correlation hypothesis testing",
  ],
  cybersecurity: [
    "cybersecurity privacy encryption cryptography zero trust intrusion detection malware ransomware phishing vulnerability penetration testing firewall authentication oauth tls",
    "adversarial attack differential privacy federated security threat intelligence access control audit compliance",
  ],
  "software-engineering": [
    "software engineering architecture microservices refactoring testing ci cd devops agile requirements static analysis compiler debugging technical debt maintainability api design",
    "version control code review automated verification formal methods typescript web application scalability",
  ],
  hci: [
    "human computer interaction usability user experience ux ui accessibility cognitive load eye tracking ergonomics participatory design prototype evaluation interface",
    "human centered design interactive visualization assistive technology user study survey qualitative feedback",
  ],
  "computer-vision": [
    "computer vision image segmentation object detection convolutional cnn diffusion graphics rendering 3d reconstruction lidar depth estimation video tracking",
    "optical flow medical imaging radiology bounding box visual recognition ray tracing augmented virtual reality",
  ],
  "cloud-computing": [
    "cloud computing edge computing kubernetes docker serverless container orchestration distributed systems latency throughput load balancing fault tolerance iot",
    "gpu cluster scheduling autoscaling fog computing virtualization multi-tenant datacenter energy efficiency",
  ],
  bioinformatics: [
    "bioinformatics computational biology genomics dna rna sequencing protein folding crispr clinical trials diagnostics epidemiology biomedical transcriptomics molecular docking",
    "gene expression phylogeny drug discovery healthcare electronic health records biomarker pathology",
  ],
};

function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, " ")
    .split(/\s+/)
    .filter((tok) => tok.length >= 2 && !STOP_WORDS.has(tok));
}

export function classifyResearchCluster(
  title: string,
  abstract: string,
  extraDocs?: Array<{ clusterSlug: string; text: string }>,
): ClassificationResult {
  const inputTokens = tokenize(`${title} ${title} ${abstract}`);
  const classWordCounts = new Map<string, Map<string, number>>();
  const classTotalWords = new Map<string, number>();
  const vocab = new Set<string>();

  for (const cluster of RESEARCH_CLUSTERS) {
    const counts = new Map<string, number>();
    let total = 0;
    const docs = [...(CLUSTER_TRAINING_CORPUS[cluster.slug] ?? [])];
    if (extraDocs) {
      for (const doc of extraDocs) {
        if (doc.clusterSlug === cluster.slug) docs.push(doc.text);
      }
    }
    for (const doc of docs) {
      for (const tok of tokenize(doc)) {
        counts.set(tok, (counts.get(tok) ?? 0) + 1);
        vocab.add(tok);
        total++;
      }
    }
    classWordCounts.set(cluster.slug, counts);
    classTotalWords.set(cluster.slug, total);
  }

  const vocabSize = Math.max(1, vocab.size);
  const alpha = 1.0; // Laplace smoothing
  const logScores: Array<{ slug: string; name: string; logProb: number; matchedTerms: string[] }> = [];

  for (const cluster of RESEARCH_CLUSTERS) {
    const counts = classWordCounts.get(cluster.slug)!;
    const total = classTotalWords.get(cluster.slug)!;
    let logProb = Math.log(1 / RESEARCH_CLUSTERS.length);
    const matched = new Set<string>();

    for (const tok of inputTokens) {
      const c = counts.get(tok) ?? 0;
      if (c > 0) matched.add(tok);
      logProb += Math.log((c + alpha) / (total + alpha * vocabSize));
    }

    logScores.push({
      slug: cluster.slug,
      name: cluster.name,
      logProb,
      matchedTerms: Array.from(matched).slice(0, 6),
    });
  }

  const maxLog = Math.max(...logScores.map((s) => s.logProb));
  const exps = logScores.map((s) => Math.exp(s.logProb - maxLog));
  const sumExp = exps.reduce((a, b) => a + b, 0);

  const predictions: ClusterPrediction[] = logScores
    .map((s, idx) => ({
      slug: s.slug,
      name: s.name,
      probability: Number((exps[idx] / sumExp).toFixed(4)),
      matchedTerms: s.matchedTerms,
    }))
    .sort((a, b) => b.probability - a.probability);

  return {
    topCluster: predictions[0],
    predictions,
    tokensAnalyzed: inputTokens.length,
    model: "Multinomial Naive Bayes (Laplace α=1.0)",
  };
}
