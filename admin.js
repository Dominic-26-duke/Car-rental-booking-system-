/* ============================================================
   RouteBook — admin.js
   ============================================================ */

(function () {
  CRS.seed();

  const SESSION_KEY = "crs_admin_session";

  // ---------- element refs ----------
  const loginWrap = document.getElementById("loginWrap");
  const shell = document.getElementById("adminShell");
  const loginForm = document.getElementById("loginForm");
  const loginPassword = document.getElementById("loginPassword");
  const loginError = document.getElementById("loginError");
  const logoutBtn = document.getElementById("logoutBtn");

  const tabButtons = document.querySelectorAll(".admin-tabs button[data-tab]");
  const tabPanels = document.querySelectorAll(".tabpanel");

  const toastEl = document.getElementById("toast");
  function toast(msg, isError) {
    toastEl.textContent = msg;
    toastEl.classList.toggle("error", !!isError);
    toastEl.classList.add("show");
    clearTimeout(toast._t);
    toast._t = setTimeout(() => toastEl.classList.remove("show"), 3200);
  }

  function todayStr() {
    return new Date().toISOString().slice(0, 10);
  }

  // ---------- auth ----------
  function isLoggedIn() {
    return sessionStorage.getItem(SESSION_KEY) === "yes";
  }
  function showApp() {
    loginWrap.style.display = "none";
    shell.style.display = "flex";
    refreshAll();
  }
  function showLogin() {
    shell.style.display = "none";
    loginWrap.style.display = "flex";
    loginPassword.value = "";
    loginPassword.focus();
  }
  loginForm.addEventListener("submit", (e) => {
    e.preventDefault();
    if (loginPassword.value === CRS.CONFIG.adminPassword) {
      sessionStorage.setItem(SESSION_KEY, "yes");
      loginError.style.display = "none";
      showApp();
    } else {
      loginError.textContent = "Incorrect password. Try again.";
      loginError.style.display = "block";
    }
  });
  logoutBtn.addEventListener("click", () => {
    sessionStorage.removeItem(SESSION_KEY);
    showLogin();
  });

  // ---------- tabs ----------
  tabButtons.forEach((btn) => {
    btn.addEventListener("click", () => {
      tabButtons.forEach((b) => b.classList.remove("active"));
      tabPanels.forEach((p) => p.classList.remove("active"));
      btn.classList.add("active");
      document.getElementById(btn.dataset.tab).classList.add("active");
      refreshAll();
    });
  });

  function refreshAll() {
    renderFleetTable();
    renderBookingsTable();
    populateVehicleSelects();
    renderStatTiles();
  }

  // ============================================================
  // FLEET MANAGEMENT
  // ============================================================
  const fleetTableBody = document.querySelector("#fleetTable tbody");
  const vehicleModal = document.getElementById("vehicleModal");
  const vehicleModalTitle = document.getElementById("vehicleModalTitle");
  const vehicleForm = document.getElementById("vehicleForm");
  const vf = {
    id: document.getElementById("vf-id"),
    make: document.getElementById("vf-make"),
    model: document.getElementById("vf-model"),
    year: document.getElementById("vf-year"),
    category: document.getElementById("vf-category"),
    plate: document.getElementById("vf-plate"),
    seats: document.getElementById("vf-seats"),
    transmission: document.getElementById("vf-transmission"),
    dailyRate: document.getElementById("vf-dailyRate"),
    status: document.getElementById("vf-status"),
    notes: document.getElementById("vf-notes"),
  };

  document.getElementById("addVehicleBtn").addEventListener("click", () => openVehicleModal(null));
  document.getElementById("vehicleModalClose").addEventListener("click", closeVehicleModal);
  vehicleModal.addEventListener("click", (e) => { if (e.target === vehicleModal) closeVehicleModal(); });

  function openVehicleModal(vehicleId) {
    vehicleForm.reset();
    if (vehicleId) {
      const v = CRS.getVehicle(vehicleId);
      vehicleModalTitle.textContent = "Edit vehicle";
      vf.id.value = v.id;
      vf.make.value = v.make;
      vf.model.value = v.model;
      vf.year.value = v.year;
      vf.category.value = v.category;
      vf.plate.value = v.plate;
      vf.seats.value = v.seats;
      vf.transmission.value = v.transmission;
      vf.dailyRate.value = v.dailyRate;
      vf.status.value = v.status;
      vf.notes.value = v.notes || "";
    } else {
      vehicleModalTitle.textContent = "Add vehicle";
      vf.id.value = "";
      vf.status.value = "available";
    }
    vehicleModal.classList.add("open");
  }
  function closeVehicleModal() {
    vehicleModal.classList.remove("open");
  }

  vehicleForm.addEventListener("submit", (e) => {
    e.preventDefault();
    const vehicle = {
      id: vf.id.value || CRS.genId("VEH"),
      make: vf.make.value.trim(),
      model: vf.model.value.trim(),
      year: Number(vf.year.value),
      category: vf.category.value.trim(),
      plate: vf.plate.value.trim().toUpperCase(),
      seats: Number(vf.seats.value),
      transmission: vf.transmission.value,
      dailyRate: Number(vf.dailyRate.value),
      status: vf.status.value,
      notes: vf.notes.value.trim(),
    };
    CRS.upsertVehicle(vehicle);
    closeVehicleModal();
    refreshAll();
    toast(vf.id.value ? "Vehicle updated." : "Vehicle added to fleet.");
  });

  function renderFleetTable() {
    const vehicles = CRS.getVehicles().sort((a, b) => a.make.localeCompare(b.make));
    if (vehicles.length === 0) {
      fleetTableBody.innerHTML = `<tr><td colspan="8" class="empty">No vehicles in the fleet yet.</td></tr>`;
      return;
    }
    fleetTableBody.innerHTML = vehicles
      .map((v) => {
        const activeBookings = CRS.getBookings().filter(
          (b) => b.vehicleId === v.id && b.status === "confirmed"
        ).length;
        return `
        <tr>
          <td><strong>${v.make} ${v.model}</strong><br/><span class="hint">${v.year} · ${v.category}</span></td>
          <td><span class="plate">${v.plate}</span></td>
          <td>${v.seats}</td>
          <td>${v.transmission}</td>
          <td>${CRS.money(v.dailyRate)}</td>
          <td><span class="badge badge-${v.status}">${v.status}</span></td>
          <td>${activeBookings}</td>
          <td>
            <div class="flex gap-8">
              <button class="btn btn-outline btn-sm" data-edit="${v.id}">Edit</button>
              <button class="btn btn-danger btn-sm" data-delete="${v.id}">Delete</button>
            </div>
          </td>
        </tr>`;
      })
      .join("");

    fleetTableBody.querySelectorAll("[data-edit]").forEach((btn) =>
      btn.addEventListener("click", () => openVehicleModal(btn.getAttribute("data-edit")))
    );
    fleetTableBody.querySelectorAll("[data-delete]").forEach((btn) =>
      btn.addEventListener("click", () => {
        const id = btn.getAttribute("data-delete");
        const activeBookings = CRS.getBookings().filter(
          (b) => b.vehicleId === id && b.status === "confirmed"
        ).length;
        if (activeBookings > 0) {
          if (!confirm(`This vehicle has ${activeBookings} active booking(s). Delete it anyway? The bookings will remain on record but the vehicle will be removed from the fleet.`)) {
            return;
          }
        } else if (!confirm("Remove this vehicle from the fleet?")) {
          return;
        }
        CRS.deleteVehicle(id);
        refreshAll();
        toast("Vehicle removed.");
      })
    );
  }

  // ============================================================
  // BOOKINGS MANAGEMENT
  // ============================================================
  const bookingsTableBody = document.querySelector("#bookingsTable tbody");
  const bkFilterStatus = document.getElementById("bk-filter-status");
  const bkFilterFrom = document.getElementById("bk-filter-from");
  const bkFilterTo = document.getElementById("bk-filter-to");
  const bkFilterApply = document.getElementById("bk-filter-apply");
  const bkFilterClear = document.getElementById("bk-filter-clear");

  bkFilterApply.addEventListener("click", renderBookingsTable);
  bkFilterClear.addEventListener("click", () => {
    bkFilterStatus.value = "";
    bkFilterFrom.value = "";
    bkFilterTo.value = "";
    renderBookingsTable();
  });

  function renderBookingsTable() {
    let bookings = CRS.getBookings().slice().sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

    const status = bkFilterStatus.value;
    const from = bkFilterFrom.value;
    const to = bkFilterTo.value;
    if (status) bookings = bookings.filter((b) => b.status === status);
    if (from) bookings = bookings.filter((b) => b.startDate >= from);
    if (to) bookings = bookings.filter((b) => b.endDate <= to);

    if (bookings.length === 0) {
      bookingsTableBody.innerHTML = `<tr><td colspan="8" class="empty">No bookings match those filters.</td></tr>`;
      return;
    }

    bookingsTableBody.innerHTML = bookings
      .map((b) => {
        const v = CRS.getVehicle(b.vehicleId);
        const vLabel = v ? `${v.make} ${v.model}` : "<em>Vehicle removed</em>";
        const actions = [];
        if (b.status === "confirmed") {
          actions.push(`<button class="btn btn-outline btn-sm" data-complete="${b.id}">Mark completed</button>`);
          actions.push(`<button class="btn btn-danger btn-sm" data-cancel="${b.id}">Cancel</button>`);
        }
        return `
        <tr>
          <td><span class="plate">${b.confirmationCode}</span></td>
          <td>${b.customerName}<br/><span class="hint">${b.email}</span></td>
          <td>${vLabel}</td>
          <td>${CRS.prettyDate(b.startDate)} → ${CRS.prettyDate(b.endDate)}</td>
          <td>${CRS.money(b.totalCost)}</td>
          <td><span class="badge badge-${b.status}">${b.status}</span></td>
          <td><span class="hint">${b.source === "admin" ? "Walk-in" : "Online"}</span></td>
          <td><div class="flex gap-8">${actions.join("")}</div></td>
        </tr>`;
      })
      .join("");

    bookingsTableBody.querySelectorAll("[data-complete]").forEach((btn) =>
      btn.addEventListener("click", () => {
        const b = CRS.getBooking(btn.getAttribute("data-complete"));
        b.status = "completed";
        CRS.upsertBooking(b);
        refreshAll();
        toast("Booking marked as completed.");
      })
    );
    bookingsTableBody.querySelectorAll("[data-cancel]").forEach((btn) =>
      btn.addEventListener("click", () => {
        if (!confirm("Cancel this booking? This will free up the vehicle for those dates.")) return;
        const b = CRS.getBooking(btn.getAttribute("data-cancel"));
        b.status = "cancelled";
        CRS.upsertBooking(b);
        refreshAll();
        toast("Booking cancelled.");
      })
    );
  }

  // ============================================================
  // NEW RESERVATION (walk-in / admin-created)
  // ============================================================
  const reserveForm = document.getElementById("reserveForm");
  const rsVehicle = document.getElementById("rs-vehicle");
  const rsStart = document.getElementById("rs-start");
  const rsEnd = document.getElementById("rs-end");
  const rsName = document.getElementById("rs-name");
  const rsEmail = document.getElementById("rs-email");
  const rsPhone = document.getElementById("rs-phone");
  const rsTotal = document.getElementById("rs-total");
  const rsError = document.getElementById("rs-error");
  const rsResult = document.getElementById("rs-result");

  function populateVehicleSelects() {
    const vehicles = CRS.getVehicles().filter((v) => v.status === "available");
    const options = vehicles
      .map((v) => `<option value="${v.id}">${v.make} ${v.model} (${v.plate}) — ${CRS.money(v.dailyRate)}/day</option>`)
      .join("");
    rsVehicle.innerHTML = `<option value="">Select a vehicle…</option>` + options;
  }

  function updateReserveTotal() {
    const v = CRS.getVehicle(rsVehicle.value);
    if (!v || !rsStart.value || !rsEnd.value || CRS.toDate(rsEnd.value) <= CRS.toDate(rsStart.value)) {
      rsTotal.textContent = "—";
      return;
    }
    const days = CRS.daysBetween(rsStart.value, rsEnd.value);
    rsTotal.textContent = `${CRS.money(days * v.dailyRate)} (${days} day${days === 1 ? "" : "s"})`;
  }
  [rsVehicle, rsStart, rsEnd].forEach((el) => el.addEventListener("change", updateReserveTotal));

  reserveForm.addEventListener("submit", (e) => {
    e.preventDefault();
    rsError.style.display = "none";
    rsResult.innerHTML = "";
    const v = CRS.getVehicle(rsVehicle.value);
    const start = rsStart.value;
    const end = rsEnd.value;

    function fail(msg) {
      rsError.textContent = msg;
      rsError.style.display = "block";
    }

    if (!v) return fail("Choose a vehicle to reserve.");
    if (!start || !end || CRS.toDate(end) <= CRS.toDate(start)) return fail("Choose a valid date range.");
    if (!rsName.value.trim() || !rsPhone.value.trim()) return fail("Customer name and phone are required.");
    if (!CRS.isVehicleAvailable(v.id, start, end)) {
      const conflict = CRS.conflictingBooking(v.id, start, end);
      return fail(
        conflict
          ? `Conflicts with an existing booking (${CRS.prettyDate(conflict.startDate)} – ${CRS.prettyDate(conflict.endDate)}).`
          : "Vehicle isn't available."
      );
    }

    const days = CRS.daysBetween(start, end);
    const booking = {
      id: CRS.genId("BKG"),
      confirmationCode: CRS.genConfirmationCode(),
      vehicleId: v.id,
      customerName: rsName.value.trim(),
      email: rsEmail.value.trim() || "—",
      phone: rsPhone.value.trim(),
      startDate: start,
      endDate: end,
      totalCost: days * v.dailyRate,
      status: "confirmed",
      source: "admin",
      createdAt: new Date().toISOString(),
    };
    CRS.upsertBooking(booking);
    reserveForm.reset();
    rsTotal.textContent = "—";
    refreshAll();
    rsResult.innerHTML = `<div class="ticket"><div class="eyebrow">Reserved</div><div class="ticket-code">${booking.confirmationCode}</div><p class="hint mt-16">Share this code with the customer for pick-up.</p></div>`;
    toast("Reservation created.");
  });

  // ============================================================
  // REPORTS
  // ============================================================
  const repFrom = document.getElementById("rep-from");
  const repTo = document.getElementById("rep-to");
  const repGenerate = document.getElementById("rep-generate");
  const repExport = document.getElementById("rep-export");
  const repStats = document.getElementById("rep-stats");
  const repChart = document.getElementById("rep-chart");
  const repTableWrap = document.getElementById("rep-table-wrap");

  let lastReport = null;

  function defaultReportRange() {
    const to = new Date();
    const from = new Date();
    from.setDate(from.getDate() - 30);
    return { from: from.toISOString().slice(0, 10), to: to.toISOString().slice(0, 10) };
  }

  function buildReport(fromStr, toStr) {
    const bookings = CRS.getBookings().filter(
      (b) => b.status !== "cancelled" && b.startDate <= toStr && b.endDate >= fromStr
    );
    const vehicles = CRS.getVehicles();
    const totalRevenue = bookings.reduce((sum, b) => sum + b.totalCost, 0);
    const totalBookings = bookings.length;
    const avgValue = totalBookings ? totalRevenue / totalBookings : 0;

    const rangeDays = Math.max(1, CRS.daysBetween(fromStr, toStr));

    const byVehicle = vehicles.map((v) => {
      const vBookings = bookings.filter((b) => b.vehicleId === v.id);
      const revenue = vBookings.reduce((s, b) => s + b.totalCost, 0);
      // days booked within the report window (clamped)
      const bookedDays = vBookings.reduce((s, b) => {
        const start = b.startDate > fromStr ? b.startDate : fromStr;
        const end = b.endDate < toStr ? b.endDate : toStr;
        return s + Math.max(0, CRS.daysBetween(start, end));
      }, 0);
      const utilization = Math.min(100, Math.round((bookedDays / rangeDays) * 100));
      return { vehicle: v, bookingsCount: vBookings.length, revenue, utilization, bookedDays };
    });

    byVehicle.sort((a, b) => b.revenue - a.revenue);

    return { fromStr, toStr, bookings, totalRevenue, totalBookings, avgValue, byVehicle, rangeDays };
  }

  function renderReport(report) {
    lastReport = report;
    repStats.innerHTML = `
      <div class="stat-tile"><div class="num">${CRS.money(report.totalRevenue)}</div><div class="label">Revenue</div></div>
      <div class="stat-tile"><div class="num">${report.totalBookings}</div><div class="label">Bookings</div></div>
      <div class="stat-tile"><div class="num">${CRS.money(report.avgValue)}</div><div class="label">Avg. booking value</div></div>
      <div class="stat-tile"><div class="num">${report.rangeDays}</div><div class="label">Days in range</div></div>
    `;

    const maxRevenue = Math.max(1, ...report.byVehicle.map((r) => r.revenue));
    repChart.innerHTML =
      `<h3 style="margin-bottom:2px;">Revenue by vehicle</h3><p class="hint mb-16">Bar length = share of top earner · % = utilization in range</p>` +
      `<div class="barchart">` +
      report.byVehicle
        .filter((r) => r.revenue > 0 || r.bookingsCount > 0)
        .map(
          (r) => `
        <div class="barchart-row">
          <div class="barchart-name">${r.vehicle.make} ${r.vehicle.model}</div>
          <div class="barchart-track"><div class="barchart-fill" style="width:${(r.revenue / maxRevenue) * 100}%"></div></div>
          <div class="barchart-val">${CRS.money(r.revenue)}</div>
        </div>`
        )
        .join("") +
      `</div>` +
      (report.byVehicle.every((r) => r.revenue === 0)
        ? `<p class="empty">No bookings in this date range.</p>`
        : "");

    repTableWrap.innerHTML = `
      <h3>Utilization detail</h3>
      <div class="table-wrap">
        <table>
          <thead><tr><th>Vehicle</th><th>Plate</th><th>Bookings</th><th>Days booked</th><th>Utilization</th><th>Revenue</th></tr></thead>
          <tbody>
            ${report.byVehicle
              .map(
                (r) => `
              <tr>
                <td>${r.vehicle.make} ${r.vehicle.model}</td>
                <td><span class="plate">${r.vehicle.plate}</span></td>
                <td>${r.bookingsCount}</td>
                <td>${r.bookedDays}</td>
                <td>${r.utilization}%</td>
                <td>${CRS.money(r.revenue)}</td>
              </tr>`
              )
              .join("")}
          </tbody>
        </table>
      </div>
    `;
  }

  repGenerate.addEventListener("click", () => {
    if (!repFrom.value || !repTo.value || CRS.toDate(repTo.value) < CRS.toDate(repFrom.value)) {
      toast("Choose a valid from/to date range.", true);
      return;
    }
    renderReport(buildReport(repFrom.value, repTo.value));
  });

  repExport.addEventListener("click", () => {
    if (!lastReport) {
      toast("Generate a report first.", true);
      return;
    }
    const rows = [
      ["RouteBook rental report", `${lastReport.fromStr} to ${lastReport.toStr}`],
      [],
      ["Summary"],
      ["Total revenue", lastReport.totalRevenue],
      ["Total bookings", lastReport.totalBookings],
      ["Average booking value", lastReport.avgValue.toFixed(2)],
      [],
      ["Vehicle", "Plate", "Bookings", "Days booked", "Utilization %", "Revenue"],
      ...lastReport.byVehicle.map((r) => [
        `${r.vehicle.make} ${r.vehicle.model}`,
        r.vehicle.plate,
        r.bookingsCount,
        r.bookedDays,
        r.utilization,
        r.revenue.toFixed(2),
      ]),
      [],
      ["Bookings in range"],
      ["Confirmation code", "Customer", "Vehicle", "Start", "End", "Total", "Status", "Source"],
      ...lastReport.bookings.map((b) => {
        const v = CRS.getVehicle(b.vehicleId);
        return [
          b.confirmationCode,
          b.customerName,
          v ? `${v.make} ${v.model}` : "Removed vehicle",
          b.startDate,
          b.endDate,
          b.totalCost.toFixed(2),
          b.status,
          b.source,
        ];
      }),
    ];
    const csv = rows
      .map((row) => row.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(","))
      .join("\n");
    const blob = new Blob([csv], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `routebook-report-${lastReport.fromStr}_to_${lastReport.toStr}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    toast("Report exported as CSV.");
  });

  // ---------- dashboard stat tiles (Fleet tab overview) ----------
  function renderStatTiles() {
    const vehicles = CRS.getVehicles();
    const bookings = CRS.getBookings();
    const available = vehicles.filter((v) => v.status === "available").length;
    const activeBookings = bookings.filter((b) => b.status === "confirmed").length;
    const today = todayStr();
    const outToday = bookings.filter(
      (b) => b.status === "confirmed" && b.startDate <= today && b.endDate >= today
    ).length;

    document.getElementById("dashStats").innerHTML = `
      <div class="stat-tile"><div class="num">${vehicles.length}</div><div class="label">Total vehicles</div></div>
      <div class="stat-tile"><div class="num">${available}</div><div class="label">Available now</div></div>
      <div class="stat-tile"><div class="num">${outToday}</div><div class="label">Out on rental today</div></div>
      <div class="stat-tile"><div class="num">${activeBookings}</div><div class="label">Active bookings</div></div>
    `;
  }

  // ---------- init ----------
  const defaults = defaultReportRange();
  repFrom.value = defaults.from;
  repTo.value = defaults.to;
  rsStart.min = todayStr();
  rsEnd.min = todayStr();

  if (isLoggedIn()) showApp();
  else showLogin();
})();
