import assert from "node:assert/strict";
import { test } from "node:test";
import { randomUUID } from "node:crypto";
import { rm } from "node:fs/promises";
import path from "node:path";
import { fixturePdf } from "./fixtures/pdf";
import { localMode } from "../lib/local-mode";
import {
  localObjectPath,
  signedStorageUrl,
  localStorageHandler,
  commitLocalManuscript,
} from "../lib/local-storage";

test("local mode requires a loopback origin", () => {
  assert.equal(localMode({}), false);
  assert.equal(
    localMode({
      JOURNAL_LOCAL_MODE: "true",
      NEXT_PUBLIC_APP_URL: "http://127.0.0.1:3000",
    }),
    true,
  );
  assert.throws(
    () =>
      localMode({
        JOURNAL_LOCAL_MODE: "true",
        NEXT_PUBLIC_APP_URL: "https://journal.example.org",
      }),
    /loopback/,
  );
});

test(
  "local storage: signed PDF upload/read, immutable commit, traversal, type and signature protection",
  { skip: process.env.JOURNAL_LOCAL_MODE !== "true" },
  async () => {
    const prefix = `submissions/storage-test-${randomUUID()}`;
    const key = `${prefix}/staging/manuscript.pdf`;
    const committed = `${prefix}/versions/v1/manuscript.pdf`;
    const bytes = new Uint8Array(fixturePdf());
    const upload = signedStorageUrl(key, "PUT");
    const request = (url: string, body: Uint8Array, type = "application/pdf") =>
      new Request(url, {
        method: "PUT",
        headers: { "Content-Type": type },
        body: new Uint8Array(body),
      });
    try {
      assert.equal(
        (await localStorageHandler(request(upload, bytes, "text/plain")))
          .status,
        415,
      );
      assert.equal(
        (
          await localStorageHandler(
            request(upload, new TextEncoder().encode("invalid pdf")),
          )
        ).status,
        422,
      );
      assert.equal(
        (await localStorageHandler(new Request(upload))).status,
        403,
      );
      assert.equal(
        (await localStorageHandler(request(upload, bytes))).status,
        200,
      );
      await commitLocalManuscript(key, committed);
      await assert.rejects(commitLocalManuscript(key, committed));
      const read = await localStorageHandler(
        new Request(signedStorageUrl(committed, "GET")),
      );
      assert.equal(read.status, 200);
      assert.equal(read.headers.get("Cache-Control"), "private, no-store");
      assert.deepEqual(new Uint8Array(await read.arrayBuffer()), bytes);
      const tampered = new URL(upload);
      tampered.searchParams.set(
        "token",
        tampered.searchParams.get("token")! + "x",
      );
      assert.equal(
        (await localStorageHandler(request(tampered.toString(), bytes))).status,
        403,
      );
      assert.equal(
        (
          await localStorageHandler(
            new Request("http://localhost/api/local-storage"),
          )
        ).status,
        403,
      );
      for (const malicious of [
        "../secret",
        "submissions/../secret",
        "submissions/a//b",
        "submissions/a/./b",
        "submissions/a\\b",
        "/etc/passwd",
      ])
        assert.throws(() => localObjectPath(malicious));
    } finally {
      const directory = path.dirname(path.dirname(localObjectPath(key)));
      assert.equal(path.basename(directory), prefix.split("/")[1]);
      assert.equal(
        path.dirname(directory),
        path.resolve(".local-data/storage/submissions"),
      );
      await rm(directory, { recursive: true, force: true });
    }
  },
);
