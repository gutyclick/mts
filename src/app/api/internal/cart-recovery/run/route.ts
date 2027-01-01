import { NextRequest, NextResponse } from "next/server";
import { workerAuthorized } from "@/lib/payments/worker-auth";
import { paymentHeaders } from "@/lib/payments/checkout-server";
import { runCartRecoveryWorker } from "@/lib/cart-recovery/server";
export const runtime = "nodejs";
export const maxDuration = 60;
export async function POST(request: NextRequest) {
  if (!(await workerAuthorized(request)))
    return NextResponse.json(
      { error: "unauthorized" },
      { status: 401, headers: paymentHeaders },
    );
  try {
    return NextResponse.json(await runCartRecoveryWorker(), {
      headers: paymentHeaders,
    });
  } catch {
    return NextResponse.json(
      { error: "cart_recovery_unavailable" },
      { status: 503, headers: paymentHeaders },
    );
  }
}
