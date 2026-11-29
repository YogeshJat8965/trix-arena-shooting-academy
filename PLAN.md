# Trix Arena: Website Plan

> **Client:** Trix Arena Shooting Academy, Dhanori, Pune · 12 noon–9 PM · airgun & CO₂ recreational shooting
> **Goal:** customer aaye, 1 minute mein slot book kare, full payment kare. Website itni unique aur crafted ho ki client ko lage ki ye kisi template ya AI ki nahi, kisi designer ki banayi hui hai.
> **Kaam karne ka tareeka:** ek baar mein ek phase. Har phase ke baad aap review karoge, uske baad hi agla phase.

---

## 1. Scope

**Ye banega**
- Ek lambi, animated **home page** (single page, sections ke saath)
- **Booking flow:** drawer jo home page pe khulega + ek alag `/book` link (Instagram bio / WhatsApp ke liye)
- **Payment:** Razorpay, full payment. Demo mein test mode, go-live pe live.
- **Google Calendar sync** (two-way) + **email** (customer ko confirmation, owner ko alert)
- **Policy pages:** About/Contact, Terms, Privacy, Cancellation & Refund. Ye Razorpay KYC ke liye zaroori hain.
- **404 page**

**Ye nahi banega** (restraint bhi craft hai)
- Login, accounts, OTP · admin panel (Google Calendar hi admin hai) · coupons, gift cards, leaderboard
- WhatsApp API automation · blog · multi-language · light/dark toggle (site sirf dark rahegi)
- Three.js ya heavy 3D (sasta Android phone pe site atakti hai)
- AI-generated images · fake testimonials ya reviews (Google reviews aayenge tab add karenge)

---

## 2. Concept: "BLUE vs RED" + "The Range"

**Logo se insight:** logo mein ek rifle **blue** hai aur ek **red**, dono cross ho rahi hain. Client ke saare posters bhi rivalry ke baare mein hain (Couple, Bro Code, Sis Code, Siblings), aur har jagah "bragging rights" ki baat hai.
- **Solo:** tum vs target · **Duo:** 🔵 Player Blue vs 🔴 Player Red
- Blue aur red sirf wahan aayenge jahan "do side" ki baat ho ya koi action ho. Baaki site dark aur matte rahegi.

**Website ek shooting range jaisi lagegi.** Har design element asli range se liya jayega: paper target, scoring rings, lane numbers, stencil signage, range commands (LOAD / READY / FIRE), scope reticle, pellet ka diabolo shape. Isi wajah se site AI ya template jaisi nahi lagegi.

**Copy ki tone** client ke apne posters se aayegi: witty, confident, competitive. Unki lines reuse karenge:
"Your aim. Your game. Your bragging rights." · "Aim. Roast. Repeat." · "Big talk? Let the targets decide." · "Main character energy. Precision included." · "Two hearts. One target." · "Less gossip. More bullseyes." Language English rahegi.

---

## 3. Design system

### 3.1 Colors: brand colors hi rahenge, lekin poster wala "barabar neon" style nahi

**Blue + red kyun rakhe:** red shooting ka natural action color hai (bullseye, "FIRE", Book button) · Instagram posters se aaye customer ko website wahi brand lagni chahiye · Blue vs Red duo packages ki kahani hai.
**Asli khatra:** posters ki tarah dono rang barabar, neon aur har jagah glow. Wahi cheap gaming/AI look deta hai. Isliye rang nahi, unka balance badla hai.

| Token | Value | Role | Share |
|---|---|---|---|
| `--ink-0 / --ink / --ink-2 / --ink-3` | `#0B0B0D` / `#111113` / `#18181B` / `#232328` | Dark neutrals: backgrounds, cards, borders | **~60%** |
| `--steel` / `--mute` | `#3A3A42` / `#9A9AA3` | Lines, secondary text (mute on ink = 6.8:1 ✅) | |
| `--bone` | `#ECE8E1` | Dark pe main text (pure white se kam tez) | **~30%** |
| `--paper` | `#EFE9DC` | Cream target-paper sections | (light share mein) |
| `--red` | `#FB4A40` | **Primary accent:** bullseye, urgency ("2 left"), highlights, Player Red | **~7%** |
| `--red-cta` | ~`#DC3128` | Book button. White text 4.65:1 ✅ (logo wala red white text ke saath sirf 3.5:1, isliye gehra) | |
| `--blue` | `#24C5F9` | **Secondary accent:** sirf Player Blue, info, focus ring | **~3%** |
| gradient | blue → `#C5687D` → red | **Sirf** logo/wordmark aur ek hero moment | |

**Rules**
- Red aur blue ka barabar ka darja nahi: red = action, blue = partner. Sirf Duo cards pe 50-50 split.
- Cyan text aur red text kabhi saath-saath nahi (aankhon mein chubhte hain). Beech mein hamesha neutral.
- Button aur background pe gradient nahi. Glow sirf hover/active pe.
- **Phase 1 checkpoint:** styleguide pe asli components mein dekhenge. Accha na lage to wahi pe tune karenge (jaise UI ke liye gehra steel-blue, bright cyan sirf logo mein).

### 3.2 Typography
- **Display:** condensed stencil-style font, range signage jaisa. Pehli choice *Big Shoulders* (Stencil variant accents ke liye). Phase 1 mein render karke final karenge.
- **Data / labels:** *JetBrains Mono*. Prices, pellet count, lane numbers, scores sab isme ("LANE 03", "46 PELLETS", "9.7").
- **Body:** *Archivo*, clean aur readable.
- Sab fonts `next/font` se self-hosted honge, isliye site jaldi load hogi.

### 3.3 Textures
Har section pe halka film grain · cream sections pe paper ka texture · brushed-metal ka halka sheen (logo jaisa) · edges pe range ki light strips (posters jaisi, lekin subtle).

### 3.4 Brand motifs: background mein theme se judi cheezein
Skillzza mein petals aur star ki tarah, yahan ye motifs ek library banenge aur poori site mein reuse honge:
1. **Target rings:** ISSF jaise concentric rings, numbers ke saath (1–10). Sections ke peeche bade aur faint, halke se ghoomte hue.
2. **Scope reticle:** mil-dots ke saath. Watermark ke roop mein aur section dividers mein.
3. **Crossed rifles:** logo se trace karke, footer aur CTA mein watermark.
4. **TRIX outline:** bada outlined wordmark, scroll ke saath parallax.
5. **Viewfinder brackets:** images aur cards ke corners pe. Hover pe ye tight ho jayenge, "target locked" ki tarah.
6. **Pellet (diabolo):** marquee separators, bullet points, loaders. Ye airgun-specific shape hai, isliye unique lagega.
7. **Pellet holes:** cream sections pe bikhre hue, aur interactions mein bhi.
8. **Lane numbers:** har section ka label `LANE 01 — EXPERIENCES` jaisa, bade stencil numbers ke saath.
9. **Distance ruler:** side mein scroll indicator, 10M se 0M tak ("aap target ke paas aa rahe ho").
10. **Trajectory lines:** dashed arcs jo scroll pe draw hote hain aur sections ko jodte hain.

**Rule:** har section mein maximum 2 motifs, taaki site rich lage lekin cluttered nahi.

### 3.5 Motion principles
- GSAP + ScrollTrigger + Lenis smooth scroll
- Har section ka **alag** reveal style hoga. "Har cheez fade-up" wala template look nahi chahiye.
- Easing snappy aur precise rahegi (shooting jaisi), bouncy nahi.
- Jinke phone/computer pe `prefers-reduced-motion` ON hai, unke liye animations halki ho jayengi.
- Mobile pe heavy pinning kam hogi, swipe zyada.

### 3.6 Sound design (default **ON**, aapke kehne pe; earmuffs button se band, "off" yaad rehta hai)
- Navbar mein toggle hoga, jiska icon **ear-protection earmuffs** jaisa hoga (range pe ear protection zaroori hota hai, wahi detail).
- Sounds: airgun shot "pfft" + paper hit · **har clickable cheez** pe click/tap = "click" (safety-off jaisa), laptop pe hover = halki scope-turret "tick" (Book buttons pe "click") · booking confirm pe range bell "ding"
- Browser ka niyam: page pe pehle click/tap/key ke baad hi sound baj sakti hai; usse pehle hover chup rehta hai.
- Web Audio API se banenge (synthesized) ya CC0 samples. Bahut halke honge. Preference yaad rakhi jayegi.
- **Haptics:** Android pe shoot karne pe chhota vibration ("recoil").

---

## 4. Signature features (wow moments)

1. **Hero: "Take your first shot."** Ek paper target hoga, cursor scope reticle ban jayega jo asli aim ki tarah **halka hilta hai**, aur mouse rok ke rakho to steady ho jata hai. Click ya tap karo to paper mein pellet hole banega aur score aayega (`9.7`), saath mein recoil micro-shake, sound aur haptic. 3 shots ke baad: *"28.4 / 30. Not bad. Now try it for real →"* aur **Book**.
2. **Duel mode:** "Challenge a friend" pe click karke Blue ke 3 shots, phir Red ke 3. Winner announce hoga, phir *"Settle it for real →"* se Duo booking khulegi. Score WhatsApp pe share karne ka option bhi hoga ("I scored 28.4. Beat that 👉 link").
3. **Easter egg:** 3 baar 10 maara to "SHARPSHOOTER" badge animation.
4. **Preloader:** logo draw hoga + `LOAD · READY · FIRE`. Har reload par chalta hai: page load hone tak "FIRE" par rukta hai (max ~3 sec), phir khulta hai, taaki loader hatte hi poora bana page dikhe.
5. **Scope-zoom transition:** hero se next section mein scope ke andar zoom karke jayenge.
6. **Custom cursor (desktop):** chhota crosshair, jo buttons pe "lock-on" brackets mein badal jata hai.
7. **Live "Open now" badge:** "Range open · closes 9 PM" / "Opens at 12 PM" (IST time ke hisaab se).
8. **Booking ka "Range Pass":** confirmation ek ticket jaisa dikhega, jisme QR code, naam, date, time aur perforated edge hoga. Duo mein *"RAHUL 🔵 vs 🔴 PRIYA"*. Download PNG, Add to Calendar, WhatsApp share aur Directions ke buttons.
9. **Slots as lanes:** har slot pe `●●○○ 2 lanes left`. Payment ke waqt **"Lane held for 09:59"** ka countdown chalega.
10. **"Today: 3 slots left"** teaser hero mein, jo live data se aayega (backend banne ke baad).
11. **404:** "Missed. 0.0. This page isn't on the target."
12. **Link previews:** WhatsApp aur Instagram pe link share karo to branded preview image dikhegi. India mein link zyaadatar WhatsApp pe hi share hote hain.

---

## 5. Site map aur sections

```
/            Home (single page)
/book        Booking (wahi component jo drawer mein hai, full page)
/about       About + Contact (address, phone, email, map)
/terms  /privacy  /refund-policy
404
```

**Home page ke sections:**
| # | Section | Kya hoga |
|---|---|---|
| 0 | **Hero** | Target shoot experience + headline + Book CTA + info strip (Dhanori · 12–9 PM · Supervised · Airgun & CO₂) |
| — | Marquee | Poster taglines, pellet separators ke saath |
| 01 | **Experiences** | 4 packages: Solo ₹1,999 · Couple Date ₹3,200 · Bro Code ₹3,000 · Sis Code ₹3,000. Cards target card / ticket jaise. Duo cards Blue/Red split. Price odometer animation, loadout pellet counter ke saath. Book dabane pe package pehle se select hoga. |
| 02 | **Arsenal** | 5 guns ki spec sheets: blueprint line-art aur callouts draw hote hue. Desktop pe pinned horizontal scroll, mobile pe swipe. "PT92 or M1911: choose at the range." |
| 03 | **How it works** | `BRIEF → LOAD → AIM → FIRE → BRAG`. Kinetic stencil typography, scroll-scrubbed, trajectory line ke saath. |
| 04 | **Safety** | Cream target-paper section: range placard style checklist (supervised, safety glasses, briefing, airgun/CO₂), photo ke saath. Families aur ladkiyon ke liye bharosa. |
| 05 | **Gallery** | Photos target board pe pinned ya film strip jaise, viewfinder corners + lightbox ke saath |
| 06 | **FAQ** | Range rules jaise accordion: duration, age, kya pehnein, experience chahiye ya nahi, pistol choice, group booking, reschedule, payment methods |
| 07 | **Final CTA + Location** | "Your lane is open." Hours, open badge, map, Call/WhatsApp, bada Book button |
| — | Footer | Bada TRIX outline, crossed rifles watermark, address, hours, policy links |

**Hamesha dikhne wali cheezein:** navbar (Book button + sound toggle) · mobile pe neeche sticky bar `Book a lane — from ₹1,999` + WhatsApp · distance-ruler scroll indicator (desktop).

**Packages ka data** (config file mein, seasonal offers ke liye validity dates ke saath):
| Package | Price | Log | Loadout | Total |
|---|---|---|---|---|
| Solo Shooter | ₹1,999 | 1 | NX100 10 · PT92/M1911 10 · Harpy+RD 10 · SNR 357 6 · PX100 10 | 46 |
| Couple Date | ₹3,200 | 2 | NX100 20 · PT92/M1911 20 · Harpy+RD 20 · SNR 357 12 · PX100 20 | 92 |
| Bro Code | ₹3,000 | 2 | PT92/M1911 20 · Harpy+RD 20 · SNR 357 12 · PX100 20 | 72 |
| Sis Code | ₹3,000 | 2 | (Bro Code jaisa hi) | 72 |
| Sibling Showdown | ₹3,200 | 2 | Couple Date jaisa. **Seasonal (Bhai Dooj), abhi hidden** | 92 |

Guns ki specs mein sirf poster ki facts aur jo features dikhte hain (scope, red dot, revolver) wahi likhenge. FPS ya calibre jaise technical numbers tab tak nahi likhenge jab tak client confirm na kare.

---

## 6. Booking aur payment (finalized design)

**Defaults:** 1-hour slots, 12 PM se last slot 8 PM tak (din ke 9) · agle 14 din tak booking · slot shuru hone se 30 min pehle tak booking · 1 booking = 1 lane · capacity config se aayegi (client ke answer pe)

**Customer flow (drawer, 4 steps):**
`Experience → Date + Lane time → Details (naam, phone, email, duo mein Blue/Red naam, safety consent) → Pay → Range Pass`

**Backend flow:**
```
Pay dabaya → server lock lega → availability check → slot 10 min ke liye HOLD
           → Razorpay order (amount paise mein, booking ID ke saath)
           → Checkout khulega (UPI sabse upar, timeout 10 min)
Success    → signature verify (HMAC) → CONFIRMED (idempotent, ek hi baar)
           → saath mein: customer email · owner email · Google Calendar event
Webhook    → backup confirm (browser band ho jaye tab bhi)
Fail/timeout → hold expire → slot free
Late payment (hold expire hone ke baad) → slot free hai to confirm, warna auto-refund + owner alert
```

**Availability kaise niklegi:** capacity − (us slot ke overlapping Calendar events + active holds + confirmed bookings jo abhi Calendar mein sync nahi hue). Calendar ke rules:
- Timed event = 1 lane bhari
- Title mein "BLOCK" = us waqt ki saari lanes band
- All-day event = poora din band
- Event ko drag karna = reschedule

**Bookings switch:** env flag. OFF hone pe Book button "Call/WhatsApp to book" dikhayega. KYC ke dauraan isi ka use hoga.

**Reminders:** calendar events "default reminders" use karenge. Setup ke waqt owner ke liye 1 ghanta + 15 min set karenge.

---

## 7. Content aur images

**Content:** saari copy hum likhenge (`src/content/`). Poster ki taglines aur unki tone reuse hogi. Jo facts confirm nahi hain, woh **placeholder** banenge aur Section 11 ki list mein jayenge.

**Photos (~16–20):** Pexels aur Unsplash se, free commercial license ke saath. Skillzza wala pipeline reuse hoga:
- `scripts/photos.json` → download → **Trix grade** (high contrast, cool-blue shadows, warm-red highlights, halka desaturation) → AVIF/WebP, kai sizes mein → blur placeholder → `CREDITS.md`
- **Art direction: faces kam, action zyada.** Close-ups: scope ke peeche aankh, grip pe haath, safety glasses, target paper ke holes, pellets, lanes ki lights. Stock mein Indian airgun photos kam hain, aur close-ups premium bhi lagte hain. Client ki real photos aayi to `photos.json` mein entries badal ke ek command chalani hogi.
- Koi AI-generated image nahi hogi.

**Guns:** posters se silhouettes trace karke 6 guns ki **consistent blueprint line-art (SVG)** banegi (NX100, PT92, M1911, Harpy, SNR 357, PX100). Spec-sheet look ke saath unique lagegi, aur stock photo pe depend nahi karna padega. Client ki real photos aayi to photo version bhi bana sakte hain.

**Logo:** JPEG se clean SVG banayenge:
- Geometric parts (rings, crosshair) haath se banenge
- Rifles trace honge
- Circular text SVG `textPath` se banega
- TRIX wordmark trace hoga
- Phir gradient apply hoga
- Output: badge, wordmark, mono white version, favicon set aur animated version

---

## 8. Tech stack

| Part | Choice |
|---|---|
| Framework | **Next.js** (latest stable, App Router) + **TypeScript** + React 19 |
| Styling | **Tailwind CSS v4** + CSS variables (design tokens) |
| Animation | **GSAP** (ScrollTrigger, SplitText; ab poora free hai) + **Lenis** |
| Hero target | Canvas 2D (fast) + SVG overlays |
| Sound | Web Audio API (koi library nahi) |
| Forms | Zod validation |
| DB | **Neon Postgres** (free tier) + **Drizzle ORM** |
| Payment | **Razorpay** (Orders API + Checkout.js + webhooks) |
| Calendar | **Google Calendar API**, service account ke saath |
| Email | **Resend** + React Email templates |
| QR / ticket | `qrcode` + `html-to-image` (Range Pass PNG download ke liye) |
| Assets | `sharp` (images), `potrace` npm package (logo/gun tracing) |
| Testing | Vitest (slot math, concurrency) + Playwright (e2e + screenshot QA) |
| Hosting | **Netlify Free**: commercial use allowed hai (Vercel Hobby nahi karta). Accounts client ke naam pe honge. |

**Folder structure (short):**
```
Trix/
├── PLAN.md · CREDITS.md
├── assets-src/            client ke originals (logo, posters), downloaded photos
├── scripts/               build-images, trace-logo
├── public/                images, sounds, icons
└── src/
    ├── app/               page.tsx, book/, about/, terms/, privacy/, refund-policy/, api/
    ├── components/
    │   ├── brand/         Logo, TargetRings, Reticle, Pellet, PelletHole, CrossedRifles, ...
    │   ├── layout/        Navbar, MobileMenu, Footer, Preloader, Cursor, StickyBar
    │   ├── sections/      Hero, Experiences, Arsenal, HowItWorks, Safety, Gallery, Faq, FinalCta
    │   └── booking/       BookingDrawer, steps/, RangePass
    ├── content/           saari copy + packages config
    ├── lib/               booking/ (slots, holds), razorpay, calendar, email, sound, motion
    └── db/                Drizzle schema
```

---

## 9. Phases

> Har phase ke end mein ek review checklist hai. Aap review karoge, phir hi agla phase shuru hoga.

### Phase 1: Foundation + Brand Kit ✅ (review pending)
> **Kaise dekhein:** `npm run dev` → http://localhost:3000/styleguide (home pe abhi placeholder hai)
> **Bana:** Next.js 16 + TS + Tailwind v4 + GSAP setup · `scripts/trace-logo.mjs` (logo → SVG, `npm run logo` se dobara banta hai) · `public/brand/*.svg` (badge, wordmark, white/ink variants) · app icons · design tokens (`globals.css`, `src/design/tokens.ts`) · brand components (`src/components/brand/`) · Button/Tag/icons · `/styleguide`
> **Plan se hatke:** palette mein 5 helper tokens jode (`white` sirf CTA text ke liye, `paper-2`, `paper-mute`, `red-deep`, `blue-deep`), cream paper pe AA contrast ke liye.
- Git init, Next.js + TS + Tailwind v4 + ESLint/Prettier setup. Client ke originals `assets-src/client/` mein move honge.
- Design tokens, fonts, grain overlay, base layout
- **Logo ka SVG rebuild** (badge + wordmark + mono + favicons) + logo draw animation
- **Motif library:** target rings, reticle, crossed rifles, pellet, pellet hole, viewfinder brackets, lane marker, distance ruler, TRIX outline, light strips
- **`/styleguide` page** (dev only): colors, fonts, buttons, motifs, logo animation sab ek jagah
- ✅ **Review:** logo original jaisa hai? Colors aur fonts ki feel sahi hai? Motifs pasand aaye?

### Phase 2: Content + Images + Gun art + Sounds ✅ (review pending)
> **Kaise dekhein:** http://localhost:3000/styleguide/content (`npm run dev`)
> **Bana:** `src/content/` (site facts + CONFIRM list, packages, guns, poori copy, FAQ, policy outlines) · 19 graded photos (`npm run images`, `CREDITS.md`) · 6 gun illustrations posters se (baad mein haath se dobara bani: `src/components/brand/gun-drawings.tsx`) · synthesised sounds (`src/lib/sound/`, WAV previews `npm run sounds`) · `Photo` + `GunArt` components
> **Plan se hatke:** guns blueprint ki jagah "tonal" screen-print style mein bhi bani (dono available). Duo cards ke liye split portraits (stock mein do dost/behnein range pe nahi mile). Unsplash ne automated access block kiya, isliye sirf Pexels.
- Saari copy + packages config + FAQ + policy drafts ka outline
- ~16–20 photos select karke grade aur optimize karna + `CREDITS.md`
- 6 guns ki blueprint SVGs
- Sounds (shot, hit, click, bell)
- Styleguide mein **contact sheet**: saari photos, guns aur copy ek jagah dekhne ke liye
- ✅ **Review:** copy ki tone sahi hai? Photos ka selection theek hai? Gun art kaisa laga?

### Phase 3: Site shell + global interactions ✅ (review pending)
> **Kaise dekhein:** `npm run dev` → http://localhost:3000 (preloader har reload par chalta hai)
> **Bana:** `src/app/(site)/` route group (navbar/footer sirf site pages pe, styleguide pe nahi) · `src/components/shell/` (Navbar, MobileMenu, Footer, Preloader, Cursor, SmoothScroll, ScrollRuler, FloatingCtas, SoundToggle, OpenStatus, ShellSfx) · `/book` placeholder · home pe section placeholders
> **Plan se hatke:** full lane nav ≥1280px pe (usse chhoti screens pe menu button); distance ruler sirf ≥1536px pe, kyunki usse chhoti screens pe content ke upar aata tha.
- Navbar (logo, links, open-now badge, sound toggle, Book) + full-screen mobile menu
- Preloader · Lenis + GSAP setup · reduced-motion handling
- Custom cursor · sound engine · distance-ruler indicator
- Mobile sticky Book bar + WhatsApp button
- Footer (TRIX outline, rifles watermark, info, policy links)
- Sections ke placeholders
- ✅ **Review:** navigation ka feel, preloader, cursor, sound, mobile view

### Phase 4: Hero, "Take your first shot" ⭐ ✅ (review pending)
> **Kaise dekhein:** http://localhost:3000. Sound on karke target pe aim karo; phone pe tap karo; result ke baad "Challenge a friend"; desktop pe neeche scroll karo (scope zoom).
> **Bana:** `src/components/hero/` (Hero, HeroMotion, TargetGame, TargetFace, scoring) · CSS keyframes (hole punch, score pop, stamp, fog) in `globals.css`
> **Plan se hatke:** target canvas ki jagah SVG/DOM (≤6 holes, crisp, accessible). Magnified scope lens joda. Phone pe tap-to-shoot (hold-to-aim nahi), taaki page scroll kabhi block na ho. Result panel desktop pe card ke neeche latakta hai aur mobile pe card ke neeche aata hai, taaki holes dikhte rahein.
- Dark range scene (blurred lane photo + light strips + halka fog) + canvas paper target (texture, rings, numbers)
- Sway reticle, shot mechanics (hole, score, recoil, sound, haptic), 3-shot round, score card
- Duel mode (Blue vs Red) + WhatsApp score share + Sharpshooter easter egg
- Headline, CTA, info strip
- Scope-zoom transition next section mein
- Mobile ka tuned version aur reduced-motion ka static version
- ✅ **Review:** game ka feel, phone pe smoothness, CTA clear hai ya nahi

### Phase 5: Experiences + Arsenal ✅ (review pending)
> **Kaise dekhein:** http://localhost:3000. Hero ke baad range tape, phir Lane 01 cards, phir Lane 02 mein scroll karte raho (desktop pe har scroll ek gun aage).
> **Bana:** `src/components/sections/` (RangeTape, Experiences, PackageCard, Arsenal, ArsenalTrack) · `src/components/ui/` (Reveal, Odometer) · gun art (ab inline hand-drawn SVG, `gun-drawings.tsx`, har baar view mein aane par draw hoti hai)
> **Plan se hatke:** Arsenal desktop pe ek screen pe ek gun dikhata hai, snapping ke saath (80% width wale panels mein agle gun ka text maujooda gun ke bagal mein aa jaata tha). Gun art static SVG files se lazy-load hota hai, taaki HTML halka rahe. Bro Code ka Red half "scope" wali photo pe shift kiya (pehli wali mein chehra blurred tha).
- Marquee band (taglines + pellets)
- 4 package cards (target-card design, Blue/Red split, odometer price, pellet counters, preselect Book)
- Arsenal: pinned horizontal scroll (desktop) / swipe (mobile), animated callouts
- ✅ **Review:** packages turant samajh aate hain? Arsenal ka wow factor kaisa hai?

### Phase 6: Baaki sections + background motif pass ✅ (review pending)
> **Kaise dekhein:** http://localhost:3000. Poori home page ab upar se neeche tak asli hai.
> **Bana:** `src/components/sections/` (HowItWorks + HowMotion, Safety, Gallery + GalleryGrid lightbox, Faq, Visit) · home page se saare placeholders hata diye
> **Plan se hatke:** Google Maps embed abhi nahi lagaya (exact pin confirm nahi hai); range card mein "Get directions" Google Maps search kholta hai. FAQ native `<details>` se bana (bina JS ke chalta hai, ek baar mein ek sawaal khula rehta hai).
- How it works (kinetic commands + trajectory) · Safety (cream paper placard) · Gallery (lightbox) · FAQ · Final CTA + Location (map, hours, call/WhatsApp)
- Poori page pe background motifs ka final pass: rich lekin clean
- ✅ **Review:** home page upar se neeche tak, desktop aur mobile dono pe

### Phase 7: Booking UI (abhi mock data se) ✅ (review pending)
> **Kaise dekhein:** site pe koi bhi "Book" button dabao (drawer khulega), ya seedha http://localhost:3000/book. Payment screen pe "Simulate a failed payment" se failure bhi test kar sakte ho.
> **Bana:** `src/lib/booking/` (config, slots: IST calendar maths, schema: zod validation, types: API contract, api: mock API) · `src/components/booking/` (BookingFlow, BookingDrawer, StepExperience/Slot/Details/Pay, MockCheckout, RangePass) · `/book` page
> **Plan se hatke:** step 1 ka label "Package" rakha (choti jagah mein "Experience" chipak raha tha). Grid mein 12 baje ka slot "12 PM" dikhta hai, review aur pass pe "12 noon". Package card se aaye to step 1 skip ho jata hai. Hold khatam hone pe customer ki details bachi rehti hain, sirf naya time chunna padta hai.
- Drawer (desktop pe side panel, mobile pe bottom sheet) + `/book` page
- Steps, progress, date strip, lane slots, form validation, Blue/Red names, consent, summary
- Hold countdown UI, Range Pass (QR, PNG download, calendar, WhatsApp, directions), bookings-OFF mode
- Mock API wahi contract follow karega jo real API karega, taaki Phase 8 mein sirf swap karna pade
- ✅ **Review:** phone pe 60 second mein booking ho jati hai? UX kahin atakta hai?

### Phase 8: Booking backend + Razorpay (test) + Calendar + Email ✅ (review pending)
> **Kaise dekhein:** `npm run dev` → koi bhi booking karo. Bina keys ke: data `.data/pglite` mein, test checkout, emails `.data/outbox/*.html` mein (browser mein kholo). Keys `.env.local` mein daalte hi asli Razorpay test checkout, Google Calendar aur Resend emails chalu (list `.env.example` mein). Tests: `npm test`.
> **Bana:** `src/server/` (env, db: Drizzle schema + PGlite/Postgres, booking: service + effects, razorpay, calendar, email: templates + ics + send, http) · `src/app/api/booking/{availability,hold,confirm,release}` + `src/app/api/razorpay/webhook` · `src/lib/booking/` (capacity, calendar-rules, links) · `drizzle/` migration · `tests/` (32 tests) · `.env.example`
> **Plan se hatke:** React Email ki jagah seedhe HTML templates, aur Razorpay/Google/Resend ke SDK ki jagah REST calls (kam dependencies, wahi result). Folder `src/db` ki jagah `src/server/`. Local pe embedded Postgres (PGlite), taaki bina kisi account ke chale. Customer ka 10 min ka timer ke baad 3 min ki chhupi grace (slow UPI ke liye). Ek visitor max 3 lanes hold kar sakta hai. Calendar mein booking event **delete = booking cancel** (drag = reschedule ke saath). Google down ho to bookings rukti nahi. Test mode mein har email pe "TEST" banner aur subject mein [TEST].
> **Test hua:** 12 log ek slot pe → sirf 4 ko lane · aakhri lane pe 2 log → har slot pe sirf 1 (asli Postgres pe; lock hatane pe yahi test overbooking pakadta hai) · late payment: lane khaali to confirm, warna auto-refund + dono ko email · webhook (galat signature reject, repeat pe kuch double nahi) · calendar rules, drag/delete, Google down · fake Razorpay ke saath browser mein poora checkout, drawer ke upar.
> **Baaki (keys milne pe):** asli Razorpay test keys se checkout, asli Google calendar, Resend se asli email. Webhook URL Phase 10 mein (public URL chahiye).
- Neon + Drizzle schema · availability API · lock + hold logic (10 min, lazy expiry)
- Razorpay order, checkout, signature verify, webhook, idempotent confirm, late payment pe refund
- Google Calendar: event create + availability read (BLOCK aur all-day rules) · test calendar pe
- Emails: customer confirmation (Range Pass design) + owner alert · bookings switch
- Tests: slot math, **2 log ek saath aakhri lane** wala concurrency test, Razorpay test mode e2e
- ✅ **Review:** aap khud test booking karoge: payment → email → calendar event, sab check

### Phase 9: Pages + polish + QA ✅ (review pending)
> **Kaise dekhein:** `/about`, `/terms`, `/privacy`, `/refund-policy`, aur koi bhi galat URL (404). Footer ke neeche saare links hain. Link share karke preview dekho (`public/og.png`).
> **Bana:** `src/content/policies.ts` (teeno policies ka poora text + "short version") · `src/components/pages/` (PageHeader, PolicyPage, RichText) · About page (kahani, prices table, contact, business details) · 404 ("Missed. 0.0." target card) · `src/lib/seo.ts` (har page ka title/description/canonical/Open Graph, LocalBusiness JSON-LD) · `sitemap.xml`, `robots.txt`, `manifest` · `favicon.ico` + home-screen icons (`npm run icons`) · share image `/styleguide/og` → `npm run og`
> **Plan se hatke:** OG image asli components se banti hai (Playwright screenshot), runtime pe generate nahi hoti. Alag "shipping" page nahi banaya: Terms mein likha hai ki kuch ship nahi hota, sab range pe milta hai (Razorpay isi se maan leta hai). Safari (WebKit) yahan test nahi ho paya (system packages ke liye sudo chahiye); **real iPhone pe check karna hai.**
> **QA mein mila aur theek kiya:** 1920px aur Firefox pe hero ka "YOUR GAME." toot raha tha → title ab apne column ke hisaab se size hota hai · hero ki fog CSS blur se banti thi (slow phone pe har frame kharcha, 4x slow CPU pe 33ms frames) → gradient se, ab 16.7ms · inner pages pe 64px horizontal overflow → clip · package cards pe keyboard focus nahi dikhta tha → ring · footer mein doosra phone number pehle number ka link khol raha tha → alag link · phone pe /book ke package cards tang the → full-width box + chhoti eyebrow.
> **Test hua:** Chromium 8 viewports (360–1920) × 7 pages aur Firefox (390, 1440): koi overflow/console error/broken image nahi · keyboard (skip link, focus rings, target Enter se, drawer focus trap + Esc pe focus wapas, FAQ) · reduced motion (koi intro nahi, sab turant dikhta hai) · touch swipe target ke upar bhi scroll karta hai, galti se shot nahi chalta.
- About/Contact, Terms, Privacy, Cancellation & Refund (Razorpay KYC checklist ke hisaab se) · 404
- OG/preview image, favicon set, meta tags, LocalBusiness schema
- QA: phones (360–430px), tablet, desktop · Chrome, Safari, Firefox · keyboard · reduced motion · mid-range Android pe smoothness · console errors · Playwright screenshots
- Focus visual finish aur real smoothness pe rahega, Lighthouse score chase nahi karenge
- ✅ **Review:** final polish list

### Phase 10: Demo deploy + client demo kit
- Netlify pe deploy (test mode), Neon, Resend, test calendar setup
- **Demo script for client:** site kholo → target shoot karo → Couple Date book karo → test UPI se pay karo → email aur calendar event dekho
- **Owner guide** (1 page): phone booking kaise daalein, din kaise block karein, BLOCK event, reschedule, reminder settings
- ✅ **Review** → phir client demo

### Go-live (client approval + KYC ke baad)
- Domain connect · client ke accounts (Netlify, Neon, Resend + domain SPF/DKIM, Google "Trix Bookings" calendar + service account share)
- Razorpay live keys, live webhook, auto-capture ON, hume team access
- Placeholders ki jagah real info + real photos (agar mili) · bookings switch ON
- **Ek real payment karke test → refund** → LIVE ✅

---

## 10. Quality bar (har phase pe lagu)
- Mobile-first design. Zyaadatar traffic Instagram aur WhatsApp se aayega.
- Images lazy-load, AVIF/WebP · fonts self-hosted · animations GPU-friendly (transform/opacity)
- Accessibility: contrast AA, focus states, alt text, keyboard se booking ho sake, reduced motion
- Kuch bhi "generic" na dikhe: koi stock icon pack nahi, saare icons apne custom SVG

## 11. Placeholders (demo pe client se confirm karenge)
Lanes/capacity · session ki length · weekly off · primary number/WhatsApp · **poora address** · business email · minimum age policy · cancellation policy wording · guns ki technical specs (agar dikhani hain)

## 12. Risks
| Risk | Plan |
|---|---|
| Stock mein Indian airgun photos kam hain | Action close-ups wali art direction + gun blueprints. Real photos baad mein swap. |
| Razorpay ki "weapons" category | Copy experience-focused rahegi. Category recreation. Backup gateway Cashfree, code gateway-agnostic. |
| Netlify Free ki limits | Images optimized rahengi. Traffic badha to paid plan. |
| Logo trace ki quality | Geometric parts haath se banenge, sirf rifles aur wordmark trace honge, phir manually cleanup |
