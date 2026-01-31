// src/pages/PatientDashboard.tsx
import React, { useEffect, useMemo, useState } from "react";
import {
  CalendarIcon,
  FileTextIcon,
  CreditCardIcon,
  ChevronRightIcon,
  ClockIcon,
  CheckCircle2Icon,
  AlertCircleIcon,
  ShieldIcon,
  SparklesIcon,
} from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import { PatientLayout } from "../layouts/patient/PatientLayout";

type Appointment = {
  id: string;
  date: string | null; // "YYYY-MM-DD" (or any)
  time: string | null; // "18:00:00" OR "06:00 PM"
  doctorName: string;
  reason: string;
  status: string;
  location?: string | null;
};

type TreatmentSummary = {
  id: string;
  title: string;
  lastUpdated: string | null;
  stage: string;
  snippet: string;
};

type Payment = {
  id: string | number;
  date: string | null;
  description: string;
  amount: number;
  currency?: string | null;
  status: string;
};

type DashboardResponse = {
  upcomingAppointments: Appointment[];
  treatmentSummaries: TreatmentSummary[];
  payments: Payment[];
  error?: boolean;
};

type LoadState = "idle" | "loading" | "ready" | "error";

// ---- API helper ----
const API_BASE_URL =
  (import.meta as any).env?.VITE_API_BASE_URL || "http://localhost:4000";

async function fetchWithAuth<T>(path: string): Promise<T> {
  const token =
    localStorage.getItem("authToken") || localStorage.getItem("token");

  if (!token) {
    const err: any = new Error("Missing auth token");
    err.code = "NO_TOKEN";
    throw err;
  }

  const res = await fetch(`${API_BASE_URL}${path}`, {
    method: "GET",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
  });

  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    const err: any = new Error(body.message || `Request failed: ${res.status}`);
    err.status = res.status;
    throw err;
  }

  return res.json() as Promise<T>;
}

/* ------------------------- robust helpers ------------------------- */

function normStatus(s: any) {
  return String(s || "").trim().toUpperCase();
}

const TERMINAL_STATUSES = new Set([
  "COMPLETED",
  "CANCELLED",
  "CANCELED",
  "NO-SHOW",
  "NOSHOW",
  "NO SHOW",
]);

function parseYMD(dateStr: any): { y: number; m: number; d: number } | null {
  if (!dateStr) return null;
  const s = String(dateStr).trim();
  const head = s.slice(0, 10);
  const m1 = head.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (m1) return { y: Number(m1[1]), m: Number(m1[2]), d: Number(m1[3]) };

  const dt = new Date(s);
  if (!Number.isNaN(dt.getTime())) {
    return { y: dt.getFullYear(), m: dt.getMonth() + 1, d: dt.getDate() };
  }
  return null;
}

function parseHM(timeStr: any): { hh: number; mm: number } | null {
  if (!timeStr) return null;
  const s = String(timeStr).trim();

  // 12-hour "06:00 PM"
  const ampm = s.match(/^(\d{1,2}):(\d{2})\s*([AP]M)$/i);
  if (ampm) {
    let hh = Number(ampm[1]);
    const mm = Number(ampm[2]);
    const ap = String(ampm[3]).toUpperCase();
    if (hh === 12) hh = 0;
    if (ap === "PM") hh += 12;
    if (hh < 0 || hh > 23 || mm < 0 || mm > 59) return null;
    return { hh, mm };
  }

  // 24-hour "18:00" / "18:00:00"
  const m24 = s.match(/^(\d{1,2}):(\d{2})(?::\d{2})?$/);
  if (m24) {
    const hh = Number(m24[1]);
    const mm = Number(m24[2]);
    if (hh < 0 || hh > 23 || mm < 0 || mm > 59) return null;
    return { hh, mm };
  }

  return null;
}

function parseLocalDateTime(dateStr: any, timeStr: any): Date | null {
  const ymd = parseYMD(dateStr);
  const hm = parseHM(timeStr);
  if (!ymd || !hm) return null;
  const dt = new Date(ymd.y, ymd.m - 1, ymd.d, hm.hh, hm.mm, 0, 0);
  return Number.isNaN(dt.getTime()) ? null : dt;
}

function formatDayTime(dateStr: any, timeStr: any) {
  const dt = parseLocalDateTime(dateStr, timeStr);
  if (!dt) {
    const d = dateStr ? String(dateStr).slice(0, 10) : "—";
    const t = timeStr ? String(timeStr) : "—";
    return `${d} • ${t}`;
  }
  const day = dt.toLocaleDateString(undefined, {
    year: "numeric",
    month: "short",
    day: "2-digit",
  });
  const time = dt.toLocaleTimeString(undefined, {
    hour: "2-digit",
    minute: "2-digit",
  });
  return `${day} • ${time}`;
}

function statusPillClass(status: any) {
  const s = normStatus(status);
  if (s === "CONFIRMED") {
    return "bg-emerald-500/10 text-emerald-800 dark:text-emerald-200 border border-emerald-500/25";
  }
  if (s === "REQUESTED" || s === "PENDING") {
    return "bg-sky-500/10 text-sky-800 dark:text-sky-200 border border-sky-500/25";
  }
  if (s.includes("CHECK")) {
    return "bg-indigo-500/10 text-indigo-800 dark:text-indigo-200 border border-indigo-500/25";
  }
  if (s === "DELAYED" || s === "LATE") {
    return "bg-amber-500/10 text-amber-900 dark:text-amber-200 border border-amber-500/25";
  }
  if (s === "COMPLETED") {
    return "bg-slate-900 text-slate-50 dark:bg-slate-100 dark:text-slate-950 border border-slate-900/10 dark:border-slate-100/10";
  }
  if (s.includes("CANCEL")) {
    return "bg-slate-500/10 text-slate-800 dark:text-slate-200 border border-slate-500/25";
  }
  return "bg-slate-500/10 text-slate-800 dark:text-slate-200 border border-slate-500/25";
}

/* ------------------------- UI building blocks ------------------------- */

const shell =
  "rounded-3xl border border-slate-200/70 dark:border-slate-800/80 bg-white/90 dark:bg-slate-950/85 shadow-[0_30px_90px_-60px_rgba(15,23,42,0.70)]";
const card =
  "rounded-2xl border border-slate-200/70 dark:border-slate-800/80 bg-white/90 dark:bg-slate-950/80 shadow-[0_18px_55px_-45px_rgba(15,23,42,0.45)]";
const subtleText = "text-slate-600 dark:text-slate-300";
const headerText = "text-slate-900 dark:text-slate-50";

const IconBadge: React.FC<{ tone: "emerald" | "sky" | "amber"; children: React.ReactNode }> = ({
  tone,
  children,
}) => {
  const toneCls =
    tone === "emerald"
      ? "bg-emerald-50 dark:bg-emerald-500/12 border-emerald-200 dark:border-emerald-500/35 text-emerald-700 dark:text-emerald-200"
      : tone === "sky"
      ? "bg-sky-50 dark:bg-sky-500/12 border-sky-200 dark:border-sky-500/35 text-sky-700 dark:text-sky-200"
      : "bg-amber-50 dark:bg-amber-500/12 border-amber-200 dark:border-amber-500/35 text-amber-700 dark:text-amber-200";

  return (
    <div className={`w-11 h-11 rounded-2xl border flex items-center justify-center ${toneCls}`}>
      {children}
    </div>
  );
};

// ✅ "Perfect drawable" (inline SVG, no assets)
const SoftEmptyDrawable: React.FC<{ title: string; desc: string }> = ({ title, desc }) => (
  <div className="rounded-2xl border border-slate-200/70 dark:border-slate-800/80 bg-slate-50/70 dark:bg-slate-900/45 p-5">
    <div className="flex items-start gap-4">
      <div className="shrink-0">
        <svg width="58" height="58" viewBox="0 0 58 58" fill="none" aria-hidden="true">
          <defs>
            <linearGradient id="g1" x1="10" y1="8" x2="52" y2="54" gradientUnits="userSpaceOnUse">
              <stop stopColor="currentColor" stopOpacity="0.18" />
              <stop offset="1" stopColor="currentColor" stopOpacity="0.04" />
            </linearGradient>
          </defs>
          <circle cx="29" cy="29" r="27" stroke="currentColor" opacity="0.18" strokeWidth="2" />
          <path
            d="M17 28c0-6 5-11 11-11h2c6 0 11 5 11 11v2c0 6-5 11-11 11h-2c-6 0-11-5-11-11v-2Z"
            fill="url(#g1)"
          />
          <path
            d="M22 29h14m-10-5h6m-6 10h6"
            stroke="currentColor"
            opacity="0.35"
            strokeWidth="2"
            strokeLinecap="round"
          />
        </svg>
      </div>

      <div className="min-w-0">
        <p className={`font-semibold ${headerText}`}>{title}</p>
        <p className={`mt-1 text-sm ${subtleText}`}>{desc}</p>

        <div className="mt-3 flex flex-wrap gap-2">
          <span className="inline-flex items-center rounded-full border border-slate-200/70 dark:border-slate-800/70 bg-white/70 dark:bg-slate-950/60 px-3 py-1 text-[11px] text-slate-600 dark:text-slate-300">
            Tip: check “Appointments”
          </span>
          <span className="inline-flex items-center rounded-full border border-slate-200/70 dark:border-slate-800/70 bg-white/70 dark:bg-slate-950/60 px-3 py-1 text-[11px] text-slate-600 dark:text-slate-300">
            Local time zone
          </span>
        </div>
      </div>
    </div>
  </div>
);

const SkeletonBlock: React.FC = () => (
  <div className="space-y-3">
    <div className="rounded-2xl border border-slate-200/70 dark:border-slate-800/80 bg-slate-50/70 dark:bg-slate-900/45 p-4 animate-pulse">
      <div className="h-4 w-36 bg-slate-200 dark:bg-slate-800 rounded mb-3" />
      <div className="h-3 w-full bg-slate-200 dark:bg-slate-800 rounded mb-2" />
      <div className="h-3 w-2/3 bg-slate-200 dark:bg-slate-800 rounded" />
    </div>
    <div className="rounded-2xl border border-slate-200/70 dark:border-slate-800/80 bg-slate-50/70 dark:bg-slate-900/45 p-4 animate-pulse">
      <div className="h-4 w-28 bg-slate-200 dark:bg-slate-800 rounded mb-3" />
      <div className="h-3 w-full bg-slate-200 dark:bg-slate-800 rounded mb-2" />
      <div className="h-3 w-1/2 bg-slate-200 dark:bg-slate-800 rounded" />
    </div>
  </div>
);

export const PatientDashboard: React.FC = () => {
  const userName = localStorage.getItem("userName") || "Patient";
  const navigate = useNavigate();

  const [rawAppointments, setRawAppointments] = useState<Appointment[]>([]);
  const [treatmentSummaries, setTreatmentSummaries] = useState<TreatmentSummary[]>([]);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [status, setStatus] = useState<LoadState>("loading");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    async function load() {
      try {
        setStatus("loading");
        setErrorMsg(null);

        const data = await fetchWithAuth<DashboardResponse>("/api/patient/dashboard");
        if (cancelled) return;

        setRawAppointments(data.upcomingAppointments ?? []);
        setTreatmentSummaries(data.treatmentSummaries ?? []);
        setPayments(data.payments ?? []);
        setStatus("ready");
      } catch (err: any) {
        if (cancelled) return;
        console.error("PATIENT DASHBOARD ERROR", err);

        if (err.code === "NO_TOKEN" || err.status === 401) {
          setErrorMsg("Session expired. Please log in again.");
          setStatus("error");
          navigate("/login?role=patient");
        } else {
          setErrorMsg(err.message || "Failed to load dashboard.");
          setStatus("error");
        }
      }
    }

    load();
    return () => {
      cancelled = true;
    };
  }, [navigate]);

  const visiblePayments = useMemo(
    () => (payments || []).filter((p) => Number(p.amount || 0) > 0),
    [payments]
  );

  const pendingCount = visiblePayments.filter((p) => p.status?.toUpperCase() !== "PAID").length;

  const currencyLabel =
    visiblePayments.length === 0
      ? "₹"
      : visiblePayments[0]?.currency === "INR" || !visiblePayments[0]?.currency
      ? "₹"
      : `${visiblePayments[0]?.currency} `;

  // ✅ Silent + bulletproof upcoming filter
  const upcomingAppointments = useMemo(() => {
    const now = Date.now();
    const cleaned = (rawAppointments || []).filter((a) => {
      const st = normStatus(a?.status);
      if (TERMINAL_STATUSES.has(st)) return false;

      const dt = parseLocalDateTime(a?.date, a?.time);
      if (dt && dt.getTime() < now) return false;

      return true;
    });

    cleaned.sort((x, y) => {
      const dx = parseLocalDateTime(x.date, x.time)?.getTime() ?? Number.MAX_SAFE_INTEGER;
      const dy = parseLocalDateTime(y.date, y.time)?.getTime() ?? Number.MAX_SAFE_INTEGER;
      return dx - dy;
    });

    return cleaned;
  }, [rawAppointments]);

  return (
    <PatientLayout>
      <div className="max-w-6xl mx-auto space-y-6">
        {/* HERO */}
        <section className={shell + " relative overflow-hidden px-6 py-6"}>
          {/* subtle “ChatGPT-like” mesh glow */}
          <div className="pointer-events-none absolute -top-24 right-6 h-56 w-56 rounded-full bg-emerald-500/14 dark:bg-emerald-500/12 blur-3xl" />
          <div className="pointer-events-none absolute -bottom-20 left-10 h-52 w-52 rounded-full bg-sky-500/12 dark:bg-sky-500/10 blur-3xl" />
          <div className="pointer-events-none absolute top-10 left-1/2 h-44 w-44 -translate-x-1/2 rounded-full bg-amber-500/10 dark:bg-amber-500/8 blur-3xl" />

          <div className="relative flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
            <div>
              <p className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-300 tracking-[0.18em] uppercase flex items-center gap-1.5">
                <SparklesIcon size={14} className="text-emerald-500 dark:text-emerald-300" />
                Patient overview
              </p>
              <h1 className="mt-1 text-2xl sm:text-3xl font-semibold text-slate-900 dark:text-slate-50">
                Hi {userName}, welcome back.
              </h1>
              <p className="mt-2 text-sm text-slate-600 dark:text-slate-300 max-w-2xl">
                Snapshot of your upcoming visits, active treatments, and recent billing activity.
              </p>
            </div>

            <div className="flex items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-200/70 dark:border-slate-800/70 bg-white/70 dark:bg-slate-950/60 px-3 py-1 text-[11px] font-medium text-slate-600 dark:text-slate-300">
                <ShieldIcon size={14} className="text-emerald-600 dark:text-emerald-300" />
                Clinic-managed data
              </span>
            </div>
          </div>

          {errorMsg && (
            <div className="mt-4 rounded-2xl border border-amber-500/55 bg-amber-500/10 text-xs text-amber-900 dark:text-amber-200 dark:border-amber-500/70 px-4 py-3">
              {errorMsg}
            </div>
          )}
        </section>

        {/* STATS */}
        <section className="grid grid-cols-1 md:grid-cols-3 gap-5">
          <div className={card + " p-4 flex items-center justify-between"}>
            <div className="flex items-center gap-3">
              <IconBadge tone="emerald">
                <CalendarIcon size={18} />
              </IconBadge>
              <div>
                <p className="text-xs text-slate-500 dark:text-slate-400">Upcoming visits</p>
                <p className="text-2xl font-semibold text-slate-900 dark:text-slate-50">
                  {status === "ready" ? upcomingAppointments.length : "—"}
                </p>
              </div>
            </div>
            <Link
              to="/patient/appointments"
              className="text-[11px] font-medium text-emerald-700 dark:text-emerald-300 hover:text-emerald-800 dark:hover:text-emerald-200 flex items-center"
            >
              Open schedule <ChevronRightIcon size={14} className="ml-1" />
            </Link>
          </div>

          <div className={card + " p-4 flex items-center justify-between"}>
            <div className="flex items-center gap-3">
              <IconBadge tone="sky">
                <FileTextIcon size={18} />
              </IconBadge>
              <div>
                <p className="text-xs text-slate-500 dark:text-slate-400">Active treatments</p>
                <p className="text-2xl font-semibold text-slate-900 dark:text-slate-50">
                  {status === "ready" ? treatmentSummaries.length : "—"}
                </p>
              </div>
            </div>
            <Link
              to="/patient/treatments"
              className="text-[11px] font-medium text-sky-700 dark:text-sky-300 hover:text-sky-800 dark:hover:text-sky-200 flex items-center"
            >
              View details <ChevronRightIcon size={14} className="ml-1" />
            </Link>
          </div>

          <div className={card + " p-4 flex items-center justify-between"}>
            <div className="flex items-center gap-3">
              <IconBadge tone="amber">
                <CreditCardIcon size={18} />
              </IconBadge>
              <div>
                <p className="text-xs text-slate-500 dark:text-slate-400">Pending invoices</p>
                <p className="text-2xl font-semibold text-slate-900 dark:text-slate-50">
                  {status === "ready" ? pendingCount : "—"}
                </p>
              </div>
            </div>
            <Link
              to="/patient/billing"
              className="text-[11px] font-medium text-amber-700 dark:text-amber-300 hover:text-amber-800 dark:hover:text-amber-200 flex items-center"
            >
              Open billing <ChevronRightIcon size={14} className="ml-1" />
            </Link>
          </div>
        </section>

        {/* MAIN GRID */}
        <section className="grid grid-cols-1 lg:grid-cols-[1.25fr,1fr] gap-6">
          {/* LEFT */}
          <div className="space-y-6">
            {/* Upcoming appointments */}
            <div className={card}>
              <div className="px-5 pt-5 pb-3 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <CalendarIcon size={18} className="text-emerald-700 dark:text-emerald-300" />
                  <h2 className={`text-sm font-semibold ${headerText}`}>Upcoming appointments</h2>
                </div>
                <span className="text-[11px] text-slate-500 dark:text-slate-400 flex items-center">
                  <ClockIcon size={12} className="mr-1" /> Local time
                </span>
              </div>

              <div className="px-5 pb-5">
                {status === "loading" && <SkeletonBlock />}

                {status === "ready" && upcomingAppointments.length === 0 && (
                  <SoftEmptyDrawable
                    title="No upcoming appointments"
                    desc="When the clinic schedules your next visit, it will show up here automatically."
                  />
                )}

                {status === "ready" && upcomingAppointments.length > 0 && (
                  <ul className="space-y-3">
                    {upcomingAppointments.map((apt) => (
                      <li
                        key={apt.id}
                        className="rounded-2xl border border-slate-200/70 dark:border-slate-800/80 bg-slate-50/70 dark:bg-slate-900/45 p-4 hover:bg-slate-50 dark:hover:bg-slate-900/60 transition"
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0">
                            <p className={`font-semibold ${headerText}`}>
                              {formatDayTime(apt.date, apt.time)}
                            </p>
                            <p className="mt-1 text-sm text-slate-700 dark:text-slate-200">
                              {apt.reason || "Visit"}
                            </p>
                            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 truncate">
                              With{" "}
                              <span className="text-slate-900 dark:text-slate-100">
                                {apt.doctorName || "Doctor"}
                              </span>
                              {" • "}
                              {apt.location || "Main clinic"}
                            </p>
                          </div>

                          <div className="shrink-0 flex flex-col items-end gap-2">
                            <span
                              className={
                                "px-2.5 py-1 rounded-full text-[10px] font-semibold border " +
                                statusPillClass(apt.status)
                              }
                            >
                              {apt.status}
                            </span>

                            <Link
                              to="/patient/appointments"
                              className="text-[11px] font-medium text-emerald-700 dark:text-emerald-300 hover:text-emerald-800 dark:hover:text-emerald-200 inline-flex items-center"
                            >
                              Open details <ChevronRightIcon size={14} className="ml-1" />
                            </Link>
                          </div>
                        </div>

                        <div className="mt-3 text-[10px] text-slate-400 dark:text-slate-500">
                          Appointment ID: <span className="font-mono">{apt.id}</span>
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>

            {/* Treatment summaries */}
            <div className={card + " p-5"}>
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-2">
                  <FileTextIcon size={18} className="text-sky-700 dark:text-sky-300" />
                  <h2 className={`text-sm font-semibold ${headerText}`}>Treatment summaries</h2>
                </div>
                <span className="text-[11px] text-slate-500 dark:text-slate-400 flex items-center">
                  <CheckCircle2Icon size={12} className="mr-1 text-emerald-600 dark:text-emerald-300" />
                  AI-assisted notes
                </span>
              </div>

              {status === "loading" && <SkeletonBlock />}

              {status === "ready" && treatmentSummaries.length === 0 && (
                <SoftEmptyDrawable
                  title="No treatment summaries yet"
                  desc="After a visit is completed, your treatment notes will appear here."
                />
              )}

              {status === "ready" && treatmentSummaries.length > 0 && (
                <ul className="space-y-3">
                  {treatmentSummaries.map((t) => (
                    <li
                      key={t.id}
                      className="rounded-2xl border border-slate-200/70 dark:border-slate-800/80 bg-slate-50/70 dark:bg-slate-900/45 p-4"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <p className={`font-semibold ${headerText}`}>{t.title}</p>
                        <span className="text-[10px] text-slate-500 dark:text-slate-400 shrink-0">
                          Updated: {t.lastUpdated || "—"}
                        </span>
                      </div>
                      <p className="mt-1 text-[11px] text-emerald-700 dark:text-emerald-300">
                        Stage: {t.stage || "—"}
                      </p>
                      <p className="mt-2 text-[12px] text-slate-700 dark:text-slate-200 leading-relaxed">
                        {t.snippet}
                      </p>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>

          {/* RIGHT */}
          <div className="space-y-6">
            <div className={card + " p-5"}>
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-2">
                  <CreditCardIcon size={18} className="text-amber-700 dark:text-amber-300" />
                  <h2 className={`text-sm font-semibold ${headerText}`}>Payments & invoices</h2>
                </div>
                <Link
                  to="/patient/billing"
                  className="text-[11px] font-medium text-amber-700 dark:text-amber-300 hover:text-amber-800 dark:hover:text-amber-200 flex items-center"
                >
                  Open billing <ChevronRightIcon size={14} className="ml-1" />
                </Link>
              </div>

              {status === "loading" && <SkeletonBlock />}

              {status === "ready" && visiblePayments.length === 0 && (
                <SoftEmptyDrawable
                  title="No invoices yet"
                  desc="Invoices will appear here after treatments are billed by the clinic."
                />
              )}

              {status === "ready" && visiblePayments.length > 0 && (
                <ul className="space-y-3">
                  {visiblePayments.map((p) => {
                    const paid = String(p.status || "").toUpperCase() === "PAID";
                    return (
                      <li
                        key={p.id}
                        className="rounded-2xl border border-slate-200/70 dark:border-slate-800/80 bg-slate-50/70 dark:bg-slate-900/45 p-4 flex items-start justify-between gap-3"
                      >
                        <div className="min-w-0">
                          <p className={`font-semibold ${headerText} truncate`}>{p.description}</p>
                          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 truncate">
                            {p.date || "—"} • {p.id}
                          </p>
                        </div>

                        <div className="shrink-0 text-right">
                          <p className="font-semibold text-amber-900 dark:text-amber-200">
                            {currencyLabel}
                            {Number(p.amount || 0).toLocaleString("en-IN")}
                          </p>
                          <span
                            className={
                              "inline-flex items-center mt-2 px-2.5 py-1 rounded-full text-[10px] font-semibold border " +
                              (paid
                                ? "bg-emerald-500/10 text-emerald-800 dark:text-emerald-200 border-emerald-500/25"
                                : "bg-amber-500/10 text-amber-900 dark:text-amber-200 border-amber-500/25")
                            }
                          >
                            {paid ? (
                              <CheckCircle2Icon size={11} className="mr-1" />
                            ) : (
                              <AlertCircleIcon size={11} className="mr-1" />
                            )}
                            {p.status}
                          </span>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>

            <div className={card + " p-5 flex items-start gap-3 text-[12px]"}>
              <ShieldIcon size={18} className="text-emerald-700 dark:text-emerald-300 mt-0.5" />
              <div>
                <p className={`font-semibold ${headerText} mb-1`}>Data from your clinic</p>
                <p className={subtleText}>
                  Appointment, treatment, and billing data refresh automatically from the clinic’s system.
                </p>
              </div>
            </div>
          </div>
        </section>
      </div>
    </PatientLayout>
  );
};
