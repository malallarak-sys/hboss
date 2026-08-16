import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../lib/api';

export default function Teachers() {
  const [list, setList] = useState([]);
  const [q, setQ] = useState('');
  const [subject, setSubject] = useState('');

  function search() {
    api.get('/public/teachers', { params: { q, subject } }).then((r) => setList(r.data));
  }

  useEffect(() => { search(); }, []);

  return (
    <div className="max-w-6xl mx-auto px-4 py-10">
      <h1 className="text-3xl font-bold text-slate-800">Professeurs indépendants</h1>
      <div className="mt-5 flex flex-wrap gap-3">
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Rechercher un professeur…"
          className="border border-slate-300 rounded-lg px-3 py-2 flex-1 min-w-[220px]" />
        <input value={subject} onChange={(e) => setSubject(e.target.value)} placeholder="Matière"
          className="border border-slate-300 rounded-lg px-3 py-2 w-48" />
        <button onClick={search} className="px-4 py-2 rounded-lg bg-violet-600 text-white font-medium hover:bg-violet-700">
          Rechercher
        </button>
      </div>
      <div className="mt-8 grid md:grid-cols-3 gap-5">
        {list.map((t) => (
          <Link to={`/professeurs/${t.id}`} key={t.id} className="card p-5 hover:shadow-lg transition-shadow">
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-lg text-slate-800">{t.name}</h3>
              <span className="text-amber-500 text-sm font-semibold">★ {t.avg_rating?.toFixed?.(1) ?? '—'}</span>
            </div>
            <div className="text-xs text-violet-600 font-medium mt-1">{t.subjects}</div>
            <p className="text-sm text-slate-500 mt-2 line-clamp-3">{t.bio}</p>
            {t.hourly_rate && <div className="mt-3 text-sm font-semibold text-slate-700">{t.hourly_rate} Ar / heure</div>}
          </Link>
        ))}
        {list.length === 0 && <p className="text-slate-400">Aucun résultat.</p>}
      </div>
    </div>
  );
}
