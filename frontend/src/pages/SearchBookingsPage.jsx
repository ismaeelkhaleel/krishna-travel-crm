import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Search, RotateCcw, PlusCircle, ChevronLeft, ChevronRight } from 'lucide-react';
import { api, getApiErrorMessage } from '../services/api';
import { LoadingSpinner } from '../components/LoadingSpinner';
import { formatCurrency, formatUtcDate } from '../utils/formatters';

const EMPTY_FILTERS = {
  q: '',
  bookingType: '',
  bookingDateFrom: '',
  bookingDateTo: '',
  travelDateFrom: '',
  travelDateTo: '',
};

export function SearchBookingsPage() {
  const navigate = useNavigate();
  const [filters, setFilters] = useState(EMPTY_FILTERS);
  const [page, setPage] = useState(1);
  const [bookings, setBookings] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, limit: 15, total: 0, totalPages: 1 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const fetchBookings = async (targetPage = 1, activeFilters = filters) => {
    setLoading(true);
    setError('');
    try {
      const params = { page: targetPage, limit: 15 };
      Object.entries(activeFilters).forEach(([k, v]) => {
        if (String(v).trim()) params[k] = String(v).trim();
      });

      const res = await api.get('/bookings', { params });
      setBookings(res.data.bookings || []);
      setPagination(res.data.pagination || { page: 1, limit: 15, total: 0, totalPages: 1 });
    } catch (err) {
      setError(getApiErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchBookings(1, filters);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleSearch = (e) => {
    e.preventDefault();
    setPage(1);
    fetchBookings(1, filters);
  };

  const handleReset = () => {
    setFilters(EMPTY_FILTERS);
    setPage(1);
    fetchBookings(1, EMPTY_FILTERS);
  };

  const goToPage = (nextPage) => {
    setPage(nextPage);
    fetchBookings(nextPage, filters);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Search Bookings</h1>
          <p className="text-sm text-slate-500">
            Search by PNR, Alt PNR, Agency Name/Code, Invoice ID, or Mobile Number, and filter by Booking or Travel Date range.
          </p>
        </div>
        <Link
          to="/bookings/new"
          className="inline-flex items-center gap-2 rounded-lg bg-blue-700 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-800 shadow-sm self-start"
        >
          <PlusCircle className="h-4 w-4" />
          Add New Booking
        </Link>
      </div>

      {/* Search & Date Range Form */}
      <form
        onSubmit={handleSearch}
        className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm space-y-4"
      >
        <div className="flex flex-col md:flex-row gap-3">
          <div className="flex-1 relative">
            <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
            <input
              type="text"
              value={filters.q}
              onChange={(e) => setFilters({ ...filters, q: e.target.value })}
              placeholder="Search PNR, Alt PNR, Invoice ID, Agency Name, Code, or Mobile..."
              className="w-full rounded-lg border border-slate-300 pl-9 pr-3 py-2 text-sm focus:border-blue-600 focus:outline-none focus:ring-1 focus:ring-blue-600"
            />
          </div>

          <select
            value={filters.bookingType}
            onChange={(e) => setFilters({ ...filters, bookingType: e.target.value })}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-blue-600 focus:outline-none"
          >
            <option value="">All Types (B2B &amp; B2C)</option>
            <option value="B2B">B2B Only</option>
            <option value="B2C">B2C Only</option>
          </select>

          <button
            type="submit"
            className="rounded-lg bg-blue-700 px-5 py-2 text-sm font-semibold text-white hover:bg-blue-800"
          >
            Search
          </button>
        </div>

        {/* Date Range Filters */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-2 border-t border-slate-100">
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">
              Booking Date From
            </label>
            <input
              type="date"
              value={filters.bookingDateFrom}
              onChange={(e) => setFilters({ ...filters, bookingDateFrom: e.target.value })}
              className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm focus:border-blue-600 focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">
              Booking Date To
            </label>
            <input
              type="date"
              value={filters.bookingDateTo}
              onChange={(e) => setFilters({ ...filters, bookingDateTo: e.target.value })}
              className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm focus:border-blue-600 focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">
              Travel Date From
            </label>
            <input
              type="date"
              value={filters.travelDateFrom}
              onChange={(e) => setFilters({ ...filters, travelDateFrom: e.target.value })}
              className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm focus:border-blue-600 focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">
              Travel Date To
            </label>
            <input
              type="date"
              value={filters.travelDateTo}
              onChange={(e) => setFilters({ ...filters, travelDateTo: e.target.value })}
              className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm focus:border-blue-600 focus:outline-none"
            />
          </div>
        </div>

        <div className="flex items-center justify-between text-xs text-slate-500">
          <span>
            Showing {bookings.length} of {pagination.total} matching booking(s)
          </span>
          <button
            type="button"
            onClick={handleReset}
            className="inline-flex items-center gap-1 font-medium text-slate-600 hover:text-blue-700"
          >
            <RotateCcw className="h-3.5 w-3.5" /> Reset
          </button>
        </div>
      </form>

      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          {error}
        </div>
      )}

      {/* Results Table */}
      <div className="rounded-xl border border-slate-200 bg-white shadow-sm overflow-hidden">
        {loading ? (
          <LoadingSpinner label="Searching bookings..." />
        ) : bookings.length === 0 ? (
          <div className="py-12 px-4 text-center">
            <p className="text-base font-semibold text-slate-800">No bookings found</p>
            <p className="mt-1 text-sm text-slate-500">
              Try adjusting your search query or date range filters.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-3 font-semibold">Passenger Name</th>
                  <th className="px-4 py-3 font-semibold">PNR</th>
                  <th className="px-4 py-3 font-semibold">Agency</th>
                  <th className="px-4 py-3 font-semibold">Booking Date</th>
                  <th className="px-4 py-3 font-semibold">Travel Date</th>
                  <th className="px-4 py-3 font-semibold">Invoice ID</th>
                  <th className="px-4 py-3 font-semibold">Type</th>
                  <th className="px-4 py-3 font-semibold text-right">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {bookings.map((b) => (
                  <tr
                    key={b._id}
                    onClick={() => navigate(`/bookings/${b._id}`)}
                    className="cursor-pointer hover:bg-blue-50/40 transition-colors"
                  >
                    <td className="px-4 py-3 font-medium text-slate-900">
                      {b.passengerName}
                      <div className="text-xs font-normal text-slate-500">{b.airlineName}</div>
                    </td>
                    <td className="px-4 py-3 font-mono text-xs font-semibold text-slate-800">
                      {b.pnr}
                      {b.alternativePnr && (
                        <div className="text-[11px] text-slate-400">Alt: {b.alternativePnr}</div>
                      )}
                    </td>
                    <td className="px-4 py-3 text-slate-700">
                      <div className="font-medium">{b.agencyId?.agencyName || '—'}</div>
                      <div className="text-xs text-slate-500">
                        {b.agencyId?.agencyCode} • {b.agencyId?.mobileNumber}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-slate-600">{formatUtcDate(b.bookingDate)}</td>
                    <td className="px-4 py-3 text-slate-700 font-medium">{formatUtcDate(b.travelDate)}</td>
                    <td className="px-4 py-3 font-mono text-xs text-slate-700">{b.invoiceId}</td>
                    <td className="px-4 py-3">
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
                    <td className="px-4 py-3 text-right font-semibold text-slate-900">
                      {formatCurrency(b.bookingAmount)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* Pagination */}
        {pagination.totalPages > 1 && (
          <div className="flex items-center justify-between border-t border-slate-200 px-4 py-3 bg-slate-50 text-sm">
            <span className="text-slate-600">
              Page {page} of {pagination.totalPages}
            </span>
            <div className="flex gap-2">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => goToPage(page - 1)}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 disabled:opacity-50"
              >
                <ChevronLeft className="h-4 w-4" /> Previous
              </button>
              <button
                type="button"
                disabled={page >= pagination.totalPages}
                onClick={() => goToPage(page + 1)}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 disabled:opacity-50"
              >
                Next <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
