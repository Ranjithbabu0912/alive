import { createHash } from "node:crypto";
import { NextResponse } from "next/server";
import { verifyWebhookSignature } from "@/lib/razorpay-server";
import { createServiceClient } from "@/utils/supabase/service";

type RazorpayWebhookPayload = {
  id?: string;
  event?: string;
  payload?: {
    payment?: {
      entity?: {
        id?: string;
        order_id?: string | null;
        amount?: number;
        currency?: string;
      };
    };
    order?: {
      entity?: {
        id?: string;
        amount?: number;
        currency?: string;
      };
    };
    refund?: {
      entity?: {
        id?: string;
        payment_id?: string;
        status?: string;
      };
    };
  };
};

export async function POST(request: Request) {
  const rawBody = await request.text();
  const signature = request.headers.get("x-razorpay-signature") ?? "";

  let isSignatureValid = false;
  try {
    isSignatureValid = verifyWebhookSignature(rawBody, signature);
  } catch (err) {
    console.error("Webhook signature configuration error:", err);
    return NextResponse.json(
      { error: "Webhook verification unavailable." },
      { status: 500 },
    );
  }

  if (!isSignatureValid) {
    return NextResponse.json(
      { error: "Invalid webhook signature." },
      { status: 400 },
    );
  }

  let body: RazorpayWebhookPayload;
  try {
    body = JSON.parse(rawBody) as RazorpayWebhookPayload;
  } catch {
    return NextResponse.json(
      { error: "Invalid JSON payload." },
      { status: 400 },
    );
  }

  const eventType = typeof body.event === "string" ? body.event : "unknown";
  const headerEventId = request.headers.get("x-razorpay-event-id")?.trim();
  const eventId =
    headerEventId ||
    (typeof body.id === "string" && body.id.trim()) ||
    createHash("sha256").update(rawBody).digest("hex");

  const service = createServiceClient();

  const { error: dedupeError } = await service.from("webhook_events").insert({
    event_id: eventId,
    provider: "razorpay",
    event_type: eventType,
  });

  if (dedupeError) {
    if (dedupeError.code === "23505") {
      return NextResponse.json({ ok: true, duplicate: true });
    }
    console.error("Webhook event insert error:", dedupeError);
    return NextResponse.json(
      { error: "Could not record webhook event." },
      { status: 500 },
    );
  }

  try {
    const paymentEntity = body.payload?.payment?.entity;
    const orderEntity = body.payload?.order?.entity;
    const refundEntity = body.payload?.refund?.entity;

    if (eventType === "payment.captured" || eventType === "order.paid") {
      const orderId = paymentEntity?.order_id ?? orderEntity?.id ?? null;
      const paymentId = paymentEntity?.id ?? null;

      if (!orderId || !paymentId) {
        return NextResponse.json({ ok: true });
      }

      const { data: purchase, error: lookupError } = await service
        .from("purchases")
        .select("provider_order_id, amount_paise, currency")
        .eq("provider_order_id", orderId)
        .maybeSingle();

      if (lookupError) {
        console.error("Webhook purchase lookup error:", lookupError);
        return NextResponse.json({ ok: true });
      }

      if (!purchase) {
        return NextResponse.json({ ok: true });
      }

      const paidAmount = Number(paymentEntity?.amount ?? orderEntity?.amount);
      const paidCurrency = String(
        paymentEntity?.currency ?? orderEntity?.currency ?? "",
      ).toUpperCase();
      const expectedCurrency = String(purchase.currency ?? "INR").toUpperCase();

      if (
        paidAmount !== purchase.amount_paise ||
        paidCurrency !== expectedCurrency
      ) {
        console.error("Webhook amount/currency mismatch:", {
          orderId,
          paidAmount,
          expectedAmount: purchase.amount_paise,
          paidCurrency,
          expectedCurrency,
        });
        return NextResponse.json({ ok: true });
      }

      const { error: applyError } = await service.rpc("apply_purchase", {
        p_order_id: orderId,
        p_payment_id: paymentId,
      });

      if (applyError) {
        console.error("Webhook apply_purchase failed:", applyError);
      }
      return NextResponse.json({ ok: true });
    }

    if (eventType === "payment.failed") {
      const orderId = paymentEntity?.order_id ?? null;
      if (!orderId) {
        return NextResponse.json({ ok: true });
      }

      const { error: failError } = await service
        .from("purchases")
        .update({ status: "failed" })
        .eq("provider_order_id", orderId)
        .eq("status", "created");

      if (failError) {
        console.error("Webhook mark failed error:", failError);
      }
      return NextResponse.json({ ok: true });
    }

    if (eventType === "refund.processed" || eventType === "refund.created") {
      let orderId = paymentEntity?.order_id ?? null;

      if (!orderId && refundEntity?.payment_id) {
        const { data: byPayment } = await service
          .from("purchases")
          .select("provider_order_id")
          .eq("provider_payment_id", refundEntity.payment_id)
          .maybeSingle();
        orderId = byPayment?.provider_order_id ?? null;
      }

      if (!orderId) {
        return NextResponse.json({ ok: true });
      }

      const { error: reverseError } = await service.rpc("reverse_purchase", {
        p_order_id: orderId,
      });

      if (reverseError) {
        console.error("Webhook reverse_purchase failed:", reverseError);
      }
      return NextResponse.json({ ok: true });
    }
  } catch (err) {
    console.error("Webhook processing error:", err);
  }

  return NextResponse.json({ ok: true });
}
