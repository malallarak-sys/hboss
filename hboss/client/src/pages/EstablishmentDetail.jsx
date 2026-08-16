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
      {est.cover_image && (
        <img src={est.cover_image} alt={est.name} className="w-full h-56 md:h-72 object-cover rounded-2xl mb-6" />
      )}
      <div className="text-xs font-semibold text-brand uppercase tracking-wide">{est.city}</div>
      <h1 className="text-3xl font-bold text-navy mt-1">{est.name}</h1>
      <p className="text-slate-600 mt-4">{est.description}</p>
      <div className="mt-4 text-sm text-slate-500 space-y-1">
        {est.address && <div>📍 {est.address}</div>}
        {est.phone && <div>📞 {est.phone}</div>}
        {est.website && <div>🔗 {est.website}</div>}
      </div>

      {est.gallery_images?.length > 0 && (
        <>
          <h2 className="text-xl font-bold text-navy mt-10 mb-3">Galerie</h2>
          <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
            {est.gallery_images.map((url) => (
              <img key={url} src={url} alt="" className="w-full h-32 object-cover rounded-lg" />
            ))}
          </div>
        </>
      )}

      {(est.latitude && est.longitude) || est.map_url ? (
        <>
          <h2 className="text-xl font-bold text-navy mt-10 mb-3">Localisation</h2>
          {est.latitude && est.longitude ? (
            <div className="rounded-xl overflow-hidden border border-slate-200">
              <iframe
                title="Localisation"
                className="w-full h-64"
                src={`https://maps.google.com/maps?q=${est.latitude},${est.longitude}&z=15&output=embed`}
                loading="lazy"
              />
              <a
                href={`https://www.google.com/maps/search/?api=1&query=${est.latitude},${est.longitude}`}
                target="_blank" rel="noreferrer"
                className="block text-center text-sm py-2 bg-slate-50 text-brand-dark hover:bg-slate-100"
              >
                Ouvrir dans Google Maps
              </a>
            </div>
          ) : (
            <a href={est.map_url} target="_blank" rel="noreferrer" className="text-sm text-brand-dark hover:underline">
              🔗 Voir la localisation
            </a>
          )}
        </>
      ) : null}

      <h2 className="text-xl font-bold text-navy mt-10 mb-3">Professeurs</h2>
      <div className="grid md:grid-cols-2 gap-3">
        {est.teachers?.map((t) => (
          <div key={t.id} className="card p-4">
            <div className="font-semibold text-navy">{t.name}</div>
            <div className="text-sm text-brand">{t.subject}</div>
          </div>
        ))}
        {(!est.teachers || est.teachers.length === 0) && <p className="text-slate-400 text-sm">Aucun professeur listé.</p>}
      </div>

      <h2 className="text-xl font-bold text-navy mt-10 mb-3">Avis</h2>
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
