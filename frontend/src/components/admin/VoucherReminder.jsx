import { Receipt, ArrowRight } from 'lucide-react';
import { useFeeSettings } from '../../services/feeSettings';
import { MONTHS, defaultTarget, plan } from '../../utils/feegen';

// A reminder on the dashboard near the end and start of each month when vouchers haven't been generated yet
export default function VoucherReminder({ students, fees, go }) {
  const fs = useFeeSettings();
  const now = new Date();
  const day = now.getDate();
  const target = day >= 25 ? defaultTarget(now) : day <= 10 ? { monthIdx: now.getMonth(), year: now.getFullYear() } : null;
  if (!fs.loaded || !fs.hasStructure || !target) return null;
  const p = plan(students, fees, fs, target.monthIdx, target.year);
  if (p.toCreate.length === 0) return null;

  const open = () => { try { sessionStorage.setItem('ffss_fees_view', 'generate'); } catch { /* opens on the vouchers list instead */ } go('fees'); };
  return (
    <div role="status" className="anim-up flex flex-wrap items-center gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4">
      <div className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-amber-100 text-amber-700"><Receipt size={18} /></div>
      <div className="min-w-0 flex-1">
        <div className="font-semibold text-amber-800">{MONTHS[target.monthIdx]} {target.year} vouchers have not been generated yet</div>
        <div className="text-sm text-amber-700">{p.toCreate.length} student{p.toCreate.length === 1 ? '' : 's'} are waiting, about Rs {p.total.toLocaleString('en-PK')} in fees.</div>
      </div>
      <button onClick={open} className="inline-flex items-center gap-2 rounded-xl bg-[#0b1f4d] px-4 py-2 text-sm font-semibold text-white transition hover:bg-[#143273] active:scale-[0.98]">Generate now <ArrowRight size={14} /></button>
    </div>
  );
}
