/* ============================================================
   RouteBook — storage.js
   Thin persistence layer over localStorage. Everything else in
   the app (customer + admin) reads and writes through here so
   there is a single source of truth for vehicles and bookings.
   ============================================================ */

const CRS = (() => {
  const KEYS = {
    VEHICLES: "crs_vehicles",
    BOOKINGS: "crs_bookings",
    SEEDED: "crs_seeded_v1",
  };

  const CONFIG = {
    currencySymbol: "₵",     // change to "$" / "£" / etc. to relocalize
    currencyCode: "GHS",
    minRentalDays: 1,
    companyName: "RouteBook Car Rentals",
    adminPassword: "admin123", // demo-only auth, see README
  };

  // ---------- low level ----------
  function read(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch (e) {
      console.error("Storage read failed for", key, e);
      return fallback;
    }
  }

  function write(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
      return true;
    } catch (e) {
      console.error("Storage write failed for", key, e);
      return false;
    }
  }

  function genId(prefix) {
    const rand = Math.random().toString(36).slice(2, 8).toUpperCase();
    const time = Date.now().toString(36).slice(-4).toUpperCase();
    return `${prefix}-${time}${rand}`;
  }

  function genConfirmationCode() {
    const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // no ambiguous chars
    let code = "";
    for (let i = 0; i < 7; i++) {
      code += chars[Math.floor(Math.random() * chars.length)];
    }
    return "RB-" + code;
  }

  // ---------- seed data ----------
  function seed() {
    if (read(KEYS.SEEDED, false)) return;

    const vehicles = [
      { id: genId("VEH"), make: "Toyota", model: "Corolla", year: 2022, category: "Sedan", plate: "GT 4471-22", seats: 5, transmission: "Automatic", dailyRate: 280, status: "available", notes: "Fuel efficient, great for city driving." },
      { id: genId("VEH"), make: "Toyota", model: "Hiace", year: 2021, category: "Van", plate: "GW 2210-21", seats: 14, transmission: "Manual", dailyRate: 650, status: "available", notes: "Airport shuttle / group travel." },
      { id: genId("VEH"), make: "Kia", model: "Sportage", year: 2023, category: "SUV", plate: "GN 8834-23", seats: 5, transmission: "Automatic", dailyRate: 420, status: "available", notes: "Comfortable ride for longer trips." },
      { id: genId("VEH"), make: "Hyundai", model: "Elantra", year: 2020, category: "Sedan", plate: "GE 1102-20", seats: 5, transmission: "Automatic", dailyRate: 250, status: "maintenance", notes: "Due for service — back on the 5th." },
      { id: genId("VEH"), make: "Ford", model: "Ranger", year: 2022, category: "Pickup", plate: "GR 5540-22", seats: 5, transmission: "Manual", dailyRate: 480, status: "available", notes: "Rugged, good for construction sites." },
      { id: genId("VEH"), make: "Toyota", model: "Land Cruiser Prado", year: 2023, category: "SUV", plate: "GS 9921-23", seats: 7, transmission: "Automatic", dailyRate: 750, status: "available", notes: "Premium SUV, 7 seats." },
      { id: genId("VEH"), make: "Kia", model: "Picanto", year: 2021, category: "Compact", plate: "GK 3315-21", seats: 4, transmission: "Manual", dailyRate: 180, status: "available", notes: "Easy to park, budget friendly." },
      { id: genId("VEH"), make: "Nissan", model: "Urvan", year: 2020, category: "Van", plate: "GA 7723-20", seats: 12, transmission: "Manual", dailyRate: 600, status: "retired", notes: "Retired from active fleet." },
    ];

    const today = new Date();
    const d = (offset) => {
      const dt = new Date(today);
      dt.setDate(dt.getDate() + offset);
      return dt.toISOString().slice(0, 10);
    };

    const bookings = [
      {
        id: genId("BKG"),
        confirmationCode: genConfirmationCode(),
        vehicleId: vehicles[0].id,
        customerName: "Kwabena Owusu",
        email: "kwabena.owusu@example.com",
        phone: "0244000111",
        startDate: d(-3),
        endDate: d(1),
        totalCost: 280 * 4,
        status: "confirmed",
        source: "customer",
        createdAt: new Date(Date.now() - 5 * 86400000).toISOString(),
      },
      {
        id: genId("BKG"),
        confirmationCode: genConfirmationCode(),
        vehicleId: vehicles[2].id,
        customerName: "Ama Serwaa",
        email: "ama.serwaa@example.com",
        phone: "0209990022",
        startDate: d(-10),
        endDate: d(-7),
        totalCost: 420 * 3,
        status: "completed",
        source: "admin",
        createdAt: new Date(Date.now() - 12 * 86400000).toISOString(),
      },
      {
        id: genId("BKG"),
        confirmationCode: genConfirmationCode(),
        vehicleId: vehicles[5].id,
        customerName: "John Mensah",
        email: "john.mensah@example.com",
        phone: "0277123456",
        startDate: d(5),
        endDate: d(8),
        totalCost: 750 * 3,
        status: "confirmed",
        source: "customer",
        createdAt: new Date(Date.now() - 1 * 86400000).toISOString(),
      },
    ];

    write(KEYS.VEHICLES, vehicles);
    write(KEYS.BOOKINGS, bookings);
    write(KEYS.SEEDED, true);
  }

  // ---------- vehicles ----------
  function getVehicles() {
    return read(KEYS.VEHICLES, []);
  }
  function saveVehicles(list) {
    return write(KEYS.VEHICLES, list);
  }
  function getVehicle(id) {
    return getVehicles().find((v) => v.id === id) || null;
  }
  function upsertVehicle(vehicle) {
    const list = getVehicles();
    const idx = list.findIndex((v) => v.id === vehicle.id);
    if (idx >= 0) list[idx] = vehicle;
    else list.push(vehicle);
    saveVehicles(list);
    return vehicle;
  }
  function deleteVehicle(id) {
    saveVehicles(getVehicles().filter((v) => v.id !== id));
  }

  // ---------- bookings ----------
  function getBookings() {
    return read(KEYS.BOOKINGS, []);
  }
  function saveBookings(list) {
    return write(KEYS.BOOKINGS, list);
  }
  function getBooking(id) {
    return getBookings().find((b) => b.id === id) || null;
  }
  function getBookingByCode(code) {
    return getBookings().find(
      (b) => b.confirmationCode.toUpperCase() === code.trim().toUpperCase()
    ) || null;
  }
  function upsertBooking(booking) {
    const list = getBookings();
    const idx = list.findIndex((b) => b.id === booking.id);
    if (idx >= 0) list[idx] = booking;
    else list.push(booking);
    saveBookings(list);
    return booking;
  }
  function deleteBooking(id) {
    saveBookings(getBookings().filter((b) => b.id !== id));
  }

  // ---------- date / availability helpers ----------
  function toDate(str) {
    return new Date(str + "T00:00:00");
  }
  function daysBetween(startStr, endStr) {
    const ms = toDate(endStr) - toDate(startStr);
    return Math.max(CONFIG.minRentalDays, Math.round(ms / 86400000));
  }
  function rangesOverlap(aStart, aEnd, bStart, bEnd) {
    return toDate(aStart) < toDate(bEnd) && toDate(bStart) < toDate(aEnd);
  }

  // A vehicle is unavailable for a date range if it has a confirmed
  // booking whose range overlaps, or if it isn't in "available" status.
  function isVehicleAvailable(vehicleId, startDate, endDate, excludeBookingId) {
    const vehicle = getVehicle(vehicleId);
    if (!vehicle || vehicle.status !== "available") return false;
    const blocking = getBookings().filter(
      (b) =>
        b.vehicleId === vehicleId &&
        b.status === "confirmed" &&
        b.id !== excludeBookingId
    );
    return !blocking.some((b) =>
      rangesOverlap(startDate, endDate, b.startDate, b.endDate)
    );
  }

  function conflictingBooking(vehicleId, startDate, endDate, excludeBookingId) {
    return getBookings().find(
      (b) =>
        b.vehicleId === vehicleId &&
        b.status === "confirmed" &&
        b.id !== excludeBookingId &&
        rangesOverlap(startDate, endDate, b.startDate, b.endDate)
    ) || null;
  }

  // ---------- formatting ----------
  function money(amount) {
    return `${CONFIG.currencySymbol}${Number(amount).toLocaleString(undefined, {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })}`;
  }
  function prettyDate(str) {
    return toDate(str).toLocaleDateString(undefined, {
      year: "numeric",
      month: "short",
      day: "numeric",
    });
  }

  return {
    KEYS,
    CONFIG,
    seed,
    genId,
    genConfirmationCode,
    getVehicles,
    saveVehicles,
    getVehicle,
    upsertVehicle,
    deleteVehicle,
    getBookings,
    saveBookings,
    getBooking,
    getBookingByCode,
    upsertBooking,
    deleteBooking,
    toDate,
    daysBetween,
    rangesOverlap,
    isVehicleAvailable,
    conflictingBooking,
    money,
    prettyDate,
  };
})();
