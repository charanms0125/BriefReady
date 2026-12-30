import {
  AlertTriangle,
  Ban,
  CheckCircle2,
  GitCompareArrows,
  HelpCircle,
  PenLine,
  RefreshCw,
  ShieldAlert,
  Sparkles,
} from 'lucide-react';

const STATUS_STYLES = {
  confirmed: {
    label: 'CONFIRMED',
    icon: CheckCircle2,
    classes: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  },
  unclear: {
    label: 'UNCLEAR',
    icon: AlertTriangle,
    classes: 'bg-amber-50 text-amber-900 border-amber-200',
  },
  missing: {
    label: 'MISSING',
    icon: HelpCircle,
    classes: 'bg-rose-50 text-rose-800 border-rose-200',
  },
  exclusion: {
    label: 'EXCLUSION',
    icon: Ban,
    classes: 'bg-slate-100 text-slate-700 border-slate-300',
  },
  conflict: {
    label: 'CONFLICT',
    icon: GitCompareArrows,
    classes: 'bg-rose-100 text-rose-900 border-rose-300',
  },
  edited: {
    label: 'USER EDITED',
    icon: PenLine,
    classes: 'bg-indigo-50 text-indigo-800 border-indigo-200',
  },
  review: {
    label: 'NEEDS REVIEW',
    icon: ShieldAlert,
    classes: 'bg-amber-100 text-amber-900 border-amber-300',
  },
  tbc: {
    label: 'TO BE CONFIRMED',
    icon: HelpCircle,
    classes: 'bg-rose-50 text-rose-800 border-rose-200',
  },
  tentative: {
    label: 'TENTATIVE',
    icon: Sparkles,
    classes: 'bg-amber-50 text-amber-800 border-amber-200',
  },
};

export function StatusBadge({ variant, labelOverride, className = '' }) {
  const cfg = STATUS_STYLES[variant] || STATUS_STYLES.review;
  const Icon = cfg.icon;
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold tracking-wide whitespace-nowrap ${cfg.classes} ${className}`}
    >
      <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      <span>{labelOverride || cfg.label}</span>
    </span>
  );
}

export function PriorityBadge({ priority }) {
  const styles = {
    P1: {
      text: 'P1 – Essential',
      classes: 'bg-rose-50 text-rose-800 border-rose-200',
    },
    P2: {
      text: 'P2 – Important',
      classes: 'bg-amber-50 text-amber-900 border-amber-200',
    },
    P3: {
      text: 'P3 – Optional',
      classes: 'bg-slate-100 text-slate-700 border-slate-200',
    },
  };
  const cfg = styles[priority] || styles.P2;
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-semibold whitespace-nowrap ${cfg.classes}`}
    >
      {cfg.text}
    </span>
  );
}

export function BackendStatusPill({ health, onRefresh, onVerifyAi }) {
  const { backendStatus, backendError, ai } = health;

  const backendBadge =
    backendStatus === 'checking' ? (
      <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-600 whitespace-nowrap">
        <span className="h-2 w-2 animate-pulse rounded-full bg-slate-400" />
        Checking API...
      </span>
    ) : backendStatus === 'online' ? (
      <button
        type="button"
        onClick={onRefresh}
        title="Backend API is online (GET /health returned 200 OK). Click to recheck."
        className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-xs font-medium text-emerald-800 hover:bg-emerald-100 transition-colors whitespace-nowrap"
      >
        <span className="h-2 w-2 rounded-full bg-emerald-600" />
        API Online
      </button>
    ) : (
      <div className="inline-flex items-center gap-1.5">
        <span
          title={backendError || 'Backend server is unreachable.'}
          className="inline-flex items-center gap-1.5 rounded-full border border-rose-200 bg-rose-50 px-2.5 py-1 text-xs font-medium text-rose-800 whitespace-nowrap"
        >
          <span className="h-2 w-2 rounded-full bg-rose-600" />
          API Offline
        </span>
        <button
          type="button"
          onClick={onRefresh}
          title="Retry backend connection"
          className="inline-flex items-center gap-1 rounded-full border border-rose-300 bg-white px-2 py-1 text-[11px] font-semibold text-rose-800 hover:bg-rose-50 transition-colors whitespace-nowrap"
        >
          <RefreshCw className="h-3 w-3" />
          Retry
        </button>
      </div>
    );

  // Separate Gemini AI status pill (only queries backend when Backend API is Online).
  let aiBadge = null;
  if (backendStatus === 'online') {
    const aiMap = {
      checking: {
        label: 'AI: Checking...',
        dot: 'bg-slate-400 animate-pulse',
        cls: 'border-slate-200 bg-white text-slate-600',
      },
      configured: {
        label: ai.verified ? 'AI: Ready' : 'AI: Configured',
        dot: ai.verified ? 'bg-emerald-600' : 'bg-blue-600',
        cls: ai.verified
          ? 'border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100'
          : 'border-blue-200 bg-blue-50 text-blue-800 hover:bg-blue-100',
      },
      not_configured: {
        label: 'AI: Not Configured',
        dot: 'bg-amber-500',
        cls: 'border-amber-200 bg-amber-50 text-amber-900 hover:bg-amber-100',
      },
      unavailable: {
        label: 'AI: Unavailable',
        dot: 'bg-amber-600',
        cls: 'border-amber-300 bg-amber-50 text-amber-950 hover:bg-amber-100',
      },
      error: {
        label: 'AI: Error',
        dot: 'bg-rose-600',
        cls: 'border-rose-200 bg-rose-50 text-rose-800 hover:bg-rose-100',
      },
      unknown: {
        label: 'AI: Unknown',
        dot: 'bg-slate-400',
        cls: 'border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100',
      },
    };
    const cfg = aiMap[ai.status] || aiMap.unknown;
    aiBadge = (
      <button
        type="button"
        onClick={onVerifyAi || onRefresh}
        title={`${ai.message || 'Check Gemini AI readiness.'}${ai.model ? ` (Model: ${ai.model})` : ''} — Click to verify live Gemini access.`}
        className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap ${cfg.cls}`}
      >
        <span className={`h-2 w-2 rounded-full ${cfg.dot}`} />
        {cfg.label}
      </button>
    );
  }

  return (
    <div className="inline-flex flex-wrap items-center gap-1.5" aria-live="polite">
      {backendBadge}
      {aiBadge}
    </div>
  );
}
