import Stripe from 'stripe';
import { eq } from 'drizzle-orm';
import { config } from "@/lib/config";
import { db } from "@/lib/db";
import { users, subscriptions } from "@/lib/db/schema";

let stripe: Stripe | null = null;

function getStripe(): Stripe {
  if (!stripe) {
    if (!config.stripeSecretKey) {
      throw new Error('Stripe not configured');
    }
    stripe = new Stripe(config.stripeSecretKey);
  }
  return stripe;
}

export async function createCheckoutSession(userId: string, tier: 'basic' | 'pro' = 'basic') {
  const [user] = await db.select().from(users).where(eq(users.id, userId)).limit(1);
  if (!user) throw new Error('User not found');

  let customerId = user.stripeCustomerId;
  if (!customerId) {
    const customer = await getStripe().customers.create({ email: user.email, name: user.name });
    customerId = customer.id;
    await db.update(users).set({ stripeCustomerId: customerId }).where(eq(users.id, userId));
  }

  const priceId = tier === 'pro' ? config.stripePricePro : config.stripePriceBasic;
  if (!priceId) {
    throw new Error('Stripe price not configured');
  }

  const session = await getStripe().checkout.sessions.create({
    customer: customerId,
    mode: 'subscription',
    line_items: [{ price: priceId, quantity: 1 }],
    success_url: `${process.env.APP_URL ?? 'http://localhost:4000'}/subscription/success`,
    cancel_url: `${process.env.APP_URL ?? 'http://localhost:4000'}/subscription/cancel`,
    metadata: { userId, tier },
  });

  return { url: session.url, sessionId: session.id };
}

export async function handleStripeWebhook(rawBody: Buffer, signature: string) {
  const event = getStripe().webhooks.constructEvent(rawBody, signature, config.stripeWebhookSecret);

  if (event.type === 'checkout.session.completed') {
    const session = event.data.object as Stripe.Checkout.Session;
    const userId = session.metadata?.userId;
    const tier = session.metadata?.tier ?? 'basic';
    if (userId) {
      await db.insert(subscriptions).values({
        userId,
        stripeSubscriptionId: session.subscription as string,
        tier,
        status: 'active',
      });
    }
  }

  if (event.type === 'customer.subscription.updated' || event.type === 'customer.subscription.deleted') {
    const sub = event.data.object as Stripe.Subscription;
    await db
      .update(subscriptions)
      .set({
        status: sub.status,
        currentPeriodEnd: new Date(sub.current_period_end * 1000),
      })
      .where(eq(subscriptions.stripeSubscriptionId, sub.id));
  }

  return { received: true };
}

export async function getUserSubscription(userId: string) {
  const [sub] = await db.select().from(subscriptions).where(eq(subscriptions.userId, userId)).limit(1);
  return sub ?? null;
}
