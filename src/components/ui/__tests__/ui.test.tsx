import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { Button, StatCard, DealHealthRing, computeDealHealth } from '@/components/ui';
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
});
