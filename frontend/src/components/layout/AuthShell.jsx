import { ArrowLeftRight, ShieldAlert, ShieldCheck, UserCheck } from 'lucide-react';

const HIGHLIGHTS = [
  {
    icon: ArrowLeftRight,
    title: 'Transaction monitoring',
    text: 'Record deposits, withdrawals, transfers and payments across customer accounts.',
  },
  {
    icon: ShieldAlert,
    title: 'Rule-based fraud alerts',
    text: 'Transactions above ₹50,000 automatically raise a HIGH-risk alert inside MySQL.',
  },
  {
    icon: UserCheck,
    title: 'Role-based access',
    text: 'Administrators manage users and records; staff handle day-to-day operations.',
  },
];

export default function AuthShell({ children }) {
  return (
    <div className="grid min-h-screen bg-canvas lg:grid-cols-[1.08fr_1fr]">
      {/* Brand panel */}
      <aside className="relative hidden flex-col justify-between overflow-hidden bg-primary px-10 py-10 text-white lg:flex xl:px-16 xl:py-12">
        <div
          className="pointer-events-none absolute inset-0 opacity-[0.35]"
          style={{
            backgroundImage:
              'radial-gradient(rgba(255,255,255,0.16) 1px, transparent 1px)',
            backgroundSize: '24px 24px',
          }}
          aria-hidden="true"
        />
        <div className="relative flex items-center gap-3">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-accent text-white shadow-sm">
            <ShieldCheck size={22} strokeWidth={2} aria-hidden="true" />
          </span>
          <div>
            <p className="text-[17px] leading-6 font-semibold tracking-tight">AegisBank</p>
            <p className="text-xs text-slate-400">Fraud Detection Console</p>
          </div>
        </div>

        <div className="relative max-w-lg py-10">
          <p className="text-xs font-semibold tracking-[0.18em] text-blue-300 uppercase">
            Banking operations · Fraud monitoring
          </p>
          <h1 className="mt-4 text-[34px] leading-[1.2] font-semibold tracking-tight xl:text-[40px]">
            One secure console for banking operations and fraud alert review.
          </h1>
          <p className="mt-4 max-w-md text-[15px] leading-relaxed text-slate-300">
            Review customer accounts, record transactions and investigate suspicious activity
            flagged by the bank&apos;s rule engine.
          </p>

          <ul className="mt-10 space-y-5">
            {HIGHLIGHTS.map((item) => {
              const Icon = item.icon;
              return (
                <li key={item.title} className="flex items-start gap-4">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-white/10 bg-white/5 text-blue-300">
                    <Icon size={19} strokeWidth={1.9} aria-hidden="true" />
                  </span>
                  <div>
                    <p className="text-sm font-semibold text-white">{item.title}</p>
                    <p className="mt-0.5 max-w-sm text-[13px] leading-relaxed text-slate-400">
                      {item.text}
                    </p>
                  </div>
                </li>
              );
            })}
          </ul>
        </div>

        <div className="relative flex items-center justify-between gap-4 border-t border-white/10 pt-6 text-xs text-slate-400">
          <span>Simulated banking environment — no real funds are transferred.</span>
          <span className="hidden whitespace-nowrap xl:inline">React · Express · MySQL 8.4</span>
        </div>
      </aside>

      {/* Form panel */}
      <main className="flex min-h-screen flex-col px-5 py-8 sm:px-10 lg:px-12 xl:px-20">
        <div className="mb-10 flex items-center gap-3 lg:hidden">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary text-white">
            <ShieldCheck size={21} strokeWidth={2} aria-hidden="true" />
          </span>
          <div>
            <p className="text-[16px] leading-5 font-semibold tracking-tight text-ink">AegisBank</p>
            <p className="text-xs text-slate-500">Fraud Detection Console</p>
          </div>
        </div>

        <div className="flex flex-1 items-center justify-center">
          <div className="w-full max-w-[420px]">{children}</div>
        </div>

        <p className="mt-10 text-center text-xs text-slate-400 lg:hidden">
          Simulated banking environment — no real funds are transferred.
        </p>
      </main>
    </div>
  );
}
