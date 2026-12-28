import { useEffect, useState, useCallback } from 'react';
import { Plus, Printer, CheckCircle2 } from 'lucide-react';
import { api } from '@/lib/api';
import { formatCurrency, formatDate } from '@/lib/formatters';
import type { Company, Invoice } from '@/types/crm';
import { PageHeader } from '@/components/layout';
import { DataTable, type DataTableColumn } from '@/components/data';
import { Logo } from '@/components/brand';
import { Button, Input, Select, Modal, StatCard, StatusBadge, Tabs, useToastStore } from '@/components/ui';
import { ErrorState } from '@/components/feedback';

interface FinanceSummary {
  currency: string;
  total_invoiced: number;
  total_paid: number;
  outstanding: number;
  total_expenses: number;
  net_profit: number;
  monthly_retainer_mrr: number;
}

interface RetainerRow {
  id: number;
  title: string;
  amount: number;
  currency: string;
  billing_cycle: string;
  status: string;
}

interface ExpenseRow {
  id: number;
  category: string;
  description: string;
  amount: number;
  currency: string;
  incurred_at: string;
}

export function FinanceV2Page() {
  const pushToast = useToastStore((s) => s.push);
  const [tab, setTab] = useState('invoices');
  const [summary, setSummary] = useState<FinanceSummary | null>(null);
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [retainers, setRetainers] = useState<RetainerRow[]>([]);
  const [expenses, setExpenses] = useState<ExpenseRow[]>([]);
  const [companies, setCompanies] = useState<Company[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [createOpen, setCreateOpen] = useState(false);
  const [previewInv, setPreviewInv] = useState<Invoice | null>(null);
  const [invForm, setInvForm] = useState({
    company_id: '',
    currency: 'INR',
    tax_rate: '18',
    desc: 'Milestone Engineering Delivery',
    amount: '200000',
  });

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [sum, inv, ret, exp, comps] = await Promise.all([
        api.get<FinanceSummary>('/finance-v2/summary'),
        api.get<Invoice[]>('/finance-v2/invoices'),
        api.get<RetainerRow[]>('/finance-v2/retainers'),
        api.get<ExpenseRow[]>('/finance-v2/expenses'),
        api.get<Company[]>('/crm/companies'),
      ]);
      setSummary(sum);
      setInvoices(inv);
      setRetainers(ret);
      setExpenses(exp);
      setCompanies(comps);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load finance data');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const invCols: DataTableColumn<Invoice>[] = [
    {
      key: 'number',
      header: 'Invoice #',
      render: (i) => (
        <div>
          <p className="font-mono font-semibold text-cv-text-primary">{i.invoice_number}</p>
          <p className="text-xs text-cv-text-muted">{i.company_name}</p>
        </div>
      ),
    },
    {
      key: 'subtotal',
      header: 'Subtotal + GST',
      align: 'right',
      render: (i) => (
        <div className="text-xs font-mono">
          <p>{formatCurrency(i.subtotal, i.currency)}</p>
          <p className="text-cv-text-muted">+{i.tax_rate}% tax ({formatCurrency(i.tax_amount, i.currency)})</p>
        </div>
      ),
    },
    {
      key: 'total',
      header: 'Total',
      align: 'right',
      render: (i) => <span className="font-mono font-bold">{formatCurrency(i.total_amount, i.currency)}</span>,
    },
    { key: 'status', header: 'Status', render: (i) => <StatusBadge status={i.status} /> },
    {
      key: 'actions',
      header: '',
      align: 'right',
      render: (i) => (
        <div className="inline-flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
          <Button size="sm" variant="ghost" icon={<Printer size={13} />} onClick={() => setPreviewInv(i)}>
            PDF
          </Button>
          {i.status !== 'paid' && (
            <Button
              size="sm"
              icon={<CheckCircle2 size={13} />}
              onClick={async () => {
                await api.post(`/finance-v2/invoices/${i.id}/pay`);
                pushToast({ title: `Recorded payment for ${i.invoice_number}`, variant: 'success' });
                void loadData();
              }}
            >
              Mark Paid
            </Button>
          )}
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Finance & Billing"
        subtitle="INR-first multi-currency invoicing with GST, recurring retainers, expenses, and branded PDF invoices."
        actions={
          <Button size="sm" icon={<Plus size={14} />} onClick={() => setCreateOpen(true)}>
            Create Invoice
          </Button>
        }
      />

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard label="Revenue Collected" value={formatCurrency(summary?.total_paid ?? 0, 'INR')} loading={loading} />
        <StatCard label="Outstanding" value={formatCurrency(summary?.outstanding ?? 0, 'INR')} loading={loading} />
        <StatCard label="Retainer MRR" value={formatCurrency(summary?.monthly_retainer_mrr ?? 0, 'INR')} loading={loading} />
        <StatCard label="Net Profit" value={formatCurrency(summary?.net_profit ?? 0, 'INR')} loading={loading} />
      </div>

      <Tabs
        activeTab={tab}
        onChange={setTab}
        tabs={[
          { id: 'invoices', label: 'Invoices', badge: invoices.length },
          { id: 'retainers', label: 'Retainers', badge: retainers.length },
          { id: 'expenses', label: 'Expenses', badge: expenses.length },
        ]}
      />

      {error ? (
        <ErrorState description={error} onRetry={() => void loadData()} />
      ) : tab === 'invoices' ? (
        <DataTable data={invoices} columns={invCols} keyField={(i) => i.id} loading={loading} onRowClick={setPreviewInv} />
      ) : tab === 'retainers' ? (
        <DataTable
          data={retainers}
          keyField={(r) => r.id}
          loading={loading}
          columns={[
            { key: 'title', header: 'Retainer', render: (r) => <span className="font-semibold">{r.title}</span> },
            { key: 'cycle', header: 'Cycle', render: (r) => <span className="capitalize">{r.billing_cycle}</span> },
            { key: 'amount', header: 'Amount', align: 'right', render: (r) => <span className="font-mono font-semibold">{formatCurrency(r.amount, r.currency)}</span> },
            { key: 'status', header: 'Status', render: (r) => <StatusBadge status={r.status} /> },
          ]}
        />
      ) : (
        <DataTable
          data={expenses}
          keyField={(e) => e.id}
          loading={loading}
          columns={[
            { key: 'category', header: 'Category', render: (e) => <span className="font-semibold">{e.category}</span> },
            { key: 'desc', header: 'Description', render: (e) => <span>{e.description}</span> },
            { key: 'date', header: 'Date', render: (e) => <span className="font-mono text-xs">{formatDate(e.incurred_at)}</span> },
            { key: 'amount', header: 'Amount', align: 'right', render: (e) => <span className="font-mono font-semibold">{formatCurrency(e.amount, e.currency)}</span> },
          ]}
        />
      )}

      {/* Create Invoice Modal */}
      <Modal isOpen={createOpen} onClose={() => setCreateOpen(false)} title="Create GST Invoice">
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            await api.post('/finance-v2/invoices', {
              company_id: Number(invForm.company_id) || companies[0]?.id || 1,
              currency: invForm.currency,
              tax_rate: Number(invForm.tax_rate) || 18,
              line_items: [{ description: invForm.desc, qty: 1, unit_price: Number(invForm.amount) || 100000 }],
            });
            setCreateOpen(false);
            pushToast({ title: 'Invoice issued with GST calculation', variant: 'success' });
            void loadData();
          }}
          className="space-y-4"
        >
          <Select
            label="Client Company"
            value={invForm.company_id}
            onChange={(e) => setInvForm({ ...invForm, company_id: e.target.value })}
            options={[{ label: 'Select client...', value: '' }, ...companies.map((c) => ({ label: c.name, value: c.id }))]}
          />
          <div className="grid grid-cols-2 gap-3">
            <Select
              label="Currency"
              value={invForm.currency}
              onChange={(e) => setInvForm({ ...invForm, currency: e.target.value })}
              options={[
                { label: 'INR (₹)', value: 'INR' },
                { label: 'USD ($)', value: 'USD' },
                { label: 'EUR (€)', value: 'EUR' },
              ]}
            />
            <Input label="GST / Tax (%)" type="number" value={invForm.tax_rate} onChange={(e) => setInvForm({ ...invForm, tax_rate: e.target.value })} />
          </div>
          <Input label="Line Item Description" required value={invForm.desc} onChange={(e) => setInvForm({ ...invForm, desc: e.target.value })} />
          <Input label="Amount (before tax)" type="number" required value={invForm.amount} onChange={(e) => setInvForm({ ...invForm, amount: e.target.value })} />
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="ghost" onClick={() => setCreateOpen(false)}>Cancel</Button>
            <Button type="submit">Issue Invoice</Button>
          </div>
        </form>
      </Modal>

      {/* Branded PDF Print Preview Modal */}
      <Modal
        isOpen={Boolean(previewInv)}
        onClose={() => setPreviewInv(null)}
        title={`Tax Invoice ${previewInv?.invoice_number || ''}`}
        maxWidth="xl"
        footer={
          <Button size="sm" icon={<Printer size={14} />} onClick={() => window.print()}>
            Print / Save PDF
          </Button>
        }
      >
        {previewInv && (
          <div className="space-y-6 p-4 rounded-2xl bg-cv-surface-solid text-cv-text-primary border border-cv-border print:bg-white print:text-slate-900 print:border-slate-200">
            <div className="flex items-start justify-between border-b border-cv-border print:border-slate-200 pb-4">
              <div>
                <Logo variant="full" size="md" />
                <p className="text-xs text-cv-text-muted print:text-slate-500 mt-1">codeVstudio Software Engineering Pvt. Ltd.</p>
              </div>
              <div className="text-right">
                <p className="text-lg font-mono font-bold">{previewInv.invoice_number}</p>
                <p className="text-xs text-cv-text-muted print:text-slate-500">Issued: {formatDate(previewInv.issued_at)}</p>
              </div>
            </div>
            <div>
              <p className="text-xs uppercase text-cv-text-muted print:text-slate-500">Billed To</p>
              <p className="font-semibold">{previewInv.company_name}</p>
            </div>
            <table className="w-full text-sm border-collapse">
              <thead>
                <tr className="border-b border-cv-border print:border-slate-200 text-xs text-cv-text-muted print:text-slate-500">
                  <th className="text-left py-2">Description</th>
                  <th className="text-right py-2">Amount</th>
                </tr>
              </thead>
              <tbody>
                {(previewInv.line_items || []).map((li, idx) => (
                  <tr key={idx} className="border-b border-cv-border-subtle print:border-slate-100">
                    <td className="py-2">{li.description}</td>
                    <td className="py-2 text-right font-mono">{formatCurrency(li.unit_price * (li.qty || 1), previewInv.currency)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <div className="space-y-1 text-sm text-right font-mono">
              <p>Subtotal: {formatCurrency(previewInv.subtotal, previewInv.currency)}</p>
              <p>GST ({previewInv.tax_rate}%): {formatCurrency(previewInv.tax_amount, previewInv.currency)}</p>
              <p className="text-base font-bold text-cv-primary print:text-[#002868]">Total: {formatCurrency(previewInv.total_amount, previewInv.currency)}</p>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
