import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { API_BASE_URL } from '../lib/api';
import { 
  Users, 
  Briefcase, 
  Clock, 
  UserCheck, 
  BarChart3, 
  Bell, 
  ArrowUpRight, 
  Calendar, 
  Plus, 
  FileText, 
  ChevronDown,
  Sun,
  Building2,
  Receipt
} from 'lucide-react';
import { useAuthStore } from '../store/auth';
import { MetricCard } from '../components/ui/MetricCard';
import { PulseFeed } from '../components/PulseFeed';

export function Dashboard() {
  const { user, token } = useAuthStore();
  const navigate = useNavigate();
  const [stats, setStats] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [activeMetricTab, setActiveMetricTab] = useState<'revenue' | 'expenses' | 'profit'>('revenue');
  const [createMenuOpen, setCreateMenuOpen] = useState(false);
  const [hoveredPoint, setHoveredPoint] = useState<number | null>(6); // Default highlight latest point (Oct 2026)

  useEffect(() => {
    if (!user) return;
    const fetchStats = async () => {
      setLoading(true);
      try {
        if (user.is_admin) {
          const res = await fetch(`${API_BASE_URL}/dashboard/stats`, {
            headers: { Authorization: `Bearer ${token}` }
          });
          if (res.ok) setStats(await res.json());
        } else if (user.company_id) {
          const res = await fetch(`${API_BASE_URL}/analytics?company_id=${user.company_id}`, {
            headers: { Authorization: `Bearer ${token}` }
          });
          if (res.ok) setStats(await res.json());
        }
      } catch (err) {
        console.error('Failed to load dashboard stats', err);
      } finally {
        setLoading(false);
      }
    };
    fetchStats();
  }, [user, token]);

  if (!user) return null;

  // Registered (Pending Onboarding) Client Screen
  if (!user.is_admin && user.status === 'registered') {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] text-center p-6 bg-white rounded-2xl border border-slate-200 shadow-xs max-w-2xl mx-auto my-8">
        <div className="w-16 h-16 rounded-2xl bg-amber-50 text-amber-600 flex items-center justify-center mb-5 shadow-2xs">
          <Clock size={32} />
        </div>
        <h2 className="text-2xl font-bold text-slate-900 mb-2">Welcome to CodeVStudio, {user.name}!</h2>
        <p className="text-slate-600 max-w-md mb-6 text-sm">
          Your account is currently under review by our executive team. Once verified and assigned to your workspace, your full dashboard access will be unlocked.
        </p>
        <div className="flex gap-3">
          <button 
            onClick={() => navigate('/company-profile')}
            className="px-4 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-sm font-medium shadow-xs transition-colors"
          >
            Complete Company Profile
          </button>
        </div>
      </div>
    );
  }

  // Greeting based on time of day
  const hour = new Date().getHours();
  const greeting = hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening';
  const firstName = user.name.split(' ')[0];

  // Financial Chart Data for Revenue, Expenses, Profit
  const months = ['Apr 2026', 'May 2026', 'Jun 2026', 'Jul 2026', 'Aug 2026', 'Sep 2026', 'Oct 2026'];
  
  const chartDatasets = {
    revenue: {
      data: [120000, 240000, 180000, 310000, 280000, 360000, 482000],
      displayValues: ['₹1.2L', '₹2.4L', '₹1.8L', '₹3.1L', '₹2.8L', '₹3.6L', '₹4,82,000'],
      color: '#2563EB',
      gradientId: 'revGradient',
    },
    expenses: {
      data: [60000, 90000, 85000, 110000, 95000, 120000, 135000],
      displayValues: ['₹0.6L', '₹0.9L', '₹0.85L', '₹1.1L', '₹0.95L', '₹1.2L', '₹1,35,000'],
      color: '#F43F5E',
      gradientId: 'expGradient',
    },
    profit: {
      data: [60000, 150000, 95000, 200000, 185000, 240000, 347000],
      displayValues: ['₹0.6L', '₹1.5L', '₹0.95L', '₹2.0L', '₹1.85L', '₹2.4L', '₹3,47,000'],
      color: '#10B981',
      gradientId: 'profitGradient',
    }
  };

  const currentDataset = chartDatasets[activeMetricTab];

  // SVG Chart Geometry
  const chartWidth = 600;
  const chartHeight = 220;
  const paddingX = 40;
  const paddingY = 25;
  const maxVal = 600000;

  const points = currentDataset.data.map((val, idx) => {
    const x = paddingX + (idx / (months.length - 1)) * (chartWidth - paddingX * 2);
    const y = chartHeight - paddingY - (val / maxVal) * (chartHeight - paddingY * 2);
    return { x, y, val, label: currentDataset.displayValues[idx], month: months[idx] };
  });

  // Smooth Bezier Curve Path Generator
  const createSmoothPath = (pts: Array<{ x: number; y: number }>) => {
    if (pts.length === 0) return '';
    let d = `M ${pts[0].x},${pts[0].y}`;
    for (let i = 0; i < pts.length - 1; i++) {
      const p0 = pts[i === 0 ? i : i - 1];
      const p1 = pts[i];
      const p2 = pts[i + 1];
      const p3 = pts[i + 2] || p2;

      const cp1x = p1.x + (p2.x - p0.x) / 6;
      const cp1y = p1.y + (p2.y - p0.y) / 6;
      const cp2x = p2.x - (p3.x - p1.x) / 6;
      const cp2y = p2.y - (p3.y - p1.y) / 6;

      d += ` C ${cp1x},${cp1y} ${cp2x},${cp2y} ${p2.x},${p2.y}`;
    }
    return d;
  };

  const lineD = createSmoothPath(points);
  const areaD = `${lineD} L ${points[points.length - 1].x},${chartHeight - paddingY} L ${points[0].x},${chartHeight - paddingY} Z`;

  // Action Needed Items
  const actionItems = [
    {
      id: 1,
      title: 'Invoice #INV-2026-1084 overdue',
      description: 'Payment from TechNova Solutions is 12 days late.',
      badgeText: 'Overdue',
      badgeClass: 'bg-rose-50 text-rose-700 border-rose-200',
      timeText: '12 days ago',
      icon: FileText,
      iconBg: 'bg-rose-50 text-rose-600',
      link: '/finance',
    },
    {
      id: 2,
      title: 'Project deadline approaching',
      description: 'ECOGUARD Website is due in 3 days.',
      badgeText: 'Due soon',
      badgeClass: 'bg-amber-50 text-amber-700 border-amber-200',
      timeText: '3 days left',
      icon: Briefcase,
      iconBg: 'bg-purple-50 text-purple-600',
      link: '/projects',
    },
    {
      id: 3,
      title: 'New client request',
      description: 'A new client has submitted a project request.',
      badgeText: 'New',
      badgeClass: 'bg-blue-50 text-blue-700 border-blue-200',
      timeText: '5 hours ago',
      icon: UserCheck,
      iconBg: 'bg-emerald-50 text-emerald-600',
      link: '/project-briefs',
    },
  ];

  // Recent Activity Feed
  const recentActivities = (stats?.recent_activity && stats.recent_activity.length > 0)
    ? stats.recent_activity.slice(0, 5).map((item: any, idx: number) => ({
        id: item.id || idx,
        user: 'Administrator',
        userInitials: 'AD',
        userColor: 'bg-blue-600',
        action: item.action || 'System Update',
        details: `${item.resource_type || 'Workspace'} action logged`,
        time: new Date(item.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
      }))
    : [
        {
          id: 1,
          user: 'Sarah Khan',
          userInitials: 'SK',
          userColor: 'bg-blue-600',
          action: 'Created a new client',
          details: 'Added "TechNova Solutions" to clients',
          time: '2 hours ago'
        },
        {
          id: 2,
          user: 'Arun Raj',
          userInitials: 'AR',
          userColor: 'bg-purple-600',
          action: 'Updated project status',
          details: 'Changed "ECOGUARD Website" to In Progress',
          time: '4 hours ago'
        },
        {
          id: 3,
          user: 'Fathima D.',
          userInitials: 'FD',
          userColor: 'bg-emerald-600',
          action: 'Uploaded a file',
          details: 'Added "Project Requirements.pdf" to Project Briefs',
          time: '6 hours ago'
        },
        {
          id: 4,
          user: 'Mohamed Affan',
          userInitials: 'MO',
          userColor: 'bg-blue-600',
          action: 'Generated invoice',
          details: 'Invoice #INV-2026-1084 for ₹48,000',
          time: '1 day ago'
        },
        {
          id: 5,
          user: 'Haziqh Hussain',
          userInitials: 'HS',
          userColor: 'bg-pink-600',
          action: 'Added a team member',
          details: 'Added "Karthik R" to Team',
          time: '1 day ago'
        }
      ];

  return (
    <div className="space-y-7 pb-10">
      {/* 1. Header Greeting & Controls */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-full bg-amber-50 text-amber-500 flex items-center justify-center shrink-0">
              <Sun size={20} className="animate-spin-slow" />
            </div>
            <h1 className="text-2xl lg:text-3xl font-bold text-cv-text-primary tracking-tight">
              {greeting}, {firstName}
            </h1>
          </div>
          <p className="text-cv-text-secondary text-sm mt-1 ml-10">
            Here&apos;s what&apos;s happening across codevstudio today.
          </p>
        </div>

        {/* Date Selector & Primary Action */}
        <div className="flex items-center gap-3 self-start sm:self-auto">
          {/* Date Range Picker */}
          <button 
            type="button"
            className="inline-flex items-center gap-2 px-3.5 py-2 bg-white border border-slate-200/90 rounded-xl text-xs font-semibold text-slate-700 shadow-2xs hover:bg-slate-50 transition-colors"
          >
            <Calendar size={14} className="text-slate-400" />
            <span>Oct 1, 2026 – Oct 31, 2026</span>
            <ChevronDown size={13} className="text-slate-400" />
          </button>

          {/* "+ Create new" Dropdown Button */}
          <div className="relative">
            <button
              onClick={() => setCreateMenuOpen(!createMenuOpen)}
              className="inline-flex items-center gap-2 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-semibold shadow-xs hover:shadow-sm transition-all active:scale-[0.99]"
            >
              <Plus size={15} />
              <span>Create new</span>
              <ChevronDown size={13} className="opacity-80" />
            </button>

            {createMenuOpen && (
              <div className="absolute right-0 mt-2 w-48 bg-white rounded-xl shadow-lg border border-slate-200 py-1.5 z-40 animate-in fade-in slide-in-from-top-1">
                <button
                  onClick={() => { navigate('/projects'); setCreateMenuOpen(false); }}
                  className="w-full flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors"
                >
                  <Briefcase size={14} className="text-slate-400" />
                  New Project
                </button>
                <button
                  onClick={() => { navigate('/project-briefs'); setCreateMenuOpen(false); }}
                  className="w-full flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors"
                >
                  <FileText size={14} className="text-slate-400" />
                  New Project Brief
                </button>
                <button
                  onClick={() => { navigate('/clients'); setCreateMenuOpen(false); }}
                  className="w-full flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors"
                >
                  <Building2 size={14} className="text-slate-400" />
                  New Client
                </button>
                <button
                  onClick={() => { navigate('/finance'); setCreateMenuOpen(false); }}
                  className="w-full flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors"
                >
                  <Receipt size={14} className="text-slate-400" />
                  New Invoice
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Pulse Daily Focus Feed */}
      <PulseFeed />

      {/* 2. Four Top KPI Metric Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5">
        <MetricCard
          title="Registered Users"
          value={loading ? '...' : (stats?.registered_users ?? '1,284')}
          icon={<Users size={20} />}
          trend="+12.8%"
          trendLabel="vs last month"
          trendDirection="up"
          color="blue"
          sparklineData={[25, 30, 28, 42, 38, 55, 62]}
        />
        <MetricCard
          title="Active Clients"
          value={loading ? '...' : (stats?.active_clients ?? '86')}
          icon={<UserCheck size={20} />}
          trend="+8.2%"
          trendLabel="vs last month"
          trendDirection="up"
          color="emerald"
          sparklineData={[18, 22, 26, 24, 35, 32, 45]}
        />
        <MetricCard
          title="Active Projects"
          value={loading ? '...' : (stats?.active_projects ?? '24')}
          icon={<Briefcase size={20} />}
          trend="+4.6%"
          trendLabel="vs last month"
          trendDirection="up"
          color="purple"
          sparklineData={[12, 18, 16, 25, 32, 28, 38]}
        />
        <MetricCard
          title="Pending Actions"
          value={loading ? '...' : (stats?.pending_actions ?? '7')}
          icon={<Clock size={20} />}
          trend="+2 new"
          trendLabel="from last week"
          trendDirection="up"
          color="amber"
          sparklineData={[30, 24, 32, 28, 40, 35, 48]}
        />
      </div>

      {/* 3. Middle Section: Business Overview & Action Needed */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* Business Overview Chart Card (2 Columns) */}
        <div className="lg:col-span-2 bg-white border border-slate-200/90 rounded-2xl p-6 shadow-xs flex flex-col justify-between">
          <div>
            {/* Card Header & Controls */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center shrink-0">
                  <BarChart3 size={18} />
                </div>
                <div>
                  <h2 className="text-base font-bold text-slate-900 tracking-tight leading-none">
                    Business overview
                  </h2>
                  <p className="text-xs text-slate-500 mt-1">
                    Revenue, expenses and profit across your business.
                  </p>
                </div>
              </div>

              {/* Segmented Controls & Dropdown */}
              <div className="flex items-center gap-2.5">
                <div className="flex items-center bg-slate-100/90 p-1 rounded-xl text-xs font-semibold">
                  <button
                    onClick={() => setActiveMetricTab('revenue')}
                    className={`px-3 py-1.5 rounded-lg transition-all ${
                      activeMetricTab === 'revenue' 
                        ? 'bg-blue-600 text-white shadow-2xs' 
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Revenue
                  </button>
                  <button
                    onClick={() => setActiveMetricTab('expenses')}
                    className={`px-3 py-1.5 rounded-lg transition-all ${
                      activeMetricTab === 'expenses' 
                        ? 'bg-rose-600 text-white shadow-2xs' 
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Expenses
                  </button>
                  <button
                    onClick={() => setActiveMetricTab('profit')}
                    className={`px-3 py-1.5 rounded-lg transition-all ${
                      activeMetricTab === 'profit' 
                        ? 'bg-emerald-600 text-white shadow-2xs' 
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Profit
                  </button>
                </div>

                <div className="hidden sm:flex items-center gap-1.5 px-3 py-1.5 border border-slate-200 rounded-xl text-xs font-medium text-slate-600 hover:bg-slate-50 cursor-pointer">
                  <span>Last 6 months</span>
                  <ChevronDown size={13} className="text-slate-400" />
                </div>
              </div>
            </div>

            {/* Interactive SVG Spline Area Chart */}
            <div className="relative w-full h-[250px] select-none">
              {/* Y Axis Guide Lines */}
              <div className="absolute inset-0 flex flex-col justify-between pointer-events-none text-[11px] font-medium text-slate-400">
                <div className="flex items-center w-full">
                  <span className="w-10 text-right pr-2">₹6L</span>
                  <div className="flex-1 border-b border-slate-100" />
                </div>
                <div className="flex items-center w-full">
                  <span className="w-10 text-right pr-2">₹4L</span>
                  <div className="flex-1 border-b border-slate-100" />
                </div>
                <div className="flex items-center w-full">
                  <span className="w-10 text-right pr-2">₹2L</span>
                  <div className="flex-1 border-b border-slate-100" />
                </div>
                <div className="flex items-center w-full">
                  <span className="w-10 text-right pr-2">₹0</span>
                  <div className="flex-1 border-b border-slate-200" />
                </div>
              </div>

              {/* Chart SVG */}
              <svg 
                viewBox={`0 0 ${chartWidth} ${chartHeight}`} 
                className="w-full h-full overflow-visible"
                preserveAspectRatio="none"
              >
                <defs>
                  <linearGradient id="chartGradient" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor={currentDataset.color} stopOpacity="0.22" />
                    <stop offset="100%" stopColor={currentDataset.color} stopOpacity="0.01" />
                  </linearGradient>
                </defs>

                {/* Gradient Fill */}
                <path d={areaD} fill="url(#chartGradient)" />

                {/* Spline Line */}
                <path
                  d={lineD}
                  fill="none"
                  stroke={currentDataset.color}
                  strokeWidth="2.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />

                {/* Interactive Points */}
                {points.map((pt, idx) => {
                  const isHovered = hoveredPoint === idx;
                  return (
                    <g key={idx}>
                      <circle
                        cx={pt.x}
                        cy={pt.y}
                        r={isHovered ? 5.5 : 3.5}
                        fill="#ffffff"
                        stroke={currentDataset.color}
                        strokeWidth={isHovered ? 3 : 2}
                        className="cursor-pointer transition-all duration-150"
                        onMouseEnter={() => setHoveredPoint(idx)}
                      />
                      {/* Invisible hover area for easy selection */}
                      <circle
                        cx={pt.x}
                        cy={pt.y}
                        r={16}
                        fill="transparent"
                        className="cursor-pointer"
                        onMouseEnter={() => setHoveredPoint(idx)}
                      />
                    </g>
                  );
                })}
              </svg>

              {/* Tooltip on Active Point */}
              {hoveredPoint !== null && points[hoveredPoint] && (
                <div 
                  className="absolute z-20 pointer-events-none -translate-x-1/2 -translate-y-full mb-2 bg-white rounded-xl shadow-lg border border-slate-200 p-2 text-center transition-all duration-150 animate-in fade-in"
                  style={{
                    left: `${(points[hoveredPoint].x / chartWidth) * 100}%`,
                    top: `${(points[hoveredPoint].y / chartHeight) * 100}%`,
                  }}
                >
                  <p className="text-[10px] font-medium text-slate-400">{points[hoveredPoint].month}</p>
                  <p className="text-xs font-bold text-slate-900 flex items-center gap-1 justify-center mt-0.5">
                    <span className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: currentDataset.color }} />
                    {points[hoveredPoint].label}
                  </p>
                </div>
              )}
            </div>

            {/* X Axis Labels */}
            <div className="flex justify-between items-center text-[11px] font-medium text-slate-500 pl-10 pr-4 pt-2">
              {months.map((m, idx) => (
                <span 
                  key={idx} 
                  className={`cursor-pointer transition-colors ${hoveredPoint === idx ? 'text-slate-900 font-bold' : ''}`}
                  onMouseEnter={() => setHoveredPoint(idx)}
                >
                  {m}
                </span>
              ))}
            </div>
          </div>
        </div>

        {/* Action Needed Card (1 Column) */}
        <div className="bg-white border border-slate-200/90 rounded-2xl p-6 shadow-xs flex flex-col justify-between">
          <div>
            {/* Header */}
            <div className="flex items-center justify-between mb-4 pb-1">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center">
                  <Bell size={16} />
                </div>
                <div>
                  <h2 className="text-base font-bold text-slate-900 leading-none">Action needed</h2>
                  <p className="text-xs text-slate-500 mt-1">Items that need your attention.</p>
                </div>
              </div>
              <button 
                onClick={() => navigate('/finance')}
                className="text-xs font-semibold text-blue-600 hover:text-blue-700 flex items-center gap-0.5 group"
              >
                View all
                <ArrowUpRight size={13} className="group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-transform" />
              </button>
            </div>

            {/* Action Items List */}
            <div className="space-y-3 mt-4">
              {actionItems.map((item) => {
                const Icon = item.icon;
                return (
                  <div
                    key={item.id}
                    onClick={() => navigate(item.link)}
                    className="p-3.5 rounded-xl border border-slate-100 hover:border-slate-200 hover:bg-slate-50/70 transition-all cursor-pointer group flex items-start justify-between gap-3"
                  >
                    <div className="flex items-start gap-3">
                      <div className={`w-9 h-9 rounded-xl ${item.iconBg} flex items-center justify-center shrink-0 mt-0.5 shadow-2xs`}>
                        <Icon size={17} />
                      </div>
                      <div>
                        <h4 className="text-xs font-semibold text-slate-900 group-hover:text-blue-600 transition-colors leading-tight">
                          {item.title}
                        </h4>
                        <p className="text-[11px] text-slate-500 mt-0.5 line-clamp-1">
                          {item.description}
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-col items-end shrink-0 gap-1">
                      <span className={`px-2 py-0.5 text-[10px] font-semibold rounded-full border ${item.badgeClass}`}>
                        {item.badgeText}
                      </span>
                      <span className="text-[10px] text-slate-400">
                        {item.timeText}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="mt-5 pt-3 border-t border-slate-100 text-center">
            <span className="text-[11px] text-slate-400">
              All pending system alerts are up to date
            </span>
          </div>
        </div>
      </div>

      {/* 4. Bottom Section: Recent Activity Table */}
      <div className="bg-white border border-slate-200/90 rounded-2xl p-6 shadow-xs">
        {/* Header */}
        <div className="flex items-center justify-between mb-5">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center">
              <Clock size={16} />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900 leading-none">Recent activity</h2>
              <p className="text-xs text-slate-500 mt-1">Latest actions across your CodeVStudio ERP.</p>
            </div>
          </div>
          <button 
            onClick={() => navigate('/audit-logs')}
            className="text-xs font-semibold text-blue-600 hover:text-blue-700 flex items-center gap-1 group"
          >
            View all activity
            <ArrowUpRight size={13} className="group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-transform" />
          </button>
        </div>

        {/* Activity Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-100 text-slate-400 font-semibold tracking-wider uppercase text-[10px]">
                <th className="pb-3 pl-2">USER</th>
                <th className="pb-3 px-4">ACTION</th>
                <th className="pb-3 px-4">DETAILS</th>
                <th className="pb-3 pr-2 text-right">TIME</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-slate-600">
              {recentActivities.map((row: any) => (
                <tr key={row.id} className="hover:bg-slate-50/70 transition-colors group">
                  {/* User Column */}
                  <td className="py-3.5 pl-2">
                    <div className="flex items-center gap-2.5">
                      <div className={`w-7 h-7 rounded-full ${row.userColor} text-white flex items-center justify-center text-[10px] font-bold shadow-2xs`}>
                        {row.userInitials}
                      </div>
                      <span className="font-semibold text-slate-900 group-hover:text-blue-600 transition-colors">
                        {row.user}
                      </span>
                    </div>
                  </td>

                  {/* Action Column */}
                  <td className="py-3.5 px-4 font-medium text-slate-800">
                    {row.action}
                  </td>

                  {/* Details Column */}
                  <td className="py-3.5 px-4 text-slate-500">
                    {row.details}
                  </td>

                  {/* Time Column */}
                  <td className="py-3.5 pr-2 text-right text-slate-400 font-medium">
                    {row.time}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
