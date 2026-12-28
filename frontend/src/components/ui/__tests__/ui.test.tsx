import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { Button, StatCard, DealHealthRing, computeDealHealth, Input } from '@/components/ui';
import { formatCurrency } from '@/lib/formatters';

describe('Milestone 1 Shared UI & Formatters', () => {
  it('formats INR currency cleanly', () => {
    expect(formatCurrency(250000, 'INR')).toContain('2,50,000');
  });

  it('renders Button and StatCard', () => {
    render(
      <div>
        <Button>Save Lead</Button>
        <StatCard label="Revenue" value="₹12,50,000" delta="+14%" deltaType="up" />
      </div>
    );
    expect(screen.getByText('Save Lead')).toBeInTheDocument();
    expect(screen.getByText('Revenue')).toBeInTheDocument();
    expect(screen.getByText('₹12,50,000')).toBeInTheDocument();
  });

  it('computes deal health score within 0-100', () => {
    const res = computeDealHealth({
      activityRecencyDays: 1,
      stageAgeDays: 4,
      valueScore: 22,
      responseTimeHours: 3,
    });
    expect(res.score).toBeGreaterThanOrEqual(70);
    expect(res.label).toBe('Healthy');

    render(<DealHealthRing score={res.score} showLabel />);
    expect(screen.getByText('Healthy')).toBeInTheDocument();
  });

  it('opens an interactive calendar popover for Input type="date" and emits YYYY-MM-DD', () => {
    const onChange = vi.fn();
    render(<Input label="Start Date" type="date" value="2026-12-10" onChange={onChange} />);

    const trigger = screen.getByRole('button', { name: /Start Date/i });
    fireEvent.click(trigger);

    expect(screen.getByRole('dialog', { name: /Choose date/i })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: '15' }));

    expect(onChange).toHaveBeenCalledWith(
      expect.objectContaining({ target: expect.objectContaining({ value: '2026-12-15' }) })
    );
  });
});
