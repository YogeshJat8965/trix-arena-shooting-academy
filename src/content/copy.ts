/**
 * All on-page copy, in page order. Voice: the client's own posters. Short, confident,
 * a little cheeky, never macho. English with an Indian ear. No "unleash", no "elevate".
 */

export const HERO = {
  eyebrow: "Airgun & CO₂ range · Dhanori, Pune",
  title: ["Your aim.", "Your game."],
  titleAccent: "Your bragging rights.",
  sub: "Five guns, a range officer on your lane, and a paper target that doesn't lie. Book a lane in under a minute.",
  cta: "Book a lane",
  ctaSecondary: "See experiences",
  facts: ["Dhanori, Pune", "12 noon – 9 PM", "Supervised", "Airgun & CO₂"],
  game: {
    prompt: { desktop: "Take your first shot. Click the target.", touch: "Take your first shot. Tap the target." },
    steady: "Hold still to steady your aim",
    steadied: "Steady. Squeeze.",
    keyboard: "Practice target. Press Enter to shoot.",
    shotsLeft: (n: number) => `${n} ${n === 1 ? "shot" : "shots"} left`,
    shotLabel: "Shot",
    totalLabel: "Total",
    outOf: "of 32.7",
    miss: "Miss",
    resultTitle: "Your card",
    // verdicts by 3-shot total (max 32.7, like real decimal scoring)
    verdicts: [
      { min: 30, text: "Sharpshooter. The range would like a word." },
      { min: 27, text: "Not bad at all. Now try it with a real rifle." },
      { min: 21, text: "Shaky, but promising. That's what the briefing is for." },
      { min: 0, text: "The target survived. Come settle this in person." },
    ],
    again: "Shoot again",
    duel: {
      invite: "Challenge a friend",
      blueTurn: "Player Blue, you're up.",
      redTurn: "Pass it over. Player Red's turn.",
      redGo: "Red, take the lane",
      blue: "Blue",
      red: "Red",
      win: (who: "Blue" | "Red", by: string) => `${who} wins by ${by}. Rematch at the range?`,
      tie: "Dead heat. Only one way to settle this.",
      cta: "Settle it for real",
    },
    share: (score: string, url: string) => `I scored ${score} at Trix Arena's online range. Beat that: ${url}`,
    shareLabel: "Share on WhatsApp",
    sharpshooter: "Sharpshooter",
  },
};

export const MARQUEE = [
  "Aim. Roast. Repeat.",
  "Big talk? Let the targets decide.",
  "Main character energy. Precision included.",
  "Two hearts. One target.",
  "Less gossip. More bullseyes.",
  "Who's the better shot? Date night will decide.",
];

export const EXPERIENCES = {
  lane: 1,
  label: "Experiences",
  title: "Pick your lane.",
  titleMuted: "Settle the score.",
  intro:
    "Every session comes with a safety briefing, safety glasses and a range officer on your lane. Pellets are counted per package, so nobody can argue about who used more. (They will anyway.)",
  duoNote: "Duo pellets are shared between the two of you.",
  sessionNote: "About an hour, briefing included.",
  includedLabel: "Every lane includes",
};

export const ARSENAL = {
  lane: 2,
  label: "Arsenal",
  title: "The line-up.",
  titleMuted: "Five guns. One of them is your favourite.",
  intro:
    "You don't know which yet. Every package works through the line-up, and your range officer walks you through each one.",
  sidearmChoice: "PT92 or M1911: pick one at the range.",
  footnote: "Airgun and CO₂ models. Pellet counts depend on your package.",
};

export const HOW = {
  lane: 3,
  label: "How it works",
  title: "Five commands.",
  titleMuted: "That's the whole manual.",
  steps: [
    {
      word: "Brief",
      text: "Your range officer walks you through the guns, the rules and how to stand. Five minutes, zero jargon.",
    },
    { word: "Load", text: "Glasses on, pellets counted, lane assigned. Your officer loads with you until it clicks." },
    { word: "Aim", text: "Sight picture, breathing, a slow squeeze. Small things, big difference." },
    { word: "Fire", text: "Work through the line-up: rifle, pistol, red dot, revolver, scope." },
    { word: "Brag", text: "Take your target home. Post it. Start the argument." },
  ],
};

export const SAFETY = {
  lane: 4,
  label: "Safety",
  title: "Range rules.",
  intro: "We're relaxed about everything except this.",
  rules: [
    "A range officer supervises every lane, every shot.",
    "Safety briefing before your first shot. First-timers welcome.",
    "Safety glasses on before anything else.",
    "Guns point downrange. Always.",
    "Airguns and CO₂ guns only. No firearms.",
    "12+ to shoot. Under-18s come with a parent or guardian.",
  ],
  note: "Questions before you come? Call or WhatsApp the range.",
  photoCaption: "Glasses on. Briefing done. Officer on the lane.",
  stamp: ["Range officer", "on duty"],
};

export const GALLERY = {
  lane: 5,
  label: "Inside the range",
  title: "Inside the range.",
  intro: "Lanes, paper, focus, and a lot of trash talk.",
  order: [
    "lane-pistol",
    "target-holes",
    "bench-rifle",
    "pistol-blue",
    "score-check",
    "air-rifle",
    "lane-rifle",
    "sandbag",
    "target-stand",
    "scope",
  ],
};

export const FAQ_SECTION = { lane: 6, label: "FAQ", title: "Before you ask." };

export const FAQ: { q: string; a: string }[] = [
  {
    q: "Do I need any experience?",
    a: "None at all. Every session starts with a safety briefing, and a range officer stays on your lane the whole time.",
  },
  { q: "How long does a session take?", a: "Plan for about an hour, briefing included." },
  {
    q: "Are these real guns?",
    a: "They're airguns and CO₂ guns that fire small pellets, not bullets. No gunpowder, no bang. Just you, the sights and the target.",
  },
  {
    q: "What should I wear?",
    a: "Whatever you're comfortable in. Closed shoes are a good idea. We hand out safety glasses.",
  },
  {
    q: "Is there an age limit?",
    a: "Shooters need to be 12 or older. Anyone under 18 comes with a parent or guardian.",
  },
  {
    q: "PT92 or M1911: do we get to choose?",
    a: "Yes, pick one at the range. Can't decide? Your range officer will help, or flip a coin.",
  },
  {
    q: "We're more than two people. Can we come together?",
    a: "Yes. Two of you: Couple Date, Bro Code or Sis Code. Three or more: the Group package, ₹1,500 per person, up to 21 people, a lane each. More than 7 of you? You shoot in batches, back to back (10 people = 2 batches of 5). Bigger than 21, or planning a birthday or office outing? Call or WhatsApp us.",
  },
  {
    q: "How do I pay?",
    a: "Online when you book: UPI, cards or netbanking through Razorpay. Pay in full, or just a ₹500 / ₹1,000 advance and the rest at the counter (cash, UPI or card). Your slot is confirmed the moment the payment goes through.",
  },
  {
    q: "Can I reschedule?",
    a: "Yes, up to 24 hours before your slot. Call or WhatsApp us and we'll move it. Bookings can't be cancelled online.",
  },
  { q: "Where exactly are you?", a: "Dhanori, Pune. We're open 12 noon to 9 PM. The map below has directions." },
];

export const FINAL_CTA = {
  lane: 7,
  label: "Visit",
  title: "Your lane is open.",
  titleLines: ["Your lane", "is open."],
  sub: "12 noon – 9 PM · Dhanori, Pune",
  cta: "Book a lane",
  whatsapp: "WhatsApp us",
  call: "Call the range",
  directions: "Get directions",
};

export const FOOTER = {
  blurb: "Supervised airgun and CO₂ shooting in Dhanori, Pune. Solo, couple and duo sessions.",
  nav: [
    { label: "Experiences", href: "/#experiences" },
    { label: "Arsenal", href: "/#arsenal" },
    { label: "How it works", href: "/#how-it-works" },
    { label: "Safety", href: "/#safety" },
    { label: "FAQ", href: "/#faq" },
    { label: "Book a lane", href: "/book" },
  ],
  legal: [
    { label: "About & contact", href: "/about" },
    { label: "Terms", href: "/terms" },
    { label: "Privacy", href: "/privacy" },
    { label: "Cancellation & refunds", href: "/refund-policy" },
  ],
  sign: "Your aim. Your game. Your bragging rights.",
};

export const NOT_FOUND = {
  score: "0.0",
  title: "Missed.",
  text: "This page isn't on the target. Reload and try again, or head back to the range.",
  cta: "Back to the range",
};

export const ABOUT = {
  lane: 9,
  label: "About & contact",
  title: "A real range.",
  accent: "Built for first-timers.",
  intro:
    "Trix Arena Shooting Academy is a supervised airgun and CO₂ shooting range in Dhanori, Pune. Come on your own, as a couple, or with your brother, sister or best friend.",
  story: [
    "Most people who walk in have never held a gun, and that's who we built the range for. Every session starts with a safety briefing, a range officer stays on your lane the whole time, and you work through five guns, from an air rifle to CO₂ pistols and a revolver, at a paper target that keeps score.",
    "It's a sport, a date, a rivalry and a stress-buster. Mostly it's an hour where nothing exists except the sights and the target.",
  ],
  facts: [
    { k: "Open", v: "Every day, 12 noon – 9 PM" },
    { k: "Session", v: "About 1 hour, briefing included" },
    { k: "Who", v: "12+, under-18s with a guardian" },
    { k: "Guns", v: "Airgun & CO₂ only. No firearms." },
  ],
  notSold:
    "We don't sell guns, pellets or any other goods, and nothing is shipped. What you book here is a session at the range.",
  photoCaption: "Bench, scope, steady breath.",
  prices: {
    title: "Packages & prices",
    note: "The price is the full amount, paid online when you book. Safety briefing, supervision and safety glasses are included.",
  },
  contact: { title: "Find us, call us", business: "Business details", payments: "Online payments by Razorpay" },
  cta: { title: "Ready when you are.", sub: "Pick a slot, pay online, and your lane is confirmed in about a minute." },
};
