import { Link } from 'react-router-dom';
import { ShieldQuestion } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { buttonClasses } from '../components/ui/Button';

export default function NotFoundPage() {
  const { user } = useAuth();

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-canvas px-6 text-center">
      <span className="flex h-16 w-16 items-center justify-center rounded-2xl bg-primary text-white">
        <ShieldQuestion size={30} strokeWidth={1.8} aria-hidden="true" />
      </span>
      <p className="mt-6 text-xs font-semibold tracking-[0.16em] text-accent-dark uppercase">
        Error 404
      </p>
      <h1 className="mt-2 text-3xl font-semibold tracking-tight text-ink">Page not found</h1>
      <p className="mt-2 max-w-md text-sm text-slate-500">
        The page you are looking for does not exist, was moved, or the record may have been removed.
      </p>
      <Link to={user ? '/' : '/login'} className={buttonClasses('primary', 'md', 'mt-6')}>
        {user ? 'Back to dashboard' : 'Go to sign in'}
      </Link>
    </div>
  );
}
