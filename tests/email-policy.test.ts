import assert from "node:assert/strict";
import { test } from "node:test";
import type { PrismaClient } from "@prisma/client";
import { emailDeliveryEnabled, emailVerificationRequired } from "../lib/email-policy";
import { sendEmail, processPendingEmails } from "../lib/email";
import { reviewsRouter } from "../server/routers/reviews";

test("email delivery and signup verification follow the explicit email mode", () => {
  assert.equal(emailDeliveryEnabled({}), true);
  assert.equal(emailVerificationRequired({}), true);
  assert.equal(emailDeliveryEnabled({ JOURNAL_EMAIL_ENABLED: "false" }), false);
  assert.equal(emailVerificationRequired({ JOURNAL_EMAIL_ENABLED: "false" }), false);
});

test("email-off mode skips queue writes, SMTP and processing existing pending messages", async () => {
  const previous=process.env.JOURNAL_EMAIL_ENABLED;
  process.env.JOURNAL_EMAIL_ENABLED="false";
  try {
    const client={emailDelivery:{create:async()=>{throw new Error("Unexpected queue write");}}} as unknown as PrismaClient;
    assert.deepEqual(await sendEmail({to:"fixture@example.invalid",subject:"Fixture",html:"<p>Fixture</p>"},client),{id:null,queued:false,disabled:true});
    assert.deepEqual(await processPendingEmails(),{sent:0,retried:0,disabled:true});
  } finally { if(previous===undefined)delete process.env.JOURNAL_EMAIL_ENABLED;else process.env.JOURNAL_EMAIL_ENABLED=previous; }
});

test("reviewer portal lists only owned pending invitations with blinded pre-acceptance fields", async () => {
  let query: unknown;
  const db={review:{findMany:async(args:unknown)=>{query=args;return [];}}} as unknown as PrismaClient;
  const caller=reviewsRouter.createCaller({db,session:{user:{id:"reviewer-fixture",name:"Reviewer",email:"reviewer@example.invalid",role:"REVIEWER"},expires:"2099-01-01"}});
  assert.deepEqual(await caller.getPendingInvitations(),[]);
  const args=query as {where:{reviewerId:string;invitationStatus:string};select:{submission:{select:Record<string,unknown>}}};
  assert.equal(args.where.reviewerId,"reviewer-fixture");
  assert.equal(args.where.invitationStatus,"PENDING");
  assert.deepEqual(Object.keys(args.select.submission.select).sort(),["abstract","title"]);
});
