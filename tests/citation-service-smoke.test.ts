import assert from "node:assert/strict";
import { test } from "node:test";
import { legacyCitationModel, validateCitationResponse } from "../lib/citation-ai";
import { citationFlags } from "../lib/citation-contract";
import fixture from "./fixtures/citation-service-real-smoke.json";

// Recorded public-data responses from Notebook 05, not a model-quality benchmark.
const expectedFlags: Record<string, string[]> = {
  "1382:17755060": ["LOW_CONFIDENCE"],
  "873:1180972": [],
  "478:14767844": ["LOW_CONFIDENCE"],
};

for (const record of fixture.records) {
  test(`real Kev HTTP response ${record.public_dataset_pair_id} satisfies the journal contract and review flags`, () => {
    assert.equal(fixture.fixture_kind, "recorded_real_model_http_protocol_smoke");
    const result = validateCitationResponse(record.response, record.payload.request_id, record.payload.evidence, legacyCitationModel);
    assert.equal(result.model_id, legacyCitationModel.model_id);
    assert.deepEqual(citationFlags(result, legacyCitationModel.confidence_threshold), expectedFlags[record.public_dataset_pair_id]);
    assert.ok(result.schema_version === "1" && result.influential_spans.length > 0);
    assert.equal(result.source_status, "EDITOR_SUPPLIED_UNVERIFIED");
  });
}
