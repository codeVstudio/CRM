import { Suspense, lazy } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { ProtectedRoute, ModuleGuard } from '@/components/layout';
import { LoadingScreen } from '@/components/feedback';
import { useAuthStore } from '@/store/auth';
import { resolveRole } from '@/lib/permissions';

function SuperAdminGuard({ children }: { children: React.ReactNode }) {
  const user = useAuthStore((s) => s.user);
  if (resolveRole(user) !== 'super_admin') {
    return <Navigate to="/" replace />;
  }
  return <>{children}</>;
}

function ActivitiesRoute() {
  const user = useAuthStore((s) => s.user);
  if (resolveRole(user) === 'super_admin') {
    return <GlobalActivityLogsPage />;
  }
  return <Navigate to="/activity-logs" replace />;
}
import { LoginPage, RegisterPage, ForgotPasswordPage } from '@/features/auth';
import { PublicLeadFormPage } from '@/features/leads';
import { PublicBriefPage } from '@/features/briefs';
import { PublicProposalPage } from '@/features/proposals';
import { getDiscoveredModules } from '@/common/routing';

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
const GlobalActivityLogsPage = lazy(() => import('@/features/admin').then((m) => ({ default: m.GlobalActivityLogsPage })));
const AdminIntegrationsPage = lazy(() => import('@/features/admin').then((m) => ({ default: m.AdminIntegrationsPage })));
const MyProfilePage = lazy(() => import('@/features/profile').then((m) => ({ default: m.MyProfilePage })));
const HrDashboardPage = lazy(() => import('@/features/hr').then((m) => ({ default: m.HrDashboardPage })));
const HrSectionPage = lazy(() => import('@/features/hr').then((m) => ({ default: m.HrSectionPage })));
const HrUsersPage = lazy(() => import('@/features/hr').then((m) => ({ default: m.HrUsersPage })));
const HrPeoplePage = lazy(() => import('@/features/hr').then((m) => ({ default: m.HrPeoplePage })));
const HrRecruitmentPage = lazy(() => import('@/features/hr').then((m) => ({ default: m.HrRecruitmentPage })));
const HrLeaveHolidaysPage = lazy(() => import('@/features/hr').then((m) => ({ default: m.HrLeaveHolidaysPage })));
const HrLearningPage = lazy(() => import('@/features/hr').then((m) => ({ default: m.HrLearningPage })));
const HrDocumentsPage = lazy(() => import('@/features/hr').then((m) => ({ default: m.HrDocumentsPage })));
const HrOffboardingPage = lazy(() => import('@/features/hr').then((m) => ({ default: m.HrOffboardingPage })));
const HrReportsPage = lazy(() => import('@/features/hr').then((m) => ({ default: m.HrReportsPage })));
const MyAttendancePage = lazy(() => import('@/features/hr').then((m) => ({ default: m.MyAttendancePage })));
const MyLeavePage = lazy(() => import('@/features/hr').then((m) => ({ default: m.MyLeavePage })));
const MyInternshipProgressPage = lazy(() => import('@/features/hr').then((m) => ({ default: m.MyInternshipProgressPage })));
const MyPerformancePage = lazy(() => import('@/features/hr').then((m) => ({ default: m.MyPerformancePage })));
const LearningResourcesPage = lazy(() => import('@/features/hr').then((m) => ({ default: m.LearningResourcesPage })));
const MyTeamPage = lazy(() => import('@/features/hr').then((m) => ({ default: m.MyTeamPage })));
const OurTeamPage = lazy(() => import('@/features/hr').then((m) => ({ default: m.OurTeamPage })));
const SettingsV2Page = lazy(() => import('@/features/settings').then((m) => ({ default: m.SettingsV2Page })));
const AiAssistPage = lazy(() => import('@/features/ai-assist').then((m) => ({ default: m.AiAssistPage })));
const DailyStandupPage = lazy(() => import('@/features/daily-logs').then((m) => ({ default: m.DailyStandupPage })));

// Existing detail/collaboration pages preserved cleanly
const ProjectDetails = lazy(() => import('./pages/ProjectDetails').then((m) => ({ default: m.ProjectDetails })));
const Messages = lazy(() => import('@/features/messages').then((m) => ({ default: m.MessagesPage })));
const Files = lazy(() => import('@/features/files').then((m) => ({ default: m.FilesPage })));
const CompanyProfile = lazy(() => import('./pages/CompanyProfile').then((m) => ({ default: m.CompanyProfile })));
const LeadDetails = lazy(() => import('./pages/LeadDetails').then((m) => ({ default: m.LeadDetails })));
const NotFound = lazy(() => import('./pages/NotFound').then((m) => ({ default: m.NotFound })));

const DISCOVERED_MODULES = getDiscoveredModules();
const PUBLIC_DISCOVERED_ROUTES = DISCOVERED_MODULES.flatMap((m) =>
  m.routes.filter((r) => r.isPublic).map((r) => ({ ...r, defaultModuleId: m.id }))
);
const PROTECTED_DISCOVERED_ROUTES = DISCOVERED_MODULES.flatMap((m) =>
  m.routes.filter((r) => !r.isPublic).map((r) => ({ ...r, defaultModuleId: m.id }))
);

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
          {PUBLIC_DISCOVERED_ROUTES.map((r) => {
            const Element = r.element;
            return <Route key={r.path} path={r.path} element={<Element />} />;
          })}

          {/* Authenticated Workspace */}
          <Route element={<ProtectedRoute />}>
            <Route path="/" element={<PulseHomePage />} />
            <Route path="/daily-standup" element={<ModuleGuard moduleId="daily-logs"><DailyStandupPage /></ModuleGuard>} />
            <Route path="/my-attendance" element={<ModuleGuard moduleId="my-attendance"><MyAttendancePage /></ModuleGuard>} />
            <Route path="/my-leave" element={<ModuleGuard moduleId="my-leave"><MyLeavePage /></ModuleGuard>} />
            <Route path="/my-progress" element={<ModuleGuard moduleId="my-progress"><MyInternshipProgressPage /></ModuleGuard>} />
            <Route path="/my-performance" element={<ModuleGuard moduleId="my-performance"><MyPerformancePage /></ModuleGuard>} />
            <Route path="/resources" element={<ModuleGuard moduleId="resources"><LearningResourcesPage /></ModuleGuard>} />
            <Route path="/settings" element={<ModuleGuard moduleId="settings"><SettingsV2Page /></ModuleGuard>} />
            <Route path="/profile" element={<MyProfilePage />} />
            <Route path="/portal" element={<ModuleGuard moduleId="client-portal"><ClientPortalPage /></ModuleGuard>} />
            <Route path="/client-portal" element={<ModuleGuard moduleId="client-portal"><ClientPortalPage /></ModuleGuard>} />
            <Route path="/our-team" element={<SuperAdminGuard><OurTeamPage /></SuperAdminGuard>} />
            <Route path="/activities" element={<ActivitiesRoute />} />
            <Route path="/activity-logs" element={<ModuleGuard moduleId="activities"><ActivitiesPage /></ModuleGuard>} />
            <Route path="/company-profile" element={<ModuleGuard moduleId="companies"><CompanyProfile /></ModuleGuard>} />
            <Route path="/leads" element={<ModuleGuard moduleId="leads"><LeadsPage /></ModuleGuard>} />
            <Route path="/clients" element={<ModuleGuard moduleId="companies"><CompaniesPage /></ModuleGuard>} />
            <Route path="/clients/:id/thread" element={<ModuleGuard moduleId="client-thread"><ClientThreadPage /></ModuleGuard>} />
            <Route path="/threads" element={<ModuleGuard moduleId="client-thread"><ClientThreadPage /></ModuleGuard>} />
            <Route path="/contacts" element={<ModuleGuard moduleId="contacts"><ContactsPage /></ModuleGuard>} />
            <Route path="/deals" element={<ModuleGuard moduleId="deals"><PipelinePage /></ModuleGuard>} />
            <Route path="/pipeline" element={<ModuleGuard moduleId="deals"><PipelinePage /></ModuleGuard>} />
            <Route path="/tasks" element={<ModuleGuard moduleId="tasks"><TasksPage /></ModuleGuard>} />
            <Route path="/project-briefs" element={<ModuleGuard moduleId="briefs"><BriefsPage /></ModuleGuard>} />
            <Route path="/briefs" element={<ModuleGuard moduleId="briefs"><BriefsPage /></ModuleGuard>} />
            <Route path="/proposals" element={<ModuleGuard moduleId="proposals"><ProposalsPage /></ModuleGuard>} />
            <Route path="/projects" element={<ModuleGuard moduleId="projects"><ProjectsV2Page /></ModuleGuard>} />
            <Route path="/my-team" element={<ModuleGuard moduleId="my-team"><MyTeamPage /></ModuleGuard>} />
            <Route path="/projects/:id" element={<ModuleGuard moduleId="projects"><ProjectDetails /></ModuleGuard>} />
            <Route path="/contracts" element={<ModuleGuard moduleId="contracts"><ContractsPage /></ModuleGuard>} />
            <Route path="/finance" element={<ModuleGuard moduleId="finance"><FinanceV2Page /></ModuleGuard>} />
            <Route path="/retention" element={<ModuleGuard moduleId="retention"><RetentionPage /></ModuleGuard>} />
            <Route path="/messages" element={<ModuleGuard moduleId="messages"><Messages /></ModuleGuard>} />
            <Route path="/files" element={<ModuleGuard moduleId="files"><Files /></ModuleGuard>} />
            <Route path="/calendar" element={<ModuleGuard moduleId="calendar"><CalendarPage /></ModuleGuard>} />
            <Route path="/timesheets" element={<Navigate to="/activity-logs" replace />} />
            <Route path="/automations" element={<ModuleGuard moduleId="automations"><AutomationsPage /></ModuleGuard>} />
            <Route path="/emails" element={<ModuleGuard moduleId="emails"><EmailsPage /></ModuleGuard>} />
            <Route path="/sequences" element={<ModuleGuard moduleId="emails"><EmailsPage /></ModuleGuard>} />
            <Route path="/notifications" element={<ModuleGuard moduleId="notifications"><NotificationsPage /></ModuleGuard>} />
            <Route path="/analytics" element={<ModuleGuard moduleId="analytics"><AnalyticsV2Page /></ModuleGuard>} />
            <Route path="/ai-assist" element={<ModuleGuard moduleId="ai-assist"><AiAssistPage /></ModuleGuard>} />
            <Route path="/ai-studio" element={<ModuleGuard moduleId="ai-assist"><AiAssistPage /></ModuleGuard>} />

            {/* Legacy route aliases preserved */}
            <Route path="/dashboard" element={<Navigate to="/" replace />} />
            <Route path="/acquisition" element={<ModuleGuard moduleId="analytics"><AnalyticsV2Page /></ModuleGuard>} />
            <Route path="/acquisition/discovery" element={<ModuleGuard moduleId="leads"><LeadsPage /></ModuleGuard>} />
            <Route path="/acquisition/leads" element={<ModuleGuard moduleId="leads"><LeadsPage /></ModuleGuard>} />
            <Route path="/acquisition/leads/:id" element={<ModuleGuard moduleId="leads"><LeadDetails /></ModuleGuard>} />
            {PROTECTED_DISCOVERED_ROUTES.map((r) => {
              const Element = r.element;
              return (
                <Route
                  key={r.path}
                  path={r.path}
                  element={
                    <ModuleGuard moduleId={r.moduleId || r.defaultModuleId} permission={r.permission}>
                      <Element />
                    </ModuleGuard>
                  }
                />
              );
            })}
          </Route>

          <Route element={<ProtectedRoute hrAllowed />}>
            <Route path="/hr" element={<ModuleGuard moduleId="hr-dashboard"><HrDashboardPage /></ModuleGuard>} />
            <Route path="/hr/people" element={<ModuleGuard moduleId="hr-people"><HrPeoplePage /></ModuleGuard>} />
            <Route path="/hr/users" element={<ModuleGuard moduleId="hr-people"><HrUsersPage /></ModuleGuard>} />
            <Route path="/hr/recruitment" element={<ModuleGuard moduleId="hr-recruitment"><HrRecruitmentPage /></ModuleGuard>} />
            <Route path="/hr/employees" element={<ModuleGuard moduleId="hr-employees"><HrSectionPage section="employees" /></ModuleGuard>} />
            <Route path="/hr/interns" element={<ModuleGuard moduleId="hr-interns"><HrSectionPage section="interns" /></ModuleGuard>} />
            <Route path="/hr/internships" element={<ModuleGuard moduleId="hr-internships"><HrSectionPage section="interns" /></ModuleGuard>} />
            <Route path="/hr/task-management" element={<ModuleGuard moduleId="hr-onboarding"><HrSectionPage section="onboarding" /></ModuleGuard>} />
            <Route path="/hr/onboarding" element={<Navigate to="/hr/task-management" replace />} />
            <Route path="/hr/attendance" element={<ModuleGuard moduleId="hr-attendance"><HrSectionPage section="attendance" /></ModuleGuard>} />
            <Route path="/hr/leave" element={<ModuleGuard moduleId="hr-leave"><HrLeaveHolidaysPage /></ModuleGuard>} />
            <Route path="/hr/performance" element={<ModuleGuard moduleId="hr-performance"><HrSectionPage section="performance" /></ModuleGuard>} />
            <Route path="/hr/internship-progress" element={<ModuleGuard moduleId="hr-progress"><HrSectionPage section="progress" /></ModuleGuard>} />
            <Route path="/hr/learning" element={<ModuleGuard moduleId="hr-learning"><HrLearningPage /></ModuleGuard>} />
            <Route path="/hr/documents" element={<ModuleGuard moduleId="hr-documents"><HrDocumentsPage /></ModuleGuard>} />
            <Route path="/hr/offboarding" element={<ModuleGuard moduleId="hr-offboarding"><HrOffboardingPage /></ModuleGuard>} />
            <Route path="/hr/reports" element={<ModuleGuard moduleId="hr-reports"><HrReportsPage /></ModuleGuard>} />
          </Route>

          <Route element={<ProtectedRoute adminOnly />}>
            <Route path="/users" element={<SuperAdminGuard><AdminSecurityPage mode="users" /></SuperAdminGuard>} />
            <Route path="/team" element={<ModuleGuard moduleId="team"><TeamCapacityPage /></ModuleGuard>} />
            <Route path="/capacity" element={<ModuleGuard moduleId="team"><TeamCapacityPage /></ModuleGuard>} />
            <Route path="/audit-logs" element={<SuperAdminGuard><AdminSecurityPage mode="audit" /></SuperAdminGuard>} />
            <Route path="/admin/users" element={<SuperAdminGuard><AdminSecurityPage mode="users" /></SuperAdminGuard>} />
            <Route path="/admin/security" element={<SuperAdminGuard><AdminSecurityPage mode="security" /></SuperAdminGuard>} />
            <Route path="/admin/rbac" element={<SuperAdminGuard><AdminSecurityPage mode="rbac" /></SuperAdminGuard>} />
            <Route path="/admin/audit-logs" element={<SuperAdminGuard><AdminSecurityPage mode="audit" /></SuperAdminGuard>} />
            <Route path="/admin/integrations" element={<SuperAdminGuard><AdminIntegrationsPage /></SuperAdminGuard>} />
            <Route path="/admin/settings" element={<SuperAdminGuard><SettingsV2Page /></SuperAdminGuard>} />
          </Route>

          <Route path="*" element={<NotFound />} />
        </Routes>
      </Suspense>
    </BrowserRouter>
  );
}

export default App;
