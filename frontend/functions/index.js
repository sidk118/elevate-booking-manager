/**
 * functions/index.js (v2)
 * Clean, pasteable, NO duplicates, NO adminPassword.
 * Admin auth = custom claim: request.auth.token.admin === true
 */

const admin = require("firebase-admin");
admin.initializeApp();
const db = admin.firestore();

const { setGlobalOptions } = require("firebase-functions/v2");
const { onCall, HttpsError } = require("firebase-functions/v2/https");

// Set default region for ALL functions in this file
setGlobalOptions({ region: "us-central1" });

// ---- Constants ----
const HEAD_COACH_ID = "tahmid";
const ASSISTANT_POOL_ID = "assistant_pool";

// ---- Helpers ----
function assertAdmin(request) {
  if (!request.auth) throw new HttpsError("unauthenticated", "Please log in.");
  if (request.auth.token?.admin !== true) throw new HttpsError("permission-denied", "Admins only.");
}

function requireFields(obj, fields, message = "Missing required fields") {
  const missing = [];
  for (const f of fields) {
    if (obj?.[f] === undefined || obj?.[f] === null || obj?.[f] === "") missing.push(f);
  }
  if (missing.length) throw new HttpsError("invalid-argument", `${message}: ${missing.join(", ")}`);
}

function timeToMinutes(timeStr) {
  const [h, m] = String(timeStr).split(":").map(Number);
  if (Number.isNaN(h) || Number.isNaN(m)) return NaN;
  return h * 60 + m;
}

function addMinutesToTime(timeStr, minutesToAdd) {
  const start = timeToMinutes(timeStr);
  if (!Number.isFinite(start)) throw new HttpsError("invalid-argument", "Invalid time format");
  const total = start + Number(minutesToAdd);
  const hh = String(Math.floor(total / 60)).padStart(2, "0");
  const mm = String(total % 60).padStart(2, "0");
  return `${hh}:${mm}`;
}

function overlap(aStart, aEnd, bStart, bEnd) {
  // times are "HH:MM" lexicographically safe, but we do minutes anyway
  const as = timeToMinutes(aStart);
  const ae = timeToMinutes(aEnd);
  const bs = timeToMinutes(bStart);
  const be = timeToMinutes(bEnd);
  if (![as, ae, bs, be].every(Number.isFinite)) return true;
  return !(ae <= bs || as >= be);
}

function getDayKey(dateStr) {
  // dateStr = YYYY-MM-DD
  const d = new Date(`${dateStr}T00:00:00`);
  const idx = d.getDay(); // 0=Sun..6=Sat
  const map = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"];
  return map[idx];
}

function getHourlyForCoach(coachId) {
  return coachId === HEAD_COACH_ID ? 130 : 85;
}

function getCoachLabel(coachId) {
  if (coachId === HEAD_COACH_ID) return "Tahmid";
  if (coachId === ASSISTANT_POOL_ID) return "Assistant coach";
  return "Assistant coach";
}

function formatDollars(value) {
  const amount = Number(value ?? 0);
  return `$${(Number.isFinite(amount) ? amount : 0).toFixed(2)}`;
}

function makeSessionDocId(coachId, date, startTime) {
  // deterministic id prevents “same slot” duplicates under load
  const safeStart = String(startTime).replace(":", "");
  return `${coachId}_${date}_${safeStart}`;
}

async function hasOverlapBookedSession(tx, coachId, date, startTime, endTime) {
  const sessionsRef = db.collection("sessions");
  const q = sessionsRef
    .where("coachId", "==", coachId)
    .where("date", "==", date)
    .where("status", "==", "booked");

  const snap = await tx.get(q);
  for (const d of snap.docs) {
    const s = d.data();
    if (!s?.startTime || !s?.endTime) continue;
    if (overlap(startTime, endTime, s.startTime, s.endTime)) return true;
  }
  return false;
}

function slotFitsBlocks(blocks, startTime, endTime) {
  if (!Array.isArray(blocks) || blocks.length === 0) return false;
  const s = timeToMinutes(startTime);
  const e = timeToMinutes(endTime);
  if (!Number.isFinite(s) || !Number.isFinite(e)) return false;

  for (const b of blocks) {
    const bs = timeToMinutes(b?.start);
    const be = timeToMinutes(b?.end);
    if (!Number.isFinite(bs) || !Number.isFinite(be)) continue;
    if (s >= bs && e <= be) return true;
  }
  return false;
}

/**
 * createBooking
 * - For normal coachId: books that coach
 * - For assistant_pool: assigns a real assistant who is available + not already booked
 *
 * NOTE: This is callable from unauthenticated parents in your app.
 * Add App Check + rate limiting later for “Acuity-level” hardening.
 */
exports.createBooking = onCall(async (request) => {
  const data = request.data;

  requireFields(
    data,
    ["coachId", "date", "startTime", "durationMinutes", "studentName", "parentEmail", "parentPhone"],
    "Missing required booking fields"
  );

  const {
    coachId,
    date,
    startTime,
    durationMinutes,
    studentName,
    parentEmail,
    parentPhone,
    price,
  } = data;

  const dur = Number(durationMinutes);
  if (!Number.isFinite(dur) || dur <= 0) throw new HttpsError("invalid-argument", "Invalid durationMinutes");

  const endTime = data.endTime ? String(data.endTime) : addMinutesToTime(startTime, dur);

  const sessionsRef = db.collection("sessions");

  let assignedCoachId = coachId;
  let bookedSession = null;

  await db.runTransaction(async (tx) => {
    // ---- ASSISTANT POOL ASSIGNMENT ----
    if (coachId === ASSISTANT_POOL_ID) {
      // Get all assistants (doc IDs are the coach IDs you want to assign)
      const assistantsSnap = await tx.get(db.collection("assistants"));
      const assistants = assistantsSnap.docs.map((d) => ({ id: d.id, ...d.data() }));

      if (!assistants.length) {
        throw new HttpsError("failed-precondition", "No assistants are configured.");
      }

      const dayKey = getDayKey(date);

      // Try to find first assistant who:
      // 1) has availability block covering start-end
      // 2) has no overlapping booked session
      let picked = null;

      for (const a of assistants) {
        const availRef = db.collection("coachAvailability").doc(a.id);
        const availSnap = await tx.get(availRef);
        const weekly = availSnap.exists ? availSnap.data()?.weeklyAvailability || {} : {};
        const blocks = weekly?.[dayKey] || [];

        if (!slotFitsBlocks(blocks, startTime, endTime)) continue;

        const overlaps = await hasOverlapBookedSession(tx, a.id, date, startTime, endTime);
        if (overlaps) continue;

        picked = a.id;
        break;
      }

      if (!picked) {
        throw new HttpsError("already-exists", "No assistants available for that slot.");
      }

      assignedCoachId = picked;
    } else {
      // Normal coach: enforce no overlap
      const overlaps = await hasOverlapBookedSession(tx, coachId, date, startTime, endTime);
      if (overlaps) throw new HttpsError("already-exists", "Time slot already booked");
    }

    // Deterministic doc id (prevents duplicates under load)
    const docId = makeSessionDocId(assignedCoachId, date, startTime);
    const sessionRef = sessionsRef.doc(docId);

    // create() fails if already exists (strong protection)
    bookedSession = {
      coachId: assignedCoachId,
      assignedFromPool: coachId === ASSISTANT_POOL_ID ? true : false,

      date,
      startTime,
      endTime,
      durationMinutes: dur,

      status: "booked",
      type: "1on1",

      price: price ?? null,
      studentName,
      parentEmail,
      parentPhone,

      createdAt: admin.firestore.FieldValue.serverTimestamp(),
    };

    tx.create(sessionRef, bookedSession);
  });

  try {
    const amountDue = bookedSession?.price != null ? formatDollars(bookedSession.price) : null;

    await db.collection("mail").add({
      to: [String(parentEmail).trim()],
      message: {
        subject: "Elevate Cricket — 1-on-1 Session Confirmation",
        text:
          `You're booked for your Elevate Cricket 1-on-1 session!\n\n` +
          `Student: ${String(studentName).trim()}\n` +
          `Coach: ${getCoachLabel(assignedCoachId)}\n` +
          `Date: ${date}\n` +
          `Time: ${startTime}-${endTime}\n` +
          (amountDue ? `Amount Due: ${amountDue}\n` : "") +
          `\nPayment details will be sent separately.\n\n` +
          `If you do not see this email in your inbox, please check your spam/junk folder.\n\n` +
          `If you need to reschedule or have any questions, simply reply to this email.\n\n` +
          `- Elevate Cricket Team`,
      },
    });
  } catch (emailErr) {
    console.error("Email enqueue failed for 1-on-1 booking:", emailErr);
  }

  return { success: true, assignedCoachId };
});

/**
 * adminCreateManualSession
 * Data: { coachId, date, startTime, durationMinutes }
 */
exports.adminCreateManualSession = onCall(async (request) => {
  assertAdmin(request);
  const data = request.data;

  requireFields(data, ["coachId", "date", "startTime", "durationMinutes"], "Missing fields");

  const { coachId, date, startTime } = data;
  const dur = Number(data.durationMinutes);
  if (!Number.isFinite(dur) || dur <= 0) throw new HttpsError("invalid-argument", "Invalid durationMinutes");

  const endTime = addMinutesToTime(startTime, dur);
  const price = (getHourlyForCoach(coachId) * dur) / 60;

  const sessionsRef = db.collection("sessions");

  await db.runTransaction(async (tx) => {
    const overlaps = await hasOverlapBookedSession(tx, coachId, date, startTime, endTime);
    if (overlaps) throw new HttpsError("already-exists", "Overlaps an existing booking");

    const docId = makeSessionDocId(coachId, date, startTime);
    tx.create(sessionsRef.doc(docId), {
      coachId,
      date,
      startTime,
      endTime,
      durationMinutes: dur,
      status: "booked",
      type: "1on1",
      price,
      studentName: "MANUAL",
      createdAt: admin.firestore.FieldValue.serverTimestamp(),
    });
  });

  return { ok: true };
});

/**
 * adminCreateGroupSeries
 * Data: { title, coachId, startDate, startTime, durationMinutes, numWeeks, capacity, priceCents?, location? }
 */
exports.adminCreateGroupSeries = onCall(async (request) => {
  assertAdmin(request);
  const data = request.data;

  requireFields(
    data,
    ["title", "coachId", "startDate", "startTime", "durationMinutes", "numWeeks", "capacity"],
    "Missing fields"
  );

  const title = String(data.title).trim();
  const coachId = String(data.coachId);
  const startDate = String(data.startDate);
  const startTime = String(data.startTime);

  const dur = Number(data.durationMinutes);
  const numWeeks = Number(data.numWeeks);
  const capacity = Number(data.capacity);

  const location = data.location != null ? String(data.location).trim() : "";

  const hasPriceCents = data.priceCents != null && data.priceCents !== "";
  const requestedPriceCents = hasPriceCents ? Number(data.priceCents) : null;

  if (!title) throw new HttpsError("invalid-argument", "Title cannot be empty");
  if (!Number.isFinite(dur) || dur <= 0) throw new HttpsError("invalid-argument", "Invalid durationMinutes");
  if (!Number.isFinite(numWeeks) || numWeeks <= 0 || numWeeks > 52)
    throw new HttpsError("invalid-argument", "Invalid numWeeks (1–52)");
  if (!Number.isFinite(capacity) || capacity <= 0 || capacity > 200)
    throw new HttpsError("invalid-argument", "Invalid capacity (1–200)");

  if (location && location.length > 200) {
    throw new HttpsError("invalid-argument", "Location too long (max 200 chars)");
  }
  if (requestedPriceCents != null && (!Number.isFinite(requestedPriceCents) || requestedPriceCents < 0)) {
    throw new HttpsError("invalid-argument", "Invalid priceCents");
  }

  const endTime = addMinutesToTime(startTime, dur);

  // default price (if no override sent)
  const computedPriceDollars = (getHourlyForCoach(coachId) * dur) / 60;
  const computedPriceCents = Math.round(computedPriceDollars * 100);

  const finalPriceCents =
    requestedPriceCents != null ? Math.round(requestedPriceCents) : computedPriceCents;

  // Keep BOTH for compatibility (UI can read either during transition)
  const finalPriceDollars = finalPriceCents / 100;

  const batch = db.batch();
  const sessionsRef = db.collection("sessions");

  for (let i = 0; i < numWeeks; i++) {
    const d = new Date(`${startDate}T00:00:00`);
    d.setDate(d.getDate() + i * 7);
    const date = d.toISOString().slice(0, 10);

    const ref = sessionsRef.doc();
    batch.set(ref, {
      coachId,
      date,
      startTime,
      endTime,
      durationMinutes: dur,

      status: "available",
      type: "group",
      title,

      capacity,
      enrolled: 0,

      // ✅ NEW
      location: location || null,
      priceCents: finalPriceCents,

      // ✅ keep old field so nothing breaks
      price: finalPriceDollars,

      createdAt: admin.firestore.FieldValue.serverTimestamp(),
    });
  }

  await batch.commit();
  return { ok: true };
});


/**
 * adminCreateCamp
 * Data: { title, coachId, startDate, endDate, dailyStartTime, dailyDurationMinutes, capacity }
 */
exports.adminCreateCamp = onCall(async (request) => {
  assertAdmin(request);
  const data = request.data;

  requireFields(
    data,
    ["title", "coachId", "startDate", "endDate", "dailyStartTime", "dailyDurationMinutes", "capacity"],
    "Missing fields"
  );

  const title = String(data.title).trim();
  const coachId = String(data.coachId);
  const startDate = String(data.startDate);
  const endDate = String(data.endDate);
  const dailyStartTime = String(data.dailyStartTime);

  const dur = Number(data.dailyDurationMinutes);
  const capacity = Number(data.capacity);

  if (!title) throw new HttpsError("invalid-argument", "Title cannot be empty");
  if (!Number.isFinite(dur) || dur <= 0) throw new HttpsError("invalid-argument", "Invalid dailyDurationMinutes");
  if (!Number.isFinite(capacity) || capacity <= 0 || capacity > 500)
    throw new HttpsError("invalid-argument", "Invalid capacity (1–500)");

  if (endDate < startDate) throw new HttpsError("invalid-argument", "endDate must be after startDate");

  const requestedPricePerStudentCents =
    data.pricePerStudentCents != null && data.pricePerStudentCents !== ""
      ? Number(data.pricePerStudentCents)
      : null;

  if (
    requestedPricePerStudentCents != null &&
    (!Number.isFinite(requestedPricePerStudentCents) || requestedPricePerStudentCents < 0)
  ) {
    throw new HttpsError("invalid-argument", "Invalid pricePerStudentCents");
  }

  const computedPricePerStudent = (getHourlyForCoach(coachId) * dur) / 60;
  const computedPricePerStudentCents = Math.round(computedPricePerStudent * 100);
  const pricePerStudentCents =
    requestedPricePerStudentCents != null
      ? Math.round(requestedPricePerStudentCents)
      : computedPricePerStudentCents;
  const pricePerStudent = pricePerStudentCents / 100;

  const ref = db.collection("camps").doc();
  await ref.set({
    sessionType: "camp",
    title,
    coachId,
    startDate,
    endDate,
    dailyStartTime,
    dailyDurationMinutes: dur,
    capacity,
    enrolledCount: 0,
    status: "open",
    pricePerStudentCents,
    pricePerStudent,
    createdAt: admin.firestore.FieldValue.serverTimestamp(),
  });

  return { ok: true, campId: ref.id };
});

/**
 * Admin: add an availability block
 * Data: { coachId, day, start, end }
 */
exports.adminAddAvailabilityBlock = onCall(async (request) => {
  assertAdmin(request);

  const data = request.data;
  requireFields(data, ["coachId", "day", "start", "end"], "Missing fields");

  const { coachId, day, start, end } = data;
  const ref = db.collection("coachAvailability").doc(coachId);

  await db.runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    const weeklyAvailability = snap.exists ? snap.data()?.weeklyAvailability || {} : {};

    const blocks = Array.isArray(weeklyAvailability[day]) ? weeklyAvailability[day] : [];
    blocks.push({ start, end });
    weeklyAvailability[day] = blocks;

    tx.set(ref, { coachId, weeklyAvailability }, { merge: true });
  });

  return { ok: true };
});

/**
 * Admin: clear all availability for a coach
 * Data: { coachId }
 */
exports.adminClearAvailability = onCall(async (request) => {
  assertAdmin(request);

  const data = request.data;
  requireFields(data, ["coachId"], "Missing coachId");

  const { coachId } = data;

  await db.collection("coachAvailability").doc(coachId).set(
    { coachId, weeklyAvailability: {} },
    { merge: true }
  );

  return { ok: true };
});
