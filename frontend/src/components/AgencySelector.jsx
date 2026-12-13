import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Building2, Check, Plus, Search, X } from 'lucide-react';
import { api, getApiErrorMessage } from '../services/api';
import { useDebounce } from '../hooks/useDebounce';
import { useToast } from '../context/ToastContext';

export function AgencyModal({ open, initialData = null, onClose, onSaved }) {
  const toast = useToast();
  const isEdit = Boolean(initialData?._id);

  const [form, setForm] = useState({
    agencyName: '',
    agencyCode: '',
    mobileNumber: '',
    email: '',
    address: '',
    gstNumber: '',
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (open) {
      setForm({
        agencyName: initialData?.agencyName || '',
        agencyCode: initialData?.agencyCode || '',
        mobileNumber: initialData?.mobileNumber || '',
        email: initialData?.email || '',
        address: initialData?.address || '',
        gstNumber: initialData?.gstNumber || '',
      });
      setError('');
    }
  }, [open, initialData]);

  if (!open) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSaving(true);
    try {
      const payload = {
        ...form,
        agencyCode: form.agencyCode.trim().toUpperCase(),
        gstNumber: form.gstNumber.trim().toUpperCase(),
      };
      const res = isEdit
        ? await api.put(`/agencies/${initialData._id}`, payload)
        : await api.post('/agencies', payload);
      toast.success(isEdit ? 'Agency updated successfully.' : 'New agency registered and selected.');
      onSaved(res.data.agency);
      onClose();
    } catch (err) {
      setError(getApiErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  return createPortal(
    <div className="!mt-0 fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 overflow-y-auto">
      <div className="w-full max-w-lg rounded-xl bg-white shadow-xl border border-slate-200 overflow-hidden">
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4 bg-slate-50">
          <h3 className="text-base font-semibold text-slate-900">
            {isEdit ? 'Edit Travel Agency' : 'Register New Travel Agency'}
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-200 hover:text-slate-700"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {error && (
            <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
              {error}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">
                Travel Agency Name <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                required
                value={form.agencyName}
                onChange={(e) => setForm({ ...form, agencyName: e.target.value })}
                placeholder="e.g. Sunrise Travels"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-600 focus:outline-none focus:ring-1 focus:ring-blue-600"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">
                Travel Agency Code <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                required
                value={form.agencyCode}
                onChange={(e) => setForm({ ...form, agencyCode: e.target.value.toUpperCase() })}
                placeholder="e.g. SUN01"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm uppercase focus:border-blue-600 focus:outline-none focus:ring-1 focus:ring-blue-600"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">
                Mobile Number <span className="text-red-500">*</span>
              </label>
              <input
                type="tel"
                required
                value={form.mobileNumber}
                onChange={(e) => setForm({ ...form, mobileNumber: e.target.value })}
                placeholder="e.g. 9876543210"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-600 focus:outline-none focus:ring-1 focus:ring-blue-600"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Email Address</label>
              <input
                type="email"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                placeholder="agency@example.com"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-600 focus:outline-none focus:ring-1 focus:ring-blue-600"
              />
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">GST Number</label>
            <input
              type="text"
              value={form.gstNumber}
              onChange={(e) => setForm({ ...form, gstNumber: e.target.value.toUpperCase() })}
              placeholder="e.g. 24ABCDE1234F1Z5"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm uppercase focus:border-blue-600 focus:outline-none focus:ring-1 focus:ring-blue-600"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Complete Address</label>
            <textarea
              rows={2}
              value={form.address}
              onChange={(e) => setForm({ ...form, address: e.target.value })}
              placeholder="Office number, building, street, city, state"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-600 focus:outline-none focus:ring-1 focus:ring-blue-600"
            />
          </div>

          <div className="flex justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-lg bg-blue-700 px-4 py-2 text-sm font-medium text-white hover:bg-blue-800 disabled:opacity-50"
            >
              {saving ? 'Saving...' : isEdit ? 'Save Changes' : 'Register Agency'}
            </button>
          </div>
        </form>
      </div>
    </div>,
    document.body
  );
}

export function AgencySelector({ selectedAgency, onSelect }) {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState([]);
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const containerRef = useRef(null);
  const debouncedQuery = useDebounce(query, 250);

  useEffect(() => {
    let active = true;
    async function search() {
      setLoading(true);
      try {
        const res = await api.get('/agencies/search', {
          params: { q: debouncedQuery },
        });
        if (active) setResults(res.data.agencies || []);
      } catch {
        if (active) setResults([]);
      } finally {
        if (active) setLoading(false);
      }
    }
    search();
    return () => {
      active = false;
    };
  }, [debouncedQuery]);

  useEffect(() => {
    function handleClickOutside(e) {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setDropdownOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleSelectAgency = (agency) => {
    onSelect(agency);
    setDropdownOpen(false);
    setQuery('');
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row gap-3 sm:items-end">
        <div className="flex-1 relative" ref={containerRef}>
          <label className="block text-sm font-medium text-slate-700 mb-1">
            Search Travel Agency (by Name or Code) <span className="text-red-500">*</span>
          </label>
          <div className="relative">
            <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
            <input
              type="text"
              value={query}
              onFocus={() => setDropdownOpen(true)}
              onChange={(e) => {
                setQuery(e.target.value);
                setDropdownOpen(true);
              }}
              placeholder="Type agency name or code (e.g. SUN01)..."
              className="w-full rounded-lg border border-slate-300 bg-white pl-9 pr-3 py-2 text-sm focus:border-blue-600 focus:outline-none focus:ring-1 focus:ring-blue-600"
            />
          </div>

          {dropdownOpen && (
            <div className="absolute z-30 mt-1 w-full rounded-lg border border-slate-200 bg-white shadow-lg max-h-60 overflow-y-auto">
              {loading ? (
                <div className="px-4 py-3 text-sm text-slate-500">Searching agencies...</div>
              ) : results.length === 0 ? (
                <div className="px-4 py-3 text-sm text-slate-500">
                  No matching agency found. Click &ldquo;Register New Agency&rdquo; to add one.
                </div>
              ) : (
                results.map((agency) => {
                  const isSelected = selectedAgency?._id === agency._id;
                  return (
                    <button
                      key={agency._id}
                      type="button"
                      onClick={() => handleSelectAgency(agency)}
                      className={`w-full text-left px-4 py-2.5 text-sm hover:bg-blue-50 flex items-center justify-between border-b border-slate-100 last:border-b-0 ${
                        isSelected ? 'bg-blue-50/70' : ''
                      }`}
                    >
                      <div>
                        <div className="font-medium text-slate-900">
                          {agency.agencyName}{' '}
                          <span className="ml-1.5 inline-flex items-center rounded bg-slate-100 px-1.5 py-0.5 text-xs font-semibold text-slate-700">
                            {agency.agencyCode}
                          </span>
                        </div>
                        <div className="text-xs text-slate-500 mt-0.5">
                          Mobile: {agency.mobileNumber}
                          {agency.gstNumber ? ` • GST: ${agency.gstNumber}` : ''}
                        </div>
                      </div>
                      {isSelected && <Check className="h-4 w-4 text-blue-700 shrink-0" />}
                    </button>
                  );
                })
              )}
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={() => setModalOpen(true)}
          className="inline-flex items-center justify-center gap-2 rounded-lg bg-navy-800 px-4 py-2 text-sm font-medium text-white hover:bg-navy-900 shrink-0"
        >
          <Plus className="h-4 w-4" />
          Register New Agency
        </button>
      </div>

      {selectedAgency ? (
        <div className="rounded-xl border border-blue-200 bg-blue-50/50 p-4">
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-center gap-2 text-sm font-semibold text-navy-900">
              <Building2 className="h-4 w-4 text-blue-700" />
              <span>{selectedAgency.agencyName}</span>
              <span className="rounded bg-blue-100 px-2 py-0.5 text-xs font-semibold text-blue-800">
                {selectedAgency.agencyCode}
              </span>
            </div>
            <button
              type="button"
              onClick={() => onSelect(null)}
              className="text-xs font-medium text-slate-500 hover:text-red-600"
            >
              Change
            </button>
          </div>
          <div className="mt-3 grid grid-cols-1 sm:grid-cols-3 gap-3 text-sm">
            <div>
              <span className="block text-xs text-slate-500">Mobile Number</span>
              <span className="font-medium text-slate-800">{selectedAgency.mobileNumber}</span>
            </div>
            <div>
              <span className="block text-xs text-slate-500">Email Address</span>
              <span className="font-medium text-slate-800">{selectedAgency.email || '—'}</span>
            </div>
            <div>
              <span className="block text-xs text-slate-500">GST Number</span>
              <span className="font-medium text-slate-800">{selectedAgency.gstNumber || '—'}</span>
            </div>
            <div className="sm:col-span-3">
              <span className="block text-xs text-slate-500">Complete Address</span>
              <span className="font-medium text-slate-800">{selectedAgency.address || '—'}</span>
            </div>
          </div>
        </div>
      ) : (
        <div className="rounded-lg border border-dashed border-slate-300 bg-slate-50 px-4 py-4 text-sm text-slate-500 text-center">
          No travel agency selected yet. Search above or register a new agency.
        </div>
      )}

      <AgencyModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        onSaved={(newAgency) => {
          onSelect(newAgency);
          setResults((prev) => [newAgency, ...prev.filter((a) => a._id !== newAgency._id)]);
        }}
      />
    </div>
  );
}
