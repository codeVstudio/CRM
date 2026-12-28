import { useEffect, useState } from 'react';
import { useAuthStore } from '../store/auth';
import { CompanySelector } from '../components/ui/CompanySelector';
import { 
  CreditCard, 
  Receipt, 
  FileCheck, 
  FileText, 
  Plus, 
  Building2,
  Download
} from 'lucide-react';
import { StatusBadge } from '../components/ui/Badge';
import { Modal } from '../components/ui/Modal';
import { EmptyState } from '../components/ui/EmptyState';
import { API_BASE_URL } from '../lib/api';

export function Finance() {
  const { token, user } = useAuthStore();
  const [proposals, setProposals] = useState<any[]>([]);
  const [contracts, setContracts] = useState<any[]>([]);
  const [invoices, setInvoices] = useState<any[]>([]);
  const [payments, setPayments] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedCompanyId, setSelectedCompanyId] = useState<number | undefined>(user?.company_id);
  const [activeTab, setActiveTab] = useState<'invoices' | 'contracts' | 'proposals' | 'payments'>('invoices');

  // Modal states for creating finance records
  const [invoiceModalOpen, setInvoiceModalOpen] = useState(false);
  const [invNumber, setInvNumber] = useState(`INV-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`);
  const [invAmount, setInvAmount] = useState('');
  const [invStatus, setInvStatus] = useState('sent');

  const [propModalOpen, setPropModalOpen] = useState(false);
  const [propTitle, setPropTitle] = useState('');
  const [propContent, setPropContent] = useState('');

  const activeCompanyId = user?.is_admin ? selectedCompanyId : user?.company_id;

  useEffect(() => {
    if (activeCompanyId) fetchData();
    else {
      setProposals([]);
      setContracts([]);
      setInvoices([]);
      setPayments([]);
      setLoading(false);
    }
  }, [activeCompanyId]);

  const fetchData = async () => {
    setLoading(true);
    try {
      const headers = { Authorization: `Bearer ${token}` };
      const [propRes, contRes, invRes, payRes] = await Promise.all([
        fetch(`${API_BASE_URL}/proposals?company_id=${activeCompanyId}`, { headers }),
        fetch(`${API_BASE_URL}/contracts?company_id=${activeCompanyId}`, { headers }),
        fetch(`${API_BASE_URL}/invoices?company_id=${activeCompanyId}`, { headers }),
        fetch(`${API_BASE_URL}/payments?company_id=${activeCompanyId}`, { headers })
      ]);
      
      if (propRes.ok) setProposals(await propRes.json());
      if (contRes.ok) setContracts(await contRes.json());
      if (invRes.ok) setInvoices(await invRes.json());
      if (payRes.ok) setPayments(await payRes.json());
    } finally {
      setLoading(false);
    }
  };

  const updateProposal = async (id: number, status: string) => {
    await fetch(`${API_BASE_URL}/proposals/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ status })
    });
    fetchData();
  };

  const signContract = async (id: number) => {
    await fetch(`${API_BASE_URL}/contracts/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ status: 'signed' })
    });
    fetchData();
  };

  const createInvoice = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeCompanyId || !invAmount) return;
    const amountInCents = Math.round(parseFloat(invAmount) * 100);
    await fetch(`${API_BASE_URL}/invoices`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({
        invoice_number: invNumber,
        company_id: activeCompanyId,
        subtotal: amountInCents,
        tax_amount: 0,
        total_amount: amountInCents,
        status: invStatus
      })
    });
    setInvoiceModalOpen(false);
    setInvAmount('');
    setInvNumber(`INV-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`);
    fetchData();
  };

  const createProposal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeCompanyId || !propTitle) return;
    await fetch(`${API_BASE_URL}/proposals`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({
        title: propTitle,
        content: propContent,
        company_id: activeCompanyId,
        status: 'sent'
      })
    });
    setPropModalOpen(false);
    setPropTitle('');
    setPropContent('');
    fetchData();
  };

  const formatCurrency = (cents: number) => {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      maximumFractionDigits: 0
    }).format(cents / 100);
  };

  // Aggregated totals
  const totalBilled = invoices.reduce((acc, inv) => acc + (inv.total_amount || 0), 0);
  const totalPaid = invoices.filter(inv => inv.status === 'paid').reduce((acc, inv) => acc + (inv.total_amount || 0), 0);
  const totalPending = totalBilled - totalPaid;

  return (
    <div className="space-y-6 pb-10">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">Finance & Billing</h1>
          <p className="text-sm text-slate-500 mt-1">
            Track enterprise invoices, client proposals, executed contracts, and payment remittances.
          </p>
        </div>

        {user?.is_admin && activeCompanyId && (
          <div className="flex items-center gap-2">
            <button
              onClick={() => setInvoiceModalOpen(true)}
              className="inline-flex items-center gap-2 px-3.5 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-semibold shadow-xs transition-colors"
            >
              <Plus size={14} />
              <span>Create Invoice</span>
            </button>
            <button
              onClick={() => setPropModalOpen(true)}
              className="inline-flex items-center gap-2 px-3.5 py-2 bg-white hover:bg-slate-50 border border-slate-200 text-slate-700 rounded-xl text-xs font-semibold shadow-2xs transition-colors"
            >
              <Plus size={14} />
              <span>New Proposal</span>
            </button>
          </div>
        )}
      </div>

      {/* Company Selector for Admin */}
      <CompanySelector 
        selectedId={selectedCompanyId} 
        onSelect={setSelectedCompanyId} 
      />

      {!activeCompanyId && user?.is_admin ? (
        <EmptyState
          title="Select a client company"
          description="Choose a company workspace from the filter above to view their financial ledger, invoices, and proposals."
          icon={<Building2 size={24} />}
        />
      ) : loading ? (
        <div className="p-12 text-center text-sm text-slate-400">Loading financial ledger...</div>
      ) : (
        <>
          {/* Top 3 Summary KPI Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="bg-white border border-slate-200/90 rounded-2xl p-5 shadow-xs">
              <span className="text-xs font-medium text-slate-500 block">Total Invoiced</span>
              <span className="text-2xl font-bold text-slate-900 tracking-tight mt-1 block">
                {formatCurrency(totalBilled)}
              </span>
              <span className="text-[11px] text-slate-400 mt-1 block">{invoices.length} total invoices issued</span>
            </div>

            <div className="bg-white border border-slate-200/90 rounded-2xl p-5 shadow-xs">
              <span className="text-xs font-medium text-emerald-600 block">Total Collected</span>
              <span className="text-2xl font-bold text-emerald-700 tracking-tight mt-1 block">
                {formatCurrency(totalPaid)}
              </span>
              <span className="text-[11px] text-emerald-600/70 mt-1 block">Settled remittances</span>
            </div>

            <div className="bg-white border border-slate-200/90 rounded-2xl p-5 shadow-xs">
              <span className="text-xs font-medium text-amber-600 block">Outstanding Balance</span>
              <span className="text-2xl font-bold text-amber-700 tracking-tight mt-1 block">
                {formatCurrency(totalPending)}
              </span>
              <span className="text-[11px] text-amber-600/70 mt-1 block">Awaiting client payment</span>
            </div>
          </div>

          {/* Navigation Tabs */}
          <div className="bg-white border border-slate-200/90 rounded-2xl overflow-hidden shadow-xs">
            <div className="flex items-center gap-2 p-3 border-b border-slate-100 overflow-x-auto bg-slate-50/50">
              <button
                onClick={() => setActiveTab('invoices')}
                className={`flex items-center gap-2 px-3.5 py-1.5 rounded-xl text-xs font-semibold transition-all ${
                  activeTab === 'invoices' 
                    ? 'bg-blue-600 text-white shadow-2xs' 
                    : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                <Receipt size={14} />
                <span>Invoices ({invoices.length})</span>
              </button>
              <button
                onClick={() => setActiveTab('contracts')}
                className={`flex items-center gap-2 px-3.5 py-1.5 rounded-xl text-xs font-semibold transition-all ${
                  activeTab === 'contracts' 
                    ? 'bg-blue-600 text-white shadow-2xs' 
                    : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                <FileCheck size={14} />
                <span>Contracts ({contracts.length})</span>
              </button>
              <button
                onClick={() => setActiveTab('proposals')}
                className={`flex items-center gap-2 px-3.5 py-1.5 rounded-xl text-xs font-semibold transition-all ${
                  activeTab === 'proposals' 
                    ? 'bg-blue-600 text-white shadow-2xs' 
                    : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                <FileText size={14} />
                <span>Proposals ({proposals.length})</span>
              </button>
              <button
                onClick={() => setActiveTab('payments')}
                className={`flex items-center gap-2 px-3.5 py-1.5 rounded-xl text-xs font-semibold transition-all ${
                  activeTab === 'payments' 
                    ? 'bg-blue-600 text-white shadow-2xs' 
                    : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                <CreditCard size={14} />
                <span>Payments ({payments.length})</span>
              </button>
            </div>

            {/* Invoices List */}
            {activeTab === 'invoices' && (
              <div className="p-0">
                {invoices.length === 0 ? (
                  <EmptyState
                    title="No invoices generated"
                    description="Invoices created for deliverables and milestones will appear here."
                    actionText={user?.is_admin ? "Create First Invoice" : undefined}
                    onAction={() => setInvoiceModalOpen(true)}
                  />
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead>
                        <tr className="border-b border-slate-100 text-slate-400 font-semibold tracking-wider uppercase text-[10px] bg-slate-50/60">
                          <th className="py-3 px-5">INVOICE #</th>
                          <th className="py-3 px-4">STATUS</th>
                          <th className="py-3 px-4">DATE</th>
                          <th className="py-3 px-4 text-right">AMOUNT</th>
                          <th className="py-3 px-5 text-right">ACTION</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 text-slate-600">
                        {invoices.map((inv) => (
                          <tr key={inv.id} className="hover:bg-slate-50/70 transition-colors">
                            <td className="py-3.5 px-5 font-semibold text-slate-900">
                              {inv.invoice_number}
                            </td>
                            <td className="py-3.5 px-4">
                              <StatusBadge status={inv.status} />
                            </td>
                            <td className="py-3.5 px-4 text-slate-400">
                              {new Date(inv.created_at).toLocaleDateString()}
                            </td>
                            <td className="py-3.5 px-4 text-right font-bold text-slate-900">
                              {formatCurrency(inv.total_amount)}
                            </td>
                            <td className="py-3.5 px-5 text-right">
                              <button 
                                onClick={() => window.print()}
                                className="inline-flex items-center gap-1 text-xs text-blue-600 hover:text-blue-700 font-semibold"
                              >
                                <Download size={13} />
                                <span>Download PDF</span>
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            )}

            {/* Contracts List */}
            {activeTab === 'contracts' && (
              <div className="p-0">
                {contracts.length === 0 ? (
                  <EmptyState
                    title="No contracts found"
                    description="Executed service agreements and statements of work will appear here."
                  />
                ) : (
                  <div className="divide-y divide-slate-100">
                    {contracts.map((c) => (
                      <div key={c.id} className="p-5 flex items-center justify-between hover:bg-slate-50/70 transition-colors">
                        <div>
                          <h4 className="text-sm font-semibold text-slate-900">{c.title}</h4>
                          <span className="text-xs text-slate-400 block mt-0.5">
                            Created {new Date(c.created_at).toLocaleDateString()}
                          </span>
                        </div>
                        <div className="flex items-center gap-3">
                          <StatusBadge status={c.status} />
                          {c.status !== 'signed' && (
                            <button
                              onClick={() => signContract(c.id)}
                              className="px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-semibold shadow-xs"
                            >
                              Sign Contract
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* Proposals List */}
            {activeTab === 'proposals' && (
              <div className="p-0">
                {proposals.length === 0 ? (
                  <EmptyState
                    title="No proposals found"
                    description="Scoping proposals and service estimates will be listed here."
                    actionText={user?.is_admin ? "Draft Proposal" : undefined}
                    onAction={() => setPropModalOpen(true)}
                  />
                ) : (
                  <div className="divide-y divide-slate-100">
                    {proposals.map((p) => (
                      <div key={p.id} className="p-5 flex items-start justify-between gap-4 hover:bg-slate-50/70 transition-colors">
                        <div>
                          <h4 className="text-sm font-semibold text-slate-900">{p.title}</h4>
                          {p.content && (
                            <p className="text-xs text-slate-500 mt-1 max-w-xl line-clamp-2">{p.content}</p>
                          )}
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <StatusBadge status={p.status} />
                          {p.status === 'sent' && (
                            <>
                              <button
                                onClick={() => updateProposal(p.id, 'accepted')}
                                className="px-2.5 py-1 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-semibold"
                              >
                                Accept
                              </button>
                              <button
                                onClick={() => updateProposal(p.id, 'rejected')}
                                className="px-2.5 py-1 bg-rose-600 hover:bg-rose-700 text-white rounded-lg text-xs font-semibold"
                              >
                                Reject
                              </button>
                            </>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* Payments List */}
            {activeTab === 'payments' && (
              <div className="p-0">
                {payments.length === 0 ? (
                  <EmptyState
                    title="No payments recorded"
                    description="Remittance records and bank transfers will appear here upon invoice settlement."
                  />
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead>
                        <tr className="border-b border-slate-100 text-slate-400 font-semibold tracking-wider uppercase text-[10px] bg-slate-50/60">
                          <th className="py-3 px-5">TRANSACTION ID</th>
                          <th className="py-3 px-4">METHOD</th>
                          <th className="py-3 px-4">DATE</th>
                          <th className="py-3 px-5 text-right">AMOUNT</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 text-slate-600">
                        {payments.map((pay) => (
                          <tr key={pay.id} className="hover:bg-slate-50/70 transition-colors">
                            <td className="py-3.5 px-5 font-semibold text-slate-900">
                              PAY-{pay.id}
                            </td>
                            <td className="py-3.5 px-4 capitalize">
                              {pay.payment_method || 'Bank Transfer'}
                            </td>
                            <td className="py-3.5 px-4 text-slate-400">
                              {new Date(pay.payment_date || pay.created_at).toLocaleDateString()}
                            </td>
                            <td className="py-3.5 px-5 text-right font-bold text-emerald-700">
                              {formatCurrency(pay.amount)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            )}
          </div>
        </>
      )}

      {/* Invoice Modal */}
      <Modal
        isOpen={invoiceModalOpen}
        onClose={() => setInvoiceModalOpen(false)}
        title="Create New Invoice"
        footer={
          <button
            onClick={createInvoice}
            className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-semibold shadow-xs"
          >
            Issue Invoice
          </button>
        }
      >
        <form onSubmit={createInvoice} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
              Invoice Number
            </label>
            <input
              type="text"
              required
              value={invNumber}
              onChange={(e) => setInvNumber(e.target.value)}
              className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
              Total Amount (₹ / $)
            </label>
            <input
              type="number"
              step="0.01"
              required
              placeholder="e.g. 48000.00"
              value={invAmount}
              onChange={(e) => setInvAmount(e.target.value)}
              className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
              Initial Status
            </label>
            <select
              value={invStatus}
              onChange={(e) => setInvStatus(e.target.value)}
              className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm outline-none"
            >
              <option value="sent">Sent (Awaiting Payment)</option>
              <option value="paid">Paid (Settled)</option>
              <option value="draft">Draft</option>
            </select>
          </div>
        </form>
      </Modal>

      {/* Proposal Modal */}
      <Modal
        isOpen={propModalOpen}
        onClose={() => setPropModalOpen(false)}
        title="Draft Client Proposal"
        footer={
          <button
            onClick={createProposal}
            className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-semibold shadow-xs"
          >
            Send Proposal
          </button>
        }
      >
        <form onSubmit={createProposal} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
              Proposal Title
            </label>
            <input
              type="text"
              required
              placeholder="e.g. Enterprise Cloud Migration Proposal"
              value={propTitle}
              onChange={(e) => setPropTitle(e.target.value)}
              className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
              Scope of Work & Deliverables
            </label>
            <textarea
              rows={4}
              placeholder="Detail the technical specifications, delivery timeline, and commercials..."
              value={propContent}
              onChange={(e) => setPropContent(e.target.value)}
              className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
            />
          </div>
        </form>
      </Modal>
    </div>
  );
}
