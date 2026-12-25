export default function Switch({ title, description, checked, onChange, disabled }) {
  return (
    <div className="flex items-center justify-between gap-4 border-t border-line py-3">
      <div className="min-w-0">
        <b className="font-medium">{title}</b>
        <small className="block text-xs text-muted">{description}</small>
      </div>
      <button
        type="button"
        role="switch"
        aria-label={title}
        aria-checked={checked}
        disabled={disabled}
        onClick={onChange}
        className={`h-6.5 w-11 flex-none cursor-pointer rounded-full p-0.75 transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${checked ? 'bg-emerald-600' : 'bg-slate-400'}`}
      >
        <i className={`block size-5 rounded-full bg-white transition-transform ${checked ? 'translate-x-4.5' : ''}`} />
      </button>
    </div>
  );
}
