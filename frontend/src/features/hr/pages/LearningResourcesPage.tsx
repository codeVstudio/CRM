import { useEffect, useState } from 'react';
import { BookOpen, Code2, GitBranch, ShieldCheck, ExternalLink, Compass } from 'lucide-react';
import { api } from '@/lib/api';
import { PageHeader } from '@/components/layout';
import { Card, CardContent, CardHeader, Badge } from '@/components/ui';

interface PublishedResource {
  id: number;
  title: string;
  category: string;
  url?: string | null;
  description?: string | null;
}

interface ResourceItem {
  title: string;
  description: string;
  tag: string;
  points: string[];
  link?: { label: string; href: string };
  icon: React.ReactNode;
}

const RESOURCES: ResourceItem[] = [
  {
    title: 'Onboarding Checklist',
    description: 'First-week setup guide for every intern and employee at codeVstudio.',
    tag: 'Getting Started',
    icon: <Compass size={18} className="text-cv-primary" />,
    points: [
      'Clock in daily under My Internship → Attendance (IST) and log your Daily Standup.',
      'Enable Google Authenticator 2FA under Settings → Security.',
      'Connect your public GitHub username in Daily Standup to verify commits automatically.',
      'Update your phone number and confirm your profile under Account → My Profile.',
    ],
  },
  {
    title: 'Coding Standards',
    description: 'Core frontend and backend conventions followed across codeVstudio repos.',
    tag: 'Engineering',
    icon: <Code2 size={18} className="text-cv-primary" />,
    points: [
      'Frontend: React 19, TypeScript strict mode (no any), Tailwind CSS v4, Zustand.',
      'Backend: FastAPI, SQLAlchemy (sync), Alembic migrations, Decimal for money calculations.',
      'Always read the existing module before modifying and keep edits minimal and incremental.',
      'Run type checks and builds before opening a PR (npm run build, pytest).',
    ],
  },
  {
    title: 'Git Workflow Guide',
    description: 'Clean branching, commit hygiene, and pull-request expectations.',
    tag: 'Git & GitHub',
    icon: <GitBranch size={18} className="text-cv-primary" />,
    points: [
      'Create focused branches prefixed with feat/ or fix/ from main.',
      'Use Conventional Commits: feat:, fix:, docs:, refactor:, chore:.',
      'Never commit .env files, passwords, tokens, or large binary archives.',
      'Push your work daily before submitting your Daily Standup verification.',
    ],
    link: { label: 'codeVstudio GitHub Org', href: 'https://github.com/codeVstudio' },
  },
  {
    title: 'Security & Privacy Guidelines',
    description: 'Protect client data, credentials, and internal workspace assets.',
    tag: 'Security',
    icon: <ShieldCheck size={18} className="text-cv-primary" />,
    points: [
      'Never paste API keys, database URLs, or passwords into chats, issues, or commits.',
      'Respect role boundaries — never share tokens or client files externally.',
      'Report suspected bugs or suspicious account activity directly to your mentor or Co-Founders.',
    ],
  },
];

export function LearningResourcesPage() {
  const [published, setPublished] = useState<PublishedResource[]>([]);

  useEffect(() => {
    void api
      .get<PublishedResource[]>('/hr/learning-resources')
      .then((res) => setPublished(Array.isArray(res) ? res : []))
      .catch(() => setPublished([]));
  }, []);

  return (
    <div className="space-y-6 pb-10">
      <PageHeader
        title="Learning & Resources"
        subtitle="Curated onboarding docs, coding standards, Git workflow guide, and helpful links."
      />

      {published.length > 0 && (
        <div className="space-y-3">
          <h2 className="text-sm font-semibold text-cv-text-secondary uppercase tracking-wider">
            Published by HR
          </h2>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {published.map((item) => (
              <Card key={item.id}>
                <CardHeader
                  title={item.title}
                  subtitle={item.description || undefined}
                  icon={<BookOpen size={18} className="text-cv-primary" />}
                  action={<Badge variant="success">{item.category}</Badge>}
                />
                {item.url && (
                  <CardContent>
                    <a
                      href={item.url}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1.5 text-xs font-medium text-cv-primary hover:underline"
                    >
                      Open Resource
                      <ExternalLink size={11} />
                    </a>
                  </CardContent>
                )}
              </Card>
            ))}
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {RESOURCES.map((res) => (
          <Card key={res.title}>
            <CardHeader
              title={res.title}
              subtitle={res.description}
              icon={res.icon}
              action={<Badge variant="primary">{res.tag}</Badge>}
            />
            <CardContent className="space-y-4">
              <ul className="space-y-2 text-sm text-cv-text-secondary list-disc pl-5">
                {res.points.map((pt) => (
                  <li key={pt}>{pt}</li>
                ))}
              </ul>
              {res.link && (
                <a
                  href={res.link.href}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-cv-primary hover:underline"
                >
                  <BookOpen size={13} />
                  {res.link.label}
                  <ExternalLink size={11} />
                </a>
              )}
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
