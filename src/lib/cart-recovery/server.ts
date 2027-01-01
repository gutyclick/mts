import "server-only";
import { z } from "zod";
import { experiencePath } from "../experience-routes";
import { checkoutDatabase } from "../payments/checkout-server";
import { sendRecovery } from "./model";

const jobs = z.array(
  z.object({
    id: z.uuid(),
    email: z.email(),
    locale: z.enum(["es", "en"]),
    lease: z.uuid(),
  }),
);
export async function runCartRecoveryWorker() {
  const apiKey = process.env.RESEND_API_KEY,
    secret = process.env.CHECKOUT_REQUEST_SECRET;
  if (!apiKey?.startsWith("re_") || !secret)
    throw Error("Cart reminders not configured");
  const db = checkoutDatabase();
  const claimed = await db.rpc("cart_recovery_claim", { p_limit: 5 });
  if (claimed.error) throw Error("Queue unavailable");
  const count = { sent: 0, review: 0 };
  const saved = await Promise.all(
    jobs.parse(claimed.data).map(async (job) => {
      const result = await sendRecovery(job, {
        apiKey,
        secret,
        checkoutPath: experiencePath(job.locale, "checkout"),
        send: fetch,
      });
      const finished = await db.rpc("cart_recovery_finish", {
        p_id: job.id,
        p_lease: job.lease,
        p_outcome: result.outcome,
        p_email_id: result.emailId ?? null,
      });
      if (finished.error) return false;
      if (result.outcome !== "retry") count[result.outcome]++;
      return true;
    }),
  );
  if (saved.includes(false)) throw Error("Queue update unavailable");
  return count;
}
