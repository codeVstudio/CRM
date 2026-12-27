import { Suspense, lazy } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { ProtectedRoute } from '@/components/layout';
import { LoadingScreen } from '@/components/feedback';
import { LoginPage, RegisterPage, ForgotPasswordPage } from '@/features/auth';
import { PublicLeadFormPage } from '@/features/leads';
import { PublicBriefPage } from '@/features/briefs';
import { PublicProposalPage } from '@/features/proposals';

const PulseHomePage = lazy(() => import('@/features/home').then((m) => ({ default: m.PulseHomePage })));
const LeadsPage = lazy(() => import('@/features/leads').then((m) => ({ default: m.LeadsPage })));
const CompaniesPage = lazy(() => import('@/features/companies').then((m) => ({ default: m.CompaniesPage })));
const ContactsPage = lazy(() => import('@/features/contacts').then((m) => ({ default: m.ContactsPage })));
const PipelinePage = lazy(() => import('@/features/deals').then((m) => ({ default: m.PipelinePage })));
const ActivitiesPage = lazy(() => import('@/features/activities').then((m) => ({ default: m.ActivitiesPage })));
const TasksPage = lazy(() => import('@/features/tasks').then((m) => ({ default: m.TasksPage })));
const ClientThreadPage = lazy(() => import('@/features/client-thread').then((m) => ({ default: m.ClientThreadPage })));
const BriefsPage = lazy(() => import('@/features/briefs').then((m) => ({ default: m.BriefsPage })));
const ProposalsPage = lazy(() => import('@/features/proposals').then((m) => ({ default: m.ProposalsPage })));
const ProjectsV2Page = lazy(() => import('@/features/projects').then((m) => ({ default: m.ProjectsV2Page })));
const FinanceV2Page = lazy(() => import('@/features/finance').then((m) => ({ default: m.FinanceV2Page })));
const ContractsPage = lazy(() => import('@/features/contracts').then((m) => ({ default: m.ContractsPage })));
const ClientPortalPage = lazy(() => import('@/features/client-portal').then((m) => ({ default: m.ClientPortalPage })));
const RetentionPage = lazy(() => import('@/features/retention').then((m) => ({ default: m.RetentionPage })));
const CalendarPage = lazy(() => import('@/features/calendar').then((m) => ({ default: m.CalendarPage })));
const AutomationsPage = lazy(() => import('@/features/automations').then((m) => ({ default: m.AutomationsPage })));
const EmailsPage = lazy(() => import('@/features/emails').then((m) => ({ default: m.EmailsPage })));
const NotificationsPage = lazy(() => import('@/features/notifications').then((m) => ({ default: m.NotificationsPage })));
const AnalyticsV2Page = lazy(() => import('@/features/analytics').then((m) => ({ default: m.AnalyticsV2Page })));
const TeamCapacityPage = lazy(() => import('@/features/team').then((m) => ({ default: m.TeamCapacityPage })));
const AdminSecurityPage = lazy(() => import('@/features/admin').then((m) => ({ default: m.AdminSecurityPage })));
const MyProfilePage = lazy(() => import('@/features/profile').then((m) => ({ default: m.MyProfilePage })));
const HrDashboardPage = lazy(() => import('@/features/hr').then((m) => ({ default: m.HrDashboardPage })));
const HrSectionPage = lazy(() => import('@/features/hr').then((m) => ({ default: m.HrSectionPage })));
const SettingsV2Page = lazy(() => import('@/features/settings').then((m) => ({ default: m.SettingsV2Page })));
const AiAssistPage = lazy(() => import('@/features/ai-assist').then((m) => ({ default: m.AiAssistPage })));
const DailyStandupPage = lazy(() => import('@/features/daily-logs').then((m) => ({ default: m.DailyStandupPage })));

// Existing detail/collaboration pages preserved cleanly
const ProjectDetails = lazy(() => import('./pages/ProjectDetails').then((m) => ({ default: m.ProjectDetails })));
const Messages = lazy(() => import('./pages/Messages').then((m) => ({ default: m.Messages })));
const Files = lazy(() => import('./pages/Files').then((m) => ({ default: m.Files })));
const CompanyProfile = lazy(() => import('./pages/CompanyProfile').then((m) => ({ default: m.CompanyProfile })));
const LeadDetails = lazy(() => import('./pages/LeadDetails').then((m) => ({ default: m.LeadDetails })));
const NotFound = lazy(() => import('./pages/NotFound').then((m) => ({ default: m.NotFound })));

function App() {
  return (
    <BrowserRouter>
      <Suspense fallback={<LoadingScreen />}>
        <Routes>
          {/* Public Auth & Shareable Intake Forms */}
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
          <Route path="/forgot-password" element={<ForgotPasswordPage />} />
          <Route path="/reset-password" element={<ForgotPasswordPage />} />
          <Route path="/public/lead-form" element={<PublicLeadFormPage />} />
          <Route path="/public/brief/:token" element={<PublicBriefPage />} />
          <Route path="/public/proposal/:token" element={<PublicProposalPage />} />

          {/* Authenticated Workspace (shared across roles) */}
          <Route element={<ProtectedRoute />}>
            <Route path="/" element={<PulseHomePage />} />
            <Route path="/daily-standup" element={<DailyStandupPage />} />
            <Route path="/profile" element={<MyProfilePage />} />
            <Route path="/tasks" element={<TasksPage />} />
            <Route path="/activities" element={<ActivitiesPage />} />
            <Route path="/messages" element={<Messages />} />
            <Route path="/files" element={<Files />} />
            <Route path="/calendar" element={<CalendarPage />} />
            <Route path="/notifications" element={<NotificationsPage />} />
            <Route path="/dashboard" element={<Navigate to="/" replace />} />
          </Route>

          {/* Projects (Super Admin + User) */}
          <Route element={<ProtectedRoute moduleId="projects" />}>
            <Route path="/projects" element={<ProjectsV2Page />} />
            <Route path="/projects/:id" element={<ProjectDetails />} />
          </Route>

          {/* Super Admin-only CRM, Delivery, Finance & Automation Modules */}
          <Route element={<ProtectedRoute moduleId="finance" />}>
            <Route path="/finance" element={<FinanceV2Page />} />
          </Route>
          <Route element={<ProtectedRoute moduleId="companies" />}>
            <Route path="/clients" element={<CompaniesPage />} />
            <Route path="/clients/:id/thread" element={<ClientThreadPage />} />
            <Route path="/company-profile" element={<CompanyProfile />} />
          </Route>
          <Route element={<ProtectedRoute moduleId="analytics" />}>
            <Route path="/analytics" element={<AnalyticsV2Page />} />
            <Route path="/acquisition" element={<AnalyticsV2Page />} />
          </Route>
          <Route element={<ProtectedRoute moduleId="leads" />}>
            <Route path="/leads" element={<LeadsPage />} />
            <Route path="/acquisition/discovery" element={<LeadsPage />} />
            <Route path="/acquisition/leads" element={<LeadsPage />} />
            <Route path="/acquisition/leads/:id" element={<LeadDetails />} />
          </Route>
          <Route element={<ProtectedRoute moduleId="contacts" />}>
            <Route path="/contacts" element={<ContactsPage />} />
          </Route>
          <Route element={<ProtectedRoute moduleId="deals" />}>
            <Route path="/deals" element={<PipelinePage />} />
          </Route>
          <Route element={<ProtectedRoute moduleId="briefs" />}>
            <Route path="/project-briefs" element={<BriefsPage />} />
          </Route>
          <Route element={<ProtectedRoute moduleId="proposals" />}>
            <Route path="/proposals" element={<ProposalsPage />} />
          </Route>
          <Route element={<ProtectedRoute moduleId="contracts" />}>
            <Route path="/contracts" element={<ContractsPage />} />
          </Route>
          <Route element={<ProtectedRoute moduleId="retention" />}>
            <Route path="/retention" element={<RetentionPage />} />
          </Route>
          <Route element={<ProtectedRoute moduleId="client-portal" />}>
            <Route path="/portal" element={<ClientPortalPage />} />
          </Route>
          <Route element={<ProtectedRoute moduleId="automations" />}>
            <Route path="/automations" element={<AutomationsPage />} />
          </Route>
          <Route element={<ProtectedRoute moduleId="emails" />}>
            <Route path="/emails" element={<EmailsPage />} />
          </Route>
          <Route element={<ProtectedRoute moduleId="ai-assist" />}>
            <Route path="/ai-assist" element={<AiAssistPage />} />
          </Route>

          <Route element={<ProtectedRoute hrAllowed />}>
            <Route path="/hr" element={<HrDashboardPage />} />
            <Route path="/hr/recruitment" element={<HrSectionPage section="recruitment" />} />
            <Route path="/hr/employees" element={<HrSectionPage section="employees" />} />
            <Route path="/hr/interns" element={<HrSectionPage section="interns" />} />
            <Route path="/hr/onboarding" element={<HrSectionPage section="onboarding" />} />
            <Route path="/hr/attendance" element={<HrSectionPage section="attendance" />} />
            <Route path="/hr/leave" element={<HrSectionPage section="leave" />} />
            <Route path="/hr/performance" element={<HrSectionPage section="performance" />} />
            <Route path="/hr/internship-progress" element={<HrSectionPage section="progress" />} />
            <Route path="/hr/reports" element={<HrSectionPage section="reports" />} />
          </Route>

          <Route element={<ProtectedRoute adminOnly />}>
            <Route path="/users" element={<AdminSecurityPage />} />
            <Route path="/team" element={<TeamCapacityPage />} />
            <Route path="/settings" element={<SettingsV2Page />} />
            <Route path="/audit-logs" element={<AdminSecurityPage />} />
          </Route>

          <Route path="*" element={<NotFound />} />
        </Routes>
      </Suspense>
    </BrowserRouter>
  );
}

export default App;
