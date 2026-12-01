import { NextResponse } from "next/server";
import { requireApiUser } from "@/lib/experience-server";
import { verifyCheckoutSignature } from "@/lib/razorpay-server";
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

  const orderId = typeof body.orderId === "string" ? body.orderId.trim() : "";
  const paymentId =
    typeof body.paymentId === "string" ? body.paymentId.trim() : "";
  const signature =
    typeof body.signature === "string" ? body.signature.trim() : "";

  if (!orderId || !paymentId || !signature) {
    return NextResponse.json(
      { error: "Missing payment verification details." },
      { status: 400 },
    );
  }

  try {
    const service = createServiceClient();

    const { data: purchase, error: fetchError } = await service
      .from("purchases")
      .select("id, user_id, provider_order_id, status")
      .eq("provider_order_id", orderId)
      .eq("user_id", auth.user.id)
      .maybeSingle();

    if (fetchError) {
      console.error("POST /api/billing/verify lookup error:", fetchError);
      return NextResponse.json(
        { error: "Could not verify purchase. Please try again." },
        { status: 500 },
      );
    }

    if (!purchase) {
      return NextResponse.json(
        { error: "Purchase not found." },
        { status: 404 },
      );
    }

    if (!verifyCheckoutSignature(orderId, paymentId, signature)) {
      return NextResponse.json(
        { error: "Invalid payment signature." },
        { status: 400 },
      );
    }

    const { error: rpcError } = await service.rpc("apply_purchase", {
      p_order_id: orderId,
      p_payment_id: paymentId,
    });

    if (rpcError) {
      console.error("POST /api/billing/verify apply_purchase error:", rpcError);
      return NextResponse.json(
        { error: "Payment received, but applying capacity failed. Please wait a moment." },
        { status: 500 },
      );
    }

    return NextResponse.json({ verified: true });
  } catch (err) {
    console.error("POST /api/billing/verify failed:", err);
    return NextResponse.json(
      { error: "Could not verify payment. Please try again." },
      { status: 500 },
    );
  }
}
