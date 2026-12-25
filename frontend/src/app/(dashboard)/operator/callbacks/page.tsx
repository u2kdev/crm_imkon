'use client';

import { useEffect, useState, useCallback, useMemo } from 'react';
import Link from 'next/link';
import { Card, Button, Badge, LoadingSpinner } from '@/components/ui';
import { operatorApi } from '@/lib/api';
import { formatDate } from '@/lib/utils';
import {
  Phone,
  Calendar,
  Clock,
  User,
  MapPin,
  ChevronRight,
  RefreshCw,
  AlertCircle,
} from 'lucide-react';

interface Lead {
  id: string;
  fullName: string;
  phone: string;
  age: number;
  status: string;
  callbackDate: string;
  country?: { name: string };
  job?: { title: string };
}

export default function OperatorCallbacksPage() {
  const [isLoading, setIsLoading] = useState(true);
  const [leads, setLeads] = useState<Lead[]>([]);
  const [filter, setFilter] = useState<'today' | 'upcoming' | 'overdue'>(
    'today',
  );

  const fetchCallbacks = useCallback(async () => {
    setIsLoading(true);
    try {
      const response = await operatorApi.getCallbacks({ limit: 500 });
      setLeads(response.data?.data || response.data || []);
    } catch (err) {
      console.error('Callbacks yuklashda xatolik:', err);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchCallbacks();
  }, [fetchCallbacks]);

  const isOverdue = (date: string) => new Date(date) < new Date();
  const isToday = (date: string) => {
    const d = new Date(date);
    const today = new Date();
    return d.toDateString() === today.toDateString();
  };

  const filterCounts = useMemo(
    () => ({
      today: leads.filter((l) => isToday(l.callbackDate)).length,
      upcoming: leads.filter(
        (l) => !isOverdue(l.callbackDate) && !isToday(l.callbackDate),
      ).length,
      overdue: leads.filter((l) => isOverdue(l.callbackDate)).length,
    }),
    [leads],
  );

  const filteredLeads = useMemo(
    () =>
      leads.filter((lead) => {
        if (filter === 'today') return isToday(lead.callbackDate);
        if (filter === 'overdue') return isOverdue(lead.callbackDate);
        return !isOverdue(lead.callbackDate) && !isToday(lead.callbackDate);
      }),
    [leads, filter],
  );

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-text-primary">
            Qayta qo'ng'iroqlar
          </h1>
          <p className="text-text-muted">Rejalashtirilgan qo'ng'iroqlar</p>
        </div>
        <Button variant="outline" onClick={fetchCallbacks}>
          <RefreshCw
            className={`h-4 w-4 mr-2 ${isLoading ? 'animate-spin' : ''}`}
          />
          Yangilash
        </Button>
      </div>
      <div className="flex gap-2">
        <button
          onClick={() => setFilter('today')}
          className={`px-4 py-2 rounded-xl font-medium transition ${
            filter === 'today'
              ? 'bg-[var(--accent-primary)] text-white'
              : 'bg-[var(--bg-surface)] text-text-muted hover:bg-[var(--bg-surface)]'
          }`}
        >
          Bugun ({filterCounts.today})
        </button>
        <button
          onClick={() => setFilter('upcoming')}
          className={`px-4 py-2 rounded-xl font-medium transition ${
            filter === 'upcoming'
              ? 'bg-[var(--accent-primary)] text-white'
              : 'bg-[var(--bg-surface)] text-text-muted hover:bg-[var(--bg-surface)]'
          }`}
        >
          Kelgusi ({filterCounts.upcoming})
        </button>
        <button
          onClick={() => setFilter('overdue')}
          className={`px-4 py-2 rounded-xl font-medium transition ${
            filter === 'overdue'
              ? 'bg-error text-white'
              : 'bg-[var(--bg-surface)] text-text-muted hover:bg-[var(--bg-surface)]'
          }`}
        >
          O'tib ketgan ({filterCounts.overdue})
        </button>
      </div>
      {isLoading ? (
        <div className="flex items-center justify-center h-48">
          <LoadingSpinner size="lg" />
        </div>
      ) : filteredLeads.length === 0 ? (
        <Card className="p-12 text-center">
          <Calendar className="h-12 w-12 text-text-muted mx-auto mb-4" />
          <h3 className="text-lg font-medium text-text-primary mb-2">
            Qo'ng'iroqlar yo'q
          </h3>
          <p className="text-text-muted">
            {filter === 'today' &&
              "Bugun uchun rejalashtirilgan qo'ng'iroqlar yo'q"}
            {filter === 'upcoming' && "Kelgusi kunlar uchun qo'ng'iroqlar yo'q"}
            {filter === 'overdue' && "O'tib ketgan qo'ng'iroqlar yo'q"}
          </p>
        </Card>
      ) : (
        <div className="space-y-3">
          {filteredLeads.map((lead) => (
            <Link key={lead.id} href={`/operator/leads/${lead.id}`}>
              <Card className="p-4 hover:shadow-lg transition cursor-pointer border-l-4 border-l-transparent hover:border-l-brand">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-4">
                    <div className="w-12 h-12 rounded-full bg-brand/10 flex items-center justify-center">
                      <User className="h-6 w-6 text-brand" />
                    </div>
                    <div>
                      <h4 className="font-semibold text-text-primary">
                        {lead.fullName}
                      </h4>
                      <div className="flex items-center gap-4 text-sm text-text-muted mt-1">
                        <span className="flex items-center gap-1">
                          <Phone className="h-3 w-3" />
                          {lead.phone}
                        </span>
                        {lead.country && (
                          <span className="flex items-center gap-1">
                            <MapPin className="h-3 w-3" />
                            {lead.country.name}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-4">
                    <div className="text-right">
                      <div
                        className={`flex items-center gap-2 ${
                          isOverdue(lead.callbackDate)
                            ? 'text-error'
                            : 'text-text-muted'
                        }`}
                      >
                        {isOverdue(lead.callbackDate) && (
                          <AlertCircle className="h-4 w-4" />
                        )}
                        <Clock className="h-4 w-4" />
                        <span className="text-sm font-medium">
                          {formatDate(lead.callbackDate)}
                        </span>
                      </div>
                      {isOverdue(lead.callbackDate) && (
                        <Badge variant="error" className="mt-1">
                          O'tib ketgan
                        </Badge>
                      )}
                    </div>
                    <ChevronRight className="h-5 w-5 text-text-muted" />
                  </div>
                </div>
              </Card>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
