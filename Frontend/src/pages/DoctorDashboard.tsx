import React, { useEffect, useMemo, useState } from "react";
import {
  CalendarClockIcon,
  ActivityIcon,
  UsersIcon,
  ClipboardListIcon,
  AlertCircleIcon,
  SparklesIcon,
  ChevronRightIcon,
} from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import { DoctorLayout } from "../layouts/doctor/DoctorLayout";

type DoctorAppointment = {
  id: string | number;
  date: string | null;
  time: string | null;
  patient: string;
  reason: string;
  room: string;
  status: string;
};

type DoctorCase = {
  id: string;
  patientName: string;
  toothRegion: string;
  diagnosis: string;
  stage: string;
  createdAt: string | null;
  updatedAt: string | null;
};

type DoctorPatient = {
  id: string;
  name: string;
  lastVisit: string | null;
  activeCases: number;
};

type AppointmentsResponse = {
  items: DoctorAppointment[];
  date: string;
  message?: string;
};

type CasesResponse = {
  cases: DoctorCase[];
  message?: string;
};

type PatientsResponse = {
  items: DoctorPatient[];
  message?: string;
};

const API_BASE_URL =
  (import.meta as any).env?.VITE_API_BASE_URL || "http://localhost:4000";

function getToken() {
  return localStorage.getItem("authToken") || localStorage.getItem("token") || "";
}

async function fetchWithAuth<T>(path: string): Promise<T> {
  const token = getToken();
  if (!token) {
    const err: any = new Error("No auth token in localStorage");
    err.code = "NO_TOKEN";
    throw err;
  }

  const res = await fetch(`${API_BASE_URL}${path}`, {
    method: "GET",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
  });

  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    const err: any = new Error(data.message || `Request failed with status ${res.status}`);
    err.status = res.status;
    throw err;
  }
  return res.json() as Promise<T>;
}

/** ---------- Time + status helpers (prevents “past pending” showing in upcoming) ---------- */
const norm = (v: any) => String(v ?? "").trim().toUpperCase();

function parseLocalDateTime(dateStr: any, timeStr: any): Date | null {
  const d = String(dateStr || "").trim();
  const t = String(timeStr || "").trim();

  // Expect date: YYYY-MM-DD and time: HH:MM (or HH:MM:SS)
  if (/^\d{4}-\d{2}-\d{2}$/.test(d) && /^\d{2}:\d{2}(:\d{2})?$/.test(t)) {
    const [hh, mm] = t.split(":");
    const dt = new Date(Number(d.slice(0, 4)), Number(d.slice(5, 7)) - 1, Number(d.slice(8, 10)), Number(hh), Number(mm), 0, 0);
    return Number.isNaN(dt.getTime()) ? null : dt;
  }

  // If backend sends ISO in date field sometimes
  const isoCandidate = d || t;
  const dt = new Date(isoCandidate);
  if (!Number.isNaN(dt.getTime())) return dt;

  return null;
}

function mapStatusLabel(raw: any) {
  const s = norm(raw);
  if (s === "CONFIRMED") return "Confirmed";
  if (s === "CHECKED IN") return "In progress";
  if (s === "IN PROGRESS") return "In progress";
  if (s === "COMPLETED") return "Completed";
  if (s === "CANCELLED") return "Cancelled";
  if (s === "NO-SHOW" || s === "NO SHOW" || s === "NOSHOW") return "No-show";
  if (s === "PENDING") return "Pending";
  if (!s) return "Pending";
  return String(raw);
}

/** If appointment is in the past and still looks pending-ish, UI should treat it as No-show for display */
function deriveDisplayStatus(raw: any, scheduledAt: Date | null, now: Date) {
  const s = norm(raw);
  const label = mapStatusLabel(raw);
  if (!scheduledAt) return label;

  const isFinal =
    s === "COMPLETED" ||
    s === "CANCELLED" ||
    s === "NO-SHOW" ||
    s === "NO SHOW" ||
    s === "NOSHOW";

  // Past + not-final -> No-show (UI safety)
  if (!isFinal && scheduledAt.getTime() < now.getTime()) {
    return "No-show";
  }

  return label;
}

function statusPill(label: string) {
  const s = norm(label);

  if (s === "CONFIRMED")
    return "bg-emerald-500/10 text-emerald-700 dark:text-emerald-200 border border-emerald-500/30";
  if (s === "IN PROGRESS")
    return "bg-sky-500/10 text-sky-700 dark:text-sky-200 border border-sky-500/30";
  if (s === "COMPLETED")
    return "bg-slate-900 text-slate-50 dark:bg-slate-100 dark:text-slate-950";
  if (s === "CANCELLED")
    return "bg-amber-500/10 text-amber-700 dark:text-amber-200 border border-amber-500/30";
  if (s === "NO-SHOW")
    return "bg-rose-500/10 text-rose-700 dark:text-rose-200 border border-rose-500/30";

  return "bg-slate-200/70 text-slate-700 dark:bg-slate-800 dark:text-slate-200 border border-slate-200/70 dark:border-slate-700";
}

function sameLocalDay(a: Date, b: Date) {
  return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
}

export const DoctorDashboard: React.FC = () => {
  const navigate = useNavigate();
  const userName = localStorage.getItem("userName") || "Doctor";

  const [appointments, setAppointments] = useState<DoctorAppointment[]>([]);
  const [cases, setCases] = useState<DoctorCase[]>([]);
  const [patients, setPatients] = useState<DoctorPatient[]>([]);

  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    async function load() {
      try {
        setLoading(true);
        setErrorMsg(null);

        const [apptData, caseData, patientData] = await Promise.all([
          fetchWithAuth<AppointmentsResponse>("/api/doctor/appointments"),
          fetchWithAuth<CasesResponse>("/api/doctor/cases"),
          fetchWithAuth<PatientsResponse>("/api/doctor/patients"),
        ]);

        if (cancelled) return;

        setAppointments(apptData.items || []);
        setCases(caseData.cases || []);
        setPatients(patientData.items || []);
      } catch (err: any) {
        if (cancelled) return;
        console.error("DOCTOR DASHBOARD LOAD ERROR", err);

        if (err.code === "NO_TOKEN" || err.status === 401) {
          setErrorMsg("Session expired. Please log in again.");
          navigate("/login?role=doctor");
        } else if (err.status === 403) {
          setErrorMsg("You do not have permission for this view.");
        } else {
          setErrorMsg(err.message || "Failed to load doctor dashboard.");
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    load();
    return () => {
      cancelled = true;
    };
  }, [navigate]);

  const now = useMemo(() => new Date(), []);
  // NOTE: dashboard should be “Upcoming schedule”, not showing past/no-show by default
  const todayUpcoming = useMemo(() => {
    const n = new Date();
    return appointments
      .map((a) => {
        const dt = parseLocalDateTime(a.date, a.time);
        const displayStatus = deriveDisplayStatus(a.status, dt, n);
        return { ...a, __dt: dt, __status: displayStatus };
      })
      .filter((a: any) => {
        if (!a.__dt) return false;
        // must be today
        if (!sameLocalDay(a.__dt, n)) return false;
        // hide anything scheduled in the past (including “pending but should be no-show”)
        if (a.__dt.getTime() < n.getTime()) return false;

        const s = norm(a.__status);
        if (s === "COMPLETED" || s === "CANCELLED" || s === "NO-SHOW") return false;
        return true;
      })
      .sort((x: any, y: any) => x.__dt.getTime() - y.__dt.getTime());
  }, [appointments]);

  const totalAppts = appointments.length;

  const nonCancelledAppts = appointments.filter((a) => norm(a.status) !== "CANCELLED");
  const completedAppts = appointments.filter((a) => norm(a.status) === "COMPLETED");
  const completionRate =
    nonCancelledAppts.length > 0
      ? Math.round((completedAppts.length / nonCancelledAppts.length) * 100)
      : 0;

  const openCasesCount = cases.filter((c) => {
    const s = norm(c.stage);
    return s !== "CLOSED" && s !== "COMPLETED";
  }).length;

  const surfaceCard =
    "rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white/95 dark:bg-slate-950/90 shadow-[0_18px_55px_-40px_rgba(15,23,42,0.35)]";

  const statCard =
    "rounded-xl border border-slate-200/80 dark:border-slate-800 bg-white/90 dark:bg-slate-950/80 p-4 flex items-center justify-between shadow-[0_18px_55px_-40px_rgba(15,23,42,0.35)]";

  const badgePill =
    "inline-flex items-center gap-1.5 rounded-full border border-slate-200/70 dark:border-slate-800/70 bg-white/80 dark:bg-slate-950/60 px-2.5 py-1 text-[11px] font-medium text-slate-600 dark:text-slate-300";

  return (
    <DoctorLayout>
      {/* Background glow */}
      <div className="pointer-events-none fixed inset-0 -z-10">
        <div className="absolute -top-28 left-10 h-72 w-72 rounded-full bg-emerald-500/10 blur-3xl" />
        <div className="absolute top-28 right-16 h-64 w-64 rounded-full bg-sky-500/10 blur-3xl" />
      </div>

      <div className="max-w-6xl mx-auto space-y-6">
        {/* Header */}
        <section className="relative overflow-hidden rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-gradient-to-br from-white via-slate-50 to-slate-100 dark:from-slate-950 dark:via-slate-950 dark:to-slate-900 px-5 py-5 shadow-[0_26px_80px_-55px_rgba(15,23,42,0.65)]">
          <div className="pointer-events-none absolute -top-16 right-0 h-40 w-40 rounded-full bg-emerald-500/18 blur-3xl" />
          <div className="pointer-events-none absolute -bottom-14 left-10 h-32 w-32 rounded-full bg-sky-500/15 blur-3xl" />

          <div className="relative flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div>
              <p className="text-[11px] font-semibold text-emerald-600 dark:text-emerald-300 tracking-[0.18em] uppercase flex items-center gap-1.5">
                <SparklesIcon size={14} className="text-emerald-400" />
                Today&apos;s workspace
              </p>
              <h1 className="mt-1 text-xl sm:text-2xl font-semibold text-slate-900 dark:text-slate-50">
                Good day, {userName}.
              </h1>
              <p className="mt-2 text-sm text-slate-600 dark:text-slate-300 max-w-xl">
                Quick snapshot of schedule, case load, and operational signals. Past-time appointments
                won’t clutter your upcoming list.
              </p>
            </div>

            <div className={badgePill}>
              <ActivityIcon size={14} className="text-emerald-500 dark:text-emerald-300" />
              <span>Clinic-managed workflow</span>
            </div>
          </div>
        </section>

        {errorMsg && (
          <div className="rounded-xl border border-amber-500/60 bg-amber-500/10 text-xs text-amber-800 dark:text-amber-200 dark:border-amber-500/80 px-4 py-2">
            {errorMsg}
          </div>
        )}

        {/* Stats */}
        <section className="grid grid-cols-1 md:grid-cols-4 gap-5">
          <div className={statCard}>
            <div className="flex items-center">
              <div className="w-10 h-10 rounded-2xl bg-emerald-50 dark:bg-emerald-500/12 border border-emerald-200 dark:border-emerald-500/40 flex items-center justify-center mr-3">
                <CalendarClockIcon size={18} className="text-emerald-600 dark:text-emerald-300" />
              </div>
              <div>
                <p className="text-xs text-slate-500 dark:text-slate-400">Appointments</p>
                <p className="text-xl font-semibold text-slate-900 dark:text-slate-50">
                  {loading ? "—" : totalAppts}
                </p>
              </div>
            </div>
            <Link
              to="/doctor/appointments"
              className="text-[11px] text-emerald-600 dark:text-emerald-300 hover:text-emerald-700 dark:hover:text-emerald-200 flex items-center"
            >
              Open schedule <ChevronRightIcon size={14} className="ml-1" />
            </Link>
          </div>

          <div className={statCard}>
            <div className="flex items-center">
              <div className="w-10 h-10 rounded-2xl bg-sky-50 dark:bg-sky-500/12 border border-sky-200 dark:border-sky-500/40 flex items-center justify-center mr-3">
                <ClipboardListIcon size={18} className="text-sky-600 dark:text-sky-300" />
              </div>
              <div>
                <p className="text-xs text-slate-500 dark:text-slate-400">Open cases</p>
                <p className="text-xl font-semibold text-slate-900 dark:text-slate-50">
                  {loading ? "—" : openCasesCount}
                </p>
              </div>
            </div>
            <Link
              to="/doctor/cases"
              className="text-[11px] text-sky-600 dark:text-sky-300 hover:text-sky-700 dark:hover:text-sky-200 flex items-center"
            >
              View cases <ChevronRightIcon size={14} className="ml-1" />
            </Link>
          </div>

          <div className={statCard}>
            <div className="flex items-center">
              <div className="w-10 h-10 rounded-2xl bg-violet-50 dark:bg-violet-500/12 border border-violet-200 dark:border-violet-500/40 flex items-center justify-center mr-3">
                <UsersIcon size={18} className="text-violet-600 dark:text-violet-300" />
              </div>
              <div>
                <p className="text-xs text-slate-500 dark:text-slate-400">Patient panel</p>
                <p className="text-xl font-semibold text-slate-900 dark:text-slate-50">
                  {loading ? "—" : patients.length}
                </p>
              </div>
            </div>
            <Link
              to="/doctor/patients"
              className="text-[11px] text-violet-600 dark:text-violet-300 hover:text-violet-700 dark:hover:text-violet-200 flex items-center"
            >
              View patients <ChevronRightIcon size={14} className="ml-1" />
            </Link>
          </div>

          <div className={statCard}>
            <div className="flex items-center">
              <div className="w-10 h-10 rounded-2xl bg-amber-50 dark:bg-amber-500/12 border border-amber-200 dark:border-amber-500/40 flex items-center justify-center mr-3">
                <ActivityIcon size={18} className="text-amber-600 dark:text-amber-300" />
              </div>
              <div>
                <p className="text-xs text-slate-500 dark:text-slate-400">Completion rate</p>
                <p className="text-xl font-semibold text-slate-900 dark:text-slate-50">
                  {loading ? "—" : `${completionRate}%`}
                </p>
              </div>
            </div>
            <Link
              to="/doctor/insights"
              className="text-[11px] text-amber-600 dark:text-amber-300 hover:text-amber-700 dark:hover:text-amber-200 flex items-center"
            >
              Details <ChevronRightIcon size={14} className="ml-1" />
            </Link>
          </div>
        </section>

        {/* Today upcoming schedule */}
        <section className={surfaceCard + " p-5"}>
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <CalendarClockIcon size={18} className="text-emerald-600 dark:text-emerald-300" />
              <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-50">
                Upcoming today
              </h2>
            </div>
            <Link
              to="/doctor/appointments"
              className="text-[11px] text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-slate-100"
            >
              Full schedule →
            </Link>
          </div>

          {loading ? (
            <div className="text-sm text-slate-400">Loading…</div>
          ) : todayUpcoming.length === 0 ? (
            <div className="flex items-start gap-2 rounded-xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/50 px-4 py-3 text-xs text-slate-600 dark:text-slate-300">
              <AlertCircleIcon size={14} className="mt-0.5 text-slate-400" />
              <div>
                <p className="font-semibold text-slate-900 dark:text-slate-50">No upcoming appointments today.</p>
                <p className="mt-1">
                  Past-time items (including auto no-shows) are hidden here and available in schedule history.
                </p>
              </div>
            </div>
          ) : (
            <ul className="space-y-3 text-xs">
              {todayUpcoming.map((a: any) => (
                <li
                  key={String(a.id)}
                  className="flex items-start justify-between gap-3 rounded-xl border border-slate-200/80 dark:border-slate-800 bg-white/90 dark:bg-slate-950/70 px-4 py-3 hover:bg-slate-50/80 dark:hover:bg-slate-900/40 transition"
                >
                  <div className="flex gap-3">
                    <div className="min-w-[92px]">
                      <div className="inline-flex rounded-full border border-slate-200/80 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-900/60 px-2 py-0.5 font-mono text-[11px] text-slate-700 dark:text-slate-200">
                        {a.time || "--:--"}
                      </div>
                      <div className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">{a.room || "—"}</div>
                    </div>
                    <div>
                      <div className="font-semibold text-slate-900 dark:text-slate-50">{a.patient}</div>
                      <div className="mt-0.5 text-slate-600 dark:text-slate-300">{a.reason || "Visit"}</div>
                      <div className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                        ID: <span className="font-mono">{String(a.id)}</span>
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-col items-end gap-2">
                    <span className={"inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold " + statusPill(a.__status)}>
                      {a.__status}
                    </span>
                    <Link
                      to="/doctor/appointments"
                      className="text-[11px] text-emerald-600 dark:text-emerald-300 hover:text-emerald-700 dark:hover:text-emerald-200"
                    >
                      Open details
                    </Link>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </DoctorLayout>
  );
};
