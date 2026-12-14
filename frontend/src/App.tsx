import React from 'react';
import { BrowserRouter, Routes, Route } from 'react-router-dom';
import { AppProvider } from './context/AppContext';
import { Navbar } from './components/Navbar';
import { HomePage } from './pages/HomePage';
import { DashboardPage } from './pages/DashboardPage';
import { KarnatakaMapPage } from './pages/KarnatakaMapPage';
import { AnalyseLandPage } from './pages/AnalyseLandPage';
import { Subsurface3DPage } from './pages/Subsurface3DPage';
import { PredictionPage } from './pages/PredictionPage';
import { QualityPage } from './pages/QualityPage';
import { HistoricalTrendsPage } from './pages/HistoricalTrendsPage';
import { DecisionSupportPage } from './pages/DecisionSupportPage';
import { AssistantPage } from './pages/AssistantPage';
import { ReportsPage } from './pages/ReportsPage';
import { SavedLocationsPage } from './pages/SavedLocationsPage';
import { AboutPage } from './pages/AboutPage';
import { AuthPage } from './pages/AuthPage';
import { AdminPage } from './pages/AdminPage';

export function App() {
  return (
    <AppProvider>
      <BrowserRouter>
        <Navbar />
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/dashboard" element={<DashboardPage />} />
          <Route path="/karnataka-map" element={<KarnatakaMapPage />} />
          <Route path="/analyse" element={<AnalyseLandPage />} />
          <Route path="/subsurface-3d" element={<Subsurface3DPage />} />
          <Route path="/prediction" element={<PredictionPage />} />
          <Route path="/quality" element={<QualityPage />} />
          <Route path="/historical" element={<HistoricalTrendsPage />} />
          <Route path="/decision-support" element={<DecisionSupportPage />} />
          <Route path="/assistant" element={<AssistantPage />} />
          <Route path="/reports" element={<ReportsPage />} />
          <Route path="/saved-locations" element={<SavedLocationsPage />} />
          <Route path="/about" element={<AboutPage />} />
          <Route path="/auth" element={<AuthPage />} />
          <Route path="/admin" element={<AdminPage />} />
        </Routes>
      </BrowserRouter>
    </AppProvider>
  );
}

export default App;
