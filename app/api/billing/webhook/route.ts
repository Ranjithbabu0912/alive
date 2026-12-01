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
        amount_refunded?: number;
        refund_status?: string | null;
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
        amount?: number;
        currency?: string;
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
      const refundPaymentId = refundEntity?.payment_id ?? paymentEntity?.id ?? null;

      type RefundPurchaseRow = {
        provider_order_id: string;
        provider_payment_id: string | null;
        amount_paise: number;
        currency: string | null;
        status: string;
      };

      let purchase: RefundPurchaseRow | null = null;
      let lookupError: { message?: string } | null = null;

      if (orderId) {
        const res = await service
          .from("purchases")
          .select(
            "provider_order_id, provider_payment_id, amount_paise, currency, status",
          )
          .eq("provider_order_id", orderId)
          .maybeSingle();
        purchase = res.data as RefundPurchaseRow | null;
        lookupError = res.error;
      } else if (refundPaymentId) {
        const res = await service
          .from("purchases")
          .select(
            "provider_order_id, provider_payment_id, amount_paise, currency, status",
          )
          .eq("provider_payment_id", refundPaymentId)
          .maybeSingle();
        purchase = res.data as RefundPurchaseRow | null;
        lookupError = res.error;
        orderId = purchase?.provider_order_id ?? null;
      } else {
        console.warn(
          "Webhook refund missing order_id and payment_id; ignoring:",
          {
            eventType,
            refundId: refundEntity?.id ?? null,
          },
        );
        return NextResponse.json({ ok: true });
      }

      if (lookupError) {
        console.error("Webhook refund purchase lookup error:", lookupError);
        return NextResponse.json({ ok: true });
      }

      if (!purchase || !orderId) {
        return NextResponse.json({ ok: true });
      }

      const paymentId =
        paymentEntity?.id ??
        refundEntity?.payment_id ??
        purchase.provider_payment_id ??
        null;

      const payloadPaymentAmount =
        typeof paymentEntity?.amount === "number" &&
        Number.isFinite(paymentEntity.amount)
          ? paymentEntity.amount
          : null;
      const payloadRefundedTotal =
        typeof paymentEntity?.amount_refunded === "number" &&
        Number.isFinite(paymentEntity.amount_refunded) &&
        paymentEntity.amount_refunded >= 0
          ? paymentEntity.amount_refunded
          : null;

      if (payloadPaymentAmount === null || payloadRefundedTotal === null) {
        console.warn(
          "Webhook refund payload missing payment amount or amount_refunded; ignoring:",
          {
            eventType,
            orderId,
            paymentId,
            refundId: refundEntity?.id ?? null,
          },
        );
        return NextResponse.json({ ok: true });
      }

      const storedAmountPaise = Number(purchase.amount_paise);
      const expectedCurrency = String(
        purchase.currency ?? "INR",
      ).toUpperCase();
      const payloadCurrency = String(
        paymentEntity?.currency ?? refundEntity?.currency ?? "",
      ).toUpperCase();

      if (
        (payloadCurrency && payloadCurrency !== expectedCurrency) ||
        payloadPaymentAmount !== storedAmountPaise
      ) {
        console.warn("Webhook refund amount/currency mismatch; ignoring:", {
          eventType,
          orderId,
          paymentId,
          payloadPaymentAmount,
          storedAmountPaise,
          payloadCurrency,
          expectedCurrency,
        });
        return NextResponse.json({ ok: true });
      }

      const refundStatus =
        typeof paymentEntity?.refund_status === "string"
          ? paymentEntity.refund_status.trim().toLowerCase()
          : null;

      const isFullRefund =
        payloadRefundedTotal >= storedAmountPaise &&
        (refundStatus === "full" || refundStatus === null);

      if (!isFullRefund) {
        console.warn(
          "Webhook partial refund received; no slots reversed:",
          {
            eventType,
            orderId,
            paymentId,
            refundId: refundEntity?.id ?? null,
            refundAmountPaise:
              typeof refundEntity?.amount === "number"
                ? refundEntity.amount
                : null,
            refundedAmountPaise: payloadRefundedTotal,
            totalAmountPaise: storedAmountPaise,
            refundStatus,
          },
        );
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
