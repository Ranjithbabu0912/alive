import { randomBytes } from "node:crypto";
import { NextResponse } from "next/server";
import { requireApiUser } from "@/lib/experience-server";
import { computePackQuote, QuoteValidationError } from "@/lib/plan-server";
import {
  createRazorpayClient,
  getRazorpayCredentials,
} from "@/lib/razorpay-server";
import { createServiceClient } from "@/utils/supabase/service";

export async function POST(request: Request) {
  const auth = await requireApiUser();
  if (!auth.ok) {
    return auth.response;
  }

  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json(
      { error: "Invalid request body." },
      { status: 400 },
    );
  }

  const packId = typeof body.packId === "string" ? body.packId.trim() : "";
  if (!packId) {
    return NextResponse.json(
      { error: "Please choose a valid pack." },
      { status: 400 },
    );
  }

  try {
    const quote = await computePackQuote(packId, auth.user.id, auth.supabase);
    const { keyId } = getRazorpayCredentials();
    const razorpay = createRazorpayClient();

    const receipt = `alive_${Date.now()}_${randomBytes(4).toString("hex")}`;
    const order = await razorpay.orders.create({
      amount: quote.amountPaise,
      currency: quote.currency,
      receipt,
      notes: {
        user_id: auth.user.id,
        pack_id: quote.packId,
      },
    });

    const service = createServiceClient();
    const { error: insertError } = await service.from("purchases").insert({
      user_id: auth.user.id,
      user_email: auth.user.email ?? "",
      provider: "razorpay",
      provider_order_id: order.id,
      pack_id: quote.packId,
      slots_added: quote.slotsAdded,
      amount_paise: quote.amountPaise,
      currency: quote.currency,
      status: "created",
    });

    if (insertError) {
      console.error("POST /api/billing/checkout insert failed:", insertError);
      return NextResponse.json(
        { error: "Could not start checkout. Please try again." },
        { status: 500 },
      );
    }

    return NextResponse.json(
      {
        orderId: order.id,
        amountPaise: quote.amountPaise,
        keyId,
      },
      { status: 201 },
    );
  } catch (err) {
    if (err instanceof QuoteValidationError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    console.error("POST /api/billing/checkout failed:", err);
    return NextResponse.json(
      { error: "Could not start checkout. Please try again." },
      { status: 500 },
    );
  }
}
