import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../lib/api';

export default function Home() {
  const [establishments, setEstablishments] = useState([]);
  const [teachers, setTeachers] = useState([]);

  useEffect(() => {
    api.get('/public/establishments').then((r) => setEstablishments(r.data.slice(0, 3)));
    api.get('/public/teachers').then((r) => setTeachers(r.data.slice(0, 3)));
  }, []);

  return (
    <div>
      <section className="bg-gradient-to-br from-violet-700 via-violet-600 to-fuchsia-600 text-white">
        <div className="max-w-6xl mx-auto px-4 py-20 text-center">
          <h1 className="text-4xl md:text-5xl font-extrabold leading-tight">
            H-BOSS relie élèves, parents, professeurs et établissements
          </h1>
          <p className="mt-4 text-lg text-violet-100 max-w-2xl mx-auto">
            Suivi scolaire, cours particuliers en direct avec vidéo et partage d'écran, et une vitrine pour
            les établissements et professeurs indépendants qui veulent se faire connaître.
          </p>
          <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
            <Link to="/professeurs" className="px-5 py-3 rounded-xl bg-white text-violet-700 font-semibold hover:bg-violet-50">
              Trouver un professeur
            </Link>
            <Link to="/etablissements" className="px-5 py-3 rounded-xl bg-violet-800/50 border border-white/30 font-semibold hover:bg-violet-800/70">
              Découvrir un établissement
            </Link>
            <Link to="/inscription" className="px-5 py-3 rounded-xl border border-white/60 font-semibold hover:bg-white/10">
              Créer un compte
            </Link>
          </div>
        </div>
      </section>

      <section className="max-w-6xl mx-auto px-4 py-14">
        <div className="grid md:grid-cols-4 gap-5">
          <Feature title="Suivi scolaire centralisé" desc="Cours, supports et résultats accessibles aux élèves, parents et établissements." icon="📚" />
          <Feature title="Cours en direct" desc="Visio, partage d'écran et chat pour des cours particuliers interactifs." icon="🎥" />
          <Feature title="Vitrine publique" desc="Établissements et professeurs indépendants se font connaître." icon="🏫" />
          <Feature title="Accès par rôle" desc="Admin, établissement, professeur, élève/parent : chacun son espace." icon="🔐" />
        </div>
      </section>

      <section className="max-w-6xl mx-auto px-4 py-10">
        <div className="flex items-center justify-between mb-5">
          <h2 className="text-2xl font-bold text-slate-800">Établissements à la une</h2>
          <Link to="/etablissements" className="text-violet-700 font-medium text-sm hover:underline">Voir tout →</Link>
        </div>
        <div className="grid md:grid-cols-3 gap-5">
          {establishments.map((e) => (
            <Link to={`/etablissements/${e.id}`} key={e.id} className="card p-5 hover:shadow-lg transition-shadow">
              <div className="text-xs font-semibold text-violet-600 uppercase tracking-wide">{e.city}</div>
              <h3 className="font-bold text-lg mt-1 text-slate-800">{e.name}</h3>
              <p className="text-sm text-slate-500 mt-2 line-clamp-3">{e.description}</p>
            </Link>
          ))}
          {establishments.length === 0 && <p className="text-slate-400">Aucun établissement pour le moment.</p>}
        </div>
      </section>

      <section className="max-w-6xl mx-auto px-4 py-10 pb-16">
        <div className="flex items-center justify-between mb-5">
          <h2 className="text-2xl font-bold text-slate-800">Professeurs indépendants</h2>
          <Link to="/professeurs" className="text-violet-700 font-medium text-sm hover:underline">Voir tout →</Link>
        </div>
        <div className="grid md:grid-cols-3 gap-5">
          {teachers.map((t) => (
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
          {teachers.length === 0 && <p className="text-slate-400">Aucun professeur pour le moment.</p>}
        </div>
      </section>
    </div>
  );
}

function Feature({ title, desc, icon }) {
  return (
    <div className="card p-5">
      <div className="text-2xl">{icon}</div>
      <h3 className="font-semibold mt-3 text-slate-800">{title}</h3>
      <p className="text-sm text-slate-500 mt-1">{desc}</p>
    </div>
  );
}
