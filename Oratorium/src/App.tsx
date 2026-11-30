import { Navigate, Route, Routes } from 'react-router-dom'
import { AppHeader } from './components/AppHeader'
import { DevotionalPage } from './pages/DevotionalPage'
import { MonthPage } from './pages/MonthPage'
import { VotivePage } from './pages/VotivePage'
import { SaintsPage } from './pages/SaintsPage'
import { OfficePage } from './pages/OfficePage'

export default function App() {
  return (
    <div className="min-h-screen bg-neutral-50 dark:bg-neutral-950">
      <AppHeader />
      <Routes>
        <Route path="/" element={<Navigate to="/hoje" replace />} />
        <Route path="/hoje" element={<DevotionalPage />} />
        <Route path="/dia/:date" element={<DevotionalPage />} />
        <Route path="/mes" element={<MonthPage />} />
        <Route path="/mes/:yearMonth" element={<MonthPage />} />
        <Route path="/santos" element={<SaintsPage />} />
        <Route path="/oficio" element={<OfficePage />} />
        <Route path="/oficio/:date" element={<OfficePage />} />
        <Route path="/oficio/:date/:hour" element={<OfficePage />} />
        <Route path="/missal/votivas" element={<VotivePage />} />
        <Route path="/missal/votivas/:id" element={<VotivePage />} />
        <Route path="*" element={<Navigate to="/hoje" replace />} />
      </Routes>
    </div>
  )
}
