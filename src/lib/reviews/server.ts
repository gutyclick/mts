import "server-only";
import { z } from "zod";
import { esimAccess } from "../integrations/esimaccess-server";
import { checkoutDatabase } from "../payments/checkout-server";
import { processReview, trustpilotUrl } from "./model";

const profile = "https://www.trustpilot.com/evaluate/mytripsim.com";
const jobs = z.array(
  z.object({
    orderId: z.uuid(),
    email: z.email(),
    locale: z.enum(["es", "en"]),
    state: z.enum(["waiting", "due"]),
    lease: z.uuid(),
    esims: z.array(z.string()).max(10),
  }),
);
export async function runReviewWorker() {
  const reviewUrl = trustpilotUrl(process.env.TRUSTPILOT_REVIEW_URL || profile),
    apiKey = process.env.RESEND_API_KEY,
    secret = process.env.CHECKOUT_REQUEST_SECRET;
  if (process.env.REVIEW_EMAILS_ENABLED === "false") return { disabled: true };
  if (!reviewUrl || !apiKey?.startsWith("re_") || !secret)
    throw Error("Reviews not configured");
  const db = checkoutDatabase();
  const queued = await db.rpc("review_enqueue");
  if (queued.error) throw Error("Queue unavailable");
  const claimed = await db.rpc("review_claim", { p_limit: 5 });
  if (claimed.error) throw Error("Queue unavailable");
  const count = { queued: queued.data as number, sent: 0, review: 0 };
  // Concurrent steps stay well inside the 90-second lease; the provider receives at most five calls.
  const results = await Promise.all(
    jobs.parse(claimed.data).map(async (job) => {
      const result = await processReview(job, {
        apiKey,
        reviewUrl,
        secret,
        usedBytes: async (esims) =>
          (await esimAccess().usage(esims)).reduce(
            (total, item) => total + item.usedBytes,
            0,
          ),
        send: fetch,
      });
      const saved = await db.rpc("review_finish", {
        p_order: job.orderId,
        p_lease: job.lease,
        p_outcome: result.outcome,
        p_email_id: result.emailId ?? null,
      });
      if (!saved.error && result.outcome === "sent") count.sent++;
      if (!saved.error && result.outcome === "review") count.review++;
      return !saved.error;
    }),
  );
  if (results.includes(false)) throw Error("Queue update unavailable");
  return count;
}
