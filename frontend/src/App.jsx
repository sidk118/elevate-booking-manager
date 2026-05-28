// src/App.jsx
import {
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signOut,
  getIdTokenResult,
} from "firebase/auth";

import { auth, db, functions } from "./firebase";
import { useEffect, useMemo, useState, useCallback } from "react";
import { httpsCallable } from "firebase/functions";
import {
 collection,
 getDocs,
 addDoc,
 deleteDoc,
 doc,
 getDoc,
 setDoc,
 updateDoc,
 query,
 where,
 runTransaction,
} from "firebase/firestore";
// Put Tahmid's UID here after you create the user in Firebase Auth
const ADMIN_UIDS = new Set([
 "zuYYH06T3fciCkhtR56quJmJIdn1",
]);
const HEAD_COACH_ID = "tahmid";
const ASSISTANT_POOL_ID = "assistant_pool";


// -------------------- STYLES --------------------
const appStyles = {
 backgroundColor: "#0f172a",
 minHeight: "100vh",
 width: "100%",
 margin: 0,
 padding: 0,
 color: "#f8fafc",
 display: "flex",
 justifyContent: "center",
};


const innerStyles = {
 padding: "1.25rem",
 maxWidth: "1100px",
 width: "100%",
 boxSizing: "border-box",
};


const heroStyles = {
 backgroundColor: "#111827",
 borderRadius: "16px",
 padding: "1rem 1.1rem",
 marginBottom: "1rem",
 display: "flex",
 alignItems: "center",
 justifyContent: "space-between",
 boxShadow: "0 10px 24px rgba(0,0,0,0.35)",
 border: "1px solid #1f2937",
};


const cardStyles = {
 backgroundColor: "#111827",
 borderRadius: "14px",
 padding: "1rem 1.1rem",
 marginTop: "1rem",
 boxShadow: "0 8px 18px rgba(0,0,0,0.3)",
 border: "1px solid #1f2937",
};


const cardHeaderStyles = {
 display: "flex",
 justifyContent: "space-between",
 alignItems: "baseline",
 gap: "1rem",
 marginBottom: "0.65rem",
};


const muted = { color: "#cbd5e1", fontSize: "0.92rem" };


const inputBase = {
 backgroundColor: "#162033",
 border: "1px solid #64748b",
 borderRadius: "10px",
 color: "#f8fafc",
 padding: "0.55rem 0.65rem",
 fontSize: "0.92rem",
 outline: "none",
 width: "100%",
 boxSizing: "border-box",
 colorScheme: "dark",
 accentColor: "#d9b24c",
};

const dateTimeInput = {
 ...inputBase,
 backgroundColor: "#fef3c7",
 border: "1px solid #d9b24c",
 color: "#111827",
 colorScheme: "light",
 minHeight: "44px",
 fontWeight: 700,
};


const labelStyle = {
 display: "block",
 marginTop: "0.6rem",
 fontSize: "0.92rem",
 color: "#e2e8f0",
};


const actionButtonStyle = {
 backgroundColor: "#d9b24c",
 border: "none",
 height: "40px",
 borderRadius: "10px",
 padding: "0.5rem 0.9rem",
 cursor: "pointer",
 fontWeight: 700,
 color: "#111",
};


const secondaryButtonStyle = {
 backgroundColor: "#0b1220",
 border: "1px solid #1f2937",
 height: "40px",
 borderRadius: "10px",
 padding: "0.5rem 0.9rem",
 cursor: "pointer",
 fontWeight: 700,
 color: "#f8fafc",
};


const dangerButtonStyle = {
 backgroundColor: "#111827",
 color: "#fff",
 border: "1px solid #334155",
 borderRadius: "10px",
 padding: "0.45rem 0.8rem",
 cursor: "pointer",
 fontWeight: 600,
};


const grid2 = {
 display: "grid",
 gridTemplateColumns: "1fr 1fr",
 gap: "0.8rem",
 marginTop: "0.5rem",
};


const grid3 = {
 display: "grid",
 gridTemplateColumns: "1fr 1fr 1fr",
 gap: "0.8rem",
 marginTop: "0.5rem",
};


const pill = {
 display: "inline-flex",
 alignItems: "center",
 gap: "0.45rem",
 padding: "0.25rem 0.55rem",
 borderRadius: "999px",
 backgroundColor: "#0b1220",
 border: "1px solid #1f2937",
 color: "#e2e8f0",
 fontSize: "0.82rem",
 fontWeight: 700,
};


const listItemCard = {
 backgroundColor: "#0b1220",
 border: "1px solid #1f2937",
 borderRadius: "12px",
 padding: "0.75rem 0.85rem",
 marginTop: "0.65rem",
 display: "flex",
 alignItems: "center",
 justifyContent: "space-between",
 gap: "1rem",
};


const tabButtonStyle = (active) => ({
 padding: "0.55rem 1rem",
 borderRadius: "12px",
 marginLeft: "0.5rem",
 backgroundColor: active ? "#d9b24c" : "#0b1220",
 color: active ? "#111" : "#f8fafc",
 border: active ? "none" : "1px solid #1f2937",
 cursor: "pointer",
 fontWeight: 800,
});


// -------------------- STABLE UI COMPONENTS --------------------
function SectionTitle({ title, subtitle }) {
 return (
   <div style={cardHeaderStyles}>
     <div>
       <h2 style={{ margin: 0, fontSize: "1.15rem" }}>{title}</h2>
       {subtitle ? <div style={muted}>{subtitle}</div> : null}
     </div>
   </div>
 );
}


function Field({ label, children }) {
 return (
   <label style={labelStyle}>
     <div style={{ marginBottom: "0.35rem", opacity: 0.95 }}>{label}</div>
     {children}
   </label>
 );
}


// -------------------- HELPERS --------------------
function addMinutesToTime(timeStr, minutesToAdd) {
 const [h, m] = timeStr.split(":").map(Number);
 const total = h * 60 + m + minutesToAdd;
 const hh = String(Math.floor(total / 60)).padStart(2, "0");
 const mm = String(total % 60).padStart(2, "0");
 return `${hh}:${mm}`;
}


function timeToMinutes(timeStr) {
 const [h, m] = timeStr.split(":").map(Number);
 return h * 60 + m;
}


function addDaysToDate(dateStr, days) {
 const d = new Date(dateStr + "T00:00:00");
 d.setDate(d.getDate() + days);
 return d.toISOString().slice(0, 10);
}


function formatDatePretty(dateStr) {
 if (!dateStr) return "";
 const d = new Date(dateStr + "T00:00:00");
 return d.toLocaleDateString(undefined, {
   weekday: "short",
   month: "short",
   day: "numeric",
   year: "numeric",
 });
}


function formatTime12h(timeStr) {
 if (!timeStr) return "";
 const [hStr, mStr = "00"] = timeStr.split(":");
 let h = Number(hStr);
 const suffix = h >= 12 ? "PM" : "AM";
 h = h % 12;
 if (h === 0) h = 12;
 return `${h}:${mStr}${suffix}`;
}


function formatDuration(durationMinutes) {
 const d = Number(durationMinutes || 0);
 if (!d) return "";
 if (d < 60) return `${d} mins`;
 if (d % 60 === 0) return `${d / 60} hr`;
 return `${Math.floor(d / 60)} hr ${d % 60} mins`;
}

function formatDollars(value) {
 const amount = Number(value ?? 0);
 return `$${(Number.isFinite(amount) ? amount : 0).toFixed(2)}`;
}

function formatCents(value) {
 const cents = Number(value ?? 0);
 return `$${((Number.isFinite(cents) ? cents : 0) / 100).toFixed(2)}`;
}

function normalizeLegacyDollarsToCents(value) {
 const amount = Number(value);
 if (!Number.isFinite(amount)) return null;
 return Math.round(amount * 100);
}

function getSessionPriceCents(session) {
 if (session?.priceCents != null) {
   const cents = Number(session.priceCents);
   return Number.isFinite(cents) ? cents : null;
 }
 if (session?.price != null) return normalizeLegacyDollarsToCents(session.price);
 return null;
}

function formatSessionPrice(session) {
 const cents = getSessionPriceCents(session);
 return cents == null ? "$—" : formatCents(cents);
}

function getCampPriceCents(camp) {
 if (camp?.pricePerStudentCents != null) {
   const cents = Number(camp.pricePerStudentCents);
   return Number.isFinite(cents) ? cents : null;
 }

 if (camp?.pricePerStudent != null) {
   const legacyValue = Number(camp.pricePerStudent);
   if (!Number.isFinite(legacyValue)) return null;
   // Older camp docs may have used either dollars or cents. In this app's
   // current price range, values at/above 1000 are cents (for example 10000).
   return legacyValue >= 1000 ? Math.round(legacyValue) : Math.round(legacyValue * 100);
 }

 return null;
}

function formatCampPrice(camp) {
 const cents = getCampPriceCents(camp);
 return cents == null ? "$—" : formatCents(cents);
}


function getDayKey(dateStr) {
 if (!dateStr) return null;
 const d = new Date(dateStr + "T00:00:00");
 const idx = d.getDay(); // 0=Sun..6=Sat
 const map = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"];
 return map[idx];
}


function generateSlotsFromBlocks(blocks, durationMinutes) {
 const slots = [];
 for (const block of blocks) {
   const startM = timeToMinutes(block.start);
   const endM = timeToMinutes(block.end);
   for (let t = startM; t + durationMinutes <= endM; t += durationMinutes) {
     const startStr = addMinutesToTime("00:00", t);
     const endStr = addMinutesToTime("00:00", t + durationMinutes);
     slots.push({ startTime: startStr, endTime: endStr });
   }
 }
 return slots;
}


function slotOverlapsSession(startStr, endStr, session) {
 if (!session.startTime || !session.endTime) return false;
 if (session.status !== "booked") return false;
 const sStart = timeToMinutes(session.startTime);
 const sEnd = timeToMinutes(session.endTime);
 const start = timeToMinutes(startStr);
 const end = timeToMinutes(endStr);
 return !(end <= sStart || start >= sEnd);
}


// -------------------- APP --------------------
export default function App() {
 // ---------- CORE STATE ----------
 const [sessions, setSessions] = useState([]);
 const [groupParticipantsMap, setGroupParticipantsMap] = useState({});
 const [loadingSessions, setLoadingSessions] = useState(true);
 const [fbUser, setFbUser] = useState(null);
 const [authLoading, setAuthLoading] = useState(true);
 const [adminEmail, setAdminEmail] = useState("");
 const [adminPass, setAdminPass] = useState("");
 const [isAdmin, setIsAdmin] = useState(false);
 const [claimsLoading, setClaimsLoading] = useState(true);
 const [isMobile, setIsMobile] = useState(() => window.innerWidth <= 768);



 useEffect(() => {
  const unsub = onAuthStateChanged(auth, async (u) => {
    setFbUser(u || null);
    setAuthLoading(false);

    // If logged out, reset admin flags
    if (!u) {
      setIsAdmin(false);
      setClaimsLoading(false);
      return;
    }

    // If logged in, read custom claims
    try {
      setClaimsLoading(true);

      // Force-refresh so newly-set claims show up without needing a full reload
      const tokenResult = await getIdTokenResult(u, true);
      setIsAdmin(tokenResult?.claims?.admin === true);
    } catch (err) {
      console.error("Failed to read token claims:", err);
      setIsAdmin(false);
    } finally {
      setClaimsLoading(false);
    }
  });

  return () => unsub();
}, []);

 useEffect(() => {
  const mql = window.matchMedia("(max-width: 768px)");
  const handleChange = (event) => setIsMobile(event.matches);
  setIsMobile(mql.matches);
  if (mql.addEventListener) {
    mql.addEventListener("change", handleChange);
  } else {
    mql.addListener(handleChange);
  }
  return () => {
    if (mql.removeEventListener) {
      mql.removeEventListener("change", handleChange);
    } else {
      mql.removeListener(handleChange);
    }
  };
 }, []);


const isFirebaseAdmin = isAdmin; // keep your existing variable name if it’s used everywhere

 


 const handleAdminSignIn = async (e) => {
  e.preventDefault();
  try {
    const cred = await signInWithEmailAndPassword(auth, adminEmail.trim(), adminPass);

    // Force claim refresh right after login
    const tokenResult = await getIdTokenResult(cred.user, true);
    setIsAdmin(tokenResult?.claims?.admin === true);

    setAdminPass("");
  } catch (err) {
    console.error(err);
    alert("Admin sign-in failed. Check email/password.");
  }
};



 const handleAdminSignOut = async () => {
   await signOut(auth);
 };


 const [assistants, setAssistants] = useState([]);
 const [newAssistantName, setNewAssistantName] = useState("");


 const [coachAvailabilityMap, setCoachAvailabilityMap] = useState({});
 const [bookingRequests, setBookingRequests] = useState([]);
 const [activeTab, setActiveTab] = useState("booking");


 // ---------- SHARED PARENT / PLAYER DETAILS ----------
 const [studentName, setStudentName] = useState("");
 const [parentEmail, setParentEmail] = useState("");
 const [parentPhone, setParentPhone] = useState("");


 // ---------- 1-ON-1 MANUAL (ADMIN) ----------
 const [manualCoachId, setManualCoachId] = useState(HEAD_COACH_ID);
 const [manualDate, setManualDate] = useState("");
 const [manualStartTime, setManualStartTime] = useState("");
 const [manualDurationMinutes, setManualDurationMinutes] = useState(30);


 // ---------- AVAILABILITY (ADMIN) ----------
 const [availCoachId, setAvailCoachId] = useState(HEAD_COACH_ID);
 const [availDay, setAvailDay] = useState("monday");
 const [availStart, setAvailStart] = useState("");
 const [availEnd, setAvailEnd] = useState("");


 // ---------- ADMIN FILTERS ----------
 const [adminCoachFilter, setAdminCoachFilter] = useState("");
 const [adminDateFilter, setAdminDateFilter] = useState("");


 // ---------- PARENT BOOKING (1-ON-1) ----------
 const [parentCoachFilter, setParentCoachFilter] = useState("");
 const [parentDate, setParentDate] = useState("");
 const [parentDurationMinutes, setParentDurationMinutes] = useState(30);
 const [requestPreferredTime, setRequestPreferredTime] = useState("");


 // ---------- GROUP SERIES (ADMIN) ----------
 const [groupName, setGroupName] = useState("");
 const [groupCoachId, setGroupCoachId] = useState(HEAD_COACH_ID);
 const [groupStartDate, setGroupStartDate] = useState("");
 const [groupStartTime, setGroupStartTime] = useState("");
 const [groupDurationMinutes, setGroupDurationMinutes] = useState(60);
 const [groupNumWeeks, setGroupNumWeeks] = useState(4);
 const [groupCapacity, setGroupCapacity] = useState(12);
 const [groupLocation, setGroupLocation] = useState("");
 const [groupPriceOverride, setGroupPriceOverride] = useState("");


 // ---------- CAMPS ----------
 const [camps, setCamps] = useState([]);
 const [loadingCamps, setLoadingCamps] = useState(true);


 // camp creation (ADMIN)
 const [campTitle, setCampTitle] = useState("");
 const [campCoachId, setCampCoachId] = useState(HEAD_COACH_ID);
 const [campStartDate, setCampStartDate] = useState("");
 const [campEndDate, setCampEndDate] = useState("");
 const [campDailyStartTime, setCampDailyStartTime] = useState("");
 const [campDailyDurationMinutes, setCampDailyDurationMinutes] = useState(180);
 const [campCapacity, setCampCapacity] = useState(24);


 // camp registrations (ADMIN)
 const [selectedCampId, setSelectedCampId] = useState("");
 const [campPendingRegs, setCampPendingRegs] = useState([]);


 const todayStr = new Date().toISOString().slice(0, 10);


 const getPriceFor = useCallback((coachId, duration) => {
   const hourly = coachId === HEAD_COACH_ID ? 130 : 85;
   return (hourly * Number(duration || 0)) / 60;
 }, []);


 const ensureContactDetails = useCallback(() => {
   if (!studentName.trim()) {
     alert("Please enter student name");
     return false;
   }
   if (!parentEmail.trim()) {
     alert("Please enter parent email");
     return false;
   }
   if (!parentPhone.trim()) {
     alert("Please enter parent phone");
     return false;
   }
   return true;
 }, [studentName, parentEmail, parentPhone]);


 const getCoachLabel = useCallback(
   (coachId) => {
     if (coachId === HEAD_COACH_ID) return "Tahmid";
     if (coachId === ASSISTANT_POOL_ID) return "Assistant coach";
     const a = assistants.find((asst) => asst.id === coachId);
     return a ? a.name : coachId;
   },
   [assistants]
 );


 const allCoaches = useMemo(
   () => [{ id: HEAD_COACH_ID, name: "Tahmid" }, ...assistants.map((a) => ({ id: a.id, name: a.name }))],
   [assistants]
 );


 const getAvailabilityBlocksForCoachOnDate = useCallback(
   (coachId, dateStr) => {
     const dayKey = getDayKey(dateStr);
     if (!dayKey) return [];
     const coachDoc = coachAvailabilityMap[coachId];
     if (!coachDoc || !coachDoc.weeklyAvailability) return [];
     return coachDoc.weeklyAvailability[dayKey] || [];
   },
   [coachAvailabilityMap]
 );


 // -------------------- LOAD DATA --------------------
 const fetchSessions = useCallback(async () => {
   setLoadingSessions(true);
   try {
     const snap = await getDocs(collection(db, "sessions"));
     const list = [];
     snap.forEach((d) => list.push({ id: d.id, ...d.data() }));
     list.sort((a, b) =>
       `${a.date ?? ""} ${a.startTime ?? ""}`.localeCompare(`${b.date ?? ""} ${b.startTime ?? ""}`)
     );
     setSessions(list);
   } catch (err) {
     console.error("Error fetching sessions:", err);
   } finally {
     setLoadingSessions(false);
   }
 }, []);


 const fetchGroupParticipants = useCallback(async () => {
   if (!isFirebaseAdmin) {
     setGroupParticipantsMap({});
     return;
   }

   try {
     const groupSessions = sessions.filter((s) => s.type === "group" && Number(s.enrolled || 0) > 0);
     const participantEntries = await Promise.all(
       groupSessions.map(async (session) => {
         const partSnap = await getDocs(collection(db, "sessions", session.id, "participants"));
         const participants = [];
         partSnap.forEach((d) => participants.push({ id: d.id, ...d.data() }));
         participants.sort((a, b) => String(a.createdAt ?? "").localeCompare(String(b.createdAt ?? "")));
         return [session.id, participants];
       })
     );

     setGroupParticipantsMap(Object.fromEntries(participantEntries));
   } catch (err) {
     console.error("Error fetching group participants:", err);
   }
 }, [isFirebaseAdmin, sessions]);


 const fetchAssistants = useCallback(async () => {
   try {
     const snap = await getDocs(collection(db, "assistants"));
     const list = [];
     snap.forEach((d) => list.push({ id: d.id, ...d.data() }));
     setAssistants(list);
   } catch (err) {
     console.error("Error fetching assistants:", err);
   }
 }, []);


 const fetchBookingRequests = useCallback(async () => {
   try {
     const snap = await getDocs(collection(db, "bookingRequests"));
     const list = [];
     snap.forEach((d) => list.push({ id: d.id, ...d.data() }));
     list.sort((a, b) => (a.createdAt ?? "").localeCompare(b.createdAt ?? ""));
     const pending = list.filter((r) => !r.status || r.status === "pending");
     setBookingRequests(pending);
   } catch (err) {
     console.error("Error fetching bookingRequests:", err);
   }
 }, []);


 const fetchCoachAvailability = useCallback(async () => {
   try {
     const snap = await getDocs(collection(db, "coachAvailability"));
     const map = {};
     snap.forEach((d) => {
       map[d.id] = d.data();
     });
     setCoachAvailabilityMap(map);
   } catch (err) {
     console.error("Error fetching coachAvailability:", err);
   }
 }, []);


 const fetchCamps = useCallback(async () => {
   setLoadingCamps(true);
   try {
     const snap = await getDocs(collection(db, "camps"));
     const list = [];
     snap.forEach((d) => list.push({ id: d.id, ...d.data() }));
     list.sort((a, b) => `${a.startDate ?? ""}`.localeCompare(`${b.startDate ?? ""}`));
     setCamps(list);
   } catch (err) {
     console.error("Error fetching camps:", err);
   } finally {
     setLoadingCamps(false);
   }
 }, []);


 useEffect(() => {
   fetchSessions();
   fetchAssistants();
   fetchBookingRequests();
   fetchCoachAvailability();
   fetchCamps();
 }, [fetchSessions, fetchAssistants, fetchBookingRequests, fetchCoachAvailability, fetchCamps]);


 useEffect(() => {
   fetchGroupParticipants();
 }, [fetchGroupParticipants]);


 // -------------------- ADMIN LOGIN --------------------


 // -------------------- ADMIN: ADD ASSISTANT --------------------
 const handleAddAssistant = useCallback(
   async (e) => {
     e.preventDefault();
     const name = newAssistantName.trim();
     if (!name) return alert("Enter name");
     try {
       const ref = await addDoc(collection(db, "assistants"), { name });
       await setDoc(doc(db, "coachAvailability", ref.id), { coachId: ref.id, weeklyAvailability: {} }, { merge: true });
       setNewAssistantName("");
       await fetchAssistants();
       await fetchCoachAvailability();
       alert("Assistant added");
     } catch (err) {
       console.error(err);
       alert("Failed to add assistant");
     }
   },
   [newAssistantName, fetchAssistants, fetchCoachAvailability]
 );


 // -------------------- ADMIN: MANUAL 1-ON-1 SESSION --------------------
 const handleCreateManualSession = useCallback(
   async (e) => {
     e.preventDefault();
     if (!manualDate || !manualStartTime) return alert("Need date + time");
     if (manualDate < todayStr) return alert("Cannot create manual sessions in the past.");


     const duration = Number(manualDurationMinutes);
     const price = getPriceFor(manualCoachId, duration);
     const endTime = addMinutesToTime(manualStartTime, duration);


     try {
       await addDoc(collection(db, "sessions"), {
         coachId: manualCoachId,
         date: manualDate,
         startTime: manualStartTime,
         endTime,
         durationMinutes: duration,
         status: "booked",
         type: "1on1",
         price,
         studentName: "MANUAL",
       });
       await fetchSessions();
       alert("Manual session created");
     } catch (err) {
       console.error(err);
       alert("Failed to create manual session");
     }
   },
   [manualDate, manualStartTime, manualDurationMinutes, manualCoachId, getPriceFor, todayStr, fetchSessions]
 );


 // -------------------- ADMIN: CREATE GROUP SERIES (CLOUD FUNCTION) --------------------

    const handleCreateGroupSeries = useCallback(
      async (e) => {
        e.preventDefault();

        const title = groupName.trim();
        const location = groupLocation.trim();

        if (!title) return alert("Enter a name for the group");
        if (!groupStartDate || !groupStartTime) return alert("Pick start date + time");
        if (groupStartDate < todayStr) return alert("Start date cannot be in the past.");

        const duration = Number(groupDurationMinutes);
        const capacity = Number(groupCapacity);
        const numWeeks = Number(groupNumWeeks);

        if (!Number.isFinite(duration) || duration <= 0) return alert("Invalid duration");
        if (!Number.isFinite(capacity) || capacity <= 0) return alert("Invalid capacity");
        if (!Number.isFinite(numWeeks) || numWeeks <= 0) return alert("Number of weeks must be positive");

        // Default price in DOLLARS from your existing pricing logic
        const defaultDollars = Number(getPriceFor(groupCoachId, duration));

        // Optional override in DOLLARS from input box
        const overrideStr = groupPriceOverride.trim();
        const overrideDollars = overrideStr === "" ? null : Number(overrideStr);

        if (overrideDollars != null && (!Number.isFinite(overrideDollars) || overrideDollars < 0)) {
          return alert("Invalid price override");
        }

        const finalDollars = overrideDollars != null ? overrideDollars : defaultDollars;

        if (!Number.isFinite(finalDollars) || finalDollars < 0) {
          return alert("Could not compute a valid price");
        }

        // Send CENTS (integer) to backend
        const priceCents = Math.round(finalDollars * 100);

        try {
          const fn = httpsCallable(functions, "adminCreateGroupSeries");
          await fn({
            title,
            coachId: groupCoachId,
            startDate: groupStartDate,
            startTime: groupStartTime,
            durationMinutes: duration,
            numWeeks,
            capacity,
            location: location || null,
            priceCents, // ✅ integer cents
          });

          await fetchSessions();
          alert("Group series created");

          setGroupName("");
          setGroupLocation("");
          setGroupPriceOverride("");
        } catch (err) {
          console.error(err);
          alert(err?.message || "Failed to create group series");
        }
      },
      [
        groupName,
        groupLocation,
        groupPriceOverride,
        groupStartDate,
        groupStartTime,
        groupDurationMinutes,
        groupCapacity,
        groupCoachId,
        groupNumWeeks,
        getPriceFor,
        todayStr,
        fetchSessions,
        functions,
      ]
    );


// -------------------- ADMIN: CREATE HOLIDAY CAMP (CLOUD FUNCTION) --------------------
const handleCreateCamp = useCallback(
  async (e) => {
    e.preventDefault();

    if (!campTitle.trim()) return alert("Enter a camp title");
    if (!campStartDate || !campEndDate || !campDailyStartTime) {
      return alert("Pick start/end date + daily start time");
    }
    if (campStartDate < todayStr) return alert("Start date cannot be in the past");
    if (campEndDate < campStartDate) return alert("End date must be after start date");

    const duration = Number(campDailyDurationMinutes);
    const capacity = Number(campCapacity);

    if (!Number.isFinite(duration) || duration <= 0) return alert("Invalid daily duration");
    if (!Number.isFinite(capacity) || capacity <= 0) return alert("Invalid capacity");

    const pricePerStudent = getPriceFor(campCoachId, duration);
    const pricePerStudentCents = Math.round(pricePerStudent * 100);

    try {
      const fn = httpsCallable(functions, "adminCreateCamp");
      await fn({
        title: campTitle.trim(),
        coachId: campCoachId,
        startDate: campStartDate,
        endDate: campEndDate,
        dailyStartTime: campDailyStartTime,
        dailyDurationMinutes: duration,
        capacity,
        pricePerStudent,
        pricePerStudentCents,
      });

      await fetchCamps();
      alert("Camp created");
      setCampTitle("");
    } catch (err) {
      console.error(err);
      alert(err?.message || "Failed to create camp");
    }
  },
  [
    campTitle,
    campStartDate,
    campEndDate,
    campDailyStartTime,
    campDailyDurationMinutes,
    campCapacity,
    campCoachId,
    getPriceFor,
    todayStr,
    fetchCamps,
  ]
);



 // -------------------- ADMIN: DELETE / CANCEL --------------------
 const handleDeleteSession = useCallback(
   async (id) => {
     if (!window.confirm("Delete this session?")) return;
     await deleteDoc(doc(db, "sessions", id));
     await fetchSessions();
   },
   [fetchSessions]
 );


 const handleCancelBooking = useCallback(
   async (id) => {
     if (!window.confirm("Cancel booking?")) return;
     await updateDoc(doc(db, "sessions", id), {
       status: "available",
       studentName: null,
       parentEmail: null,
       parentPhone: null,
     });
     await fetchSessions();
   },
   [fetchSessions]
 );


 const handleDeleteCamp = useCallback(
   async (campId) => {
     if (!window.confirm("Delete this camp? (Registrations remain unless you delete them manually)")) return;
     await deleteDoc(doc(db, "camps", campId));
     await fetchCamps();
   },
   [fetchCamps]
 );


 // -------------------- ADMIN: AVAILABILITY --------------------
 const addAvailabilityBlock = useCallback(
 async (coachId, day, start, end) => {
   if (!start || !end) return alert("Pick start + end");


   try {
     const fn = httpsCallable(functions, "adminAddAvailabilityBlock");
     await fn({ coachId, day, start, end });


     await fetchCoachAvailability();
     alert("Availability added");
   } catch (err) {
     console.error(err);
     alert(err?.message || "Failed to add availability (check console)");
   }
 },
 [fetchCoachAvailability]
);






 const handleAddAvailability = useCallback(
   async (e) => {
     e.preventDefault();
     await addAvailabilityBlock(availCoachId, availDay, availStart, availEnd);
     setAvailStart("");
     setAvailEnd("");
   },
   [addAvailabilityBlock, availCoachId, availDay, availStart, availEnd]
 );


 const handleClearAvailability = useCallback(
 async (coachId) => {
   if (!window.confirm("Clear ALL weekly availability for this coach?")) return;


   try {
     const fn = httpsCallable(functions, "adminClearAvailability");
     await fn({ coachId });


     await fetchCoachAvailability();
     alert("All weekly availability cleared.");
   } catch (err) {
     console.error(err);
     alert(err?.message || "Failed to clear availability (check console)");
   }
 },
 [fetchCoachAvailability]
);






 // -------------------- BOOKING: 1-ON-1 (CLOUD FUNCTION) --------------------
 const callCreateBooking = useCallback(async (payload) => {
   const fn = httpsCallable(functions, "createBooking");
   return fn(payload);
 }, []);


 const bookTahmidSlot = useCallback(
   async (dateStr, slot) => {
     if (!ensureContactDetails()) return;


     const duration = Number(parentDurationMinutes);
     const price = getPriceFor(HEAD_COACH_ID, duration);


     try {
       await callCreateBooking({
         coachId: HEAD_COACH_ID,
         date: dateStr,
         startTime: slot.startTime,
         endTime: slot.endTime,
         durationMinutes: duration,
         studentName: studentName.trim(),
         parentEmail: parentEmail.trim(),
         parentPhone: parentPhone.trim(),
         price,
       });


       await fetchSessions();
       alert("Session booked successfully!");
     } catch (err) {
       console.error(err);
       alert("Booking failed — that slot may have just been taken.");
     }
   },
   [
     ensureContactDetails,
     parentDurationMinutes,
     getPriceFor,
     studentName,
     parentEmail,
     parentPhone,
     callCreateBooking,
     fetchSessions,
   ]
 );


 const bookAssistantSlot = useCallback(
   async (dateStr, slot) => {
     if (!ensureContactDetails()) return;


     const duration = Number(parentDurationMinutes);
     const price = getPriceFor("assistant", duration);


     try {
       // NOTE: coachId is the POOL. Your Cloud Function should pick a real assistant.
       await callCreateBooking({
         coachId: ASSISTANT_POOL_ID,
         date: dateStr,
         startTime: slot.startTime,
         endTime: slot.endTime,
         durationMinutes: duration,
         studentName: studentName.trim(),
         parentEmail: parentEmail.trim(),
         parentPhone: parentPhone.trim(),
         price,
       });


       await fetchSessions();
       alert("Assistant session booked successfully!");
     } catch (err) {
       console.error(err);
       alert("Booking failed — that slot may have just been taken.");
     }
   },
   [
     ensureContactDetails,
     parentDurationMinutes,
     getPriceFor,
     studentName,
     parentEmail,
     parentPhone,
     callCreateBooking,
     fetchSessions,
   ]
 );


 // -------------------- BOOKING REQUESTS --------------------
 const handleCreateBookingRequest = useCallback(async () => {
   if (!studentName.trim()) return alert("Enter student name first");
   if (!parentDate) return alert("Pick a date");
   if (parentDate < todayStr) return alert("Cannot request a session in the past.");


   const coachPref =
     parentCoachFilter === HEAD_COACH_ID
       ? "tahmid"
       : parentCoachFilter === ASSISTANT_POOL_ID
       ? "assistant"
       : "any";


   try {
     await addDoc(collection(db, "bookingRequests"), {
       studentName: studentName.trim(),
       parentEmail: parentEmail.trim() || null,
       parentPhone: parentPhone.trim() || null,
       date: parentDate,
       preferredTime: requestPreferredTime || null,
       coachPreference: coachPref,
       createdAt: new Date().toISOString(),
       status: "pending",
     });
     setRequestPreferredTime("");
     await fetchBookingRequests();
     alert("Request submitted so Elevate team can review it.");
   } catch (err) {
     console.error(err);
     alert("Failed to submit request");
   }
 }, [studentName, parentEmail, parentPhone, parentDate, parentCoachFilter, requestPreferredTime, todayStr, fetchBookingRequests]);


 const handleResolveBookingRequest = useCallback(
   async (id, resolution) => {
     await updateDoc(doc(db, "bookingRequests", id), {
       status: resolution,
       resolvedAt: new Date().toISOString(),
     });
     await fetchBookingRequests();
   },
   [fetchBookingRequests]
 );


 const handleDeleteBookingRequest = useCallback(
   async (id) => {
     if (!window.confirm("Remove this request from the list?")) return;
     await deleteDoc(doc(db, "bookingRequests", id));
     await fetchBookingRequests();
   },
   [fetchBookingRequests]
 );


// -------------------- PARENT: GROUP JOIN --------------------
const handleBookGroupSession = useCallback(
  async (sessionDoc) => {
    if (!ensureContactDetails()) return;

    const sessionRef = doc(db, "sessions", sessionDoc.id);

    try {
      let bookedSession = null;

      await runTransaction(db, async (tx) => {
        const snap = await tx.get(sessionRef);
        if (!snap.exists()) throw new Error("Group session not found");

        const s = snap.data();

        const cap = Number(s.capacity ?? 0);
        const enrolled = Number(s.enrolled ?? 0);

        if (s.status !== "available") throw new Error("This group is not available.");
        if (cap && enrolled >= cap) throw new Error("That group is full.");

        // increment enrolled
        tx.update(sessionRef, { enrolled: enrolled + 1 });

        // normalize price cents
        const normalizedPriceCents =
          s.priceCents != null
            ? Number(s.priceCents)
            : s.price != null
            ? Math.round(Number(s.price) * 100)
            : null;

        // normalize location
        const normalizedLocation =
          s.location != null && String(s.location).trim() !== ""
            ? String(s.location).trim()
            : null;

        bookedSession = {
          title: s.title || "Group Session",
          date: s.date || "",
          startTime: s.startTime || "",
          endTime: s.endTime || "",
          location: normalizedLocation,
          priceCents: Number.isFinite(normalizedPriceCents) ? normalizedPriceCents : null,
        };

        // participant record
        const partRef = doc(collection(db, "sessions", sessionDoc.id, "participants"));

        tx.set(partRef, {
          studentName: studentName.trim(),
          parentEmail: parentEmail.trim(),
          parentPhone: parentPhone.trim(),
          createdAt: new Date().toISOString(),

          sessionTitle: bookedSession.title,
          sessionDate: bookedSession.date,
          startTime: bookedSession.startTime,
          endTime: bookedSession.endTime,
          location: bookedSession.location,
          priceCents: bookedSession.priceCents,
        });
      });

      // ---------- SEND CONFIRMATION EMAIL ----------
      const amountDue =
        bookedSession?.priceCents != null
          ? `$${(bookedSession.priceCents / 100).toFixed(2)}`
          : null;

      const locationText = bookedSession?.location || null;

      try {
        await addDoc(collection(db, "mail"), {
          to: [parentEmail.trim()],
          message: {
            subject: "Elevate Cricket — Group Session Confirmation",
            text:
              `You're officially booked for your Elevate Cricket group session!\n\n` +
              `Student: ${studentName.trim()}\n` +
              `Session: ${bookedSession?.title || "Group Session"}\n` +
              (bookedSession?.date ? `Date: ${bookedSession.date}\n` : "") +
              (bookedSession?.startTime && bookedSession?.endTime
                ? `Time: ${bookedSession.startTime}–${bookedSession.endTime}\n`
                : "") +
              (locationText ? `Location: ${locationText}\n` : "") +
              (amountDue ? `Amount Due: ${amountDue}\n` : "") +
              `\nPayment details will be sent separately.\n\n` +
              `If you do not see this email in your inbox, please check your spam/junk folder.\n\n` +
              `If you need to reschedule or have any questions, simply reply to this email.\n\n` +
              `— Elevate Cricket Team`,
          },
        });
      } catch (emailErr) {
        console.error("Email enqueue failed (booking still succeeded):", emailErr);
      }

      await fetchSessions();
      alert("Group session booked!");
    } catch (err) {
      console.error(err);
      alert(err?.message || "Failed to join group");
    }
  },
  [ensureContactDetails, db, studentName, parentEmail, parentPhone, fetchSessions]
);


 // -------------------- PARENT: CAMP REGISTRATION --------------------
 const handleRegisterForCamp = useCallback(
   async (camp) => {
     if (!ensureContactDetails()) return;
     if (camp.status !== "open") return alert("This camp is not open for registrations.");

     const regCol = collection(db, "camps", camp.id, "registrations");

     await addDoc(regCol, {
       studentName: studentName.trim(),
       parentEmail: parentEmail.trim(),
       parentPhone: parentPhone.trim(),
       status: "pending",
       createdAt: new Date().toISOString(),
     });

     try {
       await addDoc(collection(db, "mail"), {
         to: [parentEmail.trim()],
         message: {
           subject: "Elevate Cricket — Camp Registration Received",
           text:
             `We've received your Elevate Cricket holiday camp registration.\n\n` +
             `Student: ${studentName.trim()}\n` +
             `Camp: ${camp.title || "Holiday Camp"}\n` +
             `Dates: ${camp.startDate || ""}${camp.endDate ? ` to ${camp.endDate}` : ""}\n` +
             (camp.dailyStartTime ? `Daily start: ${camp.dailyStartTime}\n` : "") +
             `Status: Pending approval\n` +
             `\nElevate team will confirm your registration shortly.\n\n` +
             `If you do not see this email in your inbox, please check your spam/junk folder.\n\n` +
             `- Elevate Cricket Team`,
         },
       });
     } catch (emailErr) {
       console.error("Email enqueue failed (camp registration still succeeded):", emailErr);
     }

     alert("Registration submitted. Elevate team will confirm shortly.");
   },
   [ensureContactDetails, studentName, parentEmail, parentPhone]
 );



 // -------------------- ADMIN: LOAD PENDING CAMP REGS --------------------
 const fetchPendingRegsForCamp = useCallback(async (campId) => {
   if (!campId) {
     setCampPendingRegs([]);
     return;
   }
   try {
     const regQ = query(collection(db, "camps", campId, "registrations"), where("status", "==", "pending"));
     const snap = await getDocs(regQ);
     const list = [];
     snap.forEach((d) => list.push({ id: d.id, ...d.data() }));
     list.sort((a, b) => (a.createdAt ?? "").localeCompare(b.createdAt ?? ""));
     setCampPendingRegs(list);
   } catch (err) {
     console.error(err);
   }
 }, []);


 useEffect(() => {
   fetchPendingRegsForCamp(selectedCampId);
 }, [selectedCampId, fetchPendingRegsForCamp]);


 // -------------------- ADMIN: APPROVE/DECLINE CAMP REG --------------------
 const approveCampRegistration = useCallback(
   async (campId, regId) => {
     const campRef = doc(db, "camps", campId);
     const regRef = doc(db, "camps", campId, "registrations", regId);


     try {
       await runTransaction(db, async (tx) => {
         const campSnap = await tx.get(campRef);
         const regSnap = await tx.get(regRef);
         if (!campSnap.exists()) throw new Error("Camp not found");
         if (!regSnap.exists()) throw new Error("Registration not found");


         const camp = campSnap.data();
         const reg = regSnap.data();
         if (reg.status !== "pending") return;


         const cap = Number(camp.capacity || 0);
         const enrolled = Number(camp.enrolledCount || 0);


         if (cap && enrolled >= cap) {
           tx.update(regRef, { status: "waitlisted", resolvedAt: new Date().toISOString() });
           tx.update(campRef, { status: "full" });
           return;
         }


         const newEnrolled = enrolled + 1;
         const updates = { enrolledCount: newEnrolled };
         if (cap && newEnrolled >= cap) updates.status = "full";


         tx.update(regRef, { status: "approved", resolvedAt: new Date().toISOString() });
         tx.update(campRef, updates);
       });


       await fetchCamps();
       await fetchPendingRegsForCamp(campId);
       alert("Approved");
     } catch (err) {
       console.error(err);
       alert("Failed to approve");
     }
   },
   [fetchCamps, fetchPendingRegsForCamp]
 );


 const declineCampRegistration = useCallback(
   async (campId, regId) => {
     const regRef = doc(db, "camps", campId, "registrations", regId);
     await updateDoc(regRef, { status: "declined", resolvedAt: new Date().toISOString() });
     await fetchPendingRegsForCamp(campId);
   },
   [fetchPendingRegsForCamp]
 );


 // -------------------- SLOTS FOR PARENTS --------------------
 const getTahmidSlotsForDate = useCallback(
   (dateStr, durationMinutes) => {
     if (!dateStr) return [];
     const blocks = getAvailabilityBlocksForCoachOnDate(HEAD_COACH_ID, dateStr);
     if (!blocks.length) return [];
     const candidateSlots = generateSlotsFromBlocks(blocks, durationMinutes);
     const existing = sessions.filter(
       (s) => s.coachId === HEAD_COACH_ID && s.date === dateStr && (s.type === "1on1" || !s.type) && s.status === "booked"
     );
     return candidateSlots.filter((slot) => !existing.some((s) => slotOverlapsSession(slot.startTime, slot.endTime, s)));
   },
   [getAvailabilityBlocksForCoachOnDate, sessions]
 );


 const getAssistantPoolSlotsForDate = useCallback(
   (dateStr, durationMinutes) => {
     if (!dateStr || !assistants.length) return [];
     const slotMap = new Map();


     assistants.forEach((asst) => {
       const blocks = getAvailabilityBlocksForCoachOnDate(asst.id, dateStr);
       if (!blocks.length) return;


       const candidateSlots = generateSlotsFromBlocks(blocks, durationMinutes);


       const existing = sessions.filter(
         (s) => s.coachId === asst.id && s.date === dateStr && (s.type === "1on1" || !s.type) && s.status === "booked"
       );


       candidateSlots.forEach((slot) => {
         const overlaps = existing.some((s) => slotOverlapsSession(slot.startTime, slot.endTime, s));
         if (!overlaps) {
           const key = `${slot.startTime}-${slot.endTime}`;
           if (!slotMap.has(key)) slotMap.set(key, slot);
         }
       });
     });


     return Array.from(slotMap.values()).sort((a, b) => a.startTime.localeCompare(b.startTime));
   },
   [assistants, getAvailabilityBlocksForCoachOnDate, sessions]
 );


 // Groups shown to parents
 const groupAvailable = useMemo(() => {
   return sessions.filter((s) => {
     if (s.status !== "available") return false;
     if (s.type !== "group") return false;
     const capacity = Number(s.capacity || 0);
     const enrolled = Number(s.enrolled || 0);
     if (capacity && enrolled >= capacity) return false;
     return true;
   });
 }, [sessions]);


 // Camps shown to parents
 const campsOpen = useMemo(() => {
   return camps.filter((c) => {
     if (c.status !== "open") return false;
     if (!parentDate) return true;
     return parentDate >= c.startDate && parentDate <= c.endDate;
   });
 }, [camps, parentDate]);


 // Upcoming booked sessions (Admin)
 const adminFiltered = useMemo(() => {
   return sessions.filter((s) => {
     if (s.date && s.date < todayStr) return false;


     const isBookedOneOnOne = (s.type === "1on1" || !s.type) && s.status === "booked";
     const isBookedGroup = s.type === "group" && Number(s.enrolled || 0) > 0;


     if (!isBookedOneOnOne && !isBookedGroup) return false;
     if (adminCoachFilter && s.coachId !== adminCoachFilter) return false;
     if (adminDateFilter && s.date !== adminDateFilter) return false;
     return true;
   });
 }, [sessions, adminCoachFilter, adminDateFilter, todayStr]);


 // -------------------- ADMIN VIEW --------------------
  function renderAdminView() {
    if (!isFirebaseAdmin) {
      return (
        <section style={cardStyles}>
          <SectionTitle title="Admin Login" subtitle="Sign in with your admin account." />
          <form onSubmit={handleAdminSignIn} style={{ maxWidth: "520px" }}>
            <Field label="Admin email">
              <input
                type="email"
                value={adminEmail}
                onChange={(e) => setAdminEmail(e.target.value)}
                style={inputBase}
              />
            </Field>
            <Field label="Password">
              <input
                type="password"
                value={adminPass}
                onChange={(e) => setAdminPass(e.target.value)}
                style={inputBase}
              />
            </Field>
            <div style={{ marginTop: "0.9rem" }}>
              <button type="submit" style={actionButtonStyle}>
                Login
              </button>
            </div>
          </form>
        </section>
      );
    }

    return renderAdminContent();
  }

  function renderAdminContent() {
    return (
     <>
       {/* 1) WEEKLY AVAILABILITY FIRST */}
       <section style={cardStyles}>
         <SectionTitle title="Weekly Availability" subtitle="Controls 1-on-1 slots shown to parents." />
         <form onSubmit={handleAddAvailability} style={{ maxWidth: "950px"}}>
           <div style={isMobile ? { ...grid3, gridTemplateColumns: "1fr" } : grid3}>
             <Field label="Coach">
               <select value={availCoachId} onChange={(e) => setAvailCoachId(e.target.value)} style={inputBase}>
                 {allCoaches.map((c) => (
                   <option value={c.id} key={c.id}>
                     {c.name}
                   </option>
                 ))}
               </select>
             </Field>


             <Field label="Day">
               <select value={availDay} onChange={(e) => setAvailDay(e.target.value)} style={inputBase}>
                 <option value="monday">Monday</option>
                 <option value="tuesday">Tuesday</option>
                 <option value="wednesday">Wednesday</option>
                 <option value="thursday">Thursday</option>
                 <option value="friday">Friday</option>
                 <option value="saturday">Saturday</option>
                 <option value="sunday">Sunday</option>
               </select>
             </Field>


             <div
               style={
                 isMobile
                   ? { display: "grid", gridTemplateColumns: "1fr", gap: "0.8rem" }
                   : { display: "grid", gridTemplateColumns: "1fr 1fr", gap: "0.8rem" }
               }
             >
               <Field label="Start">
                 <input type="time" value={availStart} onChange={(e) => setAvailStart(e.target.value)} style={dateTimeInput} />
               </Field>
               <Field label="End">
                 <input type="time" value={availEnd} onChange={(e) => setAvailEnd(e.target.value)} style={dateTimeInput} />
               </Field>
             </div>
           </div>


           <div style={{ marginTop: "0.9rem", display: "flex", gap: "0.6rem", flexWrap: "wrap" }}>
             <button type="submit" style={actionButtonStyle}>
               Add Availability Block
             </button>
             

             <button type="button" onClick={() => handleClearAvailability(availCoachId)} style={dangerButtonStyle}>
               Clear All for Coach
             </button>
           </div>
         </form>
         {/* =========================
    Weekly availability preview (saved in Firestore)
   ========================= */}
<div style={{ marginTop: "1rem" }}>
  <div style={{ fontWeight: 800, marginBottom: "0.5rem" }}>
    Current weekly availability (saved)
  </div>

  {(() => {
    const wa =
      coachAvailabilityMap?.[availCoachId]?.weeklyAvailability || {};

    const days = [
      "sunday",
      "monday",
      "tuesday",
      "wednesday",
      "thursday",
      "friday",
      "saturday",
    ];

    const hasAny = days.some((d) => (wa[d] || []).length > 0);
    if (!hasAny) {
      return <div style={muted}>No weekly availability saved yet.</div>;
    }

    // Fallback styles if you don't already have these
    const _listItemCard =
      typeof listItemCard !== "undefined"
        ? listItemCard
        : {
            padding: "12px",
            borderRadius: "12px",
            border: "1px solid rgba(255,255,255,0.12)",
            background: "rgba(255,255,255,0.04)",
          };
    const _listItemCardStyle = isMobile
      ? { ..._listItemCard, flexDirection: "column", alignItems: "flex-start" }
      : _listItemCard;

    const _pill =
      typeof pill !== "undefined"
        ? pill
        : {
            padding: "6px 10px",
            borderRadius: "999px",
            border: "1px solid rgba(255,255,255,0.18)",
            fontSize: "12px",
            color: "rgba(255,255,255,0.92)",
            background: "rgba(255,255,255,0.06)",
          };

    return (
      <div style={{ display: "grid", gap: "0.6rem" }}>
        {days.map((day) => {
          const blocks = wa[day] || [];
          if (!blocks.length) return null;

          return (
            <div key={day} style={_listItemCardStyle}>
              <div
                style={{
                  fontWeight: 800,
                  marginBottom: "0.35rem",
                  textTransform: "capitalize",
                }}
              >
                {day}
              </div>

              <div style={{ display: "flex", flexWrap: "wrap", gap: "0.5rem" }}>
                {blocks.map((b, i) => (
                  <span key={i} style={_pill}>
                    {formatTime12h?.(b.start) ?? b.start}
                    {"–"}
                    {formatTime12h?.(b.end) ?? b.end}
                  </span>
                ))}
              </div>
            </div>
          );
        })}
      </div>
    );
  })()}
</div>
       </section>


       {/* 2) ASSISTANTS */}
       <section style={cardStyles}>
         <SectionTitle title="Assistant Coaches" subtitle="Add assistant coaches who can be booked." />
         <form onSubmit={handleAddAssistant} style={{ maxWidth: "640px" }}>
           <div style={isMobile ? { ...grid2, gridTemplateColumns: "1fr" } : grid2}>
             <Field label="Assistant name">
               <input
                 value={newAssistantName}
                 onChange={(e) => setNewAssistantName(e.target.value)}
                 placeholder="e.g., Alex"
                 style={inputBase}
               />
             </Field>
             <div style={{ alignSelf: "end" }}>
               <button type="submit" style={{ ...actionButtonStyle, width: "100%" }}>
                 Add Assistant
               </button>
             </div>
           </div>
         </form>


         <div style={{ marginTop: "0.85rem", ...muted }}>
           <strong>Current assistants:</strong>{" "}
           {assistants.length ? assistants.map((a) => a.name).join(", ") : "None yet"}
         </div>
       </section>


       {/* 3) MANUAL 1-ON-1 */}
       <section style={cardStyles}>
         <SectionTitle title="Create 1-on-1 Manually" subtitle="Use when booking via messages or blocking out time." />
         <form onSubmit={handleCreateManualSession} style={{ maxWidth: "850px" }}>
           <div style={isMobile ? { ...grid3, gridTemplateColumns: "1fr" } : grid3}>
             <Field label="Coach">
               <select value={manualCoachId} onChange={(e) => setManualCoachId(e.target.value)} style={inputBase}>
                 {allCoaches.map((c) => (
                   <option value={c.id} key={c.id}>
                     {c.name}
                   </option>
                 ))}
               </select>
             </Field>


             <Field label="Date">
               <input type="date" value={manualDate} onChange={(e) => setManualDate(e.target.value)} style={dateTimeInput} min={todayStr} />
             </Field>


             <Field label="Start time">
               <input type="time" value={manualStartTime} onChange={(e) => setManualStartTime(e.target.value)} style={dateTimeInput} />
             </Field>
           </div>


           <div style={isMobile ? { ...grid2, gridTemplateColumns: "1fr" } : grid2}>
             <Field label="Duration">
               <select value={manualDurationMinutes} onChange={(e) => setManualDurationMinutes(Number(e.target.value))} style={inputBase}>
                 <option value={30}>30 mins</option>
                 <option value={60}>60 mins</option>
               </select>
             </Field>


             <div style={{ alignSelf: "end" }}>
               <button type="submit" style={{ ...actionButtonStyle, width: "100%" }}>
                 Create Manual Booking
               </button>
             </div>
           </div>
         </form>
       </section>

{/* 4) CREATE GROUP SERIES */}
<section style={cardStyles}>
  <SectionTitle
    title="Create Group Series"
    subtitle="Creates weekly group sessions as calendar entries."
  />

  <form onSubmit={handleCreateGroupSeries} style={{ maxWidth: "950px" }}>

    {/* Row 1 */}
    <div style={isMobile ? { ...grid3, gridTemplateColumns: "1fr" } : grid3}>
      <Field label="Group name">
        <input
          value={groupName}
          onChange={(e) => setGroupName(e.target.value)}
          placeholder="e.g., Power-Hitting Group"
          style={inputBase}
        />
      </Field>

      <Field label="Location">
        <input
          value={groupLocation}
          onChange={(e) => setGroupLocation(e.target.value)}
          placeholder="e.g., Wills Ground, Net 2"
          style={inputBase}
        />
      </Field>

      <Field label="Coach">
        <select
          value={groupCoachId}
          onChange={(e) => setGroupCoachId(e.target.value)}
          style={inputBase}
        >
          {allCoaches.map((c) => (
            <option value={c.id} key={c.id}>
              {c.name}
            </option>
          ))}
        </select>
      </Field>
    </div>

    {/* Row 2 */}
    <div style={isMobile ? { ...grid3, gridTemplateColumns: "1fr" } : grid3}>
      <Field label="First session date">
        <input
          type="date"
          value={groupStartDate}
          onChange={(e) => setGroupStartDate(e.target.value)}
          style={dateTimeInput}
          min={todayStr}
        />
      </Field>

      <Field label="Start time">
        <input
          type="time"
          value={groupStartTime}
          onChange={(e) => setGroupStartTime(e.target.value)}
          style={dateTimeInput}
        />
      </Field>

      <Field label="Duration">
        <select
          value={groupDurationMinutes}
          onChange={(e) => setGroupDurationMinutes(Number(e.target.value))}
          style={inputBase}
        >
          <option value={60}>60 mins</option>
          <option value={90}>90 mins</option>
          <option value={120}>120 mins</option>
        </select>
      </Field>
    </div>

    {/* Row 3 */}
    <div style={isMobile ? { ...grid3, gridTemplateColumns: "1fr" } : grid3}>
      <Field label="Capacity">
        <input
          type="number"
          min="1"
          value={groupCapacity}
          onChange={(e) => setGroupCapacity(Number(e.target.value))}
          style={inputBase}
        />
      </Field>

      <Field label="Number of weeks">
        <input
          type="number"
          min="1"
          value={groupNumWeeks}
          onChange={(e) => setGroupNumWeeks(Number(e.target.value))}
          style={inputBase}
        />
      </Field>

      <Field label="Price per student (optional override)">
        <input
          type="number"
          min="0"
          step="0.01"
          value={groupPriceOverride}
          onChange={(e) => setGroupPriceOverride(e.target.value)}
          placeholder={`Auto: $${Number(getPriceFor(groupCoachId, Number(groupDurationMinutes)) || 0).toFixed(2)}`}
          style={inputBase}
        />
      </Field>

    </div>

    <div style={{ marginTop: "1rem" }}>
      <button type="submit" style={{ ...actionButtonStyle, width: "100%" }}>
        Create Group Series
      </button>
    </div>
  </form>
</section>




       {/* 5) CREATE HOLIDAY CAMP */}
       <section style={cardStyles}>
         <SectionTitle title="Create Holiday Camp" subtitle="Creates a camp container with registrations + approvals." />
         <form onSubmit={handleCreateCamp} style={{ maxWidth: "950px" }}>
           <div style={isMobile ? { ...grid3, gridTemplateColumns: "1fr" } : grid3}>
             <Field label="Camp title">
               <input value={campTitle} onChange={(e) => setCampTitle(e.target.value)} placeholder="e.g., January Holiday Camp" style={inputBase} />
             </Field>


             <Field label="Coach">
               <select value={campCoachId} onChange={(e) => setCampCoachId(e.target.value)} style={inputBase}>
                 {allCoaches.map((c) => (
                   <option value={c.id} key={c.id}>
                     {c.name}
                   </option>
                 ))}
               </select>
             </Field>


             <Field label="Capacity">
               <input type="number" min="1" value={campCapacity} onChange={(e) => setCampCapacity(Number(e.target.value))} style={inputBase} />
             </Field>
           </div>


           <div style={isMobile ? { ...grid3, gridTemplateColumns: "1fr" } : grid3}>
             <Field label="Start date">
               <input type="date" value={campStartDate} onChange={(e) => setCampStartDate(e.target.value)} style={dateTimeInput} min={todayStr} />
             </Field>


             <Field label="End date">
               <input type="date" value={campEndDate} onChange={(e) => setCampEndDate(e.target.value)} style={dateTimeInput} min={todayStr} />
             </Field>


             <Field label="Daily start time">
               <input type="time" value={campDailyStartTime} onChange={(e) => setCampDailyStartTime(e.target.value)} style={dateTimeInput} />
             </Field>
           </div>


           <div style={isMobile ? { ...grid2, gridTemplateColumns: "1fr" } : grid2}>
             <Field label="Daily duration (mins)">
               <input
                 type="number"
                 min="30"
                 value={campDailyDurationMinutes}
                 onChange={(e) => setCampDailyDurationMinutes(Number(e.target.value))}
                 style={inputBase}
               />
             </Field>


             <div style={{ alignSelf: "end" }}>
               <button type="submit" style={{ ...actionButtonStyle, width: "100%" }}>
                 Create Camp
               </button>
             </div>
           </div>
         </form>


         <div style={{ marginTop: "1rem" }}>
           <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "1rem" }}>
             <div style={{ fontWeight: 800 }}>Existing camps</div>
             <div style={muted}>Delete is admin cleanup (registrations stay unless deleted manually).</div>
           </div>


           {loadingCamps ? (
             <p style={muted}>Loading camps…</p>
           ) : camps.length === 0 ? (
             <p style={muted}>No camps yet.</p>
           ) : (
             camps.map((c) => (
               <div key={c.id} style={isMobile ? { ...listItemCard, flexDirection: "column", alignItems: "flex-start" } : listItemCard}>
                 <div>
                   <div style={{ fontWeight: 900 }}>{c.title}</div>
                   <div style={muted}>
                     {formatDatePretty(c.startDate)} → {formatDatePretty(c.endDate)} • daily {formatTime12h(c.dailyStartTime)} •{" "}
                     {formatDuration(c.dailyDurationMinutes)} • Coach: {getCoachLabel(c.coachId)}
                   </div>
                   <div style={{ marginTop: "0.35rem", display: "flex", gap: "0.5rem", flexWrap: "wrap" }}>
                     <span style={pill}>
                       {c.enrolledCount || 0}/{c.capacity} enrolled
                     </span>
                     <span style={pill}>{formatCampPrice(c)} pp</span>
                     <span style={pill}>Status: {c.status}</span>
                   </div>
                 </div>


                 <button onClick={() => handleDeleteCamp(c.id)} style={dangerButtonStyle}>
                   Delete
                 </button>
               </div>
             ))
           )}
         </div>
       </section>


       {/* 6) CAMP REGISTRATIONS */}
       <section style={cardStyles}>
         <SectionTitle title="Camp Registrations" subtitle="Approve/decline pending registrations (transaction-safe)." />


         <div style={{ maxWidth: "700px" }}>
           <Field label="Select camp">
             <select value={selectedCampId} onChange={(e) => setSelectedCampId(e.target.value)} style={inputBase}>
               <option value="">-- choose --</option>
               {camps.map((c) => (
                 <option key={c.id} value={c.id}>
                   {c.title} ({c.startDate})
                 </option>
               ))}
             </select>
           </Field>
         </div>


         {!selectedCampId ? (
           <p style={muted}>Select a camp to view pending registrations.</p>
         ) : campPendingRegs.length === 0 ? (
           <p style={muted}>No pending registrations.</p>
         ) : (
           campPendingRegs.map((r) => (
             <div key={r.id} style={isMobile ? { ...listItemCard, flexDirection: "column", alignItems: "flex-start" } : listItemCard}>
               <div>
                 <div style={{ fontWeight: 900 }}>{r.studentName}</div>
                 <div style={muted}>
                   {r.parentEmail} • {r.parentPhone}
                 </div>
               </div>
               <div style={{ display: "flex", gap: "0.5rem" }}>
                 <button onClick={() => approveCampRegistration(selectedCampId, r.id)} style={actionButtonStyle}>
                   Approve
                 </button>
                 <button onClick={() => declineCampRegistration(selectedCampId, r.id)} style={dangerButtonStyle}>
                   Decline
                 </button>
               </div>
             </div>
           ))
         )}
       </section>


       {/* 7) UPCOMING BOOKED SESSIONS */}
       <section style={cardStyles}>
         <SectionTitle title="Upcoming Booked Sessions" subtitle="Booked 1-on-1 and group sessions." />


         <div style={isMobile ? { ...grid2, gridTemplateColumns: "1fr" } : grid2}>
           <Field label="Coach filter">
             <select value={adminCoachFilter} onChange={(e) => setAdminCoachFilter(e.target.value)} style={inputBase}>
               <option value="">All</option>
               {allCoaches.map((c) => (
                 <option value={c.id} key={c.id}>
                   {c.name}
                 </option>
               ))}
             </select>
           </Field>


           <Field label="Date filter">
             <input type="date" value={adminDateFilter} onChange={(e) => setAdminDateFilter(e.target.value)} style={dateTimeInput} min={todayStr} />
           </Field>
         </div>


         {loadingSessions ? (
           <p style={muted}>Loading sessions…</p>
         ) : adminFiltered.length === 0 ? (
           <p style={muted}>No sessions match these filters.</p>
         ) : (
           adminFiltered.map((s) => (
             <div key={s.id} style={isMobile ? { ...listItemCard, flexDirection: "column", alignItems: "flex-start" } : listItemCard}>
               <div>
                 <div style={{ fontWeight: 900 }}>{s.type === "group" ? (s.title || "Group Session") : "1-on-1 Session"}</div>
                 <div style={muted}>
                   {formatDatePretty(s.date)} • {formatTime12h(s.startTime)}–{formatTime12h(s.endTime)} • {formatDuration(s.durationMinutes)} • Coach:{" "}
                   {getCoachLabel(s.coachId)}
                 </div>
                 <div style={{ marginTop: "0.35rem", display: "flex", gap: "0.5rem", flexWrap: "wrap" }}>
                   <span style={pill}>Status: {s.status}</span>
                   {s.type === "group" ? <span style={pill}>{s.enrolled || 0}/{s.capacity} enrolled</span> : null}
                   <span style={pill}>{formatSessionPrice(s)}</span>

                  {s.location ? <span style={pill}>📍 {s.location}</span> : null}

                   {s.studentName ? <span style={pill}>Student: {s.studentName}</span> : null}
                 </div>
                 {s.type === "group" ? (
                   <div style={{ marginTop: "0.65rem" }}>
                     <div style={{ fontWeight: 800, fontSize: "0.88rem", marginBottom: "0.35rem" }}>
                       Joined players
                     </div>
                     {(groupParticipantsMap[s.id] || []).length === 0 ? (
                       <div style={muted}>No participant details loaded yet.</div>
                     ) : (
                       <div style={{ display: "grid", gap: "0.4rem" }}>
                         {groupParticipantsMap[s.id].map((p) => (
                           <div
                             key={p.id}
                             style={{
                               border: "1px solid #1f2937",
                               borderRadius: "10px",
                               padding: "0.5rem 0.6rem",
                               backgroundColor: "#111827",
                             }}
                           >
                             <div style={{ fontWeight: 800 }}>{p.studentName || "Unnamed student"}</div>
                             <div style={muted}>
                               {p.parentEmail || "No email"} • {p.parentPhone || "No phone"}
                             </div>
                           </div>
                         ))}
                       </div>
                     )}
                   </div>
                 ) : null}
               </div>


               <div style={{ display: "flex", gap: "0.5rem" }}>
                 {s.status === "booked" && s.type !== "group" ? (
                   <button onClick={() => handleCancelBooking(s.id)} style={secondaryButtonStyle}>
                     Cancel
                   </button>
                 ) : null}
                 <button onClick={() => handleDeleteSession(s.id)} style={dangerButtonStyle}>
                   Delete
                 </button>
               </div>
             </div>
           ))
         )}
       </section>


       {/* 8) BOOKING REQUESTS */}
       <section style={cardStyles}>
         <SectionTitle title="Unfilled Booking Requests" subtitle="When no 1-on-1 slots match, parents can request a time." />
         {bookingRequests.length === 0 ? (
           <p style={muted}>No pending requests.</p>
         ) : (
           bookingRequests.map((r) => (
             <div key={r.id} style={isMobile ? { ...listItemCard, flexDirection: "column", alignItems: "flex-start" } : listItemCard}>
               <div>
                 <div style={{ fontWeight: 900 }}>{r.studentName}</div>
                 <div style={muted}>
                   {formatDatePretty(r.date)} {r.preferredTime ? `• preferred ${formatTime12h(r.preferredTime)}` : ""} • prefers {r.coachPreference}
                 </div>
               </div>
               <div style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap" }}>
                 <button type="button" onClick={() => handleResolveBookingRequest(r.id, "approved")} style={actionButtonStyle}>
                   Approve
                 </button>
                 <button type="button" onClick={() => handleResolveBookingRequest(r.id, "declined")} style={dangerButtonStyle}>
                   Decline
                 </button>
                 <button type="button" onClick={() => handleDeleteBookingRequest(r.id)} style={dangerButtonStyle}>
                   Clear
                 </button>
               </div>
             </div>
           ))
         )}
       </section>
    </>
  );
 }


 // -------------------- BOOKING VIEW --------------------
 function renderBookingView() {
   let displaySlots = [];
   let coachLabel = "";


   if (parentDate && parentCoachFilter === HEAD_COACH_ID) {
     displaySlots = getTahmidSlotsForDate(parentDate, parentDurationMinutes);
     coachLabel = "Tahmid";
   } else if (parentDate && parentCoachFilter === ASSISTANT_POOL_ID) {
     displaySlots = getAssistantPoolSlotsForDate(parentDate, parentDurationMinutes);
     coachLabel = "Assistant coach";
   }


   const noOneOnOneSlots =
     parentDate &&
     (parentCoachFilter === HEAD_COACH_ID || parentCoachFilter === ASSISTANT_POOL_ID) &&
     displaySlots.length === 0;


   const oneOnOnePrice =
     parentCoachFilter === HEAD_COACH_ID
       ? getPriceFor(HEAD_COACH_ID, parentDurationMinutes)
       : getPriceFor("assistant", parentDurationMinutes);


   return (
     <>
       {/* Shared details */}
       <section style={cardStyles}>
         <SectionTitle title="Player Details" subtitle="Enter details once — used for 1-on-1, groups, and camps." />
         <div style={isMobile ? { ...grid3, gridTemplateColumns: "1fr" } : grid3}>
           <Field label="Student name">
             <input value={studentName} onChange={(e) => setStudentName(e.target.value)} placeholder="e.g., Aarav" style={inputBase} />
           </Field>
           <Field label="Player/Parent email">
             <input type="email" value={parentEmail} onChange={(e) => setParentEmail(e.target.value)} placeholder="name@example.com" style={inputBase} />
           </Field>
           <Field label="Player/Parent phone">
             <input type="tel" value={parentPhone} onChange={(e) => setParentPhone(e.target.value)} placeholder="04xx xxx xxx" style={inputBase} />
           </Field>
         </div>
       </section>


       {/* Groups */}
       <section style={cardStyles}>
         <SectionTitle title="Group Sessions" subtitle="Join an available group session." />
         {groupAvailable.length === 0 ? (
           <p style={muted}>No group sessions available.</p>
         ) : (
           groupAvailable.map((s) => (
             <div key={s.id} style={isMobile ? { ...listItemCard, flexDirection: "column", alignItems: "flex-start" } : listItemCard}>
               <div>
                 <div style={{ fontWeight: 900 }}>{s.title || "Group Session"}</div>
                 <div style={muted}>
                   {formatDatePretty(s.date)} • {formatTime12h(s.startTime)}–{formatTime12h(s.endTime)} • {formatDuration(s.durationMinutes)} • Coach:{" "}
                   {getCoachLabel(s.coachId)}
                 </div>
                 <div style={{ marginTop: "0.35rem", display: "flex", gap: "0.5rem", flexWrap: "wrap" }}>
                   <span style={pill}>{s.enrolled || 0}/{s.capacity} spots</span>
                   <span style={pill}>{formatSessionPrice(s)} pp</span>
                   {s.location ? <span style={pill}>Location: {s.location}</span> : null}
                 </div>
               </div>
               <button onClick={() => handleBookGroupSession(s)} style={actionButtonStyle}>
                 Join
               </button>
             </div>
           ))
         )}
       </section>


       {/* 1-on-1 */}
       <section style={cardStyles}>
         <SectionTitle title="Book a 1-on-1 Session" subtitle="Choose coach + date to see available times." />


         <div style={isMobile ? { ...grid3, gridTemplateColumns: "1fr" } : grid3}>
           <Field label="Coach">
             <select value={parentCoachFilter} onChange={(e) => setParentCoachFilter(e.target.value)} style={inputBase}>
               <option value="">Select coach</option>
               <option value={HEAD_COACH_ID}>Tahmid</option>
               <option value={ASSISTANT_POOL_ID}>Assistant coach</option>
             </select>
           </Field>


           <Field label="Date">
             <input type="date" value={parentDate} onChange={(e) => setParentDate(e.target.value)} style={dateTimeInput} min={todayStr} />
           </Field>


           <Field label="Duration">
             <select value={parentDurationMinutes} onChange={(e) => setParentDurationMinutes(Number(e.target.value))} style={inputBase}>
               <option value={30}>30 mins</option>
               <option value={60}>60 mins</option>
             </select>
           </Field>
         </div>


         <div style={{ marginTop: "0.9rem", display: "flex", gap: "0.6rem", flexWrap: "wrap" }}>
           <span style={pill}>Price: {formatDollars(oneOnOnePrice)}</span>
           {parentDate ? <span style={pill}>Selected date: {formatDatePretty(parentDate)}</span> : null}
         </div>


         <div style={{ marginTop: "1rem" }}>
           {!parentDate || !parentCoachFilter ? (
             <p style={muted}>Select a coach and date to see available times.</p>
           ) : displaySlots.length === 0 ? (
             <p style={muted}>No matching 1-on-1 slots.</p>
           ) : (
             displaySlots.map((slot) => (
               <div key={slot.startTime} style={isMobile ? { ...listItemCard, flexDirection: "column", alignItems: "flex-start" } : listItemCard}>
                 <div>
                   <div style={{ fontWeight: 900 }}>
                     {formatTime12h(slot.startTime)}–{formatTime12h(slot.endTime)}
                   </div>
                   <div style={muted}>
                     {formatDatePretty(parentDate)} • {coachLabel} • {formatDuration(parentDurationMinutes)}
                   </div>
                 </div>
                 <button
                   onClick={() =>
                     parentCoachFilter === HEAD_COACH_ID
                       ? bookTahmidSlot(parentDate, slot)
                       : bookAssistantSlot(parentDate, slot)
                   }
                   style={actionButtonStyle}
                 >
                   Book
                 </button>
               </div>
             ))
           )}
         </div>


         {noOneOnOneSlots && (
           <div style={{ marginTop: "1rem" }}>
             <div style={{ ...muted, marginBottom: "0.6rem" }}>
               No 1-on-1 slots for this date/coach. Send a request so Elevate team can review it.
             </div>
            <div
              style={
                isMobile
                  ? { display: "grid", gridTemplateColumns: "1fr", gap: "0.8rem", maxWidth: "520px" }
                  : { display: "grid", gridTemplateColumns: "1fr auto", gap: "0.8rem", maxWidth: "520px" }
              }
            >
               <Field label="Preferred time (optional)">
                 <input type="time" value={requestPreferredTime} onChange={(e) => setRequestPreferredTime(e.target.value)} style={dateTimeInput} />
               </Field>
               <div style={{ alignSelf: "end" }}>
                 <button onClick={handleCreateBookingRequest} style={{ ...actionButtonStyle, width: "100%" }}>
                   Send request
                 </button>
               </div>
             </div>
           </div>
         )}
       </section>

       {/* Camps */}
       <section style={cardStyles}>
         <SectionTitle title="Holiday Camps" subtitle="Register your spot. Elevate will confirm registrations." />
         {loadingCamps ? (
           <p style={muted}>Loading camps…</p>
         ) : campsOpen.length === 0 ? (
           <p style={muted}>No camps open right now{parentDate ? " for this date." : "."}</p>
         ) : (
           campsOpen.map((c) => (
             <div key={c.id} style={isMobile ? { ...listItemCard, flexDirection: "column", alignItems: "flex-start" } : listItemCard}>
               <div>
                 <div style={{ fontWeight: 900 }}>{c.title}</div>
                 <div style={muted}>
                   {formatDatePretty(c.startDate)} → {formatDatePretty(c.endDate)} • daily {formatTime12h(c.dailyStartTime)} •{" "}
                   {formatDuration(c.dailyDurationMinutes)} • Coach: {getCoachLabel(c.coachId)}
                 </div>
                 <div style={{ marginTop: "0.35rem", display: "flex", gap: "0.5rem", flexWrap: "wrap" }}>
                   <span style={pill}>
                     {c.enrolledCount || 0}/{c.capacity} enrolled
                   </span>
                   <span style={pill}>{formatCampPrice(c)} pp</span>
                 </div>
               </div>
               <button onClick={() => handleRegisterForCamp(c)} style={actionButtonStyle}>
                 Register
               </button>
             </div>
           ))
         )}
       </section>
     </>
   );
 }

if (authLoading) {
  return (
    <div style={appStyles}>
      <div style={innerStyles}>
        <section style={cardStyles}>
          <div style={muted}>Loading…</div>
        </section>
      </div>
    </div>
  );
}
 // -------------------- MAIN --------------------
 
 return (
  
   <div style={appStyles}>
     <div style={innerStyles}>
              <div
                style={
                  isMobile
                    ? { ...heroStyles, flexDirection: "column", alignItems: "stretch", gap: "0.75rem" }
                    : heroStyles
                }
              >
         <div>
           <div style={{ color: "#d9b24c", textTransform: "uppercase", fontSize: "0.75rem", letterSpacing: "0.12em", fontWeight: 800 }}>
             Elevate Cricket Coaching
           </div>
           <h1 style={{ margin: "0.25rem 0 0", fontSize: "1.45rem", color: "#f8fafc", fontWeight: 900 }}>Booking Hub</h1>
           <div style={{ color: "#cbd5e1", marginTop: "0.2rem", fontSize: "0.92rem" }}>
             Clean bookings for 1-on-1s, groups, and holiday camps.
           </div>
         </div>


         <div
           style={
             isMobile
               ? { display: "flex", flexDirection: "column", alignItems: "stretch", gap: "0.5rem" }
               : { display: "flex", gap: "0.5rem", alignItems: "center" }
           }
         >
           <button onClick={() => setActiveTab("booking")} style={tabButtonStyle(activeTab === "booking")}>
             Parent / Player
           </button>


          {authLoading ? null : (
            <>
              <button onClick={() => setActiveTab("admin")} style={tabButtonStyle(activeTab === "admin")}>
                Admin / Coach
              </button>
              {fbUser ? (
                <button onClick={handleAdminSignOut} style={secondaryButtonStyle}>
                  Sign out
                </button>
              ) : null}
            </>
          )}
        </div>
      </div>




       {activeTab === "admin" ? renderAdminView() : renderBookingView()}
     </div>
   </div>
 );
}
