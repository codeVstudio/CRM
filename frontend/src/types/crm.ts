export type UserRole = 'super_admin' | 'admin' | 'hr' | 'user' | (string & {});

export interface User {
  id: number;
  email: string;
  name: string;
  status: string;
  is_admin: boolean;
  role: UserRole;
  role_id?: number | null;
  role_name?: string | null;
  display_role?: string | null;
  person_type?: 'intern' | 'employee' | null;
  designation?: string | null;
  department?: string | null;
  hierarchy_level?: number;
  permissions_version?: number;
  modules: string[];
  effective_modules?: string[];
  effective_permissions?: string[];
  company_id?: number;
  phone?: string | null;
  avatar_url?: string | null;
  github_username?: string | null;
  capacity_hours_per_week?: number;
  hourly_rate?: number;
  two_factor_enabled?: boolean;
  created_at?: string;
}

export interface Company {
  id: number;
  name: string;
  industry?: string | null;
  website?: string | null;
  phone?: string | null;
  address?: string | null;
  gstin?: string | null;
  segment?: string | null;
  tags?: string[];
  custom_fields?: Record<string, unknown>;
  status?: string;
  created_at?: string;
}

export interface Contact {
  id: number;
  company_id?: number | null;
  name: string;
  email: string;
  phone?: string | null;
  title?: string | null;
  is_primary: boolean;
  tags: string[];
  segment?: string | null;
  custom_fields: Record<string, unknown>;
  created_at: string;
}

export interface LeadScoreBreakdown {
  rule: string;
  points: number;
  matched: boolean;
}

export interface Lead {
  id: number;
  company_name: string;
  contact_name?: string | null;
  email?: string | null;
  phone?: string | null;
  website?: string | null;
  industry?: string | null;
  source?: string | null;
  utm_source?: string | null;
  utm_medium?: string | null;
  utm_campaign?: string | null;
  status: string;
  score: number;
  score_breakdown?: LeadScoreBreakdown[];
  estimated_value?: number;
  owner_id?: number | null;
  owner_name?: string | null;
  converted_company_id?: number | null;
  converted_deal_id?: number | null;
  notes?: string | null;
  created_at: string;
}

export interface PipelineStage {
  id: number;
  name: string;
  slug: string;
  order_index: number;
  probability: number;
  color: string;
  max_age_days: number;
  is_won: boolean;
  is_lost: boolean;
}

export interface Deal {
  id: number;
  title: string;
  company_id?: number | null;
  company_name?: string | null;
  contact_id?: number | null;
  stage: string;
  value: number;
  currency: string;
  probability: number;
  weighted_value: number;
  health_score: number;
  stage_age_days: number;
  stage_warning: boolean;
  next_best_action: string;
  expected_close_date?: string | null;
  win_loss_reason?: string | null;
  owner_id?: number | null;
  created_at: string;
  updated_at?: string;
}

export interface Activity {
  id: number;
  entity_type: string;
  entity_id: number;
  company_id?: number | null;
  activity_type: 'call' | 'email' | 'meeting' | 'note' | 'system';
  subject: string;
  body?: string | null;
  mentions: string[];
  attachments: string[];
  actor_id?: number | null;
  actor_name?: string | null;
  occurred_at: string;
}

export interface TaskItem {
  id: number;
  title: string;
  description?: string | null;
  status: string;
  priority: 'low' | 'medium' | 'high' | 'urgent';
  due_date?: string | null;
  reminder_at?: string | null;
  recurrence?: string | null;
  project_id?: number | null;
  company_id?: number | null;
  deal_id?: number | null;
  parent_task_id?: number | null;
  parent_title?: string | null;
  subtasks?: TaskItem[];
  assignee_id?: number | null;
  assignee_name?: string | null;
  created_at: string;
}

export interface ProjectBrief {
  id: number;
  company_id?: number | null;
  title: string;
  goals?: string | null;
  scope?: string | null;
  tech_stack?: string[];
  budget?: number | null;
  currency: string;
  deadline?: string | null;
  status: string;
  share_token?: string | null;
  created_at: string;
}

export interface ProposalLineItem {
  description: string;
  qty: number;
  unit_price: number;
  total: number;
}

export interface Proposal {
  id: number;
  company_id: number;
  deal_id?: number | null;
  title: string;
  version: number;
  status: string;
  currency: string;
  line_items: ProposalLineItem[];
  milestones: Array<{ title: string; amount: number; due_days?: number }>;
  total_amount: number;
  share_token?: string | null;
  signed_by?: string | null;
  signed_at?: string | null;
  created_at: string;
}

export interface Project {
  id: number;
  company_id: number;
  company_name?: string | null;
  title: string;
  description?: string | null;
  status: string;
  health: 'on_track' | 'at_risk' | 'delayed';
  budget: number;
  actual_cost: number;
  currency: string;
  start_date?: string | null;
  due_date?: string | null;
  created_at: string;
}

export interface Invoice {
  id: number;
  company_id: number;
  company_name?: string | null;
  project_id?: number | null;
  invoice_number: string;
  status: string;
  currency: string;
  subtotal: number;
  tax_rate: number;
  tax_amount: number;
  total_amount: number;
  line_items: ProposalLineItem[];
  due_date?: string | null;
  issued_at: string;
}
