import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../lib/api';

export default function Establishments() {
  const [list, setList] = useState([]);
  const [q, setQ] = useState('');
  const [city, setCity] = useState('');

  function search() {
    api.get('/public/establishments', { params: { q, city } }).then((r) => setList(r.data));
  }

  useEffect(() => { search(); }, []);

  return (
    <div className="max-w-6xl mx-auto px-4 py-10">
      <h1 className="text-3xl font-bold text-navy">Annuaire des établissements</h1>
      <div className="mt-5 flex flex-wrap gap-3">
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Rechercher un établissement…"
          className="border border-slate-300 rounded-lg px-3 py-2 flex-1 min-w-[220px]" />
        <input value={city} onChange={(e) => setCity(e.target.value)} placeholder="Ville"
          className="border border-slate-300 rounded-lg px-3 py-2 w-48" />
        <button onClick={search} className="px-4 py-2 rounded-lg bg-brand text-white font-medium hover:bg-brand-dark">
          Rechercher
        </button>
      </div>
      <div className="mt-8 grid md:grid-cols-3 gap-5">
        {list.map((e) => (
          <Link to={`/etablissements/${e.id}`} key={e.id} className="card overflow-hidden hover:shadow-lg transition-shadow">
            {e.cover_image ? (
              <img src={e.cover_image} alt={e.name} className="w-full h-32 object-cover" />
            ) : (
              <div className="w-full h-32 bg-slate-100" />
            )}
            <div className="p-5">
              <div className="text-xs font-semibold text-brand uppercase tracking-wide">{e.city}</div>
              <h3 className="font-bold text-lg mt-1 text-navy">{e.name}</h3>
              <p className="text-sm text-slate-500 mt-2 line-clamp-3">{e.description}</p>
            </div>
          </Link>
        ))}
        {list.length === 0 && <p className="text-slate-400">Aucun résultat.</p>}
      </div>
    </div>
  );
}
