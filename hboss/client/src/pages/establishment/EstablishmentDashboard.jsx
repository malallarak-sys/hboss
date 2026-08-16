import { useEffect, useState } from 'react';
import api from '../../lib/api';
import StudentProfileModal from '../../components/StudentProfileModal';
import TeacherProfileModal from '../../components/TeacherProfileModal';
import StudentSearchSelect from '../../components/StudentSearchSelect';
import RichTextEditor from '../../components/RichTextEditor';
import Accounting from './Accounting';

const TABS = ['Performance', 'Personnel', 'Élèves', 'Résultats', 'Comptabilité', 'Annonces', 'Profil public'];
const PERIOD_TYPE_LABELS = { trimestriel: 'Trimestriel', mensuel: 'Mensuel', global: 'Global' };

export default function EstablishmentDashboard() {
  const [tab, setTab] = useState(TABS[0]);
  const [dashboard, setDashboard] = useState(null);
  const [teachers, setTeachers] = useState([]);
  const [students, setStudents] = useState([]);
  const [openStudentId, setOpenStudentId] = useState(null);
  const [openTeacherId, setOpenTeacherId] = useState(null);
  const [results, setResults] = useState([]);
  const [announcements, setAnnouncements] = useState([]);
  const [me, setMe] = useState(null);
  const [msg, setMsg] = useState('');
  const [subjects, setSubjects] = useState([]);
  const [customSubjectMode, setCustomSubjectMode] = useState(false);

  const [teacherForm, setTeacherForm] = useState({ email: '', name: '', subject: '' });
  const [newTeacherCredentials, setNewTeacherCredentials] = useState(null);
  const [studentForm, setStudentForm] = useState({ email: '', name: '', password: '', level: '', class_name: '' });
  const [resultForm, setResultForm] = useState({ student_id: '', subject: '', grade: '', period: '', period_type: 'trimestriel' });
  const [annForm, setAnnForm] = useState({ title: '', body: '' });
  const [annFormKey, setAnnFormKey] = useState(0);

  function loadDashboard() { api.get('/establishment/dashboard').then((r) => setDashboard(r.data)); }
  function loadTeachers() { api.get('/establishment/teachers').then((r) => setTeachers(r.data)); }
  function loadStudents() { api.get('/establishment/students').then((r) => setStudents(r.data)); }
  function loadResults() { api.get('/establishment/results').then((r) => setResults(r.data)); }
  function loadAnnouncements() { api.get('/establishment/announcements').then((r) => setAnnouncements(r.data)); }
  function loadMe() { api.get('/establishment/me').then((r) => setMe(r.data)); }
  function loadSubjects() { api.get('/establishment/subjects').then((r) => setSubjects(r.data)); }

  useEffect(() => { loadDashboard(); loadTeachers(); loadStudents(); loadMe(); }, []);
  useEffect(() => {
    if (tab === 'Résultats') { loadResults(); loadSubjects(); }
    if (tab === 'Annonces') loadAnnouncements();
  }, [tab]);

  async function addTeacher(e) {
    e.preventDefault(); setMsg(''); setNewTeacherCredentials(null);
    try {
      const r = await api.post('/establishment/teachers', teacherForm);
      setTeacherForm({ email: '', name: '', subject: '' });
      loadTeachers(); loadDashboard();
      if (r.data.generatedPassword) {
        setNewTeacherCredentials({ email: r.data.email, password: r.data.generatedPassword });
      } else {
        setMsg('Professeur rattaché.');
      }
    } catch (err) { setMsg(err.response?.data?.error || 'Erreur'); }
  }
  async function removeTeacher(id) { await api.delete(`/establishment/teachers/${id}`); loadTeachers(); loadDashboard(); }

  async function addStudent(e) {
    e.preventDefault(); setMsg('');
    try {
      await api.post('/establishment/students', studentForm);
      setStudentForm({ email: '', name: '', password: '', level: '', class_name: '' });
      loadStudents(); loadDashboard();
      setMsg('Élève ajouté.');
    } catch (err) { setMsg(err.response?.data?.error || 'Erreur'); }
  }
  async function removeStudent(id) { await api.delete(`/establishment/students/${id}`); loadStudents(); loadDashboard(); }

  async function addResult(e) {
    e.preventDefault(); setMsg('');
    if (!resultForm.student_id) { setMsg('Sélectionnez un élève.'); return; }
    if (!resultForm.subject) { setMsg('Sélectionnez ou saisissez une matière.'); return; }
    try {
      await api.post('/establishment/results', resultForm);
      setResultForm({ student_id: '', subject: '', grade: '', period: '', period_type: 'trimestriel' });
      setCustomSubjectMode(false);
      loadResults(); loadDashboard(); loadSubjects();
    } catch (err) { setMsg(err.response?.data?.error || 'Erreur'); }
  }

  async function addAnnouncement(e) {
    e.preventDefault();
    await api.post('/establishment/announcements', annForm);
    setAnnForm({ title: '', body: '' });
    setAnnFormKey((k) => k + 1);
    loadAnnouncements();
  }
  async function removeAnnouncement(id) { await api.delete(`/establishment/announcements/${id}`); loadAnnouncements(); }

  async function updateProfile(e) {
    e.preventDefault();
    await api.patch('/establishment/me', me);
    setMsg('Profil mis à jour.');
  }

  async function uploadCoverImage(e) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const fd = new FormData();
    fd.append('file', file);
    try {
      const r = await api.post('/establishment/me/cover-image', fd, { headers: { 'Content-Type': 'multipart/form-data' } });
      setMe(r.data);
      setMsg('Photo de couverture mise à jour.');
    } catch (err) { setMsg(err.response?.data?.error || 'Erreur lors de l\'envoi de la photo.'); }
  }

  async function uploadGalleryImage(e) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const fd = new FormData();
    fd.append('file', file);
    try {
      const r = await api.post('/establishment/me/gallery', fd, { headers: { 'Content-Type': 'multipart/form-data' } });
      setMe(r.data);
    } catch (err) { setMsg(err.response?.data?.error || 'Erreur lors de l\'envoi de l\'image.'); }
  }

  async function removeGalleryImage(url) {
    const r = await api.delete('/establishment/me/gallery', { data: { url } });
    setMe(r.data);
  }

  function useCurrentLocation() {
    if (!navigator.geolocation) { setMsg('La géolocalisation n\'est pas disponible sur ce navigateur.'); return; }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setMe((m) => ({ ...m, latitude: pos.coords.latitude, longitude: pos.coords.longitude }));
        setMsg('Position actuelle récupérée. N\'oublie pas d\'enregistrer.');
      },
      () => setMsg('Impossible de récupérer la position actuelle.')
    );
  }

  return (
    <div className="max-w-6xl mx-auto px-4 py-8">
      <h1 className="text-2xl font-bold text-navy">Espace Établissement</h1>
      <div className="flex gap-2 mt-5 border-b border-slate-200 overflow-x-auto">
        {TABS.map((t) => (
          <button key={t} onClick={() => setTab(t)}
            className={`px-4 py-2 text-sm font-medium border-b-2 -mb-px whitespace-nowrap ${tab === t ? 'border-brand text-brand-dark' : 'border-transparent text-slate-500'}`}>
            {t}
          </button>
        ))}
      </div>
      {msg && <div className="text-sm text-brand-dark bg-brand-light border border-brand-light2 rounded-lg px-3 py-2 mt-4">{msg}</div>}

      {tab === 'Performance' && dashboard && (
        <div className="mt-6 space-y-6">
          <div className="grid grid-cols-3 gap-4">
            <Stat label="Élèves" value={dashboard.studentCount} />
            <Stat label="Professeurs" value={dashboard.teacherCount} />
            <Stat label="Cours" value={dashboard.courseCount} />
          </div>
          <div className="grid md:grid-cols-2 gap-6">
            <div className="card p-4">
              <div className="font-semibold text-slate-700 mb-3">Moyenne par matière</div>
              <div className="space-y-2">
                {dashboard.avgBySubject.map((r) => <Bar key={r.subject} label={r.subject} value={r.average} count={r.count} />)}
                {dashboard.avgBySubject.length === 0 && <p className="text-slate-400 text-sm">Aucun résultat saisi.</p>}
              </div>
            </div>
            <div className="card p-4">
              <div className="font-semibold text-slate-700 mb-3">Moyenne par classe</div>
              <div className="space-y-2">
                {dashboard.avgByClass.map((r) => <Bar key={r.class_name} label={r.class_name} value={r.average} count={r.count} />)}
                {dashboard.avgByClass.length === 0 && <p className="text-slate-400 text-sm">Aucun résultat saisi.</p>}
              </div>
            </div>
          </div>
        </div>
      )}

      {tab === 'Personnel' && (
        <div className="mt-6 space-y-6">
          {newTeacherCredentials && (
            <div className="card p-4 border-2 border-brand bg-brand-light">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="font-semibold text-brand-dark mb-1">Compte créé — identifiants à transmettre au professeur</div>
                  <div className="text-sm text-navy">Email : <span className="font-mono font-semibold">{newTeacherCredentials.email}</span></div>
                  <div className="text-sm text-navy">Mot de passe : <span className="font-mono font-semibold">{newTeacherCredentials.password}</span></div>
                  <p className="text-xs text-brand-dark mt-2">Ce mot de passe ne sera plus affiché ensuite — transmets-le au professeur dès maintenant.</p>
                </div>
                <button onClick={() => setNewTeacherCredentials(null)} className="text-slate-400 hover:text-slate-600 text-lg leading-none">&times;</button>
              </div>
            </div>
          )}
          <form onSubmit={addTeacher} className="card p-4">
            <div className="font-semibold text-slate-700 mb-3">Ajouter / rattacher un professeur</div>
            <div className="grid md:grid-cols-2 gap-3">
              <input placeholder="Email du professeur" value={teacherForm.email} onChange={(e) => setTeacherForm({ ...teacherForm, email: e.target.value })} className="border border-slate-300 rounded-lg px-3 py-2" required />
              <input placeholder="Matière enseignée" value={teacherForm.subject} onChange={(e) => setTeacherForm({ ...teacherForm, subject: e.target.value })} className="border border-slate-300 rounded-lg px-3 py-2" />
              <input placeholder="Nom (si nouveau compte)" value={teacherForm.name} onChange={(e) => setTeacherForm({ ...teacherForm, name: e.target.value })} className="border border-slate-300 rounded-lg px-3 py-2 md:col-span-2" />
            </div>
            <p className="text-xs text-slate-400 mt-2">Si le professeur n'a pas encore de compte, indique son nom : un identifiant lui sera généré automatiquement à partir de son email.</p>
            <button className="mt-3 px-4 py-2 rounded-lg bg-brand text-white font-medium hover:bg-brand-dark">Ajouter</button>
          </form>
          <div className="card divide-y divide-slate-100">
            {teachers.map((t) => (
              <div key={t.id} className="p-3 flex items-center justify-between">
                <div>
                  <button onClick={() => setOpenTeacherId(t.id)} className="font-medium text-navy text-sm hover:text-brand-dark hover:underline text-left">
                    {t.name}
                  </button>
                  <span className="text-xs text-brand"> · {t.teaching_subject}</span>
                  <div className="text-xs text-slate-500">{t.email}</div>
                </div>
                <button onClick={() => removeTeacher(t.id)} className="text-xs px-3 py-1.5 rounded-lg bg-red-50 text-red-600 hover:bg-red-100">Retirer</button>
              </div>
            ))}
            {teachers.length === 0 && <p className="text-slate-400 text-sm p-4">Aucun professeur rattaché.</p>}
          </div>

          {openTeacherId && (
            <TeacherProfileModal
              teacherId={openTeacherId}
              onClose={() => setOpenTeacherId(null)}
              onChanged={() => { loadTeachers(); loadDashboard(); }}
            />
          )}
        </div>
      )}

      {tab === 'Élèves' && (
        <div className="mt-6 space-y-6">
          <form onSubmit={addStudent} className="card p-4">
            <div className="font-semibold text-slate-700 mb-3">Inscrire un élève</div>
            <div className="grid md:grid-cols-2 gap-3">
              <input placeholder="Email de l'élève" value={studentForm.email} onChange={(e) => setStudentForm({ ...studentForm, email: e.target.value })} className="border border-slate-300 rounded-lg px-3 py-2" required />
              <input placeholder="Niveau (ex: Terminale)" value={studentForm.level} onChange={(e) => setStudentForm({ ...studentForm, level: e.target.value })} className="border border-slate-300 rounded-lg px-3 py-2" />
              <input placeholder="Classe (ex: Tle S1)" value={studentForm.class_name} onChange={(e) => setStudentForm({ ...studentForm, class_name: e.target.value })} className="border border-slate-300 rounded-lg px-3 py-2" />
              <input placeholder="Nom (si nouveau compte)" value={studentForm.name} onChange={(e) => setStudentForm({ ...studentForm, name: e.target.value })} className="border border-slate-300 rounded-lg px-3 py-2" />
              <input placeholder="Mot de passe (si nouveau compte)" type="password" value={studentForm.password} onChange={(e) => setStudentForm({ ...studentForm, password: e.target.value })} className="border border-slate-300 rounded-lg px-3 py-2" />
            </div>
            <button className="mt-3 px-4 py-2 rounded-lg bg-brand text-white font-medium hover:bg-brand-dark">Inscrire</button>
          </form>
          <div className="card divide-y divide-slate-100">
            {students.map((s) => (
              <div key={s.id} className="p-3 flex items-center justify-between">
                <div>
                  <button onClick={() => setOpenStudentId(s.id)} className="font-medium text-navy text-sm hover:text-brand-dark hover:underline text-left">
                    {s.name}
                  </button>
                  <span className="text-xs text-brand"> · {s.class_name}</span>
                  {s.registration_number && (
                    <span className="ml-2 text-[10px] px-1.5 py-0.5 rounded-full bg-slate-100 text-slate-500 align-middle">{s.registration_number}</span>
                  )}
                  <div className="text-xs text-slate-500">{s.email}</div>
                </div>
                <button onClick={() => removeStudent(s.id)} className="text-xs px-3 py-1.5 rounded-lg bg-red-50 text-red-600 hover:bg-red-100">Retirer</button>
              </div>
            ))}
            {students.length === 0 && <p className="text-slate-400 text-sm p-4">Aucun élève inscrit.</p>}
          </div>
        </div>
      )}

      {openStudentId && (
        <StudentProfileModal
          studentId={openStudentId}
          onClose={() => setOpenStudentId(null)}
          onChanged={() => { loadStudents(); loadDashboard(); }}
        />
      )}

      {tab === 'Résultats' && (
        <div className="mt-6 space-y-6">
          <form onSubmit={addResult} className="card p-4">
            <div className="font-semibold text-slate-700 mb-3">Saisir un résultat</div>
            <div className="grid md:grid-cols-5 gap-3">
              <StudentSearchSelect
                students={students}
                value={resultForm.student_id}
                onChange={(id) => setResultForm({ ...resultForm, student_id: id })}
              />
              {!customSubjectMode ? (
                <select
                  value={subjects.includes(resultForm.subject) ? resultForm.subject : ''}
                  onChange={(e) => {
                    if (e.target.value === '__other__') { setCustomSubjectMode(true); setResultForm({ ...resultForm, subject: '' }); }
                    else setResultForm({ ...resultForm, subject: e.target.value });
                  }}
                  className="border border-slate-300 rounded-lg px-3 py-2"
                >
                  <option value="">Matière…</option>
                  {subjects.map((s) => <option key={s} value={s}>{s}</option>)}
                  <option value="__other__">Autre…</option>
                </select>
              ) : (
                <div className="flex gap-1">
                  <input
                    placeholder="Nouvelle matière"
                    value={resultForm.subject}
                    onChange={(e) => setResultForm({ ...resultForm, subject: e.target.value })}
                    className="border border-slate-300 rounded-lg px-3 py-2 flex-1 min-w-0"
                    autoFocus
                  />
                  <button type="button" onClick={() => { setCustomSubjectMode(false); setResultForm({ ...resultForm, subject: '' }); }} className="text-slate-400 hover:text-slate-600 px-1" title="Choisir dans la liste">&times;</button>
                </div>
              )}
              <input placeholder="Note /20" type="number" step="0.5" value={resultForm.grade} onChange={(e) => setResultForm({ ...resultForm, grade: e.target.value })} className="border border-slate-300 rounded-lg px-3 py-2" required />
              <select value={resultForm.period_type} onChange={(e) => setResultForm({ ...resultForm, period_type: e.target.value })} className="border border-slate-300 rounded-lg px-3 py-2">
                <option value="trimestriel">Trimestriel</option>
                <option value="mensuel">Mensuel</option>
                <option value="global">Global</option>
              </select>
              <input placeholder="Période (ex: Trimestre 1)" value={resultForm.period} onChange={(e) => setResultForm({ ...resultForm, period: e.target.value })} className="border border-slate-300 rounded-lg px-3 py-2" />
            </div>
            <button className="mt-3 px-4 py-2 rounded-lg bg-brand text-white font-medium hover:bg-brand-dark">Enregistrer</button>
          </form>
          <div className="card divide-y divide-slate-100">
            {results.map((r) => (
              <div key={r.id} className="p-3 flex items-center justify-between text-sm">
                <div>{r.student_name} · {r.subject} <span className="text-slate-400">({r.period})</span> <span className="text-xs px-2 py-0.5 rounded-full bg-slate-100 text-slate-500">{PERIOD_TYPE_LABELS[r.period_type] || r.period_type}</span></div>
                <div className="font-semibold">{r.grade}/{r.max_grade}</div>
              </div>
            ))}
            {results.length === 0 && <p className="text-slate-400 text-sm p-4">Aucun résultat saisi.</p>}
          </div>
        </div>
      )}

      {tab === 'Comptabilité' && <Accounting teachers={teachers} students={students} />}

      {tab === 'Annonces' && (
        <div className="mt-6 space-y-6">
          <form onSubmit={addAnnouncement} className="card p-4">
            <div className="font-semibold text-slate-700 mb-3">Publier une annonce</div>
            <input placeholder="Titre" value={annForm.title} onChange={(e) => setAnnForm({ ...annForm, title: e.target.value })} className="border border-slate-300 rounded-lg px-3 py-2 w-full mb-3" required />
            <RichTextEditor
              key={annFormKey}
              value={annForm.body}
              onChange={(html) => setAnnForm((f) => ({ ...f, body: html }))}
              uploadUrl="/establishment/announcements/upload-image"
              placeholder="Rédigez votre annonce… mettez du texte en gras, en couleur, ajoutez une image…"
            />
            <button className="mt-3 px-4 py-2 rounded-lg bg-brand text-white font-medium hover:bg-brand-dark">Publier</button>
          </form>
          <div className="space-y-3">
            {announcements.map((a) => (
              <div key={a.id} className="card p-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="font-semibold text-navy">{a.title}</div>
                  <button onClick={() => removeAnnouncement(a.id)} className="shrink-0 text-xs px-2.5 py-1 rounded-lg bg-red-50 text-red-600 hover:bg-red-100">Suppr.</button>
                </div>
                <div className="rich-content text-sm text-slate-600 mt-2" dangerouslySetInnerHTML={{ __html: a.body }} />
              </div>
            ))}
            {announcements.length === 0 && <p className="text-slate-400 text-sm">Aucune annonce.</p>}
          </div>
        </div>
      )}

      {tab === 'Profil public' && me && (
        <div className="mt-6 max-w-2xl space-y-6">
          {/* Photo de couverture */}
          <div className="card p-4">
            <div className="font-semibold text-slate-700 mb-3">Photo de couverture</div>
            {me.cover_image ? (
              <img src={me.cover_image} alt="Couverture" className="w-full h-40 object-cover rounded-lg mb-3" />
            ) : (
              <div className="w-full h-32 rounded-lg bg-slate-100 flex items-center justify-center text-slate-400 text-sm mb-3">Aucune photo de couverture</div>
            )}
            <label className="inline-block text-xs px-3 py-1.5 rounded-lg bg-slate-100 text-slate-600 hover:bg-slate-200 cursor-pointer">
              {me.cover_image ? 'Changer la photo' : 'Ajouter une photo'}
              <input type="file" accept="image/*" onChange={uploadCoverImage} className="hidden" />
            </label>
          </div>

          {/* Galerie de photos */}
          <div className="card p-4">
            <div className="font-semibold text-slate-700 mb-3">Galerie de photos</div>
            <div className="grid grid-cols-3 sm:grid-cols-4 gap-2 mb-3">
              {(me.gallery_images || []).map((url) => (
                <div key={url} className="relative group">
                  <img src={url} alt="" className="w-full h-20 object-cover rounded-lg" />
                  <button
                    type="button"
                    onClick={() => removeGalleryImage(url)}
                    className="absolute top-1 right-1 w-5 h-5 rounded-full bg-red-600 text-white text-xs leading-none flex items-center justify-center opacity-0 group-hover:opacity-100"
                    title="Supprimer"
                  >
                    &times;
                  </button>
                </div>
              ))}
              {(!me.gallery_images || me.gallery_images.length === 0) && (
                <p className="text-slate-400 text-sm col-span-full">Aucune image dans la galerie.</p>
              )}
            </div>
            <label className="inline-block text-xs px-3 py-1.5 rounded-lg bg-slate-100 text-slate-600 hover:bg-slate-200 cursor-pointer">
              + Ajouter une image
              <input type="file" accept="image/*" onChange={uploadGalleryImage} className="hidden" />
            </label>
          </div>

          {/* Fiche vitrine */}
          <form onSubmit={updateProfile} className="card p-4 space-y-3">
            <div className="font-semibold text-slate-700">Fiche vitrine (visible sur la page d'accueil)</div>
            <input placeholder="Nom" value={me.name || ''} onChange={(e) => setMe({ ...me, name: e.target.value })} className="border border-slate-300 rounded-lg px-3 py-2 w-full" />
            <textarea placeholder="Description" value={me.description || ''} onChange={(e) => setMe({ ...me, description: e.target.value })} className="border border-slate-300 rounded-lg px-3 py-2 w-full" rows={3} />
            <div className="grid md:grid-cols-2 gap-3">
              <input placeholder="Ville" value={me.city || ''} onChange={(e) => setMe({ ...me, city: e.target.value })} className="border border-slate-300 rounded-lg px-3 py-2" />
              <input placeholder="Adresse" value={me.address || ''} onChange={(e) => setMe({ ...me, address: e.target.value })} className="border border-slate-300 rounded-lg px-3 py-2" />
              <input placeholder="Téléphone" value={me.phone || ''} onChange={(e) => setMe({ ...me, phone: e.target.value })} className="border border-slate-300 rounded-lg px-3 py-2" />
              <input placeholder="Site web" value={me.website || ''} onChange={(e) => setMe({ ...me, website: e.target.value })} className="border border-slate-300 rounded-lg px-3 py-2" />
            </div>

            {/* Localisation */}
            <div className="pt-2 border-t border-slate-100">
              <div className="flex items-center justify-between mb-2">
                <div className="font-semibold text-slate-700 text-sm">Localisation</div>
                <button type="button" onClick={useCurrentLocation} className="text-xs px-3 py-1.5 rounded-lg bg-slate-100 text-slate-600 hover:bg-slate-200">
                  📍 Utiliser ma position actuelle
                </button>
              </div>
              <div className="grid md:grid-cols-2 gap-3 mb-2">
                <input
                  placeholder="Latitude (ex: -18.8792)"
                  type="number" step="any"
                  value={me.latitude ?? ''}
                  onChange={(e) => setMe({ ...me, latitude: e.target.value === '' ? null : Number(e.target.value) })}
                  className="border border-slate-300 rounded-lg px-3 py-2 text-sm"
                />
                <input
                  placeholder="Longitude (ex: 47.5079)"
                  type="number" step="any"
                  value={me.longitude ?? ''}
                  onChange={(e) => setMe({ ...me, longitude: e.target.value === '' ? null : Number(e.target.value) })}
                  className="border border-slate-300 rounded-lg px-3 py-2 text-sm"
                />
              </div>
              <input
                placeholder="Lien Google Maps (optionnel)"
                value={me.map_url || ''}
                onChange={(e) => setMe({ ...me, map_url: e.target.value })}
                className="border border-slate-300 rounded-lg px-3 py-2 text-sm w-full mb-2"
              />
              {me.latitude && me.longitude ? (
                <div className="rounded-lg overflow-hidden border border-slate-200">
                  <iframe
                    title="Localisation sur la carte"
                    className="w-full h-48"
                    src={`https://maps.google.com/maps?q=${me.latitude},${me.longitude}&z=15&output=embed`}
                    loading="lazy"
                  />
                  <a
                    href={`https://www.google.com/maps/search/?api=1&query=${me.latitude},${me.longitude}`}
                    target="_blank" rel="noreferrer"
                    className="block text-center text-xs py-1.5 bg-slate-50 text-brand-dark hover:bg-slate-100"
                  >
                    Ouvrir dans Google Maps
                  </a>
                </div>
              ) : me.map_url ? (
                <a href={me.map_url} target="_blank" rel="noreferrer" className="text-xs text-brand-dark hover:underline">
                  🔗 Voir le lien de localisation
                </a>
              ) : (
                <p className="text-xs text-slate-400">Aucune localisation définie pour le moment.</p>
              )}
            </div>

            <div className="text-xs text-slate-400">Statut : {me.status === 'approved' ? 'Validé, visible publiquement' : me.status === 'pending' ? 'En attente de validation par l\'administrateur' : 'Suspendu'}</div>
            <button className="px-4 py-2 rounded-lg bg-brand text-white font-medium hover:bg-brand-dark">Enregistrer</button>
          </form>
        </div>
      )}
    </div>
  );
}

function Stat({ label, value }) {
  return (
    <div className="card p-4">
      <div className="text-2xl font-extrabold text-navy">{value}</div>
      <div className="text-xs text-slate-500 mt-1">{label}</div>
    </div>
  );
}

function Bar({ label, value, count }) {
  return (
    <div>
      <div className="flex justify-between text-xs text-slate-500 mb-1">
        <span>{label} <span className="text-slate-400">({count})</span></span>
        <span className="font-semibold text-slate-700">{value}/20</span>
      </div>
      <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
        <div className="h-full bg-brand-light0" style={{ width: `${Math.min(100, (value / 20) * 100)}%` }} />
      </div>
    </div>
  );
}
