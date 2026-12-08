'use client';

import { useState } from 'react';
import { SidebarInset, SidebarProvider } from '@/components/ui/sidebar';
import { CustomersTable } from '../../components/dashboard-01/customers-table';
import { DashboardCharts } from '../../components/dashboard-01/dashboard-charts';
import { DashboardHeader } from '../../components/dashboard-01/dashboard-header';
import { DashboardSidebar } from '../../components/dashboard-01/dashboard-sidebar';

/* The dashboard-01 page itself: the installed sidebar, header, charts and
   customers table, sharing the one period and range the header edits. */

type Period = 'day' | 'week' | 'month' | 'year';

export default function Page() {
  const [period, setPeriod] = useState<Period>('month');
  const [range, setRange] = useState({ from: '2025-10-17', to: '2025-11-16' });

  return (
    <SidebarProvider>
      <DashboardSidebar />
      <SidebarInset className="min-w-0">
        <DashboardHeader
          period={period}
          range={range}
          onPeriodChange={setPeriod}
          onRangeChange={setRange}
        />
        <DashboardCharts period={period} from={range.from} to={range.to} />
        <CustomersTable />
      </SidebarInset>
    </SidebarProvider>
  );
}
