# RouteBook — Car Rental Booking System

A self-contained car rental booking system: a customer-facing site for
browsing, checking availability and booking, plus an admin dashboard for
fleet, bookings and reporting. No build step, no server, no external
services — open the HTML files in a browser and it runs.

## Running it

Just open `index.html` in a browser. Because it reads/writes
`localStorage`, some browsers restrict that for pages opened directly
from disk (`file://`) — if you see a blank vehicle grid, serve the folder
locally instead, e.g.:

```bash
cd car-rental-system
python3 -m http.server 8000
```

Then visit `http://localhost:8000/index.html` (customers) and
`http://localhost:8000/admin.html` (admin).

## Pages

- **`index.html`** — Customer site
  - Browse the fleet, filter by category, max daily rate, and date range
  - Live availability badges per vehicle for the selected dates
  - Book a vehicle: enter your details, see the total cost calculated
    from the daily rate × number of days, and get an instant digital
    confirmation (a "ticket" with a confirmation code) that can be
    downloaded as a `.txt` file or printed
  - "Find my booking" — look up any past booking by confirmation code

- **`admin.html`** — Admin dashboard (demo password: `admin123`, set in
  `js/storage.js` under `CONFIG.adminPassword` — this is a client-side
  demo lock, not real authentication; don't reuse this pattern for
  anything with real user data)
  - **Fleet** — add, edit, and remove vehicles (make, model, year,
    category, plate, seats, transmission, daily rate, status); quick
    stats on fleet size, availability, and vehicles out today
  - **Bookings** — view every booking, filter by status/date, mark a
    booking completed or cancel it (cancelling frees the vehicle back up)
  - **New reservation** — create a booking on a customer's behalf
    (walk-in / phone bookings), with the same availability + pricing
    checks as the customer flow
  - **Reports** — pick a date range and generate revenue, booking count,
    average booking value, and a per-vehicle utilization breakdown
    (with a simple bar chart), then export the whole report as CSV

## Data model

Everything lives in the browser's `localStorage` (see `js/storage.js`):

- **Vehicle**: `id, make, model, year, category, plate, seats,
  transmission, dailyRate, status (available | maintenance | retired), notes`
- **Booking**: `id, confirmationCode, vehicleId, customerName, email,
  phone, startDate, endDate, totalCost, status (confirmed | completed |
  cancelled), source (customer | admin), createdAt`

Availability is computed on the fly: a vehicle is bookable for a date
range if its status is `available` and it has no other `confirmed`
booking whose date range overlaps.

The app seeds a small sample fleet and a few sample bookings the first
time it runs, so both pages have something to look at immediately. To
reset all data, clear `localStorage` for the page (or open dev tools →
Application → Local Storage → delete the `crs_*` keys).

## Customizing

- Currency, minimum rental length, and company name are set once in
  `CONFIG` at the top of `js/storage.js`.
- Colors, fonts, and layout live in `css/style.css` as CSS custom
  properties at the top of the file.
- Vehicle categories offered in the admin "add vehicle" form are in the
  `<select id="vf-category">` in `admin.html` — add more `<option>`s as
  needed.

## Project structure

```
car-rental-system/
├── index.html        Customer site (browse, filter, book, look up)
├── admin.html         Admin dashboard (fleet, bookings, reports)
├── css/
│   └── style.css      Shared design system + layout
├── js/
│   ├── storage.js      Data layer (localStorage), availability logic
│   ├── app.js          Customer page behavior
│   └── admin.js        Admin page behavior
└── README.md
```
