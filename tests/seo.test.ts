import assert from "node:assert/strict";
import { test } from "node:test";
import { serializeJsonLd } from "../lib/seo";
test("article metadata cannot break out of the JSON-LD script", () => {
  const value = { title: "</script><script>alert(1)</script>" };
  const serialized = serializeJsonLd(value);
  assert.equal(serialized.includes("<"), false);
  assert.deepEqual(JSON.parse(serialized), value);
});
