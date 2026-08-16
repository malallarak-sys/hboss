import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../lib/AuthContext.jsx';

const ROLE_LABELS = {
  admin: 'Administrateur',
  establishment: 'Établissement',
  teacher: 'Professeur',
  student: 'Élève',
  parent: 'Parent',
};

const ROLE_HOME = {
  admin: '/admin',
  establishment: '/etablissement',
  teacher: '/professeur',
  student: '/eleve',
  parent: '/eleve',
};

export default function NavBar() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  return (
    <header className="sticky top-0 z-30 bg-white/90 backdrop-blur border-b border-slate-200">
      <div className="max-w-6xl mx-auto flex items-center justify-between px-4 py-3">
        <Link to="/" className="flex items-center gap-2 font-extrabold text-xl text-violet-700">
          <span className="inline-flex items-center justify-center w-8 h-8 rounded-lg bg-violet-600 text-white text-sm">H</span>
          H-BOSS
        </Link>
        <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600">
          <Link to="/etablissements" className="hover:text-violet-700">Établissements</Link>
          <Link to="/professeurs" className="hover:text-violet-700">Professeurs</Link>
        </nav>
        <div className="flex items-center gap-3">
          {user ? (
            <>
              <span className="hidden sm:inline text-sm text-slate-500">
                {user.name} · <span className="text-violet-700 font-medium">{ROLE_LABELS[user.role]}</span>
              </span>
              <Link
                to={ROLE_HOME[user.role] || '/'}
                className="text-sm font-semibold px-3 py-1.5 rounded-lg bg-violet-600 text-white hover:bg-violet-700"
              >
                Mon espace
              </Link>
              <button
                onClick={() => { logout(); navigate('/'); }}
                className="text-sm text-slate-500 hover:text-red-600"
              >
                Déconnexion
              </button>
            </>
          ) : (
            <>
              <Link to="/connexion" className="text-sm font-medium text-slate-600 hover:text-violet-700">Connexion</Link>
              <Link to="/inscription" className="text-sm font-semibold px-3 py-1.5 rounded-lg bg-violet-600 text-white hover:bg-violet-700">
                S'inscrire
              </Link>
            </>
          )}
        </div>
      </div>
    </header>
  );
}
