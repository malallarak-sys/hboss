import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import api from '../lib/api';

export default function EstablishmentDetail() {
  const { id } = useParams();
  const [est, setEst] = useState(null);

  useEffect(() => { api.get(`/public/establishments/${id}`).then((r) => setEst(r.data)); }, [id]);

  if (!est) return <div className="p-10 text-center text-slate-500">Chargement…</div>;

  return (
    <div className="max-w-4xl mx-auto px-4 py-10">
      <div className="text-xs font-semibold text-violet-600 uppercase tracking-wide">{est.city}</div>
      <h1 className="text-3xl font-bold text-slate-800 mt-1">{est.name}</h1>
      <p className="text-slate-600 mt-4">{est.description}</p>
      <div className="mt-4 text-sm text-slate-500 space-y-1">
        {est.address && <div>📍 {est.address}</div>}
        {est.phone && <div>📞 {est.phone}</div>}
        {est.website && <div>🔗 {est.website}</div>}
      </div>

      <h2 className="text-xl font-bold text-slate-800 mt-10 mb-3">Professeurs</h2>
      <div className="grid md:grid-cols-2 gap-3">
        {est.teachers?.map((t) => (
          <div key={t.id} className="card p-4">
            <div className="font-semibold text-slate-800">{t.name}</div>
            <div className="text-sm text-violet-600">{t.subject}</div>
          </div>
        ))}
        {(!est.teachers || est.teachers.length === 0) && <p className="text-slate-400 text-sm">Aucun professeur listé.</p>}
      </div>

      <h2 className="text-xl font-bold text-slate-800 mt-10 mb-3">Avis</h2>
      <div className="space-y-3">
        {est.reviews?.map((r) => (
          <div key={r.id} className="card p-4">
            <div className="text-amber-500 text-sm">{'★'.repeat(r.rating)}{'☆'.repeat(5 - r.rating)}</div>
            <p className="text-sm text-slate-600 mt-1">{r.comment}</p>
            <div className="text-xs text-slate-400 mt-1">— {r.author_name}</div>
          </div>
        ))}
        {(!est.reviews || est.reviews.length === 0) && <p className="text-slate-400 text-sm">Aucun avis pour le moment.</p>}
      </div>
    </div>
  );
}
