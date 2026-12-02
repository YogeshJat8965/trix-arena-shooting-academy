# Trix Arena: Launch Test Plan

Status: **Phase 1-6 (bhaiya ke bina wala hissa) ho gaya, 2 Dec 2026.** Fixes laptop pe hain, push baaki hai. Neeche "Nateeje" dekho.
Code: `main @ 6c132da` · Live: https://trixarena.in (link abhi kisi ko nahi diya)
Tareeka: **asli site + asli database pe testing**, aur aakhir mein poori safai.
Bhaiya wali testing (asli paisa, unki inbox) **abhi nahi**. Uski alag chhoti file baad mein banegi.

---

## 0. Niyam

### Abhi kya hoga, kya baad mein
| Abhi (bhaiya ke bina) | Baad mein: bhaiya session |
|---|---|
| Site/deploy ki sehat, automatic tests, security, speed, load | Asli payments (full, ₹500, ₹1000, tab band, cancel) |
| Booking flow Razorpay popup tak (live). Payment wale saare cases laptop pe Razorpay **test mode** se (fake paisa) | Booking confirm hone ke baad ki cheezein live pe: customer/owner emails, calendar event, webhook, Razorpay dashboard, refunds |
| Calendar mein manual event / BLOCK / all-day → website pe slots (aapke calendar access se) | Online booking ka event drag/delete → emails, 15-min sync |
| Admin page laptop pe (poora), live pe sirf link/lock check | Live admin: password set (link bhaiya ki Outlook mein), Cash/Online collect |
| Content, SEO, phones, browsers | Inbox mein mail aayi ya spam mein (bhaiya + aap) |

### Bug ki gambhirta
- 🔴 **Blocker:** paisa galat, booking galat/double, data leak, site down
- 🟠 **Major:** feature toota, ya customer atak jata hai
- 🟡 **Minor:** dikhne, wording, chhoti UX cheez

**Launch ka niyam:** 🔴 = 0 aur 🟠 = 0.

### Safety
1. **Automatic tests database khaali kar dete hain.** Isliye ye live DB pe **sirf ek baar, sabse pehle** chalenge, jab DB mein kuch keemti nahi hai.
2. **Hum koi asli payment nahi karenge.** Live pe Razorpay popup tak jayenge aur band kar denge. Paisa nahi katta.
3. **Bhaiya ko emails nahi jayengi.** Abhi ke kisi test se owner alert ya password mail trigger nahi hogi (live pe "Email the link" nahi dabayenge).
4. Secrets chat mein nahi. `DATABASE_URL` sirf thodi der laptop ki ek file mein, kaam ke baad delete.
5. Fixes jama karke ek saath deploy (har production deploy = 15 credits).
6. Har phase ke baad credits note.

### Kaun
🤖 = main · 👤 = aap · 👨‍💼 = bhaiya (sirf baad wale session mein)

---

## PHASE 1: Taiyari + production ki sehat
**Andaza:** ~30 min

| # | Kaam / check | Kaun | Pass kab |
|---|---|---|---|
| 1.1 | Live Razorpay keys wali file aur webhook secret sambhal ke rakhna (Netlify secrets dobara nahi dikhata) | 👤 | Safe |
| 1.2 | Latest deploy ka log | 👤→🤖 | Build green, `db:migrate: up to date.`, secrets-scan error nahi |
| 1.3 | DB tables: `bookings`, `owner_auth`, migrations (khaali) | 👤 | Dikhen |
| 1.4 | Pages (home, /book, policies, 404) aur availability API | 🤖 | 200, 14 din, demo mode off |
| 1.5 | `calendar-sync` function register aur uske logs | 👤 | Har 15 min chal raha |
| 1.6 | Admin: galat key → "isn't valid", sahi key → "Set a password". **"Email the link" nahi dabana** | 🤖 | Sahi |
| 1.7 | Credits baseline | 👤 | Note |
| 1.8 | `DATABASE_URL` (live) laptop ki ek gitignored file mein, sirf Phase 2 ke liye | 👤 | Ready |

---

## PHASE 2: Code, database aur paisa
**Andaza:** ~1.5 ghante · 🤖

| # | Check | Pass kab |
|---|---|---|
| 2.1 | Typecheck, lint, production build | 0 errors |
| 2.2 | Test setup ko asli Postgres ke liye taiyaar karna (abhi 4 test files sirf in-memory DB use karti hain) | Saari files `TEST_DATABASE_URL` le sakein |
| 2.3 | **Saare tests live DB pe, ek baar** (DB khaali hai) | Sab pass |
| 2.4 | **Race tests asli parallel connections pe:** 12 log, 4 lanes → exactly 4. Last lane ke 2 daavedaar → 1 | Kabhi overbooking nahi |
| 2.5 | Tests ke baad live DB phir se khaali, migrations table salamat | Saaf |
| 2.6 | Timezone (IST): 11:59 PM / 12:00 AM, beete slots, 30-min cutoff, 14-din window, admin ka "today" | Sahi |
| 2.7 | Paisa: full/₹500/₹1000 order amount, galat advance reject, webhook amount mismatch, late payment pe sirf diya hua refund, due, collect/undo | Sahi |
| 2.8 | Idempotency: confirm do baar, webhook do baar, browser + webhook saath → ek booking, ek set emails, ek calendar event | Duplicate nahi |
| 2.9 | **Code review**, line by line: payment, webhook, refund, hold/release, calendar sync + emails, admin login/session/reset, collect | Jo mile, bug list |
| 2.10 | `npm audit` + Next.js / React ke known security issues | High/critical = 0 |
| 2.11 | Backup/restore practice: `pg_dump` → local DB mein restore → data same | Steps note |
| 2.12 | Production mein test/dev raaste band: mock checkout, demo mode, outbox | Band |
| 2.13 | `DATABASE_URL` wali local file delete | Delete |

---

## PHASE 3: Security
**Andaza:** ~1.5 ghante · Live site pe, kuch tode bina

### 3A. Secrets aur access (🤖)
| # | Check | Pass kab |
|---|---|---|
| 3.1 | Live site ki saari JS/HTML mein koi secret nahi | 0 matches |
| 3.2 | Admin: galat key, bina login har owner API → 401, nakli/purani cookie → reject | Blocked |
| 3.3 | Cron endpoint bina key / galat key | Reject |
| 3.4 | Razorpay webhook: nakli signature, signature gayab | Reject, kuch nahi bana |
| 3.5 | **Kachra input** (har API): galat/past/15-din-baad date, band din, lamba naam, `<script>`, emoji, galat phone/package, galat advance (₹700, ₹0, ₹5000), extra fields, khaali/non-JSON body | 400 + saaf message, kabhi 500 nahi |
| 3.6 | CSRF: doosri site se request | Fail |
| 3.7 | Rate limit: ek visitor ke 3 se zyada hold nahi | 4th reject |
| 3.8 | Emails mein customer ka text escape (code + test) | Escaped |

Note: 3.5 aur 3.7 ke kuch inputs live pe "held" rows ya unpaid Razorpay orders bana sakte hain (paisa nahi katta). Kam se kam rakhenge, aur Phase 6 mein safai.

### 3B. Website ki suraksha (🤖)
| # | Check | Pass kab |
|---|---|---|
| 3.9 | Security headers: HSTS, nosniff, Referrer-Policy, clickjacking (frame-ancestors / X-Frame-Options), Permissions-Policy | Kami → fix list (Razorpay popup ke saath test) |
| 3.10 | `/owner`: noindex, robots disallow, no-store | Sahi |
| 3.11 | `trix-arena-shooting-academy.netlify.app` → `trixarena.in` (301), taaki Google mein do copy na hon | Fix list |
| 3.12 | HTTPS, http→https, www→apex | Sahi |

### 3C. Email domain
| # | Check | Kaun | Pass kab |
|---|---|---|---|
| 3.13 | SPF, DKIM, DMARC records live | 🤖 | Pass |
| 3.14 | `hello@trixarena.in` pe mail → ImprovMX **logs** mein "delivered" (bhaiya ko poochna nahi padega) | 👤 | Delivered |
| 3.15 | Resend dashboard: domain verified | 👤 | Verified |

### 3D. Accounts ki safai (👤)
| # | Kaam |
|---|---|
| 3.16 | Razorpay **test** keys regenerate (chat mein aayi thi), naye wale laptop ki `.env.local` mein |
| 3.17 | Purana Google Cloud project (`trix-arena`), purana service account, purana orange "Trix Bookings" calendar hatana |
| 3.18 | Kis account mein kiske paas access hai, list (Netlify, Google Cloud, GoDaddy, Razorpay, Resend, ImprovMX) |
| 3.19 | Netlify password badalna (bhaiya ke saath, kabhi bhi) |

---

## PHASE 4: Speed aur load (calendar ki dheemi loading samet)
**Andaza:** ~2 ghante

### 4A. Naapna (🤖)
| # | Naap |
|---|---|
| 4.1 | Slot list ka time: (a) garam, (b) function thanda, (c) **DB so raha** (5 min idle), (d) Google Calendar ka hissa |
| 4.2 | API mein `Server-Timing` header (DB / calendar / total), taaki har baar ka hisaab dikhe |
| 4.3 | Hold aur admin APIs ka time |
| 4.4 | Lighthouse (phone, slow 4G): Home + /book (Performance, Accessibility, Best Practices, SEO, LCP, CLS, JS size) |
| 4.5 | Preloader aur slow network pe pehli baar khulna |
| 4.6 | Netlify function ka region vs database ka region |

### 4B. Sudhar (naap ke baad, jo sach mein farak laaye)
| # | Sudhar |
|---|---|
| 4.7 | Google Calendar aur DB **saath-saath** padhna (abhi ek ke baad ek) |
| 4.8 | Slot list ke raaste se "pending emails" ka kaam hatana (15-min job karta hai) |
| 4.9 | Booking khulte hi slots **pehle se** mangwana |
| 4.10 | Loading pe skeleton |
| 4.11 | Region door ho to paas laana (agar free plan pe ho sake) |
| 4.12 | Lighthouse ke laal/peele points |

### 4C. Load / traffic (live)
| # | Test | Pass kab |
|---|---|---|
| 4.13 | 50-100 log ek saath slot list (Google limit ka dhyan) | 0 errors, time theek |
| 4.14 | Home + pages: 200 log ek saath (CDN se) | Tez, cache hit |
| 4.15 | "Ek slot, 20 log ek saath": **live pe nahi** (Razorpay orders banenge). Ye 2.4 mein asli Postgres pe ho chuka | Ho gaya |

➡️ **Deploy #1** (15 credits): Phase 2-4 ke saare fixes ek saath. Phir 1.2-1.4 dobara.

---

## PHASE 5: Features (bhaiya ke bina)
**Andaza:** ~2.5 ghante

### 5A. Booking flow, live (Razorpay popup tak)
| # | Scenario | Pass kab |
|---|---|---|
| 5.1 | 5 packages, duo ke naam, price | Sahi |
| 5.2 | Date strip, slot status (open/few/full/past), aaj ke beete slots | Sahi |
| 5.3 | Details validation | Saaf errors |
| 5.4 | Pay step: Full default, ₹500/₹1000 breakdown, option badalne pe naya order | Sahi |
| 5.5 | Razorpay popup **live** pe sahi amount + naam ke saath khule → band karo → "lane still held" | Sahi, paisa nahi |
| 5.6 | Hold timer 10 min → lane wapas. Back → lane free. Refresh beech mein. Do tab | Atakta nahi |
| 5.7 | Drawer + `/book` + `?package=` | Dono |

### 5B. Payment ke saare cases: laptop pe Razorpay **test mode** (fake paisa)
| # | Scenario | Pass kab |
|---|---|---|
| 5.8 | Full / ₹500 / ₹1000 test payment → Range Pass, due, non-refundable note | Sahi |
| 5.9 | Payment fail / cancel → dobara try | Sahi |
| 5.10 | Pay double-tap → ek order | Ek |
| 5.11 | Late payment (hold ke baad): lane free → confirm, lane gayi → Razorpay **test refund** + email (outbox) | Sahi |
| 5.12 | Range Pass: Save, Add to calendar, Share, Directions | Chale |
| 5.13 | Saari emails ka design (laptop ke outbox mein): confirmation full/advance, owner alert, moved, cancelled, refund, password | Sahi amount/time/links |

### 5C. Calendar, live (aapke calendar access se)
| # | Scenario | Pass kab |
|---|---|---|
| 5.14 | Trix Bookings mein manual event → live site pe us slot mein 1 lane kam (~30 sec) | Sahi |
| 5.15 | "BLOCK" title → slot full · All-day → din band · Event delete → wapas khule | Sahi |
| 5.16 | Personal calendar mein event → website pe koi asar nahi | Sahi |
| 5.17 | Test events turant hata dena (bhaiya ke phone pe reminder na aaye) | Saaf |

### 5D. Admin page (laptop pe poora, live pe sirf lock)
| # | Scenario | Pass kab |
|---|---|---|
| 5.18 | Setup link, kamzor password reject, login 1 saal, F5, browser band/khol | Sahi |
| 5.19 | Galat password → lock nahi. Forgot → purana link dead. Change → doosra device logout | Sahi |
| 5.20 | Today/Upcoming/Past, search, "Due today", Cash/Online, Undo, 2 device, auto-refresh, Refresh | Sahi |
| 5.21 | Live: galat key, bina login API 401 (3.2 mein) | Sahi |

### 5E. Devices, content, SEO
| # | Check | Kaun |
|---|---|---|
| 5.22 | Android Chrome + iPhone Safari: preloader, hero zoom, menu, guns draw, swipe, booking flow | 👤 |
| 5.23 | Desktop: Chrome, Firefox, Edge (+ Safari agar ho). Screen 360px se 1920px | 🤖👤 |
| 5.24 | Terms, Privacy, Refund policy, FAQ, footer, contact, WhatsApp/call, Maps link, timings | 🤖👤 |
| 5.25 | 404, page titles, WhatsApp share image, favicon, sitemap, robots | 🤖 |
| 5.26 | Accessibility basics: keyboard se booking, labels, contrast | 🤖 |

➡️ **Deploy #2** (agar Phase 5 mein bugs mile): fixes ek saath, phir affected checks dobara.

---

## PHASE 6: Safai + bhaiya session ki taiyari
**Andaza:** ~30 min

| # | Kaam | Kaun |
|---|---|---|
| 6.1 | Live DB se hamare test ke "held/released" rows hatana (exact SQL main dunga) | 🤖👤 |
| 6.2 | Calendar se bache test events | 👤 |
| 6.3 | Bug list: 🔴 0, 🟠 0? Minor list ready | 🤖 |
| 6.4 | Credits ka hisaab | 👤 |
| 6.5 | **Bhaiya session ki chhoti file** (`BHAIYA-SESSION.md`): kya karna hai, kis order mein, kya dekhna hai, aakhir mein safai + launch | 🤖 |

**Bhaiya session mein (baad mein, aap dono connect karke):** admin password set (unki Outlook se), 4-5 asli payments, emails, calendar event + drag/delete + 15-min sync, admin Cash/Online, webhook logs, refunds, phir test bookings ki safai, reception device pe login, purani Vercel site band, guide, launch, 48 ghante nigrani.

---

## Emergency plan
1. **Kuch toota:** Netlify → Deploys → pichhla achha deploy → **Publish deploy** (free, 1 minute)
2. **Booking band karni ho:** `NEXT_PUBLIC_BOOKINGS=off` + redeploy (15 credits)
3. **DB galti:** Netlify ke roz ke backups (3 din) → Restore

## Credits (abhi 276)
| Kaam | Credits |
|---|---|
| Deploy #1 (Phase 2-4 fixes) | 15 |
| Deploy #2 (Phase 5 fixes, agar) | 15 |
| Testing traffic + load | ~5 |
| **Abhi ka kul** | **~20-35** |
| Bhaiya session ke baad hotfix (agar) | +15 |

## Bug list (testing ke dauran bharegi)
| ID | Check | Kya hua | Gambhirta | Fix | Pass? |
|---|---|---|---|---|---|
| B1 | 1.4 / 4 | Pages Netlify cache se, phir bhi kabhi 0.7-1.6s. Wajah: Netlify ka har edge server apna cache rakhta hai; kam traffic pe naya server "miss" karta hai (ek connection pe doosri request: 650ms → 230ms hit). Netlify ki banawat | 🟡 | Traffic ke saath khud behtar. Domain setup badalne se fayda nahi (naapa) | n/a |
| B2 | 3.11 | `*.netlify.app` → `trixarena.in` redirect nahi (canonical sahi tha) | 🟡 | `netlify.toml` 301 redirect | Push ke baad |
| B3 | 3.9 | Headers gayab: clickjacking, Referrer-Policy, Permissions-Policy | 🟡 | `next.config.ts` headers | Laptop ✅, push ke baad live |
| B4 | 5.25 | Share image 463KB (WhatsApp ~300KB se badi ka preview aksar nahi dikhata) | 🟠 | `og.jpg` 91KB | Laptop ✅, push ke baad live |
| B5 | 5.25 | 404 ka title curl mein nahi | — | Bug nahi (Next.js baad mein daalta hai) | n/a |
| B6 | 4.4 | Netlify har visitor ke page mein toolbar script (`/.netlify/scripts/hud`, 36KB, ~470ms) daal raha | 🟡 | Netlify setting (aapka kaam) | Push ke baad check |
| B7 | 4.4 | Home Lighthouse (phone) 43: LCP 5.7s (preloader ka jaan-boojh ke wait + server), TBT 1.9s, HTML 873KB (guns ki SVG + Next data) | 🟡 | Abhi nahi (guns animation pe risk). Launch ke baad optimize | n/a |
| B8 | 4.1 | Slot list ek-ek karke: calendar → DB → pending-email check | 🟠 | Saath-saath + `Server-Timing` + drawer khulte hi slots prefetch (slot step pe 12-46ms mein dikhe) | Laptop ✅ |
| B9 | testing | B8 ke pehle version mein calendar drag ke baad ek request purana hisaab dikha sakti thi (test ne pakda) | 🟠 | Calendar ne kuch badla to DB dobara padhna | ✅ 49/49 |
| B10 | 5.20 | Admin "Today 0 bookings" phone pe 2 lines | 🟡 | Tile "Bookings today" + number | ✅ |
| B11 | 5.8 | Laptop ki Razorpay **test** keys ab 401 (badli/band) | 🟡 | Naye test keys `.env.local` mein (aapka kaam, optional) | — |
| B12 | 2.10 | Sirf developer tools mein 10 vulnerabilities (live code mein 0) | 🟡 | Live pe asar nahi | n/a |
| B13 | 2.11 | Laptop ka `pg_dump` v16; Netlify DB shayad v17 | 🟡 | Zaroorat pe naya client ya Netlify backups | n/a |

## Nateeje (2 Dec 2026)
- **Phase 1:** pages, APIs, naya code live, demo off, admin lock ✅
- **Phase 2:** 49 tests in-memory + **asli Postgres** pe ✅. Race tests 5 baar ✅. Naya: browser + webhook ek saath, IST aadhi raat, 30-min cutoff. Purane UPI data + beech wale admin table pe migrations ✅. Backup → restore → CSV ✅. Code review: 🔴/🟠 nahi. Live dependencies: 0 vulnerabilities ✅
- **Phase 3:** live JS mein 0 secrets. 30+ hostile inputs → sab 400 (koi 500 nahi). Nakli webhook / CSRF / galat admin key / cron → reject. Rate limit (4th hold 429), email escaping ✅. HTTPS, redirects, noindex, robots ✅. SPF / DKIM / DMARC / MX ✅
- **Phase 4:** Lighthouse home 43 / book 83 (Accessibility 93/96, Best Practices 100, SEO 100). DB so raha: pehli request 1.4s. Load: 535 API requests 50 ek saath → 0 fail (p50 0.68s). B8/B9 theek
- **Phase 5:** phone + desktop poora flow (prefetch, Full default, ₹1,000 switch, checkout amount, pass, back = lane free, admin setup / login / Online / Undo / search) ✅. SEO / meta / sitemap / JSON-LD / contact links ✅
- **Live DB:** mere tests ne live DB mein kuch nahi likha (saare live inputs reject hue, load test sirf padhta hai)
- **Note:** 100-connection load test ke baad mere network ka IPv6 (NAT64) raasta `trixarena.in` ke liye kuch der ruka. Site IPv4 pe theek chal rahi thi. Aage live pe bhaari load test nahi
