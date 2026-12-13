import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Save } from 'lucide-react';
import { api, getApiErrorMessage } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { AgencySelector } from '../components/AgencySelector';
import { PdfAttachmentUploader } from '../components/PdfAttachmentUploader';
import { LoadingSpinner } from '../components/LoadingSpinner';
import { toDateInputValue } from '../utils/formatters';

const PLATFORMS = ['EaseMyTrip', 'Airline Direct', 'Other B2B Portal', 'Other'];
const BOOKING_TYPES = ['B2B', 'B2C'];

export function BookingFormPage() {
  const { id } = useParams();
  const isEdit = Boolean(id);
  const navigate = useNavigate();
  const { user } = useAuth();
  const toast = useToast();

  const [loading, setLoading] = useState(isEdit);
  const [submitting, setSubmitting] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(null);
  const [error, setError] = useState('');

  const [form, setForm] = useState({
    passengerName: '',
    airlineName: '',
    pnr: '',
    alternativePnr: '',
    travelDate: '',
    bookingDate: new Date().toISOString().slice(0, 10),
    invoiceId: '',
    platform: 'EaseMyTrip',
    bookingType: 'B2B',
    bookedBy: user?.name || '',
    bookingAmount: '',
  });

  const [selectedAgency, setSelectedAgency] = useState(null);
  const [selectedFiles, setSelectedFiles] = useState([]);
  const [existingAttachments, setExistingAttachments] = useState([]);
  const [removedKeys, setRemovedKeys] = useState([]);

  useEffect(() => {
    if (!isEdit && user?.name) {
      setForm((prev) => (prev.bookedBy ? prev : { ...prev, bookedBy: user.name }));
    }
  }, [isEdit, user]);

  useEffect(() => {
    if (!isEdit) return;
    let active = true;
    async function loadBooking() {
      try {
        const res = await api.get(`/bookings/${id}`);
        if (!active) return;
        const b = res.data.booking;
        setForm({
          passengerName: b.passengerName || '',
          airlineName: b.airlineName || '',
          pnr: b.pnr || '',
          alternativePnr: b.alternativePnr || '',
          travelDate: toDateInputValue(b.travelDate),
          bookingDate: toDateInputValue(b.bookingDate),
          invoiceId: b.invoiceId || '',
          platform: b.platform || 'EaseMyTrip',
          bookingType: b.bookingType || 'B2B',
          bookedBy: b.bookedBy || '',
          bookingAmount: b.bookingAmount ?? '',
        });
        setSelectedAgency(b.agencyId || null);
        setExistingAttachments(b.attachments || []);
      } catch (err) {
        if (active) setError(getApiErrorMessage(err));
      } finally {
        if (active) setLoading(false);
      }
    }
    loadBooking();
    return () => {
      active = false;
    };
  }, [id, isEdit]);

  const toggleRemoveExisting = (key) => {
    setRemovedKeys((prev) =>
      prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]
    );
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (!selectedAgency?._id) {
      const msg = 'Please select or register a travel agency in Section B.';
      setError(msg);
      toast.error(msg);
      return;
    }

    const formData = new FormData();
    Object.entries(form).forEach(([key, value]) => {
      formData.append(key, String(value ?? '').trim());
    });
    formData.append('agencyId', selectedAgency._id);

    if (isEdit && removedKeys.length > 0) {
      formData.append('removedAttachmentPaths', JSON.stringify(removedKeys));
    }

    selectedFiles.forEach((file) => {
      formData.append('tickets', file);
    });

    setSubmitting(true);
    setUploadProgress(selectedFiles.length > 0 ? 0 : null);

    try {
      const config = {
        onUploadProgress: (evt) => {
          if (evt.total && selectedFiles.length > 0) {
            setUploadProgress(Math.round((evt.loaded * 100) / evt.total));
          }
        },
      };

      const res = isEdit
        ? await api.put(`/bookings/${id}`, formData, config)
        : await api.post('/bookings', formData, config);

      toast.success(isEdit ? 'Booking updated successfully.' : 'Booking created successfully.');
      navigate(`/bookings/${res.data.booking._id}`);
    } catch (err) {
      const msg = getApiErrorMessage(err);
      setError(msg);
      toast.error(msg);
    } finally {
      setSubmitting(false);
      setUploadProgress(null);
    }
  };

  if (loading) return <LoadingSpinner label="Loading booking details..." />;

  return (
    <div className="space-y-6 max-w-5xl mx-auto">
      <div className="flex items-center justify-between gap-4">
        <div>
          <button
            type="button"
            onClick={() => navigate(-1)}
            className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-500 hover:text-slate-800 mb-2"
          >
            <ArrowLeft className="h-4 w-4" /> Back
          </button>
          <h1 className="text-2xl font-bold text-slate-900">
            {isEdit ? 'Edit Flight Booking' : 'Add New Flight Booking'}
          </h1>
          <p className="text-sm text-slate-500">
            Enter flight details, attach ticket PDFs, and link a travel agency.
          </p>
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-6">
        {/* SECTION A */}
        <section className="rounded-xl border border-slate-200 bg-white shadow-sm overflow-hidden">
          <div className="border-b border-slate-200 bg-slate-50 px-6 py-4">
            <h2 className="text-base font-semibold text-navy-900">
              Section A: Flight and Booking Details
            </h2>
          </div>

          <div className="p-6 space-y-5">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">
                  Passenger Name <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={form.passengerName}
                  onChange={(e) => setForm({ ...form, passengerName: e.target.value })}
                  placeholder="Full passenger name"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-600 focus:outline-none focus:ring-1 focus:ring-blue-600"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">
                  Airline Name <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={form.airlineName}
                  onChange={(e) => setForm({ ...form, airlineName: e.target.value })}
                  placeholder="e.g. IndiGo, Air India"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-600 focus:outline-none focus:ring-1 focus:ring-blue-600"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">
                  PNR <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={form.pnr}
                  onChange={(e) => setForm({ ...form, pnr: e.target.value.toUpperCase() })}
                  placeholder="e.g. AB12CD"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono uppercase focus:border-blue-600 focus:outline-none focus:ring-1 focus:ring-blue-600"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">
                  Alternative PNR
                </label>
                <input
                  type="text"
                  value={form.alternativePnr}
                  onChange={(e) =>
                    setForm({ ...form, alternativePnr: e.target.value.toUpperCase() })
                  }
                  placeholder="Optional"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono uppercase focus:border-blue-600 focus:outline-none focus:ring-1 focus:ring-blue-600"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">
                  Travel Date <span className="text-red-500">*</span>
                </label>
                <input
                  type="date"
                  required
                  value={form.travelDate}
                  onChange={(e) => setForm({ ...form, travelDate: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-600 focus:outline-none focus:ring-1 focus:ring-blue-600"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">
                  Booking Date <span className="text-red-500">*</span>
                </label>
                <input
                  type="date"
                  required
                  value={form.bookingDate}
                  onChange={(e) => setForm({ ...form, bookingDate: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-600 focus:outline-none focus:ring-1 focus:ring-blue-600"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">
                  Bill Number / Invoice ID <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={form.invoiceId}
                  onChange={(e) => setForm({ ...form, invoiceId: e.target.value.toUpperCase() })}
                  placeholder="e.g. INV-2026-001"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm uppercase focus:border-blue-600 focus:outline-none focus:ring-1 focus:ring-blue-600"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">
                  Platform <span className="text-red-500">*</span>
                </label>
                <select
                  required
                  value={form.platform}
                  onChange={(e) => setForm({ ...form, platform: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-blue-600 focus:outline-none focus:ring-1 focus:ring-blue-600"
                >
                  {PLATFORMS.map((p) => (
                    <option key={p} value={p}>
                      {p}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">
                  Booking Type <span className="text-red-500">*</span>
                </label>
                <select
                  required
                  value={form.bookingType}
                  onChange={(e) => setForm({ ...form, bookingType: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-blue-600 focus:outline-none focus:ring-1 focus:ring-blue-600"
                >
                  {BOOKING_TYPES.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">
                  Booked By (Employee Name) <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={form.bookedBy}
                  onChange={(e) => setForm({ ...form, bookedBy: e.target.value })}
                  placeholder="Employee name"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-600 focus:outline-none focus:ring-1 focus:ring-blue-600"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">
                  Booking Amount (INR) <span className="text-red-500">*</span>
                </label>
                <input
                  type="number"
                  required
                  min="0"
                  step="0.01"
                  value={form.bookingAmount}
                  onChange={(e) => setForm({ ...form, bookingAmount: e.target.value })}
                  placeholder="0.00"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-600 focus:outline-none focus:ring-1 focus:ring-blue-600"
                />
              </div>
            </div>

            <div className="pt-2">
              <label className="block text-sm font-medium text-slate-700 mb-2">
                Attach Ticket PDFs
              </label>
              <PdfAttachmentUploader
                selectedFiles={selectedFiles}
                onFilesChange={setSelectedFiles}
                existingAttachments={existingAttachments}
                removedKeys={removedKeys}
                onToggleRemoveExisting={toggleRemoveExisting}
                uploadProgress={uploadProgress}
                onValidationError={(msg) => toast.error(msg)}
              />
            </div>
          </div>
        </section>

        {/* SECTION B */}
        <section className="rounded-xl border border-slate-200 bg-white shadow-sm">
          <div className="border-b border-slate-200 bg-slate-50 px-6 py-4 rounded-t-xl">
            <h2 className="text-base font-semibold text-navy-900">
              Section B: Travel Agency Details
            </h2>
          </div>
          <div className="p-6">
            <AgencySelector
              selectedAgency={selectedAgency}
              onSelect={setSelectedAgency}
            />
          </div>
        </section>

        <div className="flex items-center justify-end gap-3">
          <button
            type="button"
            onClick={() => navigate(-1)}
            className="rounded-lg border border-slate-300 bg-white px-5 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={submitting}
            className="inline-flex items-center gap-2 rounded-lg bg-blue-700 px-6 py-2.5 text-sm font-semibold text-white hover:bg-blue-800 disabled:opacity-50 shadow-sm"
          >
            <Save className="h-4 w-4" />
            {submitting
              ? 'Saving Booking...'
              : isEdit
              ? 'Update Booking'
              : 'Save Booking'}
          </button>
        </div>
      </form>
    </div>
  );
}
