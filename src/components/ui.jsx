import { useEffect, useRef } from 'react';
import { X } from 'lucide-react';

const buttonStyles = {
  secondary: 'border-line bg-card text-ink hover:bg-soft',
  primary: 'border-emerald-700 bg-emerald-700 text-white hover:bg-emerald-800',
  ghost: 'border-transparent bg-transparent text-ink hover:bg-soft',
};

export function Button({ variant = 'secondary', icon = false, className = '', type = 'button', ...props }) {
  return (
    <button
      type={type}
      className={`inline-flex min-h-10 cursor-pointer items-center justify-center gap-2 whitespace-nowrap rounded-lg border ${icon ? 'size-10 flex-none' : 'px-4'} font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-500 disabled:cursor-not-allowed disabled:opacity-50 ${buttonStyles[variant]} ${className}`}
      {...props}
    />
  );
}

export function Card({ title, subtitle, className = '', bodyClassName = '', children }) {
  return (
    <section className={`flex min-w-0 flex-col gap-4 rounded-2xl border border-line bg-card p-4 shadow-xs sm:p-5 ${className}`}>
      {title && (
        <header>
          <h2 className="text-base font-semibold">{title}</h2>
          {subtitle && <p className="mt-1 text-xs text-muted">{subtitle}</p>}
        </header>
      )}
      <div className={`min-w-0 flex-1 ${bodyClassName}`}>{children}</div>
    </section>
  );
}

const control = 'min-h-10 w-full min-w-0 rounded-lg border border-line bg-card px-3 text-sm text-ink outline-emerald-500 read-only:bg-page';

export const Input = ({ className = '', ...props }) => <input className={`${control} ${className}`} {...props} />;

export const Select = ({ className = '', ...props }) => <select className={`${control} cursor-pointer ${className}`} {...props} />;

export const Field = ({ label, children }) => (
  <label className="grid min-w-0 gap-1.5 text-sm font-medium">
    {label}
    {children}
  </label>
);

export function SearchInput({ label, value, onChange, className = '' }) {
  return (
    <Input
      type="search"
      aria-label={label}
      placeholder={label}
      value={value}
      onChange={event => onChange(event.target.value)}
      className={className}
    />
  );
}

const badgeColors = {
  critical: 'bg-red-500/10 text-red-700 dark:text-red-400',
  high: 'bg-orange-500/10 text-orange-700 dark:text-orange-400',
  medium: 'bg-yellow-500/10 text-yellow-800 dark:text-yellow-300',
  low: 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400',
  resolved: 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400',
};

export const Badge = ({ text = '—' }) => (
  <span className={`inline-block whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-semibold ${badgeColors[String(text).toLowerCase()] || 'bg-blue-500/10 text-blue-700 dark:text-blue-400'}`}>
    {text}
  </span>
);

export const Skeleton = ({ label = 'Loading', rows = 3 }) => (
  <div className="grid gap-3" role="status" aria-label={label}>
    {Array.from({ length: rows }, (_, i) => (
      <div key={i} className="h-18 animate-pulse rounded-2xl bg-soft motion-reduce:animate-none" />
    ))}
  </div>
);

export const State = ({ text }) =>
  /Loading/.test(text)
    ? <Skeleton label={text} />
    : <p className="rounded-2xl border border-line bg-card p-5 text-muted" role="status">{text}</p>;

/* A table on large screens, a list of cards on phones and tablets. */
export function DataTable({ columns, rows }) {
  return (
    <>
      <div className="hidden overflow-x-auto xl:block">
        <table className="w-full border-collapse text-left">
          <thead>
            <tr>
              {columns.map(column => (
                <th key={column.label} scope="col" className="px-3 py-2 text-xs font-semibold text-muted">{column.label}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map(row => (
              <tr key={row.id} className="border-t border-line hover:bg-soft">
                {columns.map(column => <td key={column.label} className="px-3 py-3">{column.render(row)}</td>)}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <ul className="grid gap-3 md:grid-cols-2 xl:hidden">
        {rows.map(row => (
          <li key={row.id} className="min-w-0 rounded-xl border border-line p-3">
            <dl className="grid gap-2">
              <div className="min-w-0 break-words border-b border-line pb-2">{columns[0].render(row)}</div>
              {columns.slice(1).map(column => (
                <div key={column.label} className="flex items-center justify-between gap-3">
                  <dt className="flex-none text-xs text-muted">{column.label}</dt>
                  <dd className="min-w-0 break-words text-right">{column.render(row)}</dd>
                </div>
              ))}
            </dl>
          </li>
        ))}
      </ul>
    </>
  );
}

export function Modal({ title, onClose, children }) {
  const ref = useRef(null);

  useEffect(() => {
    const previous = document.activeElement;
    if (ref.current && !ref.current.open) ref.current.showModal();
    return () => previous?.focus?.();
  }, []);

  return (
    <dialog
      ref={ref}
      aria-label={title}
      onClose={onClose}
      onClick={event => event.target === event.currentTarget && onClose()}
      className="m-auto max-h-[calc(100dvh-2rem)] w-[min(28rem,calc(100%-2rem))] overflow-auto overscroll-contain scrollbar-thin scrollbar-thumb-emerald-600/50 scrollbar-track-transparent rounded-2xl border border-line bg-card p-0 text-ink shadow-xl backdrop:bg-black/60"
    >
      <div className="p-5">
        <div className="mb-3 flex items-start justify-between gap-3">
          <h2 className="min-w-0 break-words pt-2 text-lg font-semibold">{title}</h2>
          <Button variant="ghost" icon aria-label="Close dialog" onClick={onClose}>
            <X size={18} />
          </Button>
        </div>
        {children}
      </div>
    </dialog>
  );
}
