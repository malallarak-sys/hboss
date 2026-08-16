import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../lib/AuthContext.jsx';

const ROLE_HOME = {
  establishment: '/etablissement',
  teacher: '/professeur',
  student: '/eleve',
  parent: '/eleve',
};

const ROLES = [
  { value: 'student', label: 'Élève' },
  { value: 'parent', label: 'Parent' },
  { value: 'teacher', label: 'Professeur indépendant' },
  { value: 'establishment', label: 'Établissement' },
];

export default function Register() {
  const { register } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ role: 'student', name: '', email: '', password: '', phone: '' });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  function update(key, value) { setForm((f) => ({ ...f, [key]: value })); }

  async function onSubmit(e) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const user = await register(form);
      navigate(ROLE_HOME[user.role] || '/');
    } catch (err) {
      setError(err.response?.data?.error || 'Inscription impossible');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="max-w-md mx-auto px-4 py-14">
      <h1 className="text-2xl font-bold text-slate-800 text-center">Créer un compte H-BOSS</h1>
      <form onSubmit={onSubmit} className="card p-6 mt-6 space-y-4">
        {error && <div className="text-sm text-red-600 bg-red-50 border border-red-200 rounded-lg px-3 py-2">{error}</div>}

        <div>
          <label className="text-sm font-medium text-slate-600">Je suis…</label>
          <div className="grid grid-cols-2 gap-2 mt-1">
            {ROLES.map((r) => (
              <button type="button" key={r.value} onClick={() => update('role', r.value)}
                className={`text-sm px-3 py-2 rounded-lg border ${form.role === r.value ? 'bg-violet-600 text-white border-violet-600' : 'border-slate-300 text-slate-600'}`}>
                {r.label}
              </button>
            ))}
          </div>
        </div>

        <div>
          <label className="text-sm font-medium text-slate-600">{form.role === 'establishment' ? "Nom de l'établissement" : 'Nom complet'}</label>
          <input value={form.name} onChange={(e) => update('name', e.target.value)} required
            className="mt-1 w-full border border-slate-300 rounded-lg px-3 py-2" />
        </div>
        <div>
          <label className="text-sm font-medium text-slate-600">Email</label>
          <input value={form.email} onChange={(e) => update('email', e.target.value)} type="email" required
            className="mt-1 w-full border border-slate-300 rounded-lg px-3 py-2" />
        </div>
        <div>
          <label className="text-sm font-medium text-slate-600">Téléphone (optionnel)</label>
          <input value={form.phone} onChange={(e) => update('phone', e.target.value)}
            className="mt-1 w-full border border-slate-300 rounded-lg px-3 py-2" />
        </div>
        <div>
          <label className="text-sm font-medium text-slate-600">Mot de passe</label>
          <input value={form.password} onChange={(e) => update('password', e.target.value)} type="password" required minLength={6}
            className="mt-1 w-full border border-slate-300 rounded-lg px-3 py-2" />
        </div>

        {form.role === 'establishment' && (
          <p className="text-xs text-slate-400">
            Votre fiche établissement sera soumise à validation par l'administrateur avant d'apparaître dans l'annuaire public.
          </p>
        )}

        <button disabled={loading} className="w-full py-2.5 rounded-lg bg-violet-600 text-white font-semibold hover:bg-violet-700 disabled:opacity-60">
          {loading ? 'Création…' : 'Créer mon compte'}
        </button>
      </form>
      <p className="text-center text-sm text-slate-500 mt-4">
        Déjà inscrit ? <Link to="/connexion" className="text-violet-700 font-medium">Se connecter</Link>
      </p>
    </div>
  );
}
