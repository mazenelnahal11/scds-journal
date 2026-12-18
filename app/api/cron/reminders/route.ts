import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { emailDeliveryEnabled } from "@/lib/email-policy";
import { generateEmailHtml, sendEmail, escapeHtml } from "@/lib/email";
import { addDays, subDays, isBefore } from "date-fns";
import { ACTIVE_REVIEW_STATUSES } from "@/lib/permissions";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  // Security checkpoint
  const authHeader = request.headers.get("authorization");
  if (
    !process.env.CRON_SECRET ||
    authHeader !== `Bearer ${process.env.CRON_SECRET}`
  ) {
    return new NextResponse("Unauthorized", { status: 401 });
  }

  if (!emailDeliveryEnabled()) return NextResponse.json({ pendingNotices: 0, overdueNotices: 0, disabled: true });

  const now = new Date();
  const summary = {
    pendingNotices: 0,
    overdueNotices: 0,
    errors: 0,
  };
  const active = {
    isComplete: false,
    submission: { deletedAt: null, status: { in: ACTIVE_REVIEW_STATUSES } },
    reviewer: { isActive: true, deletedAt: null },
  };
  const pending = {
    ...active,
    invitationStatus: "PENDING",
    createdAt: { lte: subDays(now, 5) },
    OR: [{ lastRemindedAt: null }, { lastRemindedAt: { lte: subDays(now, 7) } }],
  };
  const due = {
    ...active,
    invitationStatus: "ACCEPTED",
    dueDate: { lte: addDays(now, 3) },
    OR: [{ lastRemindedAt: null }, { lastRemindedAt: { lte: subDays(now, 5) } }],
  };

  try {
    // 1. Remind PENDING invitations older than 5 days
    const pendingReviews = await db.review.findMany({
      where: pending,
      include: {
        reviewer: true,
        submission: true,
      },
    });

    for (const review of pendingReviews) {
      const emailHtml = generateEmailHtml({
        title: "Peer Review Invitation Reminder",
        body: `<p>Dear Dr. ${escapeHtml(review.reviewer.name)},</p>
               <p>This is a gentle reminder that we have invited you to review the manuscript titled <strong>"${escapeHtml(review.submission.title)}"</strong>.</p>
               <p>Please log in to your SCDS Journal dashboard to accept or decline this invitation.</p>`,
        ctaText: "Go to Dashboard",
        ctaUrl: `${process.env.NEXT_PUBLIC_APP_URL}/dashboard`,
      });

      try {
        const sent = await db.$transaction(async tx => {
          const claim = await tx.review.updateMany({ where: { id: review.id, ...pending }, data: { lastRemindedAt: now } });
          if (!claim.count) return false;
          await sendEmail({ to: review.reviewer.email, subject: "[SCDS Journal] Reminder: Review Invitation Pending", html: emailHtml }, tx);
          return true;
        });

        if (sent) summary.pendingNotices++;
      } catch {
        summary.errors++;
      }
    }

    // 2. Remind ACCEPTED reviews where due date is within 3 days or already overdue
    const overdueReviews = await db.review.findMany({
      where: due,
      include: {
        reviewer: true,
        submission: true,
      },
    });

    for (const review of overdueReviews) {
       const isOverdue = review.dueDate && isBefore(review.dueDate, now);
       const title = isOverdue ? "URGENT: Review Overdue" : "Reminder: Review Due Soon";
       const intro = isOverdue 
          ? `<p>Your review for <strong>"${escapeHtml(review.submission.title)}"</strong> is currently overdue.</p>`
          : `<p>Your review for <strong>"${escapeHtml(review.submission.title)}"</strong> is due shortly.</p>`;

       const emailHtml = generateEmailHtml({
        title,
        body: `<p>Dear Dr. ${escapeHtml(review.reviewer.name)},</p>
               ${intro}
               <p>We rely on your timely feedback to maintain our publication schedule. Please submit your review as soon as possible via the SCDS Journal dashboard.</p>`,
        ctaText: "Submit Review",
        ctaUrl: `${process.env.NEXT_PUBLIC_APP_URL}/dashboard/reviews/${review.id}`,
      });

      try {
        const sent = await db.$transaction(async (tx) => {
          const claim = await tx.review.updateMany({ where: { id: review.id, ...due }, data: { lastRemindedAt: now } });
          if (!claim.count) return false;
          await sendEmail({ to: review.reviewer.email, subject: `[SCDS Journal] ${title}`, html: emailHtml }, tx);
          return true;
        });

        if (sent) summary.overdueNotices++;
      } catch {
        summary.errors++;
      }
    }

    return NextResponse.json({ success: summary.errors === 0, summary }, { status: summary.errors ? 503 : 200 });

  } catch {
    return NextResponse.json({ success: false, error: "Reminder processing is temporarily unavailable." }, { status: 503 });
  }
}
