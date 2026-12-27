# Presentation guide

## Slides

1. **Title.** Pošteni Majstor, your names.
2. **The problem.** Tell one true story from your family: the quote, the final price, what they could do about it. Then show the facts from [EVIDENCE.md](EVIDENCE.md), which also has a ready opening. Do not invent statistics.
3. **Why normal reviews fail.** Fake accounts, fear of revenge, deleted complaints.
4. **Our solution.** Real job → both review blind → permanent record. Show a review with "Quoted 40 KM, Paid 120 KM".
5. **Live demo.**
6. **Social responsibility.** Protects people with little money or knowledge, gives honest handymen a fair chance and makes prices transparent, so older people and others who are easy to pressure are not overcharged.
7. **How it is built.** React, TypeScript and Tailwind → Node.js and Express → SQLite.
8. **Limits and next steps.** Say openly what can still be cheated.

## Demo script (about 6 minutes)

**Before you start**

1. Run `npm run seed`, then `npm run dev`.
2. Open a **normal window** for the customer and a **private window** for the handyman. If you log in to both accounts in the same window, the app treats them as the same person and the review counts 0%.

**Steps**

1. **The problem.** Open Senad's profile: red score, 50% kept price, a reported problem. Read the "Toilet keeps running" review: quoted 40, paid 120.
2. **Find someone better.** On the start page, click a city on the map and compare handymen. Sort by "Free soonest": Senad is free today, Emir only in two weeks. Good handymen are rare and booked, so the app shows the waiting time openly. Open Emir's profile and drag the slider in "Previous work". Point out which photos are from real jobs and which are "not checked".
3. **The key moment.** Customer window: log in as `jelena@demo.ba` and open "New lamp and dimmer in the living room". Goran asks for 95 KM instead of 70 and explains why. She decides, not him. Approve it.
4. Handyman window: log in as `goran@demo.ba` and open the same job. Within four seconds it shows the approved price. Add a photo of the result and mark the work as finished. Then open his Dashboard and show the earnings chart and the calendar.
5. Customer window: a yellow number appears next to Saved within ten seconds. Jelena was waiting for Goran, and he is free earlier because he finished. Then confirm the price and write a review. It stays hidden. Then review from the handyman window, and both appear.
6. **Try to cheat.** Open Trust and let someone from the audience press the fake review buttons. Compare the two scores.
7. **Attack the database.** Run `npm run tamper` in a terminal and press "Check again". The page names the changed review.
8. End with your main message: the price you agreed is the price you pay.

Run `npm run seed` again after every rehearsal. Record a video of the demo as a backup.

## Questions you may get

**What happens when I click "Submit review"?**
`ReviewForm` calls `api.post`. Express matches `POST /api/jobs/:id/reviews`, checks who you are, validates the input, checks that you took part in the job and that reviews are open, then `appendReview` stores it with its hash.

**What is a hash chain?**
A hash is a fingerprint of text: change one letter and it is completely different. Each review's fingerprint includes the previous one, so changing an old review breaks every link after it.

**Is that a blockchain?**
No. It uses the same linking idea, but one server owns the data. We do not need many computers to agree.

**Why is the score not a normal average?**
With a normal average, one 5-star review beats fifty reviews averaging 4.8. We start everybody with two imaginary 3-star reviews, so a high score has to be earned.

**Where are passwords stored?**
Only as a salted scrypt hash. The salt is random, so two people with the same password have different hashes.

**How do you stay logged in?**
The server sends a random token in an httpOnly cookie, which JavaScript cannot read. The database stores only its hash.

**How do you stop SQL injection?**
Values are never pasted into SQL. We use `?` placeholders.

**Why validate on the server when the form already does?**
Anyone can skip the form and send a request directly.

**What do useState, useEffect and useContext do here?**
`useState` holds form values, `useEffect` loads data in `useFetch`, and `useContext` shares the logged-in user with every page.

**Why does useFetch have `isCurrent`?**
If you change a filter quickly, an old answer could arrive last. The flag makes us ignore it.

**Why TypeScript?**
`shared/types.ts` describes the data once. If the server changes a field, the client no longer compiles.

**Why SQLite?**
It is one file, needs no installation and is enough here. For many users at once we would move to PostgreSQL.

**How does the other window update by itself?**
`JobPage` gives `useFetch` a refresh time, so it asks the server again every four seconds. WebSockets would be faster, but this is simpler and enough here.

**How do you stop double booking?**
Each offer has a start date and a number of days. When a customer accepts, the server checks again that all those days are still free. If somebody else was faster, it answers 409 and the handyman has to suggest new days.

**What if the handyman changes the price just before I accept?**
A changed offer is a new row with a new id. Accepting the old id fails, so you never agree to a price you did not see.

**Is hiding a menu link enough to separate the two roles?**
No. Anyone can call the API directly, so `requireUser(req, 'handyman')` checks the role on the server. The tests prove it.

**How is the earnings chart made?**
Without a chart library. The server sends one line per finished job. `EarningsChart` groups them by the start of the date ("2026-12" or "2026") and sets the height of each bar in percent.

**How is the map made?**
It is one SVG path. `projectCity` turns latitude and longitude into x and y, using the same formula that made the outline.

**How are photos handled?**
The browser shrinks them on a canvas, which also removes the GPS location. The server checks that the content really is a JPEG and stores it in the database.

**How does the waiting list know that somebody is free earlier?**
When you join, we save the free day you were told. Later we compare it with the first free day right now. If today's answer is earlier, you get the message, so no background job is needed.

**Can a handyman upload photos of somebody else's work?**
Yes, nobody can check older photos. That is why they say "not checked" and never change the score. Only photos from finished jobs on this site get the green mark.

**How does the before and after slider work?**
Two images lie on top of each other. An invisible range input sets a number from 0 to 100, and CSS `clip-path` hides that part of the top image.

**How is the usual price calculated?**
From the first quote of every finished job with the same exact task, or of the whole service if there are fewer than 3. It is without materials, urgent extra or later changes. We sort the prices, keep the middle half and take the average, so one extreme price changes little (`server/services/prices.ts`).

**What happens when a handyman cancels?**
In one transaction the job opens again, the offer is deleted and the cancellation is saved for the profile (`cancelByHandyman` in `server/services/reliability.ts`). Other offers stay, so the customer can choose again right away.

**What if somebody lies about a no-show?**
It can only be reported from the agreed day on, and the accused person can object. Then it is shown as contested and not as a no-show. We cannot prove who was there, which is a limit we should say openly.

**What if both agree on another day by phone?**
One of them suggests the new day on the site and the other accepts it. Nobody can accept their own suggestion, and the server checks that the handyman is free (`server/services/dayChanges.ts`).

**How do reminders work without SMS?**
The server creates a calendar file in the iCalendar format (`server/services/calendarFile.ts`). The phone saves it and reminds the customer by itself, for free.

**What if a customer uses the guarantee for something the handyman did not break?**
The handyman can decline with a written reason. The profile shows fixed, declined and ignored requests separately.

**Who can see a building group?**
Only customers who typed its invite code. The code is random, and the server limits how often somebody can try. Neighbours see the price, but never the phone number or the job page of the one who posted it.

**Why do people call instead of chatting on the site?**
Many handymen do not like computers. The site keeps only what must be written down: price, day, materials and guarantee. Everything else is easier by phone or Viber.

**What if the customer lies about what they paid?**
Both sides write down the amount. If the numbers differ, the payment is disputed and does not count for or against anybody (`server/services/payments.ts`). Try it with Damir's job "Lights in the hallway": log in as `emir@demo.ba` and open Find jobs.

**When does somebody get a warning, and why these numbers?**
Disputes with at least 3 different people, in at least 20% of their payments (`hasDisputePattern` in `shared/trust.ts`). Counting people stops one angry person from flagging somebody. The percentage protects people with long careers. The numbers are our choice and should be adjusted with real data.

**What if the handyman never answers?**
After 14 days the customer's amount counts. Otherwise a handyman could hide an overcharge by staying silent.

**Who can see the customer's address?**
The customer, and the handyman they chose, only while the job is in progress. `canSeeAddress` in `server/services/jobs.ts` decides it, so the address never even reaches anybody else's browser.

**How do urgent jobs work?**
The customer offers an extra amount. The server adds it to every offer and refuses a start date later than tomorrow. The extra is visible before anybody agrees, so it is not a surprise at the door.

**Is it fair that people with more money get help faster?**
A good question. The extra is optional, urgent jobs can offer 0 KM and still get the same place in the list, and the amount does not change the order.

**Is the simulator real?**
Yes. It imports `shared/trust.ts`, the same file the server uses for real scores.

**Can it still be cheated?**
Yes, by two friends with separate phones. We made it cost more and count less. Claiming it is impossible would be dishonest.

**Can a fake handyman make fake customers look experienced?**
Not from the same browser: `reputation.ts` only counts reviewed people who never shared a device with the reviewer. With another device or a private window it still works, but every fake customer needs two full jobs. Phone verification by SMS and finding groups that only review each other would be the next steps.

## Splitting the preparation

Everyone must know the whole project, so explain these parts to each other:

1. Login and registration: `server/auth.ts`, `AuthProvider.tsx`
2. Job flow: `server/routes/jobs.ts`, `JobPage.tsx`, `PriceAgreement.tsx`, `MonthCalendar.tsx`
3. Trust system: `shared/trust.ts` and `server/services/`
4. Handyman dashboard: `DashboardPage.tsx`, `EarningsChart.tsx`, `server/services/calendar.ts`
5. Photos and saved handymen: `WorkGallery.tsx`, `SavedPage.tsx`, `server/services/work.ts`, `server/services/saved.ts`
6. React basics: `useRoute.ts`, `useFetch.ts`, `useSubmit.ts`
