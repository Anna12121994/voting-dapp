import { Navigate, Route, Routes } from 'react-router-dom';
import Layout from './components/Layout';
import Home from './pages/Home';
import Elections from './pages/Elections';
import CreateElection from './pages/CreateElection';
import ElectionPage from './pages/ElectionPage';
import Results from './pages/Results';
import Profile from './pages/Profile';
import AuthPage from './pages/AuthPage';

export default function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route path="/" element={<Home />} />
        <Route path="/elections" element={<Elections />} />
        <Route path="/elections/:id" element={<ElectionPage />} />
        <Route path="/elections/:id/results" element={<Results />} />
        <Route path="/create" element={<CreateElection />} />
        <Route path="/profile" element={<Profile />} />
        <Route path="/auth" element={<AuthPage />} />
        <Route path="/register" element={<Navigate to="/auth?mode=register" replace />} />
      </Route>
    </Routes>
  );
}
