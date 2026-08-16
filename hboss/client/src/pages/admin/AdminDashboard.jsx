import { useEffect, useState } from 'react';
import api from '../../lib/api';

const TABS = ['Vue d\'ensemble', 'Établissements', 'Utilisateurs'];

export default function AdminDashboard() {
  const [tab, setTab] = useState(TABS[0]);
  const [stats, setStats] = useState(null);
  const [establishments, setEstablishments] = useState([]);
  const [users, setUsers] = useState([]);
  const [roleFilter, setRoleFilter] = useState('');
  const [newEst, setNewEst] = useState({ name: '', email: '', password: '', city: '', description: '' });
  const [msg, setMsg] = useState('');

  function loadStats() { api.get('/admin/stats').then((r) => setStats(r.data)); }
  function loadEstablishments() { api.get('/admin/establishments').then((r) => setEstablishments(r.data)); }
  function loadUsers() { api.get('/admin/users', { params: roleFilter ? { role: roleFilter } : {} }).then((r) => setUsers(r.data)); }

  useEffect(() => { loadStats(); loadEstablishments(); }, []);
  useEffect(() => { if (tab === 'Utilisateurs') loadUsers(); }, [tab, roleFilter]);

  async function setEstStatus(id, status) {
    await api.patch(`/admin/establishments/${id}`, { status });
    loadEstablishments(); loadStats();
  }
  async function toggleLive(id, live_enabled) {
    await api.patch(`/admin/establishments/${id}`, { live_enabled: live_enabled ? 0 : 1 });
    loadEstablishments();
  }
  async function deleteEst(id) {
    if (!confirm('Supprimer définitivement cet établissement et son compte ?')) return;
    await api.delete(`/admin/establishments/${id}`);
    loadEstablishments(); loadStats();
  }
  async function createEst(e) {
    e.preventDefault();
    setMsg('');
    try {
      await api.post('/admin/establishments', newEst);
      setNewEst({ name: '', email: '', password: '', city: '', description: '' });
      setMsg('Établissement créé.');
      loadEstablishments(); loadStats();
    } catch (err) { setMsg(err.response?.data?.error || 'Erreur'); }
  }
  async function toggleUserStatus(u) {
    await api.patch(`/admin/users/${u.id}`, { status: u.status === 'active' ? 'suspended' : 'active' });
    loadUsers();
  }
  async function deleteUser(id) {
    if (!confirm('Supprimer définitivement ce compte ?')) return;
    await api.delete(`/admin/users/${id}`);
    loadUsers(); loadStats();
  }

  return (
    <div className="max-w-6xl mx-auto px-4 py-8">
      <h1 className="text-2xl font-bold text-slate-800">Espace Administrateur</h1>
      <div className="flex gap-2 mt-5 border-b border-slate-200">
        {TABS.map((t) => (
          <button key={t} onClick={() => setTab(t)}
            className={`px-4 py-2 text-sm font-medium border-b-2 -mb-px ${tab === t ? 'border-violet-600 text-violet-700' : 'border-transparent text-slate-500'}`}>
            {t}
          </button>
        ))}
      </div>

      {tab === "Vue d'ensemble" && stats && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mt-6">
          <Stat label="Utilisateurs" value={stats.users} />
          <Stat label="Établissements" value={stats.establishments} sub={`${stats.pendingEstablishments} en attente`} />
          <Stat label="Professeurs" value={stats.teachers} />
          <Stat label="Élèves" value={stats.students} />
          <Stat label="Cours" value={stats.courses} />
          <Stat label="Sessions live" value={stats.liveSessions} />
        </div>
      )}

      {tab === 'Établissements' && (
        <div className="mt-6 space-y-6">
          <form onSubmit={createEst} className="card p-4">
            <div className="font-semibold text-slate-700 mb-3">Ajouter un établissement</div>
            {msg && <div className="text-sm text-violet-700 bg-violet-50 border border-violet-200 rounded-lg px-3 py-2 mb-3">{msg}</div>}
            <div className="grid md:grid-cols-2 gap-3">
              <input placeholder="Nom" value={newEst.name} onChange={(e) => setNewEst({ ...newEst, name: e.target.value })} className="border border-slate-300 rounded-lg px-3 py-2" required />
              <input placeholder="Email du compte" value={newEst.email} onChange={(e) => setNewEst({ ...newEst, email: e.target.value })} className="border border-slate-300 rounded-lg px-3 py-2" required />
              <input placeholder="Mot de passe" type="password" value={newEst.password} onChange={(e) => setNewEst({ ...newEst, password: e.target.value })} className="border border-slate-300 rounded-lg px-3 py-2" required />
              <input placeholder="Ville" value={newEst.city} onChange={(e) => setNewEst({ ...newEst, city: e.target.value })} className="border border-slate-300 rounded-lg px-3 py-2" />
              <input placeholder="Description" value={newEst.description} onChange={(e) => setNewEst({ ...newEst, description: e.target.value })} className="border border-slate-300 rounded-lg px-3 py-2 md:col-span-2" />
            </div>
            <button className="mt-3 px-4 py-2 rounded-lg bg-violet-600 text-white font-medium hover:bg-violet-700">Créer</button>
          </form>

          <div className="space-y-3">
            {establishments.map((e) => (
              <div key={e.id} className="card p-4 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="font-semibold text-slate-800">{e.name} <span className="text-xs text-slate-400">({e.city})</span></div>
                  <div className="text-xs mt-1">
                    <span className={`px-2 py-0.5 rounded-full font-medium ${e.status === 'approved' ? 'bg-green-100 text-green-700' : e.status === 'pending' ? 'bg-amber-100 text-amber-700' : 'bg-red-100 text-red-700'}`}>
                      {e.status === 'approved' ? 'Validé' : e.status === 'pending' ? 'En attente' : 'Suspendu'}
                    </span>
                    <span className="ml-2 text-slate-400">Live : {e.live_enabled ? 'activé' : 'désactivé'}</span>
                  </div>
                </div>
                <div className="flex gap-2 flex-wrap">
                  {e.status !== 'approved' && <button onClick={() => setEstStatus(e.id, 'approved')} className="text-xs px-3 py-1.5 rounded-lg bg-green-600 text-white hover:bg-green-700">Valider</button>}
                  {e.status !== 'suspended' && <button onClick={() => setEstStatus(e.id, 'suspended')} className="text-xs px-3 py-1.5 rounded-lg bg-amber-500 text-white hover:bg-amber-600">Suspendre</button>}
                  <button onClick={() => toggleLive(e.id, e.live_enabled)} className="text-xs px-3 py-1.5 rounded-lg bg-slate-200 text-slate-700 hover:bg-slate-300">
                    {e.live_enabled ? 'Désactiver live' : 'Activer live'}
                  </button>
                  <button onClick={() => deleteEst(e.id)} className="text-xs px-3 py-1.5 rounded-lg bg-red-600 text-white hover:bg-red-700">Supprimer</button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === 'Utilisateurs' && (
        <div className="mt-6">
          <div className="flex gap-2 mb-4">
            {['', 'admin', 'establishment', 'teacher', 'student', 'parent'].map((r) => (
              <button key={r} onClick={() => setRoleFilter(r)}
                className={`text-xs px-3 py-1.5 rounded-full border ${roleFilter === r ? 'bg-violet-600 text-white border-violet-600' : 'border-slate-300 text-slate-500'}`}>
                {r || 'Tous'}
              </button>
            ))}
          </div>
          <div className="card divide-y divide-slate-100">
            {users.map((u) => (
              <div key={u.id} className="p-3 flex items-center justify-between gap-3 flex-wrap">
                <div>
                  <div className="font-medium text-slate-800 text-sm">{u.name} <span className="text-xs text-slate-400">· {u.role}</span></div>
                  <div className="text-xs text-slate-500">{u.email}</div>
                </div>
                <div className="flex items-center gap-2">
                  <span className={`text-xs px-2 py-0.5 rounded-full ${u.status === 'active' ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'}`}>{u.status}</span>
                  {u.role !== 'admin' && (
                    <>
                      <button onClick={() => toggleUserStatus(u)} className="text-xs px-3 py-1.5 rounded-lg bg-slate-200 text-slate-700 hover:bg-slate-300">
                        {u.status === 'active' ? 'Désactiver' : 'Réactiver'}
                      </button>
                      <button onClick={() => deleteUser(u.id)} className="text-xs px-3 py-1.5 rounded-lg bg-red-600 text-white hover:bg-red-700">Supprimer</button>
                    </>
                  )}
                </div>
              </div>
            ))}
            {users.length === 0 && <p className="text-slate-400 text-sm p-4">Aucun utilisateur.</p>}
          </div>
        </div>
      )}
    </div>
  );
}

function Stat({ label, value, sub }) {
  return (
    <div className="card p-4">
      <div className="text-2xl font-extrabold text-slate-800">{value}</div>
      <div className="text-xs text-slate-500 mt-1">{label}</div>
      {sub && <div className="text-xs text-amber-600 mt-1">{sub}</div>}
    </div>
  );
}
