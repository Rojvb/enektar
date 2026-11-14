import { HashRouter, Route, Routes } from 'react-router';
import { AuthProvider } from './auth/AuthProvider';
import { DataProvider } from './data/DataProvider';
import { AppShell } from './components/AppShell';
import { HeaderActions } from './components/HeaderActions';
import SongListPage from './features/songs/SongListPage';
import SongDetailPage from './features/songs/SongDetailPage';
import SongFormPage from './features/songs/SongFormPage';
import SetlistsPage from './features/setlists/SetlistsPage';
import SetlistDetailPage from './features/setlists/SetlistDetailPage';
import PlayThroughPage from './features/setlists/PlayThroughPage';

export default function App() {
  return (
    <AuthProvider>
      <DataProvider>
        <HashRouter>
          <AppShell headerRight={<HeaderActions />}>
            <Routes>
              <Route path="/" element={<SongListPage />} />
              <Route path="/enek/uj" element={<SongFormPage />} />
              <Route path="/enek/:id" element={<SongDetailPage />} />
              <Route path="/enek/:id/szerkesztes" element={<SongFormPage />} />
              <Route path="/listak" element={<SetlistsPage />} />
              <Route path="/listak/:id" element={<SetlistDetailPage />} />
              <Route path="/listak/:id/vegig" element={<PlayThroughPage />} />
            </Routes>
          </AppShell>
        </HashRouter>
      </DataProvider>
    </AuthProvider>
  );
}
