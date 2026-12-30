import {
  AlertTriangle,
  ArrowRight,
  Ban,
  CheckCircle2,
  ClipboardCheck,
  FileSearch,
  FileText,
  GitCompareArrows,
  HelpCircle,
  ListChecks,
  MessageSquareQuote,
  PenLine,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import Logo from '../components/Logo.jsx';
import Navbar from '../components/Navbar.jsx';
import { StatusBadge } from '../components/StatusBadge.jsx';
import { ILLUSTRATIVE_BAKERY_PREVIEW } from '../utils/constants.js';

export default function LandingPage({
  onStartAnalysing,
  onTryExample,
  health,
  onRefreshHealth,
  onVerifyAi,
}) {
  const steps = [
    {
      num: '01',
      title: 'Paste Client Request',
      desc: 'Enter the exact message from the client (10–5,000 chars). BriefReady locks it untouched as evidence.',
      icon: FileText,
    },
    {
      num: '02',
      title: 'AI Extraction & Classification',
      desc: 'Google Gemini extracts candidate requirements and drafts grounded explanations in structured JSON.',
      icon: Sparkles,
    },
    {
      num: '03',
      title: 'Independent Evidence Verification',
      desc: 'Python verifies every source quote against the original text and checks vagueness, negation, and conflicts.',
      icon: ShieldCheck,
    },
    {
      num: '04',
      title: 'Prioritised Questions & Checklist',
      desc: 'Generates P1/P2/P3 questions and builds deliverables strictly from validated Confirmed findings.',
      icon: ListChecks,
    },
    {
      num: '05',
      title: 'Edit, Copy & Export Brief',
      desc: 'Review side-by-side with source evidence. Edits are tagged USER EDITED and exported to MD, TXT, or PDF.',
      icon: ClipboardCheck,
    },
  ];

  const features = [
    {
      title: 'Quote Verification Engine',
      desc: 'Every Confirmed finding must match an actual substring inside the client request. Unverified claims are rejected into an audit trail.',
      icon: FileSearch,
    },
    {
      title: 'Negation & Conflict Detection',
      desc: 'Recognises explicit exclusions like "No online ordering" and flags contradictions without silently choosing one statement.',
      icon: GitCompareArrows,
    },
    {
      title: 'Domain-Aware Missing Gaps',
      desc: 'Identifies only relevant missing planning areas for the specific project type — never forcing boilerplate website questions.',
      icon: HelpCircle,
    },
    {
      title: 'P1–P3 Clarification Questions',
      desc: 'Deduplicated, client-friendly questions grouped by Essential, Important, and Optional priority and linked to open findings.',
      icon: MessageSquareQuote,
    },
    {
      title: 'Evidence-Only Deliverables',
      desc: 'Backend code builds the actionable checklist solely from verified Confirmed items, flagging those needing open clarifications.',
      icon: ListChecks,
    },
    {
      title: 'Transparent USER EDITED Tracking',
      desc: 'Modify any brief section, question, or deliverable description during your session without attributing edits to the client.',
      icon: PenLine,
    },
  ];

  return (
    <div id="top" className="no-print min-h-screen bg-slate-50 text-slate-900">
      <Navbar
        onStart={onStartAnalysing}
        health={health}
        onRefreshHealth={onRefreshHealth}
        onVerifyAi={onVerifyAi}
      />

      {/* Hero Section */}
      <section className="relative overflow-hidden border-b border-slate-200 bg-white">
        <div
          className="pointer-events-none absolute inset-0 opacity-40"
          style={{
            backgroundImage:
              'radial-gradient(#cbd5e1 1px, transparent 1px)',
            backgroundSize: '28px 28px',
          }}
        />
        <div className="relative mx-auto max-w-7xl px-4 py-16 sm:px-6 sm:py-24 lg:px-8">
          <div className="grid items-center gap-12 lg:grid-cols-12">
            <div className="lg:col-span-7">
              <div className="inline-flex items-center gap-2 rounded-full border border-blue-200 bg-blue-50 px-3 py-1 text-xs font-semibold text-blue-800">
                <ShieldCheck className="h-3.5 w-3.5" />
                Evidence-Based Requirement Clarification
              </div>
              <h1 className="mt-5 text-4xl font-extrabold tracking-tight text-slate-950 sm:text-5xl lg:leading-[1.1]">
                Stop guessing what clients meant.{' '}
                <span className="text-blue-700">Clarify before you build.</span>
              </h1>
              <p className="mt-5 max-w-2xl text-lg leading-relaxed text-slate-600">
                BriefReady turns vague, unstructured client requests into structured, editable
                project briefs backed by verified source quotations — separating{' '}
                <strong className="text-emerald-800">Confirmed</strong>,{' '}
                <strong className="text-amber-800">Unclear</strong>, and{' '}
                <strong className="text-rose-800">Missing</strong> requirements without inventing
                facts.
              </p>
              <div className="mt-8 flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={onStartAnalysing}
                  className="inline-flex items-center gap-2 rounded-xl bg-blue-700 px-6 py-3 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-blue-800"
                >
                  Start Analysing
                  <ArrowRight className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={onTryExample}
                  className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-5 py-3 text-sm font-semibold text-slate-800 transition-colors hover:bg-slate-50"
                >
                  Try Example Request
                </button>
              </div>
              <p className="mt-4 text-xs text-slate-500">
                No account or database required &middot; Session-based editing &middot; FastAPI +
                Google Gemini API
              </p>
            </div>

            {/* Hero Snapshot Card */}
            <div className="lg:col-span-5">
              <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xl shadow-slate-200/60">
                <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                  <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
                    Illustrative Example Output
                  </span>
                  <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[10px] font-semibold text-slate-600">
                    Bakery Request
                  </span>
                </div>
                <p className="mt-3 rounded-lg bg-slate-50 p-3 font-mono text-xs leading-relaxed text-slate-700">
                  &ldquo;{ILLUSTRATIVE_BAKERY_PREVIEW.request}&rdquo;
                </p>
                <div className="mt-4 space-y-2.5 text-xs">
                  <div className="rounded-lg border border-emerald-200 bg-emerald-50/70 p-2.5">
                    <StatusBadge variant="confirmed" />
                    <p className="mt-1.5 font-medium text-emerald-950">
                      Bakery website · Menu page · Enquiry form
                    </p>
                  </div>
                  <div className="rounded-lg border border-amber-200 bg-amber-50/70 p-2.5">
                    <StatusBadge variant="unclear" />
                    <p className="mt-1.5 font-medium text-amber-950">
                      &ldquo;modern&rdquo; · &ldquo;simple&rdquo; · &ldquo;user-friendly&rdquo; ·
                      &ldquo;ASAP&rdquo;
                    </p>
                  </div>
                  <div className="rounded-lg border border-rose-200 bg-rose-50/70 p-2.5">
                    <StatusBadge variant="missing" />
                    <p className="mt-1.5 font-medium text-rose-950">
                      Menu prices · Form fields · Recipient · Hosting · Acceptance criteria
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Problem vs Solution */}
      <section id="problem" className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-2xl text-center">
          <h2 className="text-xs font-bold uppercase tracking-widest text-blue-700">
            Why BriefReady Exists
          </h2>
          <p className="mt-2 text-3xl font-bold tracking-tight text-slate-950">
            Vague requests lead to silent assumptions
          </p>
          <p className="mt-3 text-sm leading-relaxed text-slate-600">
            BriefReady supports clarification — it never silently completes a client&rsquo;s
            requirements or turns guesses into confirmed scope.
          </p>
        </div>

        <div className="mt-10 grid gap-6 md:grid-cols-2">
          <div className="rounded-2xl border border-rose-200 bg-white p-6 shadow-xs">
            <div className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-rose-50 text-rose-700">
              <AlertTriangle className="h-5 w-5" />
            </div>
            <h3 className="mt-4 text-lg font-bold text-slate-900">The Problem</h3>
            <ul className="mt-3 space-y-2.5 text-sm text-slate-600">
              <li className="flex items-start gap-2">
                <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-rose-500" />
                Clients describe goals with subjective terms like &ldquo;modern&rdquo;,
                &ldquo;simple&rdquo;, or &ldquo;ASAP&rdquo;.
              </li>
              <li className="flex items-start gap-2">
                <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-rose-500" />
                Contradictory statements and missing details go unnoticed until development starts.
              </li>
              <li className="flex items-start gap-2">
                <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-rose-500" />
                Generic AI tools often invent features, deadlines, or assumptions as if agreed.
              </li>
            </ul>
          </div>

          <div className="rounded-2xl border border-emerald-200 bg-white p-6 shadow-xs">
            <div className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
              <CheckCircle2 className="h-5 w-5" />
            </div>
            <h3 className="mt-4 text-lg font-bold text-slate-900">The BriefReady Solution</h3>
            <ul className="mt-3 space-y-2.5 text-sm text-slate-600">
              <li className="flex items-start gap-2">
                <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-600" />
                Preserves the exact original request as an immutable evidence reference.
              </li>
              <li className="flex items-start gap-2">
                <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-600" />
                Verifies every source quotation in Python before displaying any requirement as
                Confirmed.
              </li>
              <li className="flex items-start gap-2">
                <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-600" />
                Produces prioritised questions, an evidence-based checklist, and an editable
                15-section brief.
              </li>
            </ul>
          </div>
        </div>
      </section>

      {/* How It Works */}
      <section id="how-it-works" className="border-y border-slate-200 bg-white py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-2xl text-center">
            <h2 className="text-xs font-bold uppercase tracking-widest text-blue-700">
              How It Works
            </h2>
            <p className="mt-2 text-3xl font-bold tracking-tight text-slate-950">
              From raw message to verified project brief
            </p>
          </div>
          <div className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
            {steps.map((step) => {
              const Icon = step.icon;
              return (
                <div
                  key={step.num}
                  className="rounded-2xl border border-slate-200 bg-slate-50/70 p-5"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-xs font-bold text-blue-700">{step.num}</span>
                    <Icon className="h-4 w-4 text-slate-700" />
                  </div>
                  <h3 className="mt-4 text-sm font-bold text-slate-900">{step.title}</h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-slate-600">{step.desc}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Features */}
      <section id="features" className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-2xl text-center">
          <h2 className="text-xs font-bold uppercase tracking-widest text-blue-700">
            Core Capabilities
          </h2>
          <p className="mt-2 text-3xl font-bold tracking-tight text-slate-950">
            Engineered for accuracy and transparency
          </p>
        </div>

        <div className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {features.map((feat) => {
            const Icon = feat.icon;
            return (
              <div
                key={feat.title}
                className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs transition-shadow hover:shadow-md"
              >
                <div className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-slate-900 text-white">
                  <Icon className="h-5 w-5" />
                </div>
                <h3 className="mt-4 text-base font-bold text-slate-900">{feat.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-600">{feat.desc}</p>
              </div>
            );
          })}
        </div>
      </section>

      {/* Example Analysis Showcase */}
      <section id="example" className="border-t border-slate-200 bg-white py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <h2 className="text-xs font-bold uppercase tracking-widest text-blue-700">
                Example Analysis (Illustrative)
              </h2>
              <p className="mt-2 text-3xl font-bold tracking-tight text-slate-950">
                See how BriefReady breaks down a request
              </p>
              <p className="mt-1.5 text-sm text-slate-600">
                This preview illustrates expected output categories. Clicking below runs live
                dynamic analysis via the FastAPI backend and Gemini API — nothing is hardcoded.
              </p>
            </div>
            <button
              type="button"
              onClick={onTryExample}
              className="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-5 py-2.5 text-sm font-semibold text-white hover:bg-slate-800"
            >
              Load This Example in Workspace
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>

          <div className="mt-8 rounded-2xl border border-slate-200 bg-slate-50 p-5">
            <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Sample Client Input
            </div>
            <p className="mt-2 rounded-xl border border-slate-200 bg-white p-4 font-mono text-sm text-slate-800">
              &ldquo;{ILLUSTRATIVE_BAKERY_PREVIEW.request}&rdquo;
            </p>

            <div className="mt-5 grid gap-4 lg:grid-cols-3">
              <div className="rounded-xl border border-emerald-200 bg-white p-4">
                <StatusBadge variant="confirmed" />
                <ul className="mt-3 space-y-2.5 text-xs text-slate-700">
                  {ILLUSTRATIVE_BAKERY_PREVIEW.confirmed.map((c) => (
                    <li key={c.text} className="rounded-lg bg-emerald-50/60 p-2.5">
                      <div className="font-semibold text-slate-900">{c.text}</div>
                      <div className="mt-1 font-mono text-[11px] text-emerald-800">
                        &ldquo;{c.quote}&rdquo;
                      </div>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="rounded-xl border border-amber-200 bg-white p-4">
                <StatusBadge variant="unclear" />
                <ul className="mt-3 space-y-2.5 text-xs text-slate-700">
                  {ILLUSTRATIVE_BAKERY_PREVIEW.unclear.map((u) => (
                    <li key={u.term} className="rounded-lg bg-amber-50/70 p-2.5">
                      <div className="font-mono font-bold text-amber-950">&ldquo;{u.term}&rdquo;</div>
                      <div className="mt-0.5 text-slate-700">{u.question}</div>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="rounded-xl border border-rose-200 bg-white p-4">
                <StatusBadge variant="missing" />
                <ul className="mt-3 space-y-1.5 text-xs text-slate-700">
                  {ILLUSTRATIVE_BAKERY_PREVIEW.missing.map((item) => (
                    <li
                      key={item}
                      className="flex items-center justify-between gap-2 rounded-lg bg-rose-50/60 px-2.5 py-2"
                    >
                      <span className="font-medium text-slate-900">{item}</span>
                      <span className="shrink-0 text-[10px] font-semibold text-rose-800">TBC</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>

          {/* Note on exclusions & human review */}
          <div className="mt-5 flex flex-wrap items-center gap-3 text-xs text-slate-600">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3 py-1">
              <Ban className="h-3.5 w-3.5 text-slate-700" />
              Also recognises explicit exclusions (&ldquo;No online ordering&rdquo;)
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3 py-1">
              <ShieldCheck className="h-3.5 w-3.5 text-blue-700" />
              Human review remains essential before project sign-off
            </span>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-slate-200 bg-slate-900 text-slate-300">
        <div className="mx-auto flex max-w-7xl flex-col items-start justify-between gap-6 px-4 py-10 sm:flex-row sm:items-center sm:px-6 lg:px-8">
          <div>
            <div className="inline-flex items-center gap-2.5">
              <Logo compact dark />
              <div>
                <div className="text-base font-bold text-white">BriefReady</div>
                <div className="text-xs text-slate-400">
                  AI-Powered Project Requirement Clarification Platform
                </div>
              </div>
            </div>
          </div>

          <div className="text-xs text-slate-400 sm:text-right">
            <p className="font-semibold text-slate-200">
              Charan M S &middot; Founder &amp; Sole Project Developer
            </p>
            <p className="mt-1">
              Clarify requirements with evidence — do not silently complete them.
            </p>
          </div>
        </div>
      </footer>
    </div>
  );
}
