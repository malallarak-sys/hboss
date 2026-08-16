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
      <section className="bg-navy text-white overflow-hidden relative">
        <div className="max-w-6xl mx-auto px-4 py-16 md:py-24 grid md:grid-cols-2 gap-10 items-center relative z-10">
          <div>
            <span className="inline-block text-xs font-bold tracking-widest uppercase bg-brand/20 text-brand px-3 py-1 rounded-full mb-5">
              La plateforme éducative tout-en-un
            </span>
            <h1 className="text-4xl md:text-5xl font-extrabold leading-tight">
              La meilleure façon de connecter <span className="text-brand">l'éducation</span>
            </h1>
            <p className="mt-5 text-lg text-slate-300 max-w-md">
              Élèves, parents, professeurs et établissements réunis sur un seul espace : suivi scolaire,
              cours particuliers en direct, et une vitrine pour se faire connaître.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-3">
              <Link to="/professeurs" className="px-6 py-3 rounded-full bg-brand text-white font-semibold hover:bg-brand-dark transition-colors">
                Trouver un professeur
              </Link>
              <Link to="/etablissements" className="px-6 py-3 rounded-full bg-white/10 border border-white/25 font-semibold hover:bg-white/20 transition-colors">
                Découvrir un établissement
              </Link>
            </div>
            <div className="mt-10 flex items-center gap-6 text-sm text-slate-400">
              <div><span className="text-white font-bold text-lg">4</span> espaces dédiés</div>
              <div className="h-4 w-px bg-white/20" />
              <div><span className="text-white font-bold text-lg">100%</span> en direct</div>
              <div className="h-4 w-px bg-white/20" />
              <div><span className="text-white font-bold text-lg">1</span> plateforme</div>
            </div>
          </div>
          <HeroIllustration />
        </div>
        <div className="absolute -bottom-1 left-0 right-0 h-16 bg-gradient-to-t from-black/10 to-transparent pointer-events-none" />
      </section>

      <section className="max-w-6xl mx-auto px-4 py-16">
        <div className="text-center mb-10">
          <span className="text-xs font-bold tracking-widest uppercase text-brand">Pourquoi H-BOSS</span>
          <h2 className="text-2xl md:text-3xl font-extrabold text-navy mt-2">Tout ce qu'il faut pour apprendre et enseigner</h2>
        </div>
        <div className="grid md:grid-cols-4 gap-5">
          <Feature title="Suivi scolaire centralisé" desc="Cours, supports et résultats accessibles aux élèves, parents et établissements." icon="📚" color="brand" />
          <Feature title="Cours en direct" desc="Visio, partage d'écran et chat pour des cours particuliers interactifs." icon="🎥" color="navy" />
          <Feature title="Vitrine publique" desc="Établissements et professeurs indépendants se font connaître." icon="🏫" color="sun" />
          <Feature title="Accès par rôle" desc="Admin, établissement, professeur, élève/parent : chacun son espace." icon="🔐" color="brand" />
        </div>
      </section>

      <section className="max-w-6xl mx-auto px-4 py-10">
        <div className="flex items-center justify-between mb-5">
          <h2 className="text-2xl font-bold text-navy">Établissements à la une</h2>
          <Link to="/etablissements" className="text-brand-dark font-semibold text-sm hover:underline">Voir tout →</Link>
        </div>
        <div className="grid md:grid-cols-3 gap-5">
          {establishments.map((e) => (
            <Link to={`/etablissements/${e.id}`} key={e.id} className="card p-5 hover:shadow-lg hover:-translate-y-0.5 transition-all">
              <div className="text-xs font-semibold text-brand uppercase tracking-wide">{e.city}</div>
              <h3 className="font-bold text-lg mt-1 text-navy">{e.name}</h3>
              <p className="text-sm text-slate-500 mt-2 line-clamp-3">{e.description}</p>
            </Link>
          ))}
          {establishments.length === 0 && <p className="text-slate-400">Aucun établissement pour le moment.</p>}
        </div>
      </section>

      <section className="max-w-6xl mx-auto px-4 py-10 pb-16">
        <div className="flex items-center justify-between mb-5">
          <h2 className="text-2xl font-bold text-navy">Professeurs indépendants</h2>
          <Link to="/professeurs" className="text-brand-dark font-semibold text-sm hover:underline">Voir tout →</Link>
        </div>
        <div className="grid md:grid-cols-3 gap-5">
          {teachers.map((t) => (
            <Link to={`/professeurs/${t.id}`} key={t.id} className="card p-5 hover:shadow-lg hover:-translate-y-0.5 transition-all">
              <div className="flex items-center justify-between">
                <h3 className="font-bold text-lg text-navy">{t.name}</h3>
                <span className="text-amber-500 text-sm font-semibold">★ {t.avg_rating?.toFixed?.(1) ?? '—'}</span>
              </div>
              <div className="text-xs text-brand font-medium mt-1">{t.subjects}</div>
              <p className="text-sm text-slate-500 mt-2 line-clamp-3">{t.bio}</p>
              {t.hourly_rate && <div className="mt-3 text-sm font-semibold text-slate-700">{t.hourly_rate} Ar / heure</div>}
            </Link>
          ))}
          {teachers.length === 0 && <p className="text-slate-400">Aucun professeur pour le moment.</p>}
        </div>
      </section>

      <section className="bg-brand-light py-14">
        <div className="max-w-4xl mx-auto px-4 text-center">
          <h2 className="text-2xl md:text-3xl font-extrabold text-navy">Un établissement ou professeur indépendant ?</h2>
          <p className="text-slate-600 mt-3 max-w-xl mx-auto">
            Rejoignez H-BOSS pour gérer vos cours, vos élèves, vos résultats — et gagner en visibilité.
          </p>
          <Link to="/inscription" className="inline-block mt-6 px-6 py-3 rounded-full bg-navy text-white font-semibold hover:bg-navy-light transition-colors">
            Créer un compte
          </Link>
        </div>
      </section>
    </div>
  );
}

function Feature({ title, desc, icon, color }) {
  const bg = color === 'navy' ? 'bg-navy text-white' : color === 'sun' ? 'bg-sun text-navy' : 'bg-brand text-white';
  return (
    <div className="card p-5">
      <div className={`w-11 h-11 rounded-xl flex items-center justify-center text-xl ${bg}`}>{icon}</div>
      <h3 className="font-bold mt-4 text-navy">{title}</h3>
      <p className="text-sm text-slate-500 mt-1">{desc}</p>
    </div>
  );
}

function HeroIllustration() {
  return (
    <div className="relative mx-auto max-w-sm md:max-w-none">
      <svg viewBox="0 0 420 360" className="w-full h-auto drop-shadow-2xl" role="img" aria-label="Illustration d'un élève apprenant en ligne">
        <ellipse cx="210" cy="330" rx="160" ry="18" fill="#000" opacity="0.15" />

        {/* Backdrop blob */}
        <path d="M60 90 Q40 30 120 20 Q220 -10 320 40 Q400 80 380 170 Q400 260 300 290 Q200 330 110 280 Q20 240 40 160 Q10 120 60 90 Z" fill="#24365c" />

        {/* Laptop */}
        <rect x="110" y="120" width="200" height="130" rx="10" fill="#ffffff" />
        <rect x="122" y="132" width="176" height="90" rx="4" fill="#fdedf2" />
        <rect x="140" y="150" width="80" height="8" rx="4" fill="#ec4176" />
        <rect x="140" y="166" width="120" height="6" rx="3" fill="#c9cee0" />
        <rect x="140" y="180" width="100" height="6" rx="3" fill="#c9cee0" />
        <circle cx="252" cy="192" r="18" fill="#ffc93c" />
        <path d="M246 192 l6 6 l12 -14" stroke="#16213e" strokeWidth="3" fill="none" strokeLinecap="round" strokeLinejoin="round" />
        <rect x="95" y="248" width="230" height="14" rx="7" fill="#e7e6f2" />

        {/* Floating book stack */}
        <g transform="translate(20,190)">
          <rect x="0" y="30" width="90" height="16" rx="3" fill="#16213e" />
          <rect x="6" y="14" width="78" height="16" rx="3" fill="#ec4176" />
          <rect x="0" y="-2" width="90" height="16" rx="3" fill="#ffc93c" />
        </g>

        {/* Graduation cap badge */}
        <g transform="translate(300,60)">
          <circle cx="30" cy="30" r="30" fill="#ec4176" />
          <path d="M10 26 L30 16 L50 26 L30 36 Z" fill="#fff" />
          <path d="M18 30 v10 q12 8 24 0 v-10" fill="none" stroke="#fff" strokeWidth="3" strokeLinecap="round" />
        </g>

        {/* Chat bubble */}
        <g transform="translate(320,210)">
          <rect x="0" y="0" width="70" height="46" rx="14" fill="#fff" />
          <path d="M14 46 l0 16 l16 -16 Z" fill="#fff" />
          <circle cx="18" cy="23" r="5" fill="#16213e" />
          <circle cx="35" cy="23" r="5" fill="#ec4176" />
          <circle cx="52" cy="23" r="5" fill="#ffc93c" />
        </g>

        {/* Star rating badge */}
        <g transform="translate(50,60)">
          <rect x="0" y="0" width="86" height="34" rx="17" fill="#fff" />
          <text x="16" y="23" fontSize="16" fill="#ffc93c">★★★★★</text>
        </g>
      </svg>
    </div>
  );
}
