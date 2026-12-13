import { useEffect, useState } from 'react';
import { Building2, Edit, Plus, Search } from 'lucide-react';
import { api, getApiErrorMessage } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useDebounce } from '../hooks/useDebounce';
import { AgencyModal } from '../components/AgencySelector';
import { LoadingSpinner } from '../components/LoadingSpinner';

export function AgenciesPage() {
  const { user } = useAuth();
  const [query, setQuery] = useState('');
  const debouncedQuery = useDebounce(query, 300);

  const [agencies, setAgencies] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingAgency, setEditingAgency] = useState(null);

  const loadAgencies = async (q = debouncedQuery) => {
    setLoading(true);
    setError('');
    try {
      const res = await api.get('/agencies', { params: { q, limit: 50 } });
      setAgencies(res.data.agencies || []);
    } catch (err) {
      setError(getApiErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAgencies(debouncedQuery);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debouncedQuery]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Travel Agencies</h1>
          <p className="text-sm text-slate-500">
            Master directory of registered B2B travel agencies. Agency records are never auto-deleted.
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setEditingAgency(null);
            setModalOpen(true);
          }}
          className="inline-flex items-center gap-2 rounded-lg bg-blue-700 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-800 shadow-sm self-start"
        >
          <Plus className="h-4 w-4" />
          Register New Agency
        </button>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="relative max-w-md">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search by agency name, code, or mobile..."
            className="w-full rounded-lg border border-slate-300 pl-9 pr-3 py-2 text-sm focus:border-blue-600 focus:outline-none focus:ring-1 focus:ring-blue-600"
          />
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          {error}
        </div>
      )}

      <div className="rounded-xl border border-slate-200 bg-white shadow-sm overflow-hidden">
        {loading ? (
          <LoadingSpinner label="Loading agencies..." />
        ) : agencies.length === 0 ? (
          <div className="py-12 px-4 text-center">
            <Building2 className="mx-auto h-8 w-8 text-slate-300" />
            <p className="mt-2 text-sm font-semibold text-slate-800">No agencies found</p>
            <p className="text-xs text-slate-500 mt-1">
              Register a new travel agency to get started.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-3 font-semibold">Agency Name</th>
                  <th className="px-4 py-3 font-semibold">Code</th>
                  <th className="px-4 py-3 font-semibold">Mobile</th>
                  <th className="px-4 py-3 font-semibold">Email</th>
                  <th className="px-4 py-3 font-semibold">GST Number</th>
                  {user?.role === 'ADMIN' && (
                    <th className="px-4 py-3 font-semibold text-right">Actions</th>
                  )}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {agencies.map((agency) => (
                  <tr key={agency._id} className="hover:bg-slate-50">
                    <td className="px-4 py-3">
                      <div className="font-medium text-slate-900">{agency.agencyName}</div>
                      {agency.address && (
                        <div className="text-xs text-slate-500 truncate max-w-xs">
                          {agency.address}
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3 font-mono text-xs font-semibold text-blue-800">
                      {agency.agencyCode}
                    </td>
                    <td className="px-4 py-3 text-slate-700">{agency.mobileNumber}</td>
                    <td className="px-4 py-3 text-slate-600">{agency.email || '—'}</td>
                    <td className="px-4 py-3 font-mono text-xs text-slate-600">
                      {agency.gstNumber || '—'}
                    </td>
                    {user?.role === 'ADMIN' && (
                      <td className="px-4 py-3 text-right">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingAgency(agency);
                            setModalOpen(true);
                          }}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100"
                        >
                          <Edit className="h-3.5 w-3.5" /> Edit
                        </button>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <AgencyModal
        open={modalOpen}
        initialData={editingAgency}
        onClose={() => setModalOpen(false)}
        onSaved={() => loadAgencies(debouncedQuery)}
      />
    </div>
  );
}
