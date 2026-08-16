import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../lib/AuthContext.jsx';

const ROLE_HOME = {
  admin: '/admin',
  establishment: '/etablissement',
  teacher: '/professeur',
  student: '/eleve',
  parent: '/eleve',
};

export default function Login() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function onSubmit(e) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const user = await login(email, password);
      navigate(ROLE_HOME[user.role] || '/');
    } catch (err) {
      setError(err.response?.data?.error || 'Connexion impossible');
    } finally {
      setLoading(false);
    }
  }

  function fill(demoEmail) {
    setEmail(demoEmail);
    setPassword('Password123!');
  }

  return (
    <div className="max-w-md mx-auto px-4 py-14">
      <h1 className="text-2xl font-bold text-slate-800 text-center">Connexion à H-BOSS</h1>
      <form onSubmit={onSubmit} className="card p-6 mt-6 space-y-4">
        {error && <div className="text-sm text-red-600 bg-red-50 border border-red-200 rounded-lg px-3 py-2">{error}</div>}
        <div>
          <label className="text-sm font-medium text-slate-600">Email</label>
          <input value={email} onChange={(e) => setEmail(e.target.value)} type="email" required
            className="mt-1 w-full border border-slate-300 rounded-lg px-3 py-2" />
        </div>
        <div>
          <label className="text-sm font-medium text-slate-600">Mot de passe</label>
          <input value={password} onChange={(e) => setPassword(e.target.value)} type="password" required
            className="mt-1 w-full border border-slate-300 rounded-lg px-3 py-2" />
        </div>
        <button disabled={loading} className="w-full py-2.5 rounded-lg bg-violet-600 text-white font-semibold hover:bg-violet-700 disabled:opacity-60">
          {loading ? 'Connexion…' : 'Se connecter'}
        </button>
      </form>
      <p className="text-center text-sm text-slate-500 mt-4">
        Pas encore de compte ? <Link to="/inscription" className="text-violet-700 font-medium">S'inscrire</Link>
      </p>

      <div className="mt-8 card p-4">
        <div className="text-xs font-semibold text-slate-500 uppercase mb-2">Comptes de démonstration</div>
        <div className="grid grid-cols-2 gap-2 text-xs">
          {[
            ['admin@hboss.app', 'Admin'],
            ['etablissement@hboss.app', 'Établissement'],
            ['prof@hboss.app', 'Professeur'],
            ['prof.independant@hboss.app', 'Prof. indépendant'],
            ['eleve@hboss.app', 'Élève'],
            ['parent@hboss.app', 'Parent'],
          ].map(([demoEmail, label]) => (
            <button key={demoEmail} onClick={() => fill(demoEmail)} type="button"
              className="text-left px-2 py-1.5 rounded-md bg-violet-50 text-violet-700 hover:bg-violet-100">
              {label}
            </button>
          ))}
        </div>
        <div className="text-xs text-slate-400 mt-2">Mot de passe : Password123!</div>
      </div>
    </div>
  );
}
