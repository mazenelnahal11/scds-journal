import assert from "node:assert/strict";
import { test } from "node:test";

const origin = process.env.JOURNAL_HTTP_ORIGIN;
const options = { skip: !origin, timeout: 30000 };
async function request(route: string, init: RequestInit = {}) {
  const base = new URL(origin!);
  assert.ok(
    ["localhost", "127.0.0.1", "[::1]"].includes(base.hostname),
    "Use the local presentation server.",
  );
  return fetch(new URL(route, base), {
    ...init,
    redirect: "manual",
    signal: AbortSignal.timeout(20000),
  });
}

test(
  "HTTP: public journal, author pages, archive and research concept render with security headers",
  options,
  async () => {
    for (const route of [
      "/",
      "/about",
      "/browse",
      "/guidelines",
      "/issue/current",
      "/issue/archive",
      "/research",
      "/auth/login",
      "/auth/register",
      "/auth/forgot-password",
      "/auth/reset-password",
      "/auth/verify-email",
    ]) {
      const response = await request(route);
      assert.equal(response.status, 200, route);
      assert.equal(
        response.headers.get("x-content-type-options"),
        "nosniff",
        route,
      );
      assert.equal(response.headers.get("x-frame-options"), "DENY", route);
      const html = await response.text();
      assert.match(html, /<html[^>]*lang="en"/, route);
      assert.match(html, /<main[\s>]/, route);
      if (route === "/research") {
        assert.match(html, /Research concept/);
        assert.match(html, /future deployment stage/);
        assert.doesNotMatch(
          html,
          /Refresh status|Check claim against source|Loading citation checks/,
        );
      }
    }
  },
);

test(
  "HTTP: university logos are actual PNG assets with correct image dimensions",
  options,
  async () => {
    for (const file of ["badya-logo.png", "badya-logo-white.png"]) {
      const response = await request(`/images/brand/${file}`);
      assert.equal(response.status, 200);
      assert.match(response.headers.get("content-type") || "", /image\/png/);
      const bytes = Buffer.from(await response.arrayBuffer());
      assert.deepEqual(
        Array.from(bytes.subarray(0, 8)),
        [137, 80, 78, 71, 13, 10, 26, 10],
      );
      assert.equal(bytes.readUInt32BE(16), 2000);
      assert.equal(bytes.readUInt32BE(20), 572);
    }
  },
);

test(
  "HTTP: anonymous dashboard and protected APIs enforce authentication",
  options,
  async () => {
    const page = await request("/dashboard/editorial");
    assert.ok([302, 303, 307, 308].includes(page.status));
    assert.ok(page.headers.get("location")?.includes("/auth/login"));
    const redirected = new URL(page.headers.get("location")!, origin);
    assert.equal(redirected.origin, new URL(origin!).origin);
    assert.equal(redirected.searchParams.get("returnTo"), "/dashboard/editorial");
  const forged = await request("/dashboard/editorial", { headers: { Cookie: "authjs.session-token=invalid-test-token" } });
  assert.ok([302, 303, 307, 308].includes(forged.status));
  assert.ok(forged.headers.get("location")?.includes("/auth/login"));
    const api = await request("/api/trpc/users.getAllReviewers");
    assert.equal(api.status, 401);
    assert.match(await api.text(), /UNAUTHORIZED/);
    const cron = await request("/api/cron/email");
    assert.equal(cron.status, 401);
    const storage = await request("/api/local-storage");
    assert.equal(storage.status, 403);
  },
);

test(
  "HTTP: presentation health is ready and the model is outside the journal health dependency",
  options,
  async () => {
    const response = await request("/api/health");
    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), { status: "ready" });
    assert.equal(response.headers.get("cache-control"), "no-store");
  },
);

test(
  "HTTP: public article search and research taxonomy respond successfully",
  options,
  async () => {
    const input = encodeURIComponent(
      JSON.stringify({ json: { page: 1, limit: 12 } }),
    );
    const response = await request(`/api/trpc/articles.search?input=${input}`);
    assert.equal(response.status, 200);
    assert.ok((await response.json()).result);
    assert.equal((await request("/api/trpc/clusters.getAll")).status, 200);
    const missing = await request("/article/missing-presentation-test-article");
    // Next marks a streamed not-found page with noindex after its shell sends HTTP 200.
    assert.ok([200, 404].includes(missing.status));
    const notFoundHtml = await missing.text();
    assert.match(notFoundHtml, /name="robots" content="noindex"/);
    assert.match(notFoundHtml, /404|NEXT_HTTP_ERROR_FALLBACK/);
  },
);
