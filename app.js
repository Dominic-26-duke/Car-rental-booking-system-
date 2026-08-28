/* ============================================================
   RouteBook — app.js (customer experience)
   ============================================================ */

(function () {
  CRS.seed();

  const els = {
    grid: document.getElementById("vehicleGrid"),
    empty: document.getElementById("emptyState"),
    category: document.getElementById("f-category"),
    maxPrice: document.getElementById("f-maxprice"),
    start: document.getElementById("f-start"),
    end: document.getElementById("f-end"),
    searchBtn: document.getElementById("f-search"),
    resetBtn: document.getElementById("f-reset"),
    resultCount: document.getElementById("resultCount"),

    modalBackdrop: document.getElementById("bookModal"),
    modalClose: document.getElementById("bookModalClose"),
    bookForm: document.getElementById("bookForm"),
    bkVehicleId: document.getElementById("bk-vehicleId"),
    bkVehicleLabel: document.getElementById("bk-vehicleLabel"),
    bkStart: document.getElementById("bk-start"),
    bkEnd: document.getElementById("bk-end"),
    bkName: document.getElementById("bk-name"),
    bkEmail: document.getElementById("bk-email"),
    bkPhone: document.getElementById("bk-phone"),
    bkTotal: document.getElementById("bk-total"),
    bkError: document.getElementById("bk-error"),
    bkSubmit: document.getElementById("bk-submit"),

    confirmBackdrop: document.getElementById("confirmModal"),
    confirmClose: document.getElementById("confirmModalClose"),
    ticket: document.getElementById("ticket"),
    downloadBtn: document.getElementById("downloadTicket"),
    printBtn: document.getElementById("printTicket"),

    lookupForm: document.getElementById("lookupForm"),
    lookupCode: document.getElementById("lookup-code"),
    lookupResult: document.getElementById("lookupResult"),

    toast: document.getElementById("toast"),
  };

  const CAR_ICON = `
    <svg viewBox="0 0 120 70" fill="none" xmlns="http://www.w3.org/2000/svg">
      <path d="M8 46 L18 24 Q22 16 34 16 H82 Q94 16 98 24 L108 46" stroke="#F4B400" stroke-width="4" stroke-linecap="round" fill="none"/>
      <rect x="4" y="44" width="112" height="16" rx="6" fill="#F4B400"/>
      <circle cx="30" cy="60" r="9" fill="#1E2328" stroke="#EDEBE6" stroke-width="3"/>
      <circle cx="90" cy="60" r="9" fill="#1E2328" stroke="#EDEBE6" stroke-width="3"/>
      <path d="M28 24 L34 40 H86 L92 24" stroke="#0F6E6E" stroke-width="3" fill="none"/>
    </svg>`;

  function toast(msg, isError) {
    els.toast.textContent = msg;
    els.toast.classList.toggle("error", !!isError);
    els.toast.classList.add("show");
    clearTimeout(toast._t);
    toast._t = setTimeout(() => els.toast.classList.remove("show"), 3200);
  }

  function todayStr() {
    return new Date().toISOString().slice(0, 10);
  }

  function populateCategoryFilter() {
    const cats = Array.from(new Set(CRS.getVehicles().map((v) => v.category))).sort();
    els.category.innerHTML =
      '<option value="">All categories</option>' +
      cats.map((c) => `<option value="${c}">${c}</option>`).join("");
  }

  function currentFilters() {
    return {
      category: els.category.value,
      maxPrice: els.maxPrice.value ? Number(els.maxPrice.value) : null,
      start: els.start.value,
      end: els.end.value,
    };
  }

  function badgeForVehicle(v, filters) {
    if (v.status === "maintenance") return { cls: "badge-maintenance", text: "In maintenance" };
    if (v.status === "retired") return { cls: "badge-retired", text: "Retired" };
    if (filters.start && filters.end) {
      const ok = CRS.isVehicleAvailable(v.id, filters.start, filters.end);
      return ok
        ? { cls: "badge-available", text: "Available" }
        : { cls: "badge-booked", text: "Booked these dates" };
    }
    return { cls: "badge-available", text: "In fleet" };
  }

  function renderGrid() {
    const filters = currentFilters();
    let vehicles = CRS.getVehicles().filter((v) => v.status !== "retired");

    if (filters.category) vehicles = vehicles.filter((v) => v.category === filters.category);
    if (filters.maxPrice != null) vehicles = vehicles.filter((v) => v.dailyRate <= filters.maxPrice);

    // Sort: available-for-dates first, then by price
    vehicles.sort((a, b) => {
      if (filters.start && filters.end) {
        const aOk = CRS.isVehicleAvailable(a.id, filters.start, filters.end);
        const bOk = CRS.isVehicleAvailable(b.id, filters.start, filters.end);
        if (aOk !== bOk) return aOk ? -1 : 1;
      }
      return a.dailyRate - b.dailyRate;
    });

    els.resultCount.textContent = `${vehicles.length} vehicle${vehicles.length === 1 ? "" : "s"}`;

    if (vehicles.length === 0) {
      els.grid.innerHTML = "";
      els.empty.style.display = "block";
      return;
    }
    els.empty.style.display = "none";

    els.grid.innerHTML = vehicles
      .map((v) => {
        const badge = badgeForVehicle(v, filters);
        const canBook = v.status === "available" &&
          (!filters.start || !filters.end || CRS.isVehicleAvailable(v.id, filters.start, filters.end));
        return `
        <div class="vcard">
          <div class="vcard-art">${CAR_ICON}</div>
          <div class="vcard-body">
            <div class="vcard-title">
              <span>${v.make} ${v.model}</span>
              <span class="muted" style="font-size:13px;font-family:var(--font-body);font-weight:500;">${v.year}</span>
            </div>
            <div class="vcard-sub">
              <span>${v.category}</span> · <span>${v.seats} seats</span> · <span>${v.transmission}</span>
            </div>
            <div class="flex gap-8" style="align-items:center;">
              <span class="plate">${v.plate}</span>
              <span class="badge ${badge.cls}">${badge.text}</span>
            </div>
            <div class="vcard-rate">${CRS.money(v.dailyRate)} <span>/ day</span></div>
            <div class="vcard-footer">
              <button class="btn btn-primary btn-block" data-book="${v.id}" ${canBook ? "" : "disabled"}>
                ${v.status !== "available" ? "Unavailable" : canBook ? "Book now" : "Not free these dates"}
              </button>
            </div>
          </div>
        </div>`;
      })
      .join("");

    els.grid.querySelectorAll("[data-book]").forEach((btn) => {
      btn.addEventListener("click", () => openBookingModal(btn.getAttribute("data-book")));
    });
  }

  // ---------- booking modal ----------
  function openBookingModal(vehicleId) {
    const v = CRS.getVehicle(vehicleId);
    if (!v) return;
    const filters = currentFilters();
    els.bkVehicleId.value = vehicleId;
    els.bkVehicleLabel.textContent = `${v.make} ${v.model} (${v.year}) — ${CRS.money(v.dailyRate)}/day`;
    els.bkStart.value = filters.start || todayStr();
    els.bkEnd.value = filters.end || "";
    els.bkStart.min = todayStr();
    els.bkEnd.min = els.bkStart.value;
    els.bkError.style.display = "none";
    els.bkError.textContent = "";
    updateBookingTotal();
    els.modalBackdrop.classList.add("open");
  }

  function closeBookingModal() {
    els.modalBackdrop.classList.remove("open");
    els.bookForm.reset();
  }

  function updateBookingTotal() {
    const v = CRS.getVehicle(els.bkVehicleId.value);
    if (!v || !els.bkStart.value || !els.bkEnd.value) {
      els.bkTotal.textContent = "—";
      return;
    }
    if (CRS.toDate(els.bkEnd.value) <= CRS.toDate(els.bkStart.value)) {
      els.bkTotal.textContent = "—";
      return;
    }
    const days = CRS.daysBetween(els.bkStart.value, els.bkEnd.value);
    els.bkTotal.textContent = `${CRS.money(days * v.dailyRate)} (${days} day${days === 1 ? "" : "s"})`;
  }

  els.bkStart.addEventListener("change", () => {
    els.bkEnd.min = els.bkStart.value;
    updateBookingTotal();
  });
  els.bkEnd.addEventListener("change", updateBookingTotal);

  els.bookForm.addEventListener("submit", (e) => {
    e.preventDefault();
    const vehicleId = els.bkVehicleId.value;
    const v = CRS.getVehicle(vehicleId);
    const start = els.bkStart.value;
    const end = els.bkEnd.value;
    const name = els.bkName.value.trim();
    const email = els.bkEmail.value.trim();
    const phone = els.bkPhone.value.trim();

    function fail(msg) {
      els.bkError.textContent = msg;
      els.bkError.style.display = "block";
    }

    if (!v) return fail("That vehicle is no longer available.");
    if (!start || !end || CRS.toDate(end) <= CRS.toDate(start)) {
      return fail("Please choose a valid date range (return date after pick-up date).");
    }
    if (CRS.toDate(start) < CRS.toDate(todayStr())) {
      return fail("Pick-up date can't be in the past.");
    }
    if (!name || !email || !phone) {
      return fail("Please fill in your name, email and phone number.");
    }
    if (!CRS.isVehicleAvailable(vehicleId, start, end)) {
      const conflict = CRS.conflictingBooking(vehicleId, start, end);
      return fail(
        conflict
          ? `This vehicle is already booked ${CRS.prettyDate(conflict.startDate)} – ${CRS.prettyDate(conflict.endDate)}. Try different dates.`
          : "This vehicle isn't available right now."
      );
    }

    const days = CRS.daysBetween(start, end);
    const booking = {
      id: CRS.genId("BKG"),
      confirmationCode: CRS.genConfirmationCode(),
      vehicleId,
      customerName: name,
      email,
      phone,
      startDate: start,
      endDate: end,
      totalCost: days * v.dailyRate,
      status: "confirmed",
      source: "customer",
      createdAt: new Date().toISOString(),
    };
    CRS.upsertBooking(booking);
    closeBookingModal();
    renderGrid();
    showConfirmation(booking, v);
    toast("Booking confirmed! Your ticket is ready below.");
  });

  els.modalClose.addEventListener("click", closeBookingModal);
  els.modalBackdrop.addEventListener("click", (e) => {
    if (e.target === els.modalBackdrop) closeBookingModal();
  });

  // ---------- confirmation ticket ----------
  function ticketHtml(booking, vehicle) {
    return `
      <div class="eyebrow">Booking confirmation</div>
      <div class="ticket-code">${booking.confirmationCode}</div>
      <dl class="ticket-grid">
        <dt>Vehicle</dt><dd>${vehicle.make} ${vehicle.model} (${vehicle.year})</dd>
        <dt>Plate</dt><dd>${vehicle.plate}</dd>
        <dt>Renter</dt><dd>${booking.customerName}</dd>
        <dt>Contact</dt><dd>${booking.email} · ${booking.phone}</dd>
        <dt>Pick-up</dt><dd>${CRS.prettyDate(booking.startDate)}</dd>
        <dt>Return</dt><dd>${CRS.prettyDate(booking.endDate)}</dd>
        <dt>Total</dt><dd>${CRS.money(booking.totalCost)}</dd>
        <dt>Status</dt><dd><span class="badge badge-${booking.status}">${booking.status}</span></dd>
      </dl>
      <p class="hint mt-16">Keep this code — you can look up or show this booking any time using "Find my booking" with the code above.</p>
    `;
  }

  function ticketText(booking, vehicle) {
    return [
      `${CRS.CONFIG.companyName} — Booking Confirmation`,
      `Confirmation code: ${booking.confirmationCode}`,
      `Vehicle: ${vehicle.make} ${vehicle.model} (${vehicle.year})`,
      `Plate: ${vehicle.plate}`,
      `Renter: ${booking.customerName}`,
      `Contact: ${booking.email} / ${booking.phone}`,
      `Pick-up: ${CRS.prettyDate(booking.startDate)}`,
      `Return: ${CRS.prettyDate(booking.endDate)}`,
      `Total: ${CRS.money(booking.totalCost)}`,
      `Status: ${booking.status}`,
      `Booked: ${new Date(booking.createdAt).toLocaleString()}`,
    ].join("\n");
  }

  let lastTicket = null;

  function showConfirmation(booking, vehicle) {
    els.ticket.innerHTML = ticketHtml(booking, vehicle);
    lastTicket = { booking, vehicle };
    els.confirmBackdrop.classList.add("open");
  }

  els.confirmClose.addEventListener("click", () => els.confirmBackdrop.classList.remove("open"));
  els.confirmBackdrop.addEventListener("click", (e) => {
    if (e.target === els.confirmBackdrop) els.confirmBackdrop.classList.remove("open");
  });

  els.downloadBtn.addEventListener("click", () => {
    if (!lastTicket) return;
    const blob = new Blob([ticketText(lastTicket.booking, lastTicket.vehicle)], { type: "text/plain" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${lastTicket.booking.confirmationCode}.txt`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  });

  els.printBtn.addEventListener("click", () => window.print());

  // ---------- lookup ----------
  els.lookupForm.addEventListener("submit", (e) => {
    e.preventDefault();
    const code = els.lookupCode.value.trim();
    if (!code) return;
    const booking = CRS.getBookingByCode(code);
    if (!booking) {
      els.lookupResult.innerHTML = `<p class="hint" style="color:var(--danger)">No booking found for code "${code}". Double-check and try again.</p>`;
      return;
    }
    const vehicle = CRS.getVehicle(booking.vehicleId);
    els.lookupResult.innerHTML = `<div class="ticket">${ticketHtml(booking, vehicle || { make: "—", model: "", year: "", plate: "—" })}</div>`;
  });

  // ---------- filters ----------
  els.searchBtn.addEventListener("click", renderGrid);
  els.resetBtn.addEventListener("click", () => {
    els.category.value = "";
    els.maxPrice.value = "";
    els.start.value = "";
    els.end.value = "";
    renderGrid();
  });

  // ---------- init ----------
  populateCategoryFilter();
  els.start.min = todayStr();
  els.end.min = todayStr();
  els.start.addEventListener("change", () => { els.end.min = els.start.value; });
  renderGrid();
})();
