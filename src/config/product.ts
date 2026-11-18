/**
 * THE single source of product identity, plans, limits, flags and copy constants.
 * KIT_COPY.md step 2: a new product edits this file (and the tokens in globals.css) and nothing else in src/lib.
 */

export type PlanId = "free" | "starter" | "pro" | "agency";
export type Interval = "month" | "year";
export type MeterId = "submissions" | "seats" | "recipients" | "integrations" | "storage_mb";

export interface PlanPrice {
  interval: Interval;
  /** USD cents. Real prices only (playbook §2). */
  usd: number;
  /** Stripe lookup key, always `${product.slug}_${plan}_${interval}` (app isolation, C-28). */
  lookupKey: string;
}

export interface Plan {
  id: PlanId;
  name: string;
  tagline: string;
  /** Empty for the free plan. */
  prices: PlanPrice[];
  limits: Record<MeterId, number>;
  /** Short plain-text differences shown in the pricing table. */
  highlights: string[];
  cta: string;
  featured?: boolean;
  /** Days of trial. 0 = no trial (Postslot: the Free plan is the trial). */
  trialDays: number;
  /** Days submissions are kept before the retention purge deletes them (docs/ARCHITECTURE.md section 2). */
  retentionDays: number;
}

const slug = "postslot";
const price = (plan: PlanId, interval: Interval, usd: number): PlanPrice => ({
  interval,
  usd,
  lookupKey: `${slug}_${plan}_${interval === "month" ? "monthly" : "annual"}`,
});

export const product = {
  slug,
  name: "Postslot",
  fullName: "Postslot by BufferSol",
  company: "BufferSol Technologies",
  companyUrl: "https://buffersoltech.com",
  host: "postslot.buffersoltech.com",
  url: process.env.NEXT_PUBLIC_APP_URL ?? "https://postslot.buffersoltech.com",
  supportEmail: "postslot@buffersoltech.com",
  legalEmail: "contact@buffersoltech.com",
  mailFrom: "Postslot by BufferSol <no-reply@postslot.buffersoltech.com>",
  description:
    "A form endpoint for static, Jamstack and AI-built sites. Every submission gets a delivery receipt, spam never counts toward your quota and over-limit submissions are held, never dropped.",
  tagline: "Form submissions that arrive, with a receipt to prove it",
  /** Legal entity details used by the legal templates. */
  legal: {
    entity: "BufferSol Technologies LLC",
    jurisdiction: "the State of New York, United States",
    address: "447 W Broadway, 2nd Floor Suite #1964, New York, NY 10013, United States",
    effectiveDate: "2026-11-05",
  },
  subProcessors: [
    { name: "Vercel Inc.", purpose: "Hosting and edge network", location: "United States" },
    { name: "MongoDB Inc. (Atlas)", purpose: "Database hosting", location: "United States (AWS us-east-1)" },
    { name: "Stripe Inc.", purpose: "Payments and invoicing", location: "United States" },
    { name: "Resend", purpose: "Sending notification and receipt emails", location: "United States" },
  ],
  /** The metered unit and what happens at the cap (docs/brief.md Pricing). */
  meter: {
    unit: "submissions per month",
    countsSpam: false,
    countsTests: false,
    /** Soft cap: legitimate submissions over the limit are held, not rejected. */
    overLimit: "held" as "held" | "rejected",
    warnAtPercent: [80, 100],
  },
  /**
   * Custom sending domain (Pro and Agency). The records a customer adds point at these names. The feature depends on the
   * SMTP path (docs/OWN_MTA.md): until that is live, the page shows the records and checks them, and nothing sends from the domain.
   */
  sending: {
    spfInclude: "_spf.postslot.buffersoltech.com",
    dkimSelector: "postslot1",
    dkimTarget: "postslot1.dkim.postslot.buffersoltech.com",
    dmarcReportAddress: "dmarc@buffersoltech.com",
    minPlan: "pro" as PlanId,
  },
  /**
   * Planned features from docs/brief.md (P1/P2) that are NOT built yet. Shown as "planned", never as a plan feature, until the
   * code exists (pre-launch review, docs/REVIEW.md).
   */
  planned: ["custom sending domain (DNS setup and checks already work)", "autoresponder", "file uploads", "white label emails", "Slack, Sheets and Notion integrations"],
  /** Monthly add-ons in cents (docs/brief.md). Not on sale yet: no Stripe prices exist, so the pricing page labels them planned. */
  addOnsOnSale: false,
  addOns: [
    { id: "seat", name: "Extra seat", usdPerMonth: 249 },
    { id: "storage", name: "10 GB more file storage", usdPerMonth: 149 },
    { id: "white_label", name: "White label emails on Pro", usdPerMonth: 449 },
    { id: "recipients", name: "25 more recipient emails", usdPerMonth: 249 },
  ],
  currency: "usd" as const,
  /** Default billing interval shown first in the pricing toggle. */
  defaultInterval: "year" as Interval,
  plans: [
    {
      id: "free",
      name: "Free",
      tagline: "For one site and a first form",
      prices: [],
      limits: { submissions: 250, seats: 1, recipients: 1, integrations: 0, storage_mb: 0 },
      highlights: ["250 submissions a month, spam never counts", "Unlimited forms and domains", "1 verified recipient", "90 day history, CSV export", "Delivery receipts for every email"],
      cta: "Start free",
      trialDays: 0,
      retentionDays: 90,
    },
    {
      id: "starter",
      name: "Starter",
      tagline: "For freelancers with a few client sites",
      prices: [price("starter", "year", 2400)],
      limits: { submissions: 5000, seats: 1, recipients: 3, integrations: 1, storage_mb: 0 },
      highlights: ["5,000 submissions a month", "3 recipients", "1 signed webhook endpoint", "6 month history", "Yearly billing only"],
      cta: "Choose Starter",
      trialDays: 0,
      retentionDays: 180,
    },
    {
      id: "pro",
      name: "Pro",
      tagline: "For developers who need proof of delivery",
      prices: [price("pro", "month", 749), price("pro", "year", 7400)],
      limits: { submissions: 10000, seats: 3, recipients: 5, integrations: 5, storage_mb: 5120 },
      highlights: ["10,000 submissions a month", "5 recipients, 3 seats", "5 signed webhook endpoints", "90 day delivery log", "1 year history"],
      cta: "Choose Pro",
      featured: true,
      trialDays: 0,
      retentionDays: 365,
    },
    {
      id: "agency",
      name: "Agency",
      tagline: "For studios running many client sites",
      prices: [price("agency", "month", 1949), price("agency", "year", 19900)],
      limits: { submissions: 20000, seats: 10, recipients: 10, integrations: 10, storage_mb: 10240 },
      highlights: ["20,000 submissions a month", "10 recipients, 10 seats", "10 signed webhook endpoints", "1 year history", "Priority support within 24 hours"],
      cta: "Choose Agency",
      trialDays: 0,
      retentionDays: 365,
    },
  ] satisfies Plan[],
  /** Grace period after a failed payment (past_due keeps the plan, C-20) before limits fall to Free. */
  graceDays: 7,
  /** Remote flag defaults (overridden by APP_FLAGS env JSON and the Mongo `config` collection). */
  flags: {
    payments_enabled: "on",
    signups_enabled: "on",
    maintenance: "off",
    /** Owner flips this to "on" only when the own mail server passes the deliverability checks (docs/OWN_MTA.md). Site copy must not claim own mail servers while it is off. */
    own_mta_live: "off",
  } as Record<string, string>,
  nav: [
    { href: "/pricing", label: "Pricing" },
    { href: "/docs", label: "Docs" },
    { href: "/compare/web3forms", label: "Compare" },
  ],
} as const;

/**
 * Scheduler cadence: the ONE constant behind every public claim about retries and checks. Production is Vercel Hobby
 * (daily cron, 60 s functions, no worker), so it is "daily". Flip to "frequent" once the Cloudflare cron worker runs
 * every minute. Copy below is what pages show; tests/unit/cadence.test.ts keeps pages and this constant in agreement.
 */
export const SCHEDULER_CADENCE: "daily" | "frequent" = "daily";
export const cadenceCopy = {
  daily: {
    mailRetries:
      "The first attempt happens as soon as your visitor posts. If handing a message to the mail system fails, we retry it in our daily delivery run, for up to 6 attempts in total. After that the receipt records that we gave up and the submission shows Returned. Redeliver starts it again.",
    webhookRetries:
      "The first attempt happens as soon as the submission arrives. A failed delivery is retried in our daily run, for up to 8 attempts in total. After the last attempt the delivery is marked failed, and you can replay it from the dashboard.",
    statusLine: "Checked by our own probe: the database and the public endpoints once a day, with an end to end check of the whole path.",
    statusMeta: "Uptime of the form endpoint, checked once a day by a probe of the database and the public endpoints.",
    faqRetry: "delivery is retried in our daily run until it finishes",
  },
  frequent: {
    mailRetries:
      "If handing a message to the mail system fails, we retry after 1 minute, 5 minutes, 30 minutes, 2 hours and 6 hours. After that the receipt records that we gave up and the submission shows Returned. Redeliver starts it again.",
    webhookRetries:
      "Failed deliveries are retried with backoff at 30 seconds, 2 minutes, 10 minutes, 30 minutes, 1 hour, 3 hours, 6 hours and 12 hours. That is up to 8 attempts. After the last attempt the delivery is marked failed, and you can replay it from the dashboard.",
    statusLine: "Checked by our own probe: the database and the public endpoints every few minutes, plus a daily end to end check.",
    statusMeta: "Uptime of the form endpoint, checked every few minutes by a probe of the database and the public endpoints.",
    faqRetry: "delivery is retried within minutes until it finishes",
  },
} as const;
export const cadence = cadenceCopy[SCHEDULER_CADENCE];

export type Product = typeof product;
export const plans: readonly Plan[] = product.plans;
/** Outbound webhooks are a Starter-and-above feature (docs/brief.md pricing table): plans with at least one integration slot. */
export const planHasWebhooks = (p: Plan): boolean => p.limits.integrations > 0;
export const planById = (id: string): Plan | undefined => plans.find((p) => p.id === id);
export const freePlan = plans.find((p) => p.prices.length === 0) ?? plans[0]!;
export const allLookupKeys = (): string[] => plans.flatMap((p) => p.prices.map((x) => x.lookupKey));
export const planForLookupKey = (key: string | null | undefined): { plan: Plan; price: PlanPrice } | null => {
  if (!key) return null;
  for (const plan of plans) for (const p of plan.prices) if (p.lookupKey === key) return { plan, price: p };
  return null;
};
