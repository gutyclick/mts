import { NextRequest, NextResponse } from "next/server";
import {
  beginRetailYappy,
  RetailYappyError,
} from "@/lib/payments/yappy-retail";
import { paymentHeaders } from "@/lib/payments/checkout-server";
import { catalogPreviewEnabled } from "@/lib/catalog-preview";
import { queueOrderCountry } from "@/lib/analytics/country-server";
import { attachMetaCheckout } from "@/lib/analytics/meta-capi-server";
export const runtime = "nodejs";
export const maxDuration = 60;
export async function POST(request: NextRequest) {
  if (catalogPreviewEnabled(process.env))
    return NextResponse.json(
      { error: "catalog_preview_only" },
      { status: 409, headers: paymentHeaders },
    );
  try {
    const result = await beginRetailYappy(request);
    if ("orderId" in result) {
      queueOrderCountry(request, result.orderId);
      await attachMetaCheckout(request, result.orderId);
    }
    return NextResponse.json(result, {
      headers: paymentHeaders,
    });
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof RetailYappyError ? error.code : "yappy_unavailable",
      },
      {
        status: error instanceof RetailYappyError ? error.status : 503,
        headers: paymentHeaders,
      },
    );
  }
}
