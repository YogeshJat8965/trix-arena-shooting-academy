# Bhaiya session: aakhri live check (~45 min)

**Kab:** push ke baad, jab main live verify kar dun. Aap aur bhaiya call/saath mein. Main bhi saath rahunga (aap mujhe har step ka result batana).
**Kya chahiye:** bhaiya ka phone (UPI) + unki Outlook, aapka laptop, Trix Bookings calendar (aapke phone pe)
**Niyam:** har asli payment baad mein **refund**. Test bookings mein customer email **aapka** daalna (jaise `aapka+1@gmail.com`).

## 1. Admin password (5 min)
1. Aap kholo `https://trixarena.in/owner/<OWNER_KEY>` → **Email the link**
2. Bhaiya: Outlook mein "Set your owner page password" mail (spam bhi dekhna) → link kholna → strong password (10+ akshar, letters + numbers) → save
3. ✅ Admin page khula. Reception ke phone/laptop pe bhi isi link se login → bookmark / home screen

## 2. Asli payments (bhaiya ke phone se, 20 min)
| # | Bhaiya karenge | Hum dekhenge |
|---|---|---|
| 2.1 | Solo Shooter, **Pay in full** (UPI) | Pass "Lane booked". Aapko confirmation mail (Inbox, spam nahi). Bhaiya ko "New booking" mail. Calendar mein laal event, sahi time. Admin pe "Paid in full" |
| 2.2 | **₹500 advance** | Pass + mail pe "₹1,499 at the counter". Calendar title mein "DUE ₹1,499". Admin pe "Due ₹1,499" |
| 2.3 | **₹1,000 advance**, pay hote hi **app/tab band** | 1-2 min mein booking apne aap confirm (webhook). Razorpay → Webhooks → delivery logs mein 200 |
| 2.4 | Ek booking mein UPI app mein **cancel** | Paisa nahi kata. Website "try again". Admin pe kuch nahi |
| 2.5 | Ek booking **2-3 mahine aage** ki date pe ("Later date? Open the calendar") | Calendar mein mahine badlein, din chunte hi slots dikhein, booking normal |
| 2.6 | 2.1 wali bhaiya ki email mein **"WhatsApp <naam>"** aur **"Share to group"** | Customer ki chat message bhar ke khule. Group chun ke Send. Message mein sahi date/code/due + Maps link |

## 3. Counter aur calendar (10 min)
| # | Karna | Dekhna |
|---|---|---|
| 3.1 | Admin pe 2.2 wali booking → **Cash** | "Paid · Cash", calendar se "DUE" hata |
| 3.2 | 2.3 wali → **Online** | "Paid · Online" |
| 3.3 | Calendar mein 2.1 ka event **drag** (doosra time) | Aapko "Booking moved" mail. Website + admin pe naya time |
| 3.4 | 2.2 ka event **delete** | "Booking cancelled" mail. Lane free. Admin pe "Cancelled" |
| 3.5 | Calendar mein ek **manual event** (walk-in) | Website pe us slot mein 1 lane kam. Phir event delete |
| 3.6 | 15 min baad | Netlify → Logs → Functions → `calendar-sync` chala hua |
| 3.7 | `hello@trixarena.in` pe kisi bhi email se mail | Bhaiya ki Outlook mein aaya |
| 3.8 | Admin pe **"+ New booking"**: (a) franchise, price badal ke, kuch cash diya; (b) walk-in, Not paid; (c) group: **3 lanes × 3 ghante** | Table mein "Desk" + note + due + "3 lanes", "1 PM–4 PM". Calendar mein **"DESK · 3 lanes · …"** event poore 3 ghante ka. Website pe un ghanton mein lanes kam. Zyada lanes maangne pe form mana kare |
| 3.9 | Admin table: Today / Upcoming / Past, search, total ki line, phone pe side-scroll | Sab sahi |
| 3.10 | Website pe address / "Directions" / Range Pass "Where" | Naya Maps pin khule |

## 4. Safai (10 min)
1. Razorpay → Transactions → har test payment → **Refund** (full)
2. Admin mein bacha kuch nahi dikhna chahiye. Test bookings DB se hatane ka exact SQL main dunga (Netlify → Database → SQL console)
3. Calendar mein bache test events delete. Delete se pehle **DB se booking hata dena**, warna "cancelled" mail jayegi
4. Bhaiya admin page pe **Change password** (naya password) → testing ke saare logins band. Reception pe dobara login

## 5. Launch ✅
- [ ] Upar ka sab green
- [ ] Purani Vercel site band (Vercel → project → Settings → Delete, ya domain hata do)
- [ ] Bhaiya + reception ke liye guide (main bana dunga): admin page, Cash/Online, calendar ke niyam (1 event = 1 lane, "BLOCK" = poora slot, all-day = band, hamesha "Trix Bookings" calendar), refund, advance ka niyam
- [ ] Link share 🎉
- [ ] Pehle 48 ghante: main Netlify logs dekhunga, aap Razorpay payments vs admin bookings milana
