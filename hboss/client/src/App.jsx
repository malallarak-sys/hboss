import { Routes, Route } from 'react-router-dom';
import NavBar from './components/NavBar.jsx';
import ProtectedRoute from './components/ProtectedRoute.jsx';

import Home from './pages/Home.jsx';
import Establishments from './pages/Establishments.jsx';
import EstablishmentDetail from './pages/EstablishmentDetail.jsx';
import Teachers from './pages/Teachers.jsx';
import TeacherDetail from './pages/TeacherDetail.jsx';
import Login from './pages/Login.jsx';
import Register from './pages/Register.jsx';
import Live from './pages/Live.jsx';

import AdminDashboard from './pages/admin/AdminDashboard.jsx';
import EstablishmentDashboard from './pages/establishment/EstablishmentDashboard.jsx';
import TeacherDashboard from './pages/teacher/TeacherDashboard.jsx';
import StudentDashboard from './pages/student/StudentDashboard.jsx';

export default function App() {
  return (
    <div className="min-h-screen flex flex-col">
      <NavBar />
      <main className="flex-1">
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/etablissements" element={<Establishments />} />
          <Route path="/etablissements/:id" element={<EstablishmentDetail />} />
          <Route path="/professeurs" element={<Teachers />} />
          <Route path="/professeurs/:id" element={<TeacherDetail />} />
          <Route path="/connexion" element={<Login />} />
          <Route path="/inscription" element={<Register />} />

          <Route path="/admin" element={<ProtectedRoute roles={['admin']}><AdminDashboard /></ProtectedRoute>} />
          <Route path="/etablissement" element={<ProtectedRoute roles={['establishment']}><EstablishmentDashboard /></ProtectedRoute>} />
          <Route path="/professeur" element={<ProtectedRoute roles={['teacher']}><TeacherDashboard /></ProtectedRoute>} />
          <Route path="/eleve" element={<ProtectedRoute roles={['student', 'parent']}><StudentDashboard /></ProtectedRoute>} />
          <Route path="/live/:code" element={<ProtectedRoute><Live /></ProtectedRoute>} />

          <Route path="*" element={<NotFound />} />
        </Routes>
      </main>
      <footer className="border-t border-slate-200 py-6 text-center text-xs text-slate-400">
        H-BOSS — Plateforme de mise en relation élèves, parents, professeurs et établissements.
      </footer>
    </div>
  );
}

function NotFound() {
  return <div className="p-16 text-center text-slate-500">Page introuvable.</div>;
}
