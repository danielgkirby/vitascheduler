import Stripe from "npm:stripe@17";
import { createClient } from "npm:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Client-Info, Apikey",
};

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

function appOrigin(req: Request): string | null {
  const origin = req.headers.get("origin");
  if (!origin) return null;
  try {
    const url = new URL(origin);
    return url.protocol === "https:" || url.hostname === "localhost" ? url.origin : null;
  } catch {
    return null;
  }
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { status: 200, headers: corsHeaders });

  try {
    const stripeKey = Deno.env.get("STRIPE_SECRET_KEY");
    const supabaseUrl = Deno.env.get("SUPABASE_URL");
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    if (!stripeKey || !supabaseUrl || !serviceKey) return json({ error: "Payments are not set up yet." }, 500);

    const token = req.headers.get("Authorization")?.replace(/^Bearer\s+/i, "") ?? "";
    const admin = createClient(supabaseUrl, serviceKey, { auth: { persistSession: false } });
    const { data: userData, error: userError } = await admin.auth.getUser(token);
    if (userError || !userData.user) return json({ error: "Please sign in to continue." }, 401);
    const user = userData.user;

    const body = await req.json().catch(() => null);
    const planId = typeof body?.planId === "string" ? body.planId : "";
    if (!planId) return json({ error: "Choose a plan to continue." }, 400);

    const { data: plan, error: planError } = await admin
      .from("billing_plans")
      .select("id, name, description, amount_cents, currency, interval")
      .eq("id", planId)
      .eq("active", true)
      .maybeSingle();
    if (planError) throw planError;
    if (!plan) return json({ error: "That plan is no longer available." }, 404);

    const origin = appOrigin(req);
    if (!origin) return json({ error: "Could not determine where to return after payment." }, 400);

    const mode = plan.interval ? "subscription" : "payment";
    const stripe = new Stripe(stripeKey, { httpClient: Stripe.createFetchHttpClient() });

    const session = await stripe.checkout.sessions.create({
      mode,
      line_items: [
        {
          quantity: 1,
          price_data: {
            currency: plan.currency,
            unit_amount: plan.amount_cents,
            product_data: { name: plan.name, description: plan.description || undefined },
            ...(plan.interval ? { recurring: { interval: plan.interval } } : {}),
          },
        },
      ],
      customer_email: user.email ?? undefined,
      client_reference_id: user.id,
      metadata: { user_id: user.id, plan_id: plan.id },
      success_url: `${origin}/?checkout=success&tab=plans`,
      cancel_url: `${origin}/?checkout=canceled&tab=plans`,
    });

    const { error: insertError } = await admin.from("purchases").insert({
      user_id: user.id,
      plan_id: plan.id,
      mode,
      status: "pending",
      stripe_checkout_session_id: session.id,
    });
    if (insertError) throw insertError;

    if (!session.url) return json({ error: "Could not start checkout. Please try again." }, 502);
    return json({ url: session.url });
  } catch (err) {
    console.error("create-checkout failed:", err);
    return json({ error: "Could not start checkout. Please try again." }, 500);
  }
});
