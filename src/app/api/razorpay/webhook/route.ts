import { markPaid } from "@/lib/server/orders";
import { verifyWebhookSignature } from "@/lib/server/razorpay";

// Razorpay dashboard → Webhooks → URL: https://<your-domain>/api/razorpay/webhook
// Events: payment.captured, order.paid. Secret: RAZORPAY_WEBHOOK_SECRET.
// This is the source of truth: it marks orders paid even if the customer
// closes the tab before the checkout handler runs.

type WebhookBody = {
  event: string;
  payload?: {
    payment?: { entity?: { id?: string; order_id?: string } };
  };
};

export async function POST(req: Request) {
  const raw = await req.text();
  const signature = req.headers.get("x-razorpay-signature") ?? "";
  if (!signature || !verifyWebhookSignature(raw, signature)) {
    return new Response("Invalid signature", { status: 400 });
  }

  const body = JSON.parse(raw) as WebhookBody;
  if (body.event === "payment.captured" || body.event === "order.paid") {
    const payment = body.payload?.payment?.entity;
    if (payment?.order_id && payment.id) {
      await markPaid(payment.order_id, payment.id);
    }
  }
  return Response.json({ ok: true });
}
