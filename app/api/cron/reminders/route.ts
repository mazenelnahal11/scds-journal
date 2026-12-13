import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { emailDeliveryEnabled } from "@/lib/email-policy";
import { generateEmailHtml, sendEmail, escapeHtml } from "@/lib/email";
import { addDays, subDays, isBefore } from "date-fns";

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
    errors: [] as string[],
  };

  try {
    // 1. Remind PENDING invitations older than 5 days
    const pendingReviews = await db.review.findMany({
      where: {
        invitationStatus: "PENDING",
        createdAt: {
          lte: subDays(now, 5), // Older than 5 days
        },
        OR: [
          { lastRemindedAt: null },
          { lastRemindedAt: { lte: subDays(now, 7) } }, // Or we reminded them 7 days ago and still pending
        ],
      },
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
        await db.$transaction(async tx => {
        await sendEmail({
          to: review.reviewer.email,
          subject: "[SCDS Journal] Reminder: Review Invitation Pending",
          html: emailHtml,
        }, tx);
        
        await tx.review.update({
          where: { id: review.id },
          data: { lastRemindedAt: now },
        });
        });

        summary.pendingNotices++;
      } catch (err) {
        summary.errors.push(`PendingReminderError(${review.id}): ${(err instanceof Error ? err.message : "Please try again.")}`);
      }
    }

    // 2. Remind ACCEPTED reviews where due date is within 3 days or already overdue
    const targetDueRange = addDays(now, 3);
    const overdueReviews = await db.review.findMany({
      where: {
        invitationStatus: "ACCEPTED",
        isComplete: false,
        dueDate: {
          lte: targetDueRange, // Due in next 3 days or overdue
        },
        OR: [
          { lastRemindedAt: null },
          { lastRemindedAt: { lte: subDays(now, 5) } }, // Don't remind more than once every 5 days
        ],
      },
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
        await sendEmail({
          to: review.reviewer.email,
          subject: `[SCDS Journal] ${title}`,
          html: emailHtml,
        });
        
        await db.review.update({
          where: { id: review.id },
          data: { lastRemindedAt: now },
        });

        summary.overdueNotices++;
      } catch (err) {
        summary.errors.push(`OverdueReminderError(${review.id}): ${(err instanceof Error ? err.message : "Please try again.")}`);
      }
    }

    return NextResponse.json({ success: true, summary });

  } catch (err) {
    return NextResponse.json({ success: false, error: (err instanceof Error ? err.message : "Please try again.") }, { status: 500 });
  }
}
