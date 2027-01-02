import {
  Home,
  Target,
  Building2,
  Contact,
  Kanban,
  Activity,
  CheckSquare,
  GitBranch,
  FolderOpen,
  FileSignature,
  Briefcase,
  IndianRupee,
  ScrollText,
  Globe,
  RefreshCw,
  MessageSquare,
  FileText,
  Calendar,
  Workflow,
  Mail,
  Bell,
  BarChart3,
  Users,
  KeyRound,
  Settings,
  Sparkles,
  UserCheck,
  GraduationCap,
  ClipboardCheck,
  Clock,
  CalendarOff,
  Award,
  TrendingUp,
  FileBarChart2,
  LayoutDashboard,
  GitCommitHorizontal,
  BookOpen,
  UserCircle,
  UserMinus,
  FolderArchive,
  type LucideIcon,
} from 'lucide-react';

export type NavGroupKey = 'WORKSPACE' | 'HR WORKSPACE' | 'CRM & PIPELINE' | 'DELIVERY & FINANCE' | 'AUTOMATION' | 'ADMIN';

export interface ModuleRegistryItem {
  id: string;
  label: string;
  path: string;
  group: NavGroupKey;
  icon: LucideIcon;
  shortcut?: string;
  showInNav?: boolean;
  keywords?: string;
}

export const MODULE_REGISTRY: ModuleRegistryItem[] = [
  { id: 'home', label: 'Pulse', path: '/', group: 'WORKSPACE', icon: Home, shortcut: 'G H', showInNav: true, keywords: 'dashboard home pulse focus' },
  { id: 'our-team', label: 'Our Team', path: '/our-team', group: 'WORKSPACE', icon: Users, showInNav: true, keywords: 'squads teams overview co-founder' },
  { id: 'activity-logs', label: 'Activities', path: '/activities', group: 'WORKSPACE', icon: Activity, showInNav: true, keywords: 'global activity feed audit timeline' },
  { id: 'my-team', label: 'My Team', path: '/my-team', group: 'WORKSPACE', icon: Users, showInNav: true, keywords: 'team directory mentor teammates members' },
  { id: 'daily-logs', label: 'Daily Standup', path: '/daily-standup', group: 'WORKSPACE', icon: GitCommitHorizontal, showInNav: true, keywords: 'daily log standup github commits verification' },
  { id: 'client-portal', label: 'Client Portal', path: '/portal', group: 'WORKSPACE', icon: Globe, showInNav: true, keywords: 'portal client view' },
  { id: 'calendar', label: 'Calendar', path: '/calendar', group: 'WORKSPACE', icon: Calendar, showInNav: true, keywords: 'meetings schedule deadlines' },
  { id: 'notifications', label: 'Notifications', path: '/notifications', group: 'WORKSPACE', icon: Bell, showInNav: true, keywords: 'alerts inbox' },

  { id: 'leads', label: 'Leads', path: '/leads', group: 'CRM & PIPELINE', icon: Target, shortcut: 'G L', showInNav: true, keywords: 'inbound outbound scoring dedupe' },
  { id: 'companies', label: 'Clients & Companies', path: '/clients', group: 'CRM & PIPELINE', icon: Building2, shortcut: 'G C', showInNav: true, keywords: 'accounts organizations' },
  { id: 'contacts', label: 'Contacts', path: '/contacts', group: 'CRM & PIPELINE', icon: Contact, showInNav: true, keywords: 'people stakeholders' },
  { id: 'deals', label: 'Pipeline', path: '/deals', group: 'CRM & PIPELINE', icon: Kanban, shortcut: 'G D', showInNav: true, keywords: 'kanban opportunities forecast' },
  { id: 'client-thread', label: 'Client Thread', path: '/clients/1/thread', group: 'CRM & PIPELINE', icon: GitBranch, showInNav: true, keywords: 'timeline lifecycle' },
  { id: 'activities', label: 'Activity Logs', path: '/activity-logs', group: 'CRM & PIPELINE', icon: Activity, showInNav: true, keywords: 'work hours standups timesheets logs calls emails notes meetings' },
  { id: 'tasks', label: 'Tasks', path: '/tasks', group: 'CRM & PIPELINE', icon: CheckSquare, shortcut: 'G T', showInNav: true, keywords: 'todos reminders recurring' },

  { id: 'briefs', label: 'Project Briefs', path: '/project-briefs', group: 'DELIVERY & FINANCE', icon: FolderOpen, showInNav: true, keywords: 'intake scope' },
  { id: 'proposals', label: 'Proposals', path: '/proposals', group: 'DELIVERY & FINANCE', icon: FileSignature, showInNav: true, keywords: 'quotes e-sign' },
  { id: 'projects', label: 'Projects', path: '/projects', group: 'DELIVERY & FINANCE', icon: Briefcase, shortcut: 'G P', showInNav: true, keywords: 'milestones time tracking deliverables' },
  { id: 'contracts', label: 'Contracts', path: '/contracts', group: 'DELIVERY & FINANCE', icon: ScrollText, showInNav: true, keywords: 'agreements renewals' },
  { id: 'finance', label: 'Finance', path: '/finance', group: 'DELIVERY & FINANCE', icon: IndianRupee, shortcut: 'G F', showInNav: true, keywords: 'invoices retainers payments expenses gst' },
  { id: 'retention', label: 'Retention & NPS', path: '/retention', group: 'DELIVERY & FINANCE', icon: RefreshCw, showInNav: true, keywords: 'renewals upsell nps' },
  { id: 'messages', label: 'Messages', path: '/messages', group: 'DELIVERY & FINANCE', icon: MessageSquare, showInNav: true, keywords: 'chat threads' },
  { id: 'files', label: 'Files', path: '/files', group: 'DELIVERY & FINANCE', icon: FileText, showInNav: true, keywords: 'documents folders' },

  { id: 'automations', label: 'Automations', path: '/automations', group: 'AUTOMATION', icon: Workflow, showInNav: true, keywords: 'workflows triggers actions' },
  { id: 'emails', label: 'Email Sequences', path: '/emails', group: 'AUTOMATION', icon: Mail, showInNav: true, keywords: 'templates campaigns' },
  { id: 'analytics', label: 'Analytics', path: '/analytics', group: 'AUTOMATION', icon: BarChart3, showInNav: true, keywords: 'reports forecast velocity' },
  { id: 'ai-assist', label: 'AI Studio', path: '/ai-assist', group: 'AUTOMATION', icon: Sparkles, showInNav: true, keywords: 'assistant drafts summary' },

  { id: 'hr-dashboard', label: 'HR Dashboard', path: '/hr', group: 'HR WORKSPACE', icon: LayoutDashboard, showInNav: true, keywords: 'hr overview employees interns attendance leave' },
  { id: 'hr-people', label: 'People Management', path: '/hr/people', group: 'HR WORKSPACE', icon: Users, showInNav: true, keywords: 'people directory interns employees accounts github repo mentor' },
  { id: 'hr-recruitment', label: 'Recruitment & Hiring', path: '/hr/recruitment', group: 'HR WORKSPACE', icon: UserCheck, showInNav: true, keywords: 'candidates recruitment hiring openings interviews convert' },
  { id: 'hr-employees', label: 'Employees', path: '/hr/employees', group: 'HR WORKSPACE', icon: UserCheck, showInNav: false, keywords: 'directory profiles staff' },
  { id: 'hr-interns', label: 'Interns', path: '/hr/interns', group: 'HR WORKSPACE', icon: GraduationCap, showInNav: false, keywords: 'internship mentor cohort' },
  { id: 'hr-onboarding', label: 'Task Management', path: '/hr/task-management', group: 'HR WORKSPACE', icon: ClipboardCheck, showInNav: true, keywords: 'task management assign tasks onboarding documents checklist' },
  { id: 'hr-attendance', label: 'Attendance & Time', path: '/hr/attendance', group: 'HR WORKSPACE', icon: Clock, showInNav: true, keywords: 'present absent late checkin export' },
  { id: 'hr-leave', label: 'Leave & Holidays', path: '/hr/leave', group: 'HR WORKSPACE', icon: CalendarOff, showInNav: true, keywords: 'pto requests approvals holidays calendar' },
  { id: 'hr-performance', label: 'Performance & Feedback', path: '/hr/performance', group: 'HR WORKSPACE', icon: Award, showInNav: true, keywords: 'evaluations ratings reviews feedback' },
  { id: 'hr-internships', label: 'Internship Management', path: '/hr/internships', group: 'HR WORKSPACE', icon: GraduationCap, showInNav: true, keywords: 'intern cohort milestones progress completion' },
  { id: 'hr-progress', label: 'Intern Progress', path: '/hr/internship-progress', group: 'HR WORKSPACE', icon: TrendingUp, showInNav: false, keywords: 'milestones mentor feedback' },
  { id: 'hr-learning', label: 'Learning & Development', path: '/hr/learning', group: 'HR WORKSPACE', icon: BookOpen, showInNav: true, keywords: 'learning guides onboarding coding standards resources' },
  { id: 'hr-documents', label: 'Employee Documents', path: '/hr/documents', group: 'HR WORKSPACE', icon: FolderArchive, showInNav: true, keywords: 'offer letters nda id proofs certificates nextcloud' },
  { id: 'hr-offboarding', label: 'Exit & Offboarding', path: '/hr/offboarding', group: 'HR WORKSPACE', icon: UserMinus, showInNav: true, keywords: 'exit offboarding checklist certificate revocation' },
  { id: 'hr-reports', label: 'HR Reports & Analytics', path: '/hr/reports', group: 'HR WORKSPACE', icon: FileBarChart2, showInNav: true, keywords: 'hr analytics reports headcount attendance standups' },

  // Self-service modules rendered inside the tailored Intern/Employee sidebar
  { id: 'my-attendance', label: 'Attendance', path: '/my-attendance', group: 'WORKSPACE', icon: Clock, showInNav: false, keywords: 'clock in out attendance log' },
  { id: 'my-leave', label: 'Leave Requests', path: '/my-leave', group: 'WORKSPACE', icon: CalendarOff, showInNav: false, keywords: 'sick casual exam leave apply' },
  { id: 'my-progress', label: 'Internship Progress', path: '/my-progress', group: 'WORKSPACE', icon: TrendingUp, showInNav: false, keywords: 'milestones mentor weekly progress' },
  { id: 'my-performance', label: 'Performance & Feedback', path: '/my-performance', group: 'WORKSPACE', icon: Award, showInNav: false, keywords: 'evaluations feedback ratings' },
  { id: 'resources', label: 'Learning & Resources', path: '/resources', group: 'WORKSPACE', icon: BookOpen, showInNav: false, keywords: 'docs onboarding coding standards git guide' },
  { id: 'profile', label: 'My Profile', path: '/profile', group: 'WORKSPACE', icon: UserCircle, showInNav: false, keywords: 'profile account avatar phone' },

  { id: 'team', label: 'Team & Capacity', path: '/team', group: 'ADMIN', icon: Users, showInNav: true, keywords: 'members utilization capacity' },
  { id: 'admin', label: 'API Keys', path: '/admin/security', group: 'ADMIN', icon: KeyRound, showInNav: true, keywords: 'api keys security tokens backup' },
  { id: 'settings', label: 'Settings', path: '/settings', group: 'ADMIN', icon: Settings, showInNav: true, keywords: 'branding dim pipeline custom fields' },
];

// Auto-merge self-registered modules (`frontend/src/features/<name>/module.ts`)
// so future modules do not need to edit this file.
const _discovered = import.meta.glob<{ default?: ModuleRegistryItem }>(
  '../features/*/module.ts',
  { eager: true }
);
for (const mod of Object.values(_discovered)) {
  const def = mod.default;
  if (def && def.id && !MODULE_REGISTRY.some((m) => m.id === def.id)) {
    MODULE_REGISTRY.push({
      id: def.id,
      label: def.label,
      path: def.path,
      group: def.group,
      icon: def.icon,
      shortcut: def.shortcut,
      showInNav: def.showInNav ?? true,
      keywords: def.keywords,
    });
  }
}
