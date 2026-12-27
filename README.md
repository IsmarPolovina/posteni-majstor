# Pošteni Majstor ("Honest Handyman")

A web app that connects people in Bosnia and Herzegovina with handymen, built around reviews that are hard to fake.

**The problem:** people often choose a handyman by word of mouth, get one price by phone and pay another at the door, or pay a deposit and never see the person again. Online reviews do not help much when anyone can write or buy them.

**The idea:** a review is tied to a real job, shows the quoted price next to the price paid, and can never be quietly changed.

## Run it

You need Node.js 22.18 or newer.

```bash
npm install
npm run seed
npm run dev
```

Open http://localhost:5173. All demo accounts use the password `demo1234`:

| Role | Email |
| --- | --- |
| Customers | `amra@demo.ba`, `marko@demo.ba`, `jelena@demo.ba`, `tarik@demo.ba` |
| Handymen | `emir@demo.ba`, `goran@demo.ba`, `ivan@demo.ba`, `senad@demo.ba`, `dino@demo.ba`, `nedim@demo.ba` |

| Command | What it does |
| --- | --- |
| `npm run dev` | Starts the API (port 4000) and the React app (port 5173) |
| `npm run phone` | Run it next to `npm run dev` to open the app on a phone in the same Wi-Fi (use the "Network" address it prints) |
| `npm run seed` | **Deletes all data** and loads the demo data |
| `npm run tamper` | Demo: secretly changes a review, so the Trust page can catch it |
| `npm test` | Runs the automated tests |
| `npm run lint` | Checks code style |
| `npm run build`, then `npm start` | Builds the app and serves everything from port 4000 |

## What it does

- Customers and handymen register with their city, and results show distance.
- Customers post a job, or ask a specific handyman directly. Handymen send offers.
- **Price agreement:** the quote is saved, and a higher price only counts after the customer approves it in the app.
- **Separate sides:** customers search for handymen, handymen search for jobs. The server enforces this, not only the menu.
- **Calendar:** every offer has a start date and a length. Accepting it books those days, and customers see when a handyman is free. Handymen can mark days off.
- **Earnings:** handymen see what they earned per month, per year and per job.
- **Saved handymen and waiting list:** customers keep good handymen for later and see a message when one is free earlier than expected.
- **Previous work:** each profile has a gallery with a before and after slider, grouped by service. Real jobs from this site are marked, and older work added by the handyman is labelled "not checked".
- Customers can add photos of what needs fixing or making when they post a job.
- Photos added by mistake can be removed while the job is still open or in progress. After that they stay as proof.
- Before and after photos, shrunk in the browser. This also removes the GPS location.
- An interactive map of Bosnia and Herzegovina shows where handymen are. It is our own SVG, so there is no map service.
- **Try to cheat:** a simulator on the Trust page where anyone can attack the score.
- **Usual price:** shows the normal range for the exact task, like "toilet repair", from finished jobs and only for the work. Every offer is marked as below, within or above it.
- **Agreed day and no-shows:** accepting an offer fixes the price and the day. If nobody comes, the customer reports it and the profile shows a no-show. Handymen can report a customer who was not home, and both can object.
- **Moving the day together:** either side suggests a new day, and it only counts when the other one agrees.
- **Backup when a handyman cancels:** the job opens again by itself with all other offers. The profile counts cancelled bookings.
- **Materials:** the offer lists every material and its price. The customer decides who buys each one, and the agreed price follows.
- **Guarantee:** a handyman can promise free repair of their own mistakes. The badge disappears if a request is ignored for 14 days.
- **Reminders:** yearly work like AC cleaning or a boiler service comes back two weeks before the date, with the same handyman if there was one. One tap adds it to the phone calendar, so the phone rings by itself.
- **My building:** neighbours join with an invite code, report shared problems and split the price.
- **Call or Viber:** after both sides agree, one tap starts a call or a Viber chat.
- **Private address:** street, floor, apartment and a note. Only the chosen handyman sees it, and only while the work is going on.
- **Payment check:** the customer writes what they paid and the handyman what they received. Different numbers open a dispute, which either side can settle.
- **Dispute warning:** disputes with 3 or more different people, in at least 20% of someone's payments, show a public warning. It works for customers and handymen.
- **Urgent jobs:** the customer can add extra money for a start today or tomorrow. It is part of the full price from the beginning.
- Phone numbers are shared only after an offer is accepted.
- Both sides review each other after the job.

## How cheating is made hard

| Cheat | Defence | Where in the code |
| --- | --- | --- |
| Fake reviews | Only the two people in a closed job can review, once each | `server/routes/jobs.ts` |
| Reviewing yourself | Accounts used from the same browser give a review with 0% weight | `shared/trust.ts` |
| Many reviews from one friend | Each repeat counts less, single-contact reviewers count half | `shared/trust.ts` |
| Making a reviewer look experienced with a fake second handyman | People reviewed from the same browser are not counted | `server/services/reputation.ts` |
| One perfect review ranks first | Bayesian average | `shared/trust.ts` |
| Revenge reviews | Reviews are hidden until both are written or 14 days pass | `server/services/reputation.ts` |
| Vanishing with a deposit | The customer can report it and review anyway | `server/routes/jobs.ts` |
| Ignoring a finished job | It closes by itself after 7 days | `server/services/jobs.ts` |
| Booking two customers for the same day | The second offer cannot be accepted until the handyman suggests new days | `server/services/calendar.ts` |
| Showing somebody else's work | Photos from real jobs are marked, all others say "not checked" and never change the score | `server/services/work.ts` |
| Not showing up | Reported from the agreed day on, and the handyman cannot cancel after that day to hide it | `server/services/reliability.ts` |
| Ignoring a guarantee | After 14 days the profile shows it in red | `server/services/guarantee.ts` |
| Hidden cost of materials | They are listed in the offer before anybody agrees | `server/services/materials.ts` |
| Raising the price | A new price needs the customer's approval, and the profile shows quoted, approved and paid | `server/services/priceChanges.ts` |
| Editing or deleting reviews | Database triggers and a SHA-256 hash chain | `server/services/reviewChain.ts` |

### Known limits

- The usual price of an exact task needs 3 finished jobs. Until then the whole service is used, which mixes small and big jobs.
- We cannot know who is right about a no-show. The other side can object, and then it is shown as contested.
- We do not send SMS, because that costs money. A phone reminder only works after the customer adds it to the phone calendar.
- The site cannot see cash. One dispute does not show who is lying, and somebody could still be flagged unfairly. That is why the warning says so.
- Addresses are stored as normal text in the database. A real product should encrypt them.
- Phone numbers must be unique, but they are not verified by SMS, because that costs money.
- The device check can be avoided with a second browser or phone.
- Two friends can still invent a job together. Weighting reduces the effect but does not remove it.
- The waiting list shows its message inside the app. It does not send emails or texts.
- The calendar works in whole days, so two small jobs on one day are not possible yet.
- Somebody with full database access could recalculate the whole hash chain. Publishing the latest fingerprint somewhere else every day would expose that.

Sources that show why this problem matters are in [docs/EVIDENCE.md](docs/EVIDENCE.md).

## Structure

```
shared/   types, constants, dates and the scoring rules (trust.ts), used by both sides
server/   Node.js + Express API
  routes/     receive requests, check input and permissions
  services/   the rules: jobs, calendar, earnings, saved handymen, photos, price changes, reputation, review chain
  scripts/    demo data, demo pictures and the tamper demo
  tests/      automated tests
client/   React + TypeScript + Tailwind
  pages/      one file per screen
  components/ reusable parts
  hooks/      useRoute, useFetch, useSubmit
  context/    who is logged in
```

The map outline is made from [Natural Earth](https://www.naturalearthdata.com) public domain data. Icons are from Lucide. The demo pictures are drawings made for this project, not photos of real jobs.

Data is stored in SQLite, which is built into Node.js, so there is no database to install.
