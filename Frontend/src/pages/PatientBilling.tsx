import React, { useEffect, useMemo, useState } from "react";
import {
  CreditCardIcon,
  CheckCircle2Icon,
  AlertCircleIcon,
  DownloadIcon,
  RefreshCwIcon,
  IndianRupeeIcon,
  XIcon,
  LoaderIcon,
  CheckIcon,
  AlertTriangleIcon,
} from "lucide-react";
import { PatientLayout } from "../layouts/patient/PatientLayout";
import { fetchWithAuth } from "../lib/api";

type Payment = {
  id: number | string;
  date: string | null;
  description: string;
  amount: number;
  status: string;
  currency?: string;
};

type PaymentGateway = {
  id: string;
  name: string;
  enabled: boolean;
};

type PaymentResult = {
  success: boolean;
  transactionId: string;
  gateway: string;
  amount: number;
  currency: string;
  status: string;
  paymentMethod?: string;
  timestamp: string;
  error?: {
    code: string;
    message: string;
  };
};

type DashboardResponse = {
  payments?: Payment[];
};

type LoadState = "loading" | "ready" | "error";

// Payment Modal Component
const PaymentModal: React.FC<{
  isOpen: boolean;
  onClose: () => void;
  invoice: Payment;
  onPaymentSuccess: () => void;
}> = ({ isOpen, onClose, invoice, onPaymentSuccess }) => {
  const [gateways, setGateways] = useState<PaymentGateway[]>([]);
  const [selectedGateway, setSelectedGateway] = useState<string>("");
  const [isProcessing, setIsProcessing] = useState(false);
  const [paymentResult, setPaymentResult] = useState<PaymentResult | null>(null);
  const [step, setStep] = useState<"select" | "processing" | "result">("select");

  useEffect(() => {
    if (isOpen) {
      loadGateways();
      setStep("select");
      setPaymentResult(null);
      setSelectedGateway("");
    }
  }, [isOpen]);

  const loadGateways = async () => {
    try {
      const response = await fetchWithAuth<{ gateways: PaymentGateway[] }>("/api/payments/gateways");
      setGateways(response.gateways || []);
      if (response.gateways?.length > 0) {
        setSelectedGateway(response.gateways[0].id);
      }
    } catch (error) {
      console.error("Failed to load payment gateways:", error);
    }
  };

  const processPayment = async () => {
    if (!selectedGateway) return;

    setIsProcessing(true);
    setStep("processing");

    try {
      const result = await fetchWithAuth<PaymentResult>("/api/payments/process", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          invoiceId: invoice.id,
          amount: invoice.amount,
          gateway: selectedGateway,
          patientId: 1, // This would come from user context in real app
        }),
      });

      setPaymentResult(result);
      setStep("result");

      if (result.success) {
        // Wait a moment to show success, then refresh
        setTimeout(() => {
          onPaymentSuccess();
          onClose();
        }, 3000);
      }
    } catch (error) {
      console.error("Payment processing failed:", error);
      setPaymentResult({
        success: false,
        transactionId: "",
        gateway: selectedGateway,
        amount: invoice.amount,
        currency: "INR",
        status: "FAILED",
        timestamp: new Date().toISOString(),
        error: {
          code: "NETWORK_ERROR",
          message: "Payment processing failed. Please try again.",
        },
      });
      setStep("result");
    } finally {
      setIsProcessing(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-2xl max-w-md w-full max-h-[90vh] overflow-y-auto">
        <div className="p-6">
          <div className="flex items-center justify-between mb-6">
            <h2 className="text-xl font-semibold text-slate-900 dark:text-slate-50">
              Pay Invoice
            </h2>
            <button
              onClick={onClose}
              className="p-2 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-full transition"
            >
              <XIcon size={20} />
            </button>
          </div>

          {step === "select" && (
            <div className="space-y-6">
              <div className="bg-slate-50 dark:bg-slate-800 rounded-xl p-4">
                <div className="flex items-center justify-between">
                  <span className="text-sm text-slate-600 dark:text-slate-300">Amount to pay:</span>
                  <span className="text-2xl font-bold text-slate-900 dark:text-slate-50">
                    ₹{Number(invoice.amount).toLocaleString("en-IN")}
                  </span>
                </div>
                <div className="mt-2 text-xs text-slate-500 dark:text-slate-400">
                  Invoice: {typeof invoice.id === "string" ? invoice.id : `INV-${invoice.id}`}
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-3">
                  Choose Payment Method
                </label>
                <div className="space-y-2">
                  {gateways.map((gateway) => (
                    <label
                      key={gateway.id}
                      className={`flex items-center p-3 border rounded-xl cursor-pointer transition ${
                        selectedGateway === gateway.id
                          ? "border-blue-500 bg-blue-50 dark:bg-blue-900/20"
                          : "border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800"
                      }`}
                    >
                      <input
                        type="radio"
                        name="gateway"
                        value={gateway.id}
                        checked={selectedGateway === gateway.id}
                        onChange={(e) => setSelectedGateway(e.target.value)}
                        className="mr-3"
                      />
                      <div className="flex items-center">
                        <IndianRupeeIcon size={20} className="mr-2 text-green-600" />
                        <span className="font-medium">{gateway.name}</span>
                      </div>
                    </label>
                  ))}
                </div>
              </div>

              <div className="flex gap-3">
                <button
                  onClick={onClose}
                  className="flex-1 px-4 py-2 border border-slate-300 dark:border-slate-600 text-slate-700 dark:text-slate-300 rounded-xl hover:bg-slate-50 dark:hover:bg-slate-800 transition"
                >
                  Cancel
                </button>
                <button
                  onClick={processPayment}
                  disabled={!selectedGateway}
                  className="flex-1 px-4 py-2 bg-blue-600 text-white rounded-xl hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed transition"
                >
                  Pay Now
                </button>
              </div>
            </div>
          )}

          {step === "processing" && (
            <div className="text-center py-8">
              <LoaderIcon size={48} className="mx-auto text-blue-600 animate-spin mb-4" />
              <h3 className="text-lg font-semibold text-slate-900 dark:text-slate-50 mb-2">
                Processing Payment...
              </h3>
              <p className="text-slate-600 dark:text-slate-300">
                Please wait while we process your payment through{" "}
                {gateways.find((g) => g.id === selectedGateway)?.name}
              </p>
              <div className="mt-4 text-sm text-slate-500 dark:text-slate-400">
                Do not close this window or refresh the page.
              </div>
            </div>
          )}

          {step === "result" && paymentResult && (
            <div className="text-center py-8">
              {paymentResult.success ? (
                <>
                  <CheckIcon size={48} className="mx-auto text-green-600 mb-4" />
                  <h3 className="text-lg font-semibold text-green-700 dark:text-green-300 mb-2">
                    Payment Successful!
                  </h3>
                  <p className="text-slate-600 dark:text-slate-300 mb-4">
                    Your payment of ₹{Number(paymentResult.amount).toLocaleString("en-IN")} has been processed successfully.
                  </p>
                  <div className="bg-green-50 dark:bg-green-900/20 rounded-xl p-4 text-left">
                    <div className="text-sm space-y-1">
                      <div className="flex justify-between">
                        <span className="text-slate-600 dark:text-slate-400">Transaction ID:</span>
                        <span className="font-mono text-slate-900 dark:text-slate-50">
                          {paymentResult.transactionId}
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-slate-600 dark:text-slate-400">Payment Method:</span>
                        <span className="text-slate-900 dark:text-slate-50">
                          {paymentResult.paymentMethod || paymentResult.gateway}
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-slate-600 dark:text-slate-400">Status:</span>
                        <span className="text-green-600 font-semibold">
                          {paymentResult.status}
                        </span>
                      </div>
                    </div>
                  </div>
                  <p className="mt-4 text-xs text-slate-500 dark:text-slate-400">
                    This window will close automatically in a few seconds...
                  </p>
                </>
              ) : (
                <>
                  <AlertTriangleIcon size={48} className="mx-auto text-red-600 mb-4" />
                  <h3 className="text-lg font-semibold text-red-700 dark:text-red-300 mb-2">
                    Payment Failed
                  </h3>
                  <p className="text-slate-600 dark:text-slate-300 mb-4">
                    {paymentResult.error?.message || "Something went wrong with your payment."}
                  </p>
                  <div className="bg-red-50 dark:bg-red-900/20 rounded-xl p-4 text-left">
                    <div className="text-sm space-y-1">
                      <div className="flex justify-between">
                        <span className="text-slate-600 dark:text-slate-400">Error Code:</span>
                        <span className="font-mono text-slate-900 dark:text-slate-50">
                          {paymentResult.error?.code || "UNKNOWN"}
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-slate-600 dark:text-slate-400">Transaction ID:</span>
                        <span className="font-mono text-slate-900 dark:text-slate-50">
                          {paymentResult.transactionId || "N/A"}
                        </span>
                      </div>
                    </div>
                  </div>
                  <div className="flex gap-3 mt-6">
                    <button
                      onClick={onClose}
                      className="flex-1 px-4 py-2 border border-slate-300 dark:border-slate-600 text-slate-700 dark:text-slate-300 rounded-xl hover:bg-slate-50 dark:hover:bg-slate-800 transition"
                    >
                      Close
                    </button>
                    <button
                      onClick={() => {
                        setStep("select");
                        setPaymentResult(null);
                      }}
                      className="flex-1 px-4 py-2 bg-blue-600 text-white rounded-xl hover:bg-blue-700 transition"
                    >
                      Try Again
                    </button>
                  </div>
                </>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

const card =
  "rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white/95 dark:bg-slate-950/90 shadow-[0_18px_55px_-40px_rgba(15,23,42,0.35)]";

export const PatientBilling: React.FC = () => {
  const [payments, setPayments] = useState<Payment[]>([]);
  const [status, setStatus] = useState<LoadState>("loading");
  const [selectedInvoice, setSelectedInvoice] = useState<Payment | null>(null);
  const [isPaymentModalOpen, setIsPaymentModalOpen] = useState(false);

  async function load() {
    try {
      setStatus("loading");
      const data = await fetchWithAuth<DashboardResponse>("/api/patient/dashboard");
      setPayments(Array.isArray(data.payments) ? data.payments : []);
      setStatus("ready");
    } catch {
      setStatus("error");
    }
  }

  useEffect(() => {
    load();
  }, []);

  const handlePayNow = (invoice: Payment) => {
    setSelectedInvoice(invoice);
    setIsPaymentModalOpen(true);
  };

  const handlePaymentSuccess = () => {
    // Refresh the payments list after successful payment
    load();
  };

  const currencyLabel =
    payments[0]?.currency === "INR" || !payments[0]?.currency
      ? "₹"
      : payments[0]?.currency + " ";

  const visiblePayments = useMemo(
    () => payments.filter((p) => Number(p.amount || 0) > 0),
    [payments]
  );

  const totalDue = useMemo(() => {
    return visiblePayments
      .filter((p) => String(p.status || "").toUpperCase() !== "PAID")
      .reduce((sum, p) => sum + (Number(p.amount) || 0), 0);
  }, [visiblePayments]);

  const pendingCount = useMemo(() => {
    return visiblePayments.filter((p) => String(p.status || "").toUpperCase() !== "PAID").length;
  }, [visiblePayments]);

  return (
    <PatientLayout>
      <div className="max-w-6xl mx-auto space-y-4">
        <div className="rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-gradient-to-br from-white via-slate-50 to-slate-100 dark:from-slate-950 dark:via-slate-950 dark:to-slate-900 px-5 py-5 shadow-[0_26px_80px_-55px_rgba(15,23,42,0.55)]">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div>
              <div className="inline-flex items-center gap-2 rounded-full border border-slate-200/70 dark:border-slate-800/70 bg-white/80 dark:bg-slate-950/60 px-3 py-1 text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                <CreditCardIcon size={14} />
                <span>Billing</span>
              </div>
              <h1 className="mt-2 text-xl font-semibold text-slate-900 dark:text-slate-50">
                Payments & invoices
              </h1>
              <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
                Review billing history and pay outstanding invoices securely online.
              </p>
            </div>

            <button
              onClick={load}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-semibold border border-slate-200/80 dark:border-slate-800/80 bg-white/80 dark:bg-slate-950/70 text-slate-700 dark:text-slate-200"
            >
              <RefreshCwIcon size={14} />
              Refresh
            </button>
          </div>
        </div>

        <section className="grid grid-cols-1 lg:grid-cols-[0.9fr,1.1fr] gap-4">
          {/* summary */}
          <div className={card + " p-5"}>
            <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 tracking-[0.16em] uppercase">
              Overview
            </p>

            <h2 className="mt-2 text-sm font-semibold text-slate-900 dark:text-slate-50">
              Current balance
            </h2>

            <p className="mt-1 text-2xl font-semibold text-amber-700 dark:text-amber-200">
              {currencyLabel}
              {Number(totalDue || 0).toLocaleString("en-IN")}
            </p>

            <p className="mt-2 text-[12px] text-slate-600 dark:text-slate-300">
              This reflects invoices that are not marked as paid in your clinic’s system.
            </p>

            <div className="mt-4 inline-flex items-center gap-2 rounded-full border border-slate-200/80 dark:border-slate-800 bg-white/70 dark:bg-slate-950/60 px-3 py-1 text-[11px] text-slate-600 dark:text-slate-300">
              <CreditCardIcon size={12} />
              <span>
                Pending invoices:{" "}
                <span className="font-semibold text-slate-900 dark:text-slate-100">
                  {status === "ready" ? pendingCount : "—"}
                </span>
              </span>
            </div>

            {totalDue > 0 && (
              <div className="mt-4 p-3 bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 rounded-xl">
                <div className="flex items-center gap-2 text-blue-700 dark:text-blue-300">
                  <IndianRupeeIcon size={16} />
                  <span className="text-sm font-medium">Quick Payment Available</span>
                </div>
                <p className="mt-1 text-xs text-blue-600 dark:text-blue-400">
                  Pay your outstanding invoices securely using UPI, cards, or net banking.
                </p>
              </div>
            )}

            <div className="mt-4 border-t border-slate-200/80 dark:border-slate-800 pt-3 text-[12px] text-slate-600 dark:text-slate-300">
              For payment issues or questions, please contact your clinic.
            </div>
          </div>

          {/* table */}
          <div className={card + " p-5"}>
            <div className="flex items-center justify-between mb-3">
              <p className="text-[11px] text-slate-500 dark:text-slate-400 uppercase tracking-[0.14em]">
                Invoice history
              </p>
            </div>

            {status === "loading" && (
              <div className="space-y-2">
                {[0, 1, 2].map((i) => (
                  <div
                    key={i}
                    className="h-10 rounded-xl bg-slate-100/80 dark:bg-slate-900/70 border border-slate-200/70 dark:border-slate-800 animate-pulse"
                  />
                ))}
              </div>
            )}

            {status === "error" && (
              <p className="text-sm text-slate-600 dark:text-slate-300">
                We couldn’t load billing right now. Please try again a little later.
              </p>
            )}

            {status === "ready" && visiblePayments.length === 0 && (
              <p className="text-sm text-slate-600 dark:text-slate-300">
                No invoices yet.
              </p>
            )}

            {status === "ready" && visiblePayments.length > 0 && (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="text-[11px] uppercase tracking-[0.14em] text-slate-500 dark:text-slate-400 border-b border-slate-200/80 dark:border-slate-800">
                    <tr>
                      <th className="py-2 pr-3 text-left">Invoice</th>
                      <th className="py-2 pr-3 text-left">Date</th>
                      <th className="py-2 pr-3 text-left">Description</th>
                      <th className="py-2 pr-3 text-left">Amount</th>
                      <th className="py-2 pr-3 text-left">Status</th>
                      <th className="py-2 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100/80 dark:divide-slate-900/70">
                    {visiblePayments.map((p) => {
                      const raw = String(p.status || "").toUpperCase();
                      const isPaid = raw === "PAID";
                      const isOverdue = raw === "OVERDUE";
                      const isPending = !isPaid && !isOverdue;

                      const statusLabel = isPaid ? "Paid" : isOverdue ? "Overdue" : (p.status || "Pending");

                      const statusClasses = isPaid
                        ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-200 border border-emerald-500/30"
                        : isOverdue
                        ? "bg-rose-500/10 text-rose-700 dark:text-rose-200 border border-rose-500/30"
                        : "bg-amber-500/10 text-amber-700 dark:text-amber-200 border border-amber-500/30";

                      return (
                        <tr key={String(p.id)} className="hover:bg-slate-50/70 dark:hover:bg-slate-900/40 transition">
                          <td className="py-3 pr-3 font-medium text-slate-900 dark:text-slate-50">
                            {typeof p.id === "string" ? p.id : `INV-${p.id}`}
                          </td>
                          <td className="py-3 pr-3 text-slate-500 dark:text-slate-400 whitespace-nowrap">
                            {p.date || "—"}
                          </td>
                          <td className="py-3 pr-3 text-slate-700 dark:text-slate-200">
                            {p.description || "Dental invoice"}
                          </td>
                          <td className="py-3 pr-3 font-semibold text-amber-700 dark:text-amber-200 whitespace-nowrap">
                            {currencyLabel}{Number(p.amount || 0).toLocaleString("en-IN")}
                          </td>
                          <td className="py-3 pr-3">
                            <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold ${statusClasses}`}>
                              {isPaid ? <CheckCircle2Icon size={11} className="mr-1" /> : <AlertCircleIcon size={11} className="mr-1" />}
                              {statusLabel}
                            </span>
                          </td>
                          <td className="py-3 text-right">
                            <div className="flex items-center justify-end gap-2">
                              {!isPaid && (
                                <button
                                  type="button"
                                  onClick={() => handlePayNow(p)}
                                  className="inline-flex items-center gap-1 px-3 py-1.5 bg-blue-600 text-white text-[11px] font-semibold rounded-full hover:bg-blue-700 transition"
                                >
                                  <IndianRupeeIcon size={12} />
                                  Pay Now
                                </button>
                              )}
                              <button
                                type="button"
                                className="inline-flex items-center gap-1 px-2 py-1 rounded-full border border-slate-200/80 dark:border-slate-800 text-[11px] text-slate-700 dark:text-slate-200 hover:bg-slate-100/70 dark:hover:bg-slate-900/60 transition"
                                onClick={() => {}}
                                title="PDFs are shared by the clinic"
                              >
                                <DownloadIcon size={12} />
                                PDF
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>

                <p className="mt-3 text-[12px] text-slate-500 dark:text-slate-400">
                  PDFs are shared by your clinic. If you need a copy, please contact the front desk.
                </p>
              </div>
            )}
          </div>
        </section>
      </div>

      {/* Payment Modal */}
      {selectedInvoice && (
        <PaymentModal
          isOpen={isPaymentModalOpen}
          onClose={() => {
            setIsPaymentModalOpen(false);
            setSelectedInvoice(null);
          }}
          invoice={selectedInvoice}
          onPaymentSuccess={handlePaymentSuccess}
        />
      )}
    </PatientLayout>
  );
};
