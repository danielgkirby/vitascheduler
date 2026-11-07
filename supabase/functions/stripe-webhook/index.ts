import Stripe from "npm:stripe@17";
import { createClient } from "npm:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Client-Info, Apikey",
};

type PurchaseStatus = "pending" | "active" | "past_due" | "canceled" | "incomplete";

function respond(status: number, body: Record<string, unknown>): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

function mapSubscriptionStatus(status: Stripe.Subscription.Status): PurchaseStatus {
  switch (status) {
    case "active":
    case "trialing":
      return "active";
    case "past_due":
      return "past_due";
    case "canceled":
    case "unpaid":
      return "canceled";
    default:
      return "incomplete";
  }
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { status: 200, headers: corsHeaders });

  try {
    const stripeKey = Deno.env.get("STRIPE_SECRET_KEY");
    const webhookSecret = Deno.env.get("STRIPE_WEBHOOK_SECRET");
    const supabaseUrl = Deno.env.get("SUPABASE_URL");
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    if (!stripeKey || !webhookSecret || !supabaseUrl || !serviceKey) {
      return respond(500, { error: "Webhook is not configured." });
    }

    const signature = req.headers.get("stripe-signature");
    if (!signature) return respond(400, { error: "Missing signature." });

    const stripe = new Stripe(stripeKey, { httpClient: Stripe.createFetchHttpClient() });
    const payload = await req.text();

    let event: Stripe.Event;
    try {
      event = await stripe.webhooks.constructEventAsync(
        payload,
        signature,
        webhookSecret,
        undefined,
        Stripe.createSubtleCryptoProvider(),
      );
    } catch {
      return respond(400, { error: "Invalid signature." });
    }

    const admin = createClient(supabaseUrl, serviceKey, { auth: { persistSession: false } });

    if (event.type === "checkout.session.completed") {
      const session = event.data.object as Stripe.Checkout.Session;
      const isPaid = session.mode === "subscription" || session.payment_status === "paid";
      if (isPaid) {
        const { error } = await admin
          .from("purchases")
          .update({
            status: "active",
            stripe_customer_id: typeof session.customer === "string" ? session.customer : null,
            stripe_subscription_id: typeof session.subscription === "string" ? session.subscription : null,
            updated_at: new Date().toISOString(),
          })
          .eq("stripe_checkout_session_id", session.id);
        if (error) throw error;
      }
    }

    if (
      event.type === "customer.subscription.created" ||
      event.type === "customer.subscription.updated" ||
      event.type === "customer.subscription.deleted"
    ) {
      const subscription = event.data.object as Stripe.Subscription;
      const periodEnd = subscription.items.data[0]?.current_period_end;
      const { error } = await admin
        .from("purchases")
        .update({
          status: event.type === "customer.subscription.deleted"
            ? "canceled"
            : mapSubscriptionStatus(subscription.status),
          current_period_end: periodEnd ? new Date(periodEnd * 1000).toISOString() : null,
          updated_at: new Date().toISOString(),
        })
        .eq("stripe_subscription_id", subscription.id);
      if (error) throw error;
    }

    return respond(200, { received: true });
  } catch (err) {
    console.error("stripe-webhook failed:", err);
    return respond(500, { error: "Webhook processing failed." });
  }
});
