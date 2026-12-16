import { BrowserRouter, Routes, Route } from 'react-router-dom';
import { Dashboard } from './pages/Dashboard';
import { Login } from './pages/Login';
import { Register } from './pages/Register';
import { UserManagement } from './pages/UserManagement';
import { CompanyProfile } from './pages/CompanyProfile';
import { Clients } from './pages/Clients';
import { ProjectBriefs } from './pages/ProjectBriefs';
import { Projects } from './pages/Projects';
import { ProjectDetails } from './pages/ProjectDetails';
import { Messages } from './pages/Messages';
import { Files } from './pages/Files';
import { Finance } from './pages/Finance';
import { Team } from './pages/Team';
import { Analytics } from './pages/Analytics';
import { AuditLogs } from './pages/AuditLogs';
import { Settings } from './pages/Settings';
import { AcquisitionDashboard } from './pages/AcquisitionDashboard';
import { Leads } from './pages/Leads';
import { LeadDetails } from './pages/LeadDetails';
import { ClientThread } from './pages/ClientThread';
import { ProtectedRoute } from './components/layout/ProtectedRoute';

function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />
        
        <Route element={<ProtectedRoute />}>
          <Route path="/" element={<Dashboard />} />
          <Route path="/company-profile" element={<CompanyProfile />} />
          <Route path="/project-briefs" element={<ProjectBriefs />} />
          <Route path="/projects" element={<Projects />} />
          <Route path="/projects/:id" element={<ProjectDetails />} />
          <Route path="/messages" element={<Messages />} />
          <Route path="/files" element={<Files />} />
          <Route path="/finance" element={<Finance />} />
          <Route path="/team" element={<Team />} />
          <Route path="/analytics" element={<Analytics />} />
          <Route path="/audit-logs" element={<AuditLogs />} />
          <Route path="/settings" element={<Settings />} />
          <Route path="/clients/:id/thread" element={<ClientThread />} />
        </Route>
        
        <Route element={<ProtectedRoute adminOnly={true} />}>
          <Route path="/clients" element={<Clients />} />
          <Route path="/acquisition" element={<AcquisitionDashboard />} />
          <Route path="/acquisition/discovery" element={<AcquisitionDashboard />} />
          <Route path="/acquisition/leads" element={<Leads />} />
          <Route path="/acquisition/leads/:id" element={<LeadDetails />} />
        </Route>
        
        <Route element={<ProtectedRoute adminOnly={true} />}>
          <Route path="/users" element={<UserManagement />} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}

export default App;
