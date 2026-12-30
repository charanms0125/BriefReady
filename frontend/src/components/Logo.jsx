export default function Logo({ compact = false, dark = false }) {
  return (
    <div className="inline-flex items-center gap-2.5 select-none">
      <div
        className={`flex h-9 w-9 items-center justify-center rounded-xl text-white shadow-sm ring-1 ${
          dark ? 'bg-slate-800 ring-white/15' : 'bg-slate-900 ring-slate-900/10'
        }`}
      >
        <svg
          width="20"
          height="20"
          viewBox="0 0 24 24"
          fill="none"
          aria-hidden="true"
        >
          <path
            d="M5 4.5C5 3.67157 5.67157 3 6.5 3H14.5L19 7.5V19.5C19 20.3284 18.3284 21 17.5 21H6.5C5.67157 21 5 20.3284 5 19.5V4.5Z"
            stroke="currentColor"
            strokeWidth="1.9"
            strokeLinejoin="round"
          />
          <path
            d="M8.5 10H15.5"
            stroke="#60A5FA"
            strokeWidth="1.9"
            strokeLinecap="round"
          />
          <path
            d="M8.5 14L10.8 16.3L15.8 11.8"
            stroke="#34D399"
            strokeWidth="2.1"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </div>
      {!compact && (
        <div className="leading-tight">
          <div className="text-base font-bold tracking-tight text-slate-900">
            Brief<span className="text-blue-700">Ready</span>
          </div>
          <div className="text-[11px] font-medium text-slate-500">
            Requirement Clarification
          </div>
        </div>
      )}
    </div>
  );
}
