import { AdminDashboard } from "@/components/AdminDashboard";
import { getPaymentMode } from "@/lib/payments";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export default function AdminPage() {
  const paymentMode = getPaymentMode();
  return <AdminDashboard initialPaymentMode={paymentMode} />;
}
