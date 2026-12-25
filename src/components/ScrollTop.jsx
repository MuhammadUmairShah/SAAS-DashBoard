import { useEffect, useState } from 'react';
import { ArrowUp } from 'lucide-react';

/* Appears after scrolling down. Desktop scrolls <main>, phones scroll the window. */
export default function ScrollTop({ target }) {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const main = target.current;
    const update = () => setVisible(Math.max(window.scrollY, main?.scrollTop || 0) > 400);
    window.addEventListener('scroll', update, { passive: true });
    main?.addEventListener('scroll', update, { passive: true });
    return () => {
      window.removeEventListener('scroll', update);
      main?.removeEventListener('scroll', update);
    };
  }, [target]);

  if (!visible) return null;

  const scrollUp = () => {
    const behavior = window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth';
    window.scrollTo({ top: 0, behavior });
    target.current?.scrollTo({ top: 0, behavior });
  };

  return (
    <button
      type="button"
      aria-label="Scroll to top"
      onClick={scrollUp}
      className="fixed bottom-[calc(5rem+env(safe-area-inset-bottom))] right-4 z-30 grid size-11 cursor-pointer place-items-center rounded-full bg-emerald-700 text-white shadow-lg hover:bg-emerald-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-500 lg:bottom-6 lg:right-8"
    >
      <ArrowUp size={20} />
    </button>
  );
}
