import assert from "node:assert/strict";
import { test } from "node:test";
import { randomUUID } from "node:crypto";
import bcrypt from "bcryptjs";
import { db } from "../lib/db";
import { authRouter } from "../server/routers/auth";
import { decryptEmail } from "../lib/email-outbox";
import { hashAuthToken, tokenIdentifier } from "../lib/auth-tokens";

test(
  "isolated database: external registration, encrypted verification email, one-use verification and password reset",
  { skip: process.env.JOURNAL_LOCAL_MODE !== "true", timeout: 60000 },
  async () => {
    assert.match(process.env.LOCAL_DATABASE_URL || "", /journal_test\.db$/);
    const email = `auth-${randomUUID()}@another-university.edu`;
    const caller = authRouter.createCaller({ db, session: null });
    const jobs: string[] = [];
    async function queuedToken(subject: string) {
      const messages = await db.emailDelivery.findMany({
        orderBy: { createdAt: "desc" },
      });
      const own = messages
        .map((row) => ({ row, message: decryptEmail(row.payload) }))
        .find(
          ({ message }) =>
            message.to === email && message.subject.includes(subject),
        );
      assert.ok(own);
      jobs.push(own.row.id);
      assert.ok(!own.row.payload.includes(email));
      const token = own.message.html.match(/token=([a-f0-9]{64})/)?.[1];
      assert.ok(token);
      return token;
    }
    try {
      const result = await caller.register({
        email: ` ${email.toUpperCase()} `,
        name: "Integration Author",
        affiliation: "External University",
        password: "TestPass!Original42",
      });
      assert.equal(result.success, true);
      let user = await db.user.findUniqueOrThrow({ where: { email } });
      assert.equal(user.role, "AUTHOR");
      assert.equal(user.emailVerified, null);
      assert.ok(
        await bcrypt.compare("TestPass!Original42", user.passwordHash!),
      );
      await assert.rejects(
        caller.register({
          email,
          name: "Duplicate",
          affiliation: "University",
          password: "TestPass!Original42",
        }),
        { code: "CONFLICT" },
      );
      const verify = await queuedToken("Verify");
      assert.ok(
        await db.verificationToken.findUnique({
          where: { token: hashAuthToken(verify) },
        }),
      );
      await assert.rejects(
        caller.resetPassword({ token: verify, password: "TestPass!Changed42" }),
        { code: "BAD_REQUEST" },
      );
      assert.deepEqual(await caller.verifyEmail({ token: verify }), {
        success: true,
      });
      await assert.rejects(caller.verifyEmail({ token: verify }), {
        code: "BAD_REQUEST",
      });
      assert.ok(
        (await db.user.findUniqueOrThrow({ where: { email } })).emailVerified,
      );
      await caller.requestPasswordReset({ email });
      const reset = await queuedToken("Password Reset");
      await assert.rejects(caller.verifyEmail({ token: reset }), {
        code: "BAD_REQUEST",
      });
      await caller.resetPassword({
        token: reset,
        password: "TestPass!Changed42",
      });
      user = await db.user.findUniqueOrThrow({ where: { email } });
      assert.ok(await bcrypt.compare("TestPass!Changed42", user.passwordHash!));
      assert.equal(
        await bcrypt.compare("TestPass!Original42", user.passwordHash!),
        false,
      );
      await assert.rejects(
        caller.resetPassword({ token: reset, password: "TestPass!Again42" }),
        { code: "BAD_REQUEST" },
      );
      const previousCount = await db.emailDelivery.count();
      assert.deepEqual(
        await caller.requestPasswordReset({
          email: `missing-${randomUUID()}@example.invalid`,
        }),
        { success: true },
      );
      assert.equal(await db.emailDelivery.count(), previousCount);
    } finally {
      await db.emailDelivery.deleteMany({ where: { id: { in: jobs } } });
      await db.verificationToken.deleteMany({
        where: {
          identifier: {
            in: [
              tokenIdentifier("verify-email", email),
              tokenIdentifier("reset-password", email),
            ],
          },
        },
      });
      await db.user.deleteMany({ where: { email } });
      await db.$disconnect();
    }
  },
);


test("isolated database: instant signup keeps actual email-verification state and creates no messages or tokens", { skip: process.env.JOURNAL_LOCAL_MODE !== "true", timeout: 60000 }, async () => {
  assert.match(process.env.LOCAL_DATABASE_URL || "", /journal_test\.db$/);
  const previous=process.env.JOURNAL_EMAIL_ENABLED;
  process.env.JOURNAL_EMAIL_ENABLED="false";
  const email=`instant-${randomUUID()}@example.invalid`;
  const caller=authRouter.createCaller({db,session:null});
  try {
    const beforeMail=await db.emailDelivery.count();
    const beforeTokens=await db.verificationToken.count();
    const policy=await caller.registrationPolicy();
    assert.deepEqual(policy,{emailEnabled:false,requiresEmailVerification:false});
    const result=await caller.register({email,name:"Instant Signup Fixture",affiliation:"Test University",password:"TestPass!Instant42"});
    assert.equal(result.requiresEmailVerification,false);
    const user=await db.user.findUniqueOrThrow({where:{email}});
    assert.equal(user.role,"AUTHOR");
    assert.equal(user.emailVerified,null);
    assert.ok(await bcrypt.compare("TestPass!Instant42",user.passwordHash!));
    await caller.resendVerification({email});
    await assert.rejects(caller.requestPasswordReset({email}),{code:"PRECONDITION_FAILED"});
    assert.equal(await db.emailDelivery.count(),beforeMail);
    assert.equal(await db.verificationToken.count(),beforeTokens);
    await assert.rejects(caller.register({email,name:"Duplicate",affiliation:"Test University",password:"TestPass!Instant42"}),{code:"CONFLICT"});
  } finally {
    await db.user.deleteMany({where:{email}});
    if(previous===undefined)delete process.env.JOURNAL_EMAIL_ENABLED;else process.env.JOURNAL_EMAIL_ENABLED=previous;
    await db.$disconnect();
  }
});
