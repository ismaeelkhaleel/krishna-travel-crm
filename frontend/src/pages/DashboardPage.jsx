import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Ticket,
  Building2,
  Briefcase,
  UserCheck,
  PlusCircle,
  Calendar,
  TrendingUp,
  AlertTriangle,
} from 'lucide-react';
import { api, getApiErrorMessage } from '../services/api';
import { LoadingSpinner } from '../components/LoadingSpinner';
import { formatCurrency, formatUtcDate } from '../utils/formatters';

export function DashboardPage() {
  const navigate = useNavigate();
  const [data, setData] = useState(null);
  const [usage, setUsage] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const [statsRes, usageRes] = await Promise.all([
          api.get('/dashboard/stats'),
          api.get('/dashboard/storage-usage').catch(() => ({ data: { usage: null } })),
        ]);
        if (active) {
          setData(statsRes.data);
          setUsage(usageRes.data?.usage || null);
        }
      } catch (err) {
        if (active) setError(getApiErrorMessage(err));
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, []);

  if (loading) return <LoadingSpinner label="Loading dashboard..." />;

  if (error) {
    return (
      <div className="rounded-xl border border-red-200 bg-red-50 p-6 text-sm text-red-700">
        {error}
      </div>
    );
  }

  const stats = data?.stats || {
    totalBookings: 0,
    totalAgencies: 0,
    totalB2BBookings: 0,
    totalB2CBookings: 0,
  };

  const statCards = [
    {
      label: 'Total Bookings',
      value: stats.totalBookings,
      icon: Ticket,
      color: 'bg-blue-50 text-blue-700',
    },
    {
      label: 'Total Agencies',
      value: stats.totalAgencies,
      icon: Building2,
      color: 'bg-indigo-50 text-indigo-700',
    },
    {
      label: 'Total B2B Bookings',
      value: stats.totalB2BBookings,
      icon: Briefcase,
      color: 'bg-emerald-50 text-emerald-700',
    },
    {
      label: 'Total B2C Bookings',
      value: stats.totalB2CBookings,
      icon: UserCheck,
      color: 'bg-amber-50 text-amber-700',
    },
  ];

  const activity = data?.bookingActivity || [];
  const maxActivity = Math.max(1, ...activity.map((a) => a.count));

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Dashboard</h1>
          <p className="text-sm text-slate-500">
            Overview of active flight bookings, travel agencies, and upcoming departures.
          </p>
        </div>
        <div className="flex flex-wrap gap-3">
          <Link
            to="/bookings/new"
            className="inline-flex items-center gap-2 rounded-lg bg-blue-700 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-800 shadow-sm"
          >
            <PlusCircle className="h-4 w-4" />
            Quick Add Booking
          </Link>
        </div>
      </div>

      {/* Stat Cards */}
      {usage && (usage.warningLevel === 'WARNING' || usage.warningLevel === 'CRITICAL') && (
        <div
          className={`flex items-start gap-3 rounded-xl border p-4 text-sm ${
            usage.warningLevel === 'CRITICAL'
              ? 'border-red-200 bg-red-50 text-red-900'
              : 'border-amber-200 bg-amber-50 text-amber-900'
          }`}
        >
          <AlertTriangle className="h-5 w-5 shrink-0 mt-0.5" />
          <div>
            <div className="font-semibold">Low Disk Space Alert</div>
            <p className="mt-0.5 text-xs">{usage.warningMessage}</p>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {statCards.map((card) => {
          const Icon = card.icon;
          return (
            <div
              key={card.label}
              className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm"
            >
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium text-slate-500">{card.label}</span>
                <div className={`rounded-lg p-2 ${card.color}`}>
                  <Icon className="h-5 w-5" />
                </div>
              </div>
              <div className="mt-3 text-3xl font-bold text-slate-900">{card.value}</div>
            </div>
          );
        })}
      </div>

      {/* Activity + Upcoming Travel */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center gap-2 mb-4">
            <TrendingUp className="h-4 w-4 text-blue-700" />
            <h2 className="text-base font-semibold text-slate-900">
              Booking Activity (Last 7 Days)
            </h2>
          </div>
          <div className="space-y-3">
            {activity.map((day) => (
              <div key={day.date} className="flex items-center gap-3 text-xs">
                <span className="w-20 text-slate-500 shrink-0">{formatUtcDate(day.date)}</span>
                <div className="flex-1 h-2.5 rounded-full bg-slate-100 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-blue-600"
                    style={{ width: `${(day.count / maxActivity) * 100}%` }}
                  />
                </div>
                <span className="w-6 text-right font-semibold text-slate-700">{day.count}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="lg:col-span-2 rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <Calendar className="h-4 w-4 text-blue-700" />
              <h2 className="text-base font-semibold text-slate-900">Upcoming Travel Dates</h2>
            </div>
            <Link to="/bookings/search" className="text-xs font-medium text-blue-700 hover:underline">
              View all
            </Link>
          </div>
          {data?.upcomingTravelBookings?.length === 0 ? (
            <p className="text-sm text-slate-500 py-6 text-center">
              No upcoming travel dates found.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 text-xs uppercase text-slate-500">
                    <th className="pb-2 font-medium">Travel Date</th>
                    <th className="pb-2 font-medium">Passenger</th>
                    <th className="pb-2 font-medium">PNR</th>
                    <th className="pb-2 font-medium">Airline</th>
                    <th className="pb-2 font-medium">Agency</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {data.upcomingTravelBookings.map((b) => (
                    <tr
                      key={b._id}
                      onClick={() => navigate(`/bookings/${b._id}`)}
                      className="cursor-pointer hover:bg-slate-50"
                    >
                      <td className="py-2.5 font-medium text-blue-700">
                        {formatUtcDate(b.travelDate)}
                      </td>
                      <td className="py-2.5 text-slate-900">{b.passengerName}</td>
                      <td className="py-2.5 font-mono text-xs font-semibold text-slate-700">
                        {b.pnr}
                      </td>
                      <td className="py-2.5 text-slate-600">{b.airlineName}</td>
                      <td className="py-2.5 text-slate-600">
                        {b.agencyId?.agencyName || '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {/* Recent Bookings */}
      <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-base font-semibold text-slate-900">Recent Bookings</h2>
          <Link to="/bookings/search" className="text-xs font-medium text-blue-700 hover:underline">
            Search all bookings
          </Link>
        </div>

        {data?.recentBookings?.length === 0 ? (
          <p className="text-sm text-slate-500 py-8 text-center">
            No bookings recorded yet. Click &ldquo;Quick Add Booking&rdquo; to create your first booking.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-xs uppercase text-slate-500">
                  <th className="pb-2 font-medium">Passenger</th>
                  <th className="pb-2 font-medium">PNR</th>
                  <th className="pb-2 font-medium">Agency</th>
                  <th className="pb-2 font-medium">Travel Date</th>
                  <th className="pb-2 font-medium">Type</th>
                  <th className="pb-2 font-medium text-right">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data.recentBookings.map((b) => (
                  <tr
                    key={b._id}
                    onClick={() => navigate(`/bookings/${b._id}`)}
                    className="cursor-pointer hover:bg-slate-50"
                  >
                    <td className="py-3 font-medium text-slate-900">{b.passengerName}</td>
                    <td className="py-3 font-mono text-xs font-semibold text-slate-700">
                      {b.pnr}
                    </td>
                    <td className="py-3 text-slate-600">
                      {b.agencyId?.agencyName}{' '}
                      {b.agencyId?.agencyCode ? (
                        <span className="text-xs text-slate-400">({b.agencyId.agencyCode})</span>
                      ) : null}
                    </td>
                    <td className="py-3 text-slate-600">{formatUtcDate(b.travelDate)}</td>
                    <td className="py-3">
                      <span
                        className={`inline-flex rounded px-2 py-0.5 text-xs font-semibold ${
                          b.bookingType === 'B2B'
                            ? 'bg-emerald-50 text-emerald-700'
                            : 'bg-amber-50 text-amber-700'
                        }`}
                      >
                        {b.bookingType}
                      </span>
                    </td>
                    <td className="py-3 text-right font-semibold text-slate-900">
                      {formatCurrency(b.bookingAmount)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
