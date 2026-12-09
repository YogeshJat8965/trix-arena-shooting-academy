import { SITE } from "./site";

/**
 * Terms, Privacy and Cancellation & Refunds. Written for Razorpay's website check
 * (About/Contact, Terms, Privacy, Refunds, visible prices, no sale of goods to ship) and
 * for real visitors: plain words, short version first.
 * Drafts, not legal advice: the client should have them read before go-live. Facts still
 * to confirm are in CONFIRM (content/site.ts).
 *
 * Text supports [inline links](/href). A block is a paragraph or a list.
 */

export type PolicyBlock = string | { list: string[] };
export type PolicySection = { id: string; heading: string; body: PolicyBlock[] };
export type Policy = {
  slug: "terms" | "privacy" | "refunds";
  href: string;
  title: string;
  /** For the page's <title> and description. */
  metaTitle: string;
  description: string;
  intro: string;
  /** "The short version": what most people need, before the details. */
  summary: string[];
  updated: string; // ISO date
  sections: PolicySection[];
};

const UPDATED = "2026-11-27";
const CONTACT = `call ${SITE.phone.primary}, WhatsApp us, or email ${SITE.email}`;

export const TERMS: Policy = {
  slug: "terms",
  href: "/terms",
  title: "Terms of use",
  metaTitle: "Terms of use",
  description: "The terms for booking and shooting at Trix Arena Shooting Academy, Dhanori, Pune.",
  intro:
    "What you agree to when you book a lane with us. Short, because the range rules matter more than the fine print.",
  summary: [
    "A booking is one lane per shooter, at the time you picked, for the package you chose.",
    "You pay online, in full or an advance (₹500 per person for a Group); the booking is confirmed when the payment goes through.",
    "Shooters are 12+, under-18s with a parent or guardian, and everyone follows the range officer.",
    "Reschedule free up to 24 hours before. No online cancellations.",
  ],
  updated: UPDATED,
  sections: [
    {
      id: "who-we-are",
      heading: "Who we are",
      body: [
        `This website is run by ${SITE.name} ("Trix Arena", "we", "us"), [${SITE.address}](${SITE.mapsUrl}). We run supervised recreational shooting sessions with airguns and CO₂ guns at our range.`,
        "We don't sell guns, pellets or any other goods, and nothing is shipped. Everything you buy on this site is a session delivered in person, at the range, at the time you book.",
      ],
    },
    {
      id: "bookings",
      heading: "Bookings",
      body: [
        "A booking is for one lane per shooter (so two for a Couple Date, Bro Code or Sis Code, and one per person for a Group), at the time you choose, for the package you choose, with that package's number of shooters, guns and pellets as shown on the site. A Group bigger than our lanes shoots in batches, back to back, as shown when you book.",
        "While you pay, we hold the lane for you for 10 minutes. If the payment doesn't finish in that time, the lane goes back on sale. Your booking is confirmed only when the payment succeeds: you'll see your Range Pass and get a confirmation email with your booking code.",
        "A session takes about an hour, safety briefing included. Please arrive 10 minutes before your slot. Arriving late shortens your session; it doesn't move it.",
      ],
    },
    {
      id: "prices-payment",
      heading: "Prices and payment",
      body: [
        "Prices are in Indian rupees and are the full amount you pay: no extra charges at the range for anything included in your package.",
        "You pay the whole amount when you book, through Razorpay (UPI, cards, netbanking and wallets). Razorpay handles your payment details; we never see or store your card, UPI or bank details.",
        "We may change prices for future bookings. A confirmed booking keeps the price you paid.",
      ],
    },
    {
      id: "eligibility-rules",
      heading: "Eligibility and range rules",
      body: [
        {
          list: [
            "Shooters must be 12 or older. Anyone under 18 must come with a parent or guardian.",
            "When you book, you confirm that everyone in your booking will follow the [range rules](/#safety) and the range officer's instructions. The range officer's word is final.",
            "We may refuse entry, or stop a session without a refund, if anyone is under the influence of alcohol or drugs, handles a gun unsafely, or ignores instructions.",
            "Guns and pellets stay at the range. You're welcome to keep your paper target.",
          ],
        },
      ],
    },
    {
      id: "changes-refunds",
      heading: "Rescheduling, cancellation and refunds",
      body: [
        "You can reschedule free of charge up to 24 hours before your slot. Bookings can't be cancelled online, and an advance (if you paid one instead of the full price) is non-refundable. The full rules, including what happens if we have to cancel, are in our [Cancellation & refund policy](/refund-policy).",
      ],
    },
    {
      id: "safety-responsibility",
      heading: "Safety and responsibility",
      body: [
        "Shooting carries some risk. We keep it low with a safety briefing, safety glasses, maintained equipment, and a range officer on every lane.",
        "You take part at your own risk and are responsible for following instructions. Nothing in these terms limits our responsibility for injury or loss caused by our own negligence, or anything else the law doesn't allow us to exclude.",
        "Please look after your belongings; we can't be responsible for valuables left unattended.",
      ],
    },
    {
      id: "website",
      heading: "Using this website",
      body: [
        "The text, photos, designs and logos on this site belong to Trix Arena or are used with permission. Please don't copy them for commercial use.",
        "Don't misuse the booking system, for example by holding lanes you don't intend to pay for or using automated tools. We may cancel bookings made that way.",
      ],
    },
    {
      id: "changes",
      heading: "Changes to these terms",
      body: [
        "We may update these terms from time to time. The version on this page when you book is the one that applies to your booking.",
      ],
    },
    {
      id: "law",
      heading: "Law and disputes",
      body: [
        `These terms are governed by the laws of India, and the courts in Pune, Maharashtra have jurisdiction. If something goes wrong, please talk to us first: ${CONTACT}. Most things are sorted out in one call.`,
      ],
    },
  ],
};

export const PRIVACY: Policy = {
  slug: "privacy",
  href: "/privacy",
  title: "Privacy policy",
  metaTitle: "Privacy policy",
  description: "What personal data Trix Arena collects when you book, why, who it's shared with, and your rights.",
  intro: "We collect only what we need to run your booking, and we don't sell it to anyone.",
  summary: [
    "When you book we keep your name, mobile number, email and booking details.",
    "Payments go through Razorpay; we never see your card, UPI or bank details.",
    "No advertising trackers, no marketing messages unless you ask for them.",
    `Ask us to see, correct or delete your data any time: ${SITE.email}.`,
  ],
  updated: UPDATED,
  sections: [
    {
      id: "overview",
      heading: "Who is responsible",
      body: [
        `${SITE.name}, [${SITE.address}](${SITE.mapsUrl}), is responsible for the personal data described here. We handle it in line with Indian law, including the Digital Personal Data Protection Act, 2023.`,
      ],
    },
    {
      id: "what-we-collect",
      heading: "What we collect",
      body: [
        {
          list: [
            "When you book: your name, mobile number and email address, the optional player names you type in, and the booking itself (package, date, time, amount and booking code).",
            "From Razorpay: whether your payment succeeded, and its payment ID. Your card, UPI and bank details stay with Razorpay.",
            "When you contact us: whatever you send us by phone, WhatsApp or email.",
            "To stop lanes being blocked by bots, the booking system keeps a scrambled (hashed) form of the internet address a booking came from. It can't be turned back into your address.",
          ],
        },
        "The site remembers a couple of preferences in your own browser, such as whether the sound is on and whether you've seen the intro. We don't use advertising or analytics cookies.",
      ],
    },
    {
      id: "why",
      heading: "Why we use it",
      body: [
        {
          list: [
            "To confirm your booking and send you the confirmation and calendar file.",
            "To contact you about your slot: a reschedule, a change in hours, or a problem with the booking.",
            "To process refunds when they're due.",
            "To keep the records that tax and accounting laws require.",
          ],
        },
        "We'll only send you offers or news if you've asked us to.",
      ],
    },
    {
      id: "sharing",
      heading: "Who we share it with",
      body: [
        "Only the services that run the booking for us, and only what each one needs:",
        {
          list: [
            "Razorpay, for payments and refunds.",
            "Google, which hosts the calendar our staff use to see the day's bookings.",
            "Our email service, to send your confirmation.",
            "Our website hosting and database providers, where the booking system runs.",
          ],
        },
        "They may only use your data to provide their service to us. We don't sell or rent personal data. We'll share it with authorities only when the law requires it.",
      ],
    },
    {
      id: "retention",
      heading: "How long we keep it",
      body: [
        "We keep booking and payment records for as long as tax and accounting laws require us to, and then delete them. Messages you send us are deleted once they're no longer needed for your booking.",
      ],
    },
    {
      id: "your-rights",
      heading: "Your rights",
      body: [
        `You can ask us what data we hold about you, ask us to correct it, or ask us to delete it (except records we're legally required to keep). You can also withdraw any consent you've given. To do any of this, ${CONTACT}. We'll reply within 7 working days.`,
        "If you're not happy with our answer, you can complain to the Data Protection Board of India.",
      ],
    },
    {
      id: "security",
      heading: "Keeping it safe",
      body: [
        "The site uses HTTPS throughout, only Trix Arena staff can see booking details, and payments are handled by Razorpay, which is PCI-DSS compliant.",
      ],
    },
    {
      id: "children",
      heading: "Children",
      body: [
        "Bookings for shooters under 18 should be made by a parent or guardian, who also comes along to the range.",
      ],
    },
    {
      id: "changes",
      heading: "Changes to this policy",
      body: ["If we change how we use personal data, we'll update this page and the date at the top."],
    },
    {
      id: "contact",
      heading: "Contact for privacy questions",
      body: [`${SITE.name}, [${SITE.address}](${SITE.mapsUrl}). Email ${SITE.email}, phone ${SITE.phone.primary}.`],
    },
  ],
};

export const REFUNDS: Policy = {
  slug: "refunds",
  href: "/refund-policy",
  title: "Cancellation & refunds",
  metaTitle: "Cancellation & refund policy",
  description:
    "Rescheduling, cancellation and refund rules for Trix Arena bookings: free reschedule up to 24 hours before, refunds in 5–7 working days.",
  intro: "Plans change. Here's exactly what you can do, and what happens to your money.",
  summary: [
    "Reschedule free up to 24 hours before your slot: call or WhatsApp us.",
    "Confirmed bookings can't be cancelled online, and no-shows aren't refunded.",
    "Paid an advance? It's non-refundable; the rest is paid at the counter.",
    "If we have to cancel, you choose: a full refund or a new slot.",
    "Refunds go back to how you paid, usually within 5–7 working days.",
  ],
  updated: UPDATED,
  sections: [
    {
      id: "advance",
      heading: "Advance bookings",
      body: [
        "When you book online you can pay in full, or pay a ₹500 or ₹1,000 advance (for a Group, ₹500 per person) and the rest at the counter on the day (cash, UPI or card).",
        "The advance holds your lane for you and is non-refundable, including if you don't turn up. You can still reschedule (below): the advance moves with your booking.",
      ],
    },
    {
      id: "reschedule",
      heading: "Rescheduling",
      body: [
        `Up to 24 hours before your slot, you can move your booking to any other available slot, free of charge. Just ${CONTACT} with your booking code.`,
        "Within 24 hours of the slot we'll still try to help if a lane is free, but we can't promise it.",
      ],
    },
    {
      id: "cancellation",
      heading: "Cancellations",
      body: [
        "Confirmed bookings can't be cancelled online or refunded, because we turn other people away from your lane. Rescheduling (above) is the way to change plans.",
      ],
    },
    {
      id: "no-shows",
      heading: "No-shows and late arrival",
      body: [
        "If you don't turn up, the booking isn't refunded. If you arrive late, the session ends at the booked time, so you'll have less of it.",
        "Sessions stopped for safety reasons (see our [Terms of use](/terms)) aren't refunded.",
      ],
    },
    {
      id: "we-cancel",
      heading: "If we have to cancel",
      body: [
        "If we close the range or a lane for any reason (maintenance, a power cut, an emergency), we'll contact you as early as we can and you can choose: a full refund of what you paid (including an advance), or a new slot.",
      ],
    },
    {
      id: "payment-problems",
      heading: "Payment problems",
      body: [
        "These are refunded in full, automatically:",
        {
          list: [
            "Paying twice for the same booking.",
            "A payment that failed but still left your account.",
            "A payment that arrived after your 10-minute hold ended, when the lane had already gone. You'll get an email saying the refund has started.",
          ],
        },
        `If you think you've been charged wrongly and don't see a refund within 7 working days, ${CONTACT}.`,
      ],
    },
    {
      id: "how-refunds-work",
      heading: "How refunds are paid",
      body: [
        "Refunds go back to the same account, card or UPI ID you paid with, through Razorpay. We start approved refunds within 2 working days; your bank usually shows the money 5–7 working days after that. We can't refund in cash or to a different account.",
      ],
    },
  ],
};

export const POLICIES = [TERMS, PRIVACY, REFUNDS] as const;
