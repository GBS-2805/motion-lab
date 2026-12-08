'use client';

import { ChevronDown, ChevronRight } from 'lucide-react';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Collapsible, CollapsibleContent } from '@/components/ui/collapsible';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { cn } from '@/lib/utils';

interface TableRowData {
  id: string;
  name: string;
  category: string;
  value: number;
  date: string;
  children?: TableRowData[];
}

const sampleData: TableRowData[] = [
  {
    id: '001',
    name: 'Project Alpha',
    category: 'Development',
    value: 45_000,
    date: '2024-01-15',
    children: [
      {
        id: '001-01',
        name: 'Frontend Module',
        category: 'Development',
        value: 15_000,
        date: '2024-01-16',
      },
      {
        id: '001-02',
        name: 'Backend Module',
        category: 'Development',
        value: 20_000,
        date: '2024-01-21',
      },
      {
        id: '001-03',
        name: 'Testing Suite',
        category: 'Development',
        value: 10_000,
        date: '2024-01-24',
      },
    ],
  },
  {
    id: '002',
    name: 'Marketing Campaign',
    category: 'Marketing',
    value: 28_500,
    date: '2024-01-18',
    children: [
      {
        id: '002-01',
        name: 'Social Media',
        category: 'Marketing',
        value: 12_000,
        date: '2024-01-19',
      },
      {
        id: '002-02',
        name: 'Email Marketing',
        category: 'Marketing',
        value: 8500,
        date: '2024-01-22',
      },
      {
        id: '002-03',
        name: 'SEO Optimization',
        category: 'Marketing',
        value: 8000,
        date: '2024-01-23',
      },
    ],
  },
  {
    id: '003',
    name: 'Infrastructure Upgrade',
    category: 'Operations',
    value: 67_200,
    date: '2024-01-20',
    children: [
      {
        id: '003-01',
        name: 'Cloud Migration',
        category: 'Operations',
        value: 35_000,
        date: '2024-01-21',
      },
      {
        id: '003-02',
        name: 'Security Enhancement',
        category: 'Operations',
        value: 32_200,
        date: '2024-01-24',
      },
    ],
  },
  {
    id: '004',
    name: 'Customer Support',
    category: 'Service',
    value: 19_800,
    date: '2024-01-25',
  },
];

interface AccordionRowProps {
  row: TableRowData;
  defaultOpen?: boolean;
}

function AccordionRow({ row, defaultOpen = false }: AccordionRowProps) {
  const [isOpen, setIsOpen] = useState(defaultOpen);
  const hasChildren = row.children && row.children.length > 0;

  return (
    <Collapsible
      onOpenChange={setIsOpen}
      open={isOpen}
      render={
        <TableBody className="[&_tr:last-child]:border-b last:[&_tr:last-child]:border-0" />
      }
    >
      <TableRow
        className={cn(
          'grid grid-cols-[32px_minmax(0,1fr)_auto] bg-muted/50 hover:bg-muted/50 sm:grid-cols-[40px_80px_180px_110px_100px_110px]',
          isOpen && 'border-b-0'
        )}
      >
        <TableCell className="p-0">
          <Button
            aria-label={isOpen ? 'Collapse row' : 'Expand row'}
            className={cn(
              'h-full w-full rounded-none p-2 text-muted-foreground transition-colors sm:p-3',
              hasChildren && 'hover:bg-transparent hover:text-foreground',
              !hasChildren && 'cursor-default opacity-30'
            )}
            disabled={!hasChildren}
            onClick={() => setIsOpen(!isOpen)}
            size="icon"
            variant="ghost"
          >
            {hasChildren ? (
              isOpen ? (
                <ChevronDown className="h-4 w-4 transition-transform duration-200" />
              ) : (
                <ChevronRight className="h-4 w-4 transition-transform duration-200" />
              )
            ) : (
              <div className="h-4 w-4" />
            )}
          </Button>
        </TableCell>
        <TableCell className="hidden p-3 font-medium font-mono text-muted-foreground text-sm sm:table-cell">
          {row.id}
        </TableCell>
        <TableCell className="whitespace-normal p-2 font-medium text-sm sm:p-3">{row.name}</TableCell>
        <TableCell className="hidden p-3 text-muted-foreground text-sm sm:table-cell">
          {row.category}
        </TableCell>
        <TableCell className="p-2 text-right font-mono font-semibold text-sm tabular-nums sm:p-3">
          ${row.value.toLocaleString()}
        </TableCell>
        <TableCell className="hidden p-3 text-muted-foreground text-sm sm:table-cell">
          {row.date}
        </TableCell>
      </TableRow>

      {hasChildren && (
        <TableRow className="grid grid-cols-[28px_minmax(0,1fr)_auto] border-b-0 hover:bg-transparent sm:grid-cols-[40px_80px_180px_110px_100px_110px]">
          <TableCell className="col-span-3 p-0 sm:col-span-6" colSpan={6}>
            <CollapsibleContent>
              <div className="w-full border-border border-b bg-muted/20">
                <Table>
                  <TableHeader>
                    <TableRow className="grid grid-cols-[28px_minmax(0,1fr)_auto] border-b-0 bg-muted/30 sm:grid-cols-[40px_80px_180px_110px_100px_110px]">
                      <TableHead className="flex h-7 items-center border-border border-y px-3 py-1.5 sm:flex" />
                      <TableHead className="hidden h-7 items-center border-border border-y px-3 py-1.5 text-xs sm:flex">
                        ID
                      </TableHead>
                      <TableHead className="flex h-7 items-center whitespace-normal border-border border-y px-2 py-1.5 text-xs">
                        Name
                      </TableHead>
                      <TableHead className="hidden h-7 items-center border-border border-y px-3 py-1.5 text-xs sm:flex">
                        Category
                      </TableHead>
                      <TableHead className="flex h-7 items-center justify-end border-border border-y px-2 py-1.5 text-right text-xs">
                        Value
                      </TableHead>
                      <TableHead className="hidden h-7 items-center border-border border-y px-3 py-1.5 text-xs sm:flex">
                        Date
                      </TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {row.children?.map((childRow) => (
                      <TableRow
                        className="grid grid-cols-[28px_minmax(0,1fr)_auto] sm:grid-cols-[40px_80px_180px_110px_100px_110px]"
                        key={childRow.id}
                      >
                        <TableCell className="px-2 py-2 sm:px-3" />
                        <TableCell className="hidden px-3 py-2 font-mono text-muted-foreground text-xs tabular-nums sm:table-cell">
                          {childRow.id}
                        </TableCell>
                        <TableCell className="whitespace-normal px-2 py-2 font-medium text-xs sm:px-3">
                          {childRow.name}
                        </TableCell>
                        <TableCell className="hidden px-3 py-2 text-muted-foreground text-xs sm:table-cell">
                          {childRow.category}
                        </TableCell>
                        <TableCell className="px-2 py-2 text-right font-mono font-semibold text-xs tabular-nums sm:px-3">
                          ${childRow.value.toLocaleString()}
                        </TableCell>
                        <TableCell className="hidden px-3 py-2 text-muted-foreground text-xs sm:table-cell">
                          {childRow.date}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            </CollapsibleContent>
          </TableCell>
        </TableRow>
      )}
    </Collapsible>
  );
}

export default function Table01() {
  return (
    <div className="w-full overflow-hidden rounded-lg border border-border bg-card shadow-sm">
      <div>
        <Table>
          <TableHeader>
            <TableRow className="grid grid-cols-[32px_minmax(0,1fr)_auto] bg-muted/50 sm:grid-cols-[40px_80px_180px_110px_100px_110px]">
              <TableHead className="p-2 sm:p-3" />
              <TableHead className="hidden p-3 font-semibold text-foreground text-sm sm:table-cell">
                ID
              </TableHead>
              <TableHead className="whitespace-normal p-2 font-semibold text-foreground text-sm sm:p-3">
                Name
              </TableHead>
              <TableHead className="hidden p-3 font-semibold text-foreground text-sm sm:table-cell">
                Category
              </TableHead>
              <TableHead className="p-2 text-right font-semibold text-foreground text-sm sm:p-3">
                Value
              </TableHead>
              <TableHead className="hidden p-3 font-semibold text-foreground text-sm sm:table-cell">
                Date
              </TableHead>
            </TableRow>
          </TableHeader>
          {sampleData.map((row, index) => (
            <AccordionRow defaultOpen={index === 0} key={row.id} row={row} />
          ))}
        </Table>
      </div>
    </div>
  );
}
