import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Download,
  Edit,
  FileArchive,
  FileText,
  Trash2,
  Building2,
} from 'lucide-react';
import { api, getApiErrorMessage } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { LoadingSpinner } from '../components/LoadingSpinner';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { formatCurrency, formatFileSize, formatUtcDate } from '../utils/formatters';

export function BookingDetailsPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const toast = useToast();

  const [booking, setBooking] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const res = await api.get(`/bookings/${id}`);
        if (active) setBooking(res.data.booking);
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
  }, [id]);

  const handleDownloadPdf = (relativePath) => {
    const base = import.meta.env.VITE_API_BASE_URL || '/api';
    const url = `${base}/bookings/${id}/attachments/download?relativePath=${encodeURIComponent(relativePath)}`;
    window.open(url, '_blank', 'noopener,noreferrer');
  };

  const handleDownloadZip = () => {
    const base = import.meta.env.VITE_API_BASE_URL || '/api';
    window.open(`${base}/bookings/${id}/attachments/zip`, '_blank', 'noopener,noreferrer');
  };

  const handleDelete = async () => {
    setDeleting(true);
    try {
      await api.delete(`/bookings/${id}`);
      toast.success('Booking and all attached tickets permanently deleted.');
      navigate('/bookings/search', { replace: true });
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Failed to delete booking.'));
    } finally {
      setDeleting(false);
      setDeleteOpen(false);
    }
  };

  if (loading) return <LoadingSpinner label="Loading booking details..." />;

  if (error || !booking) {
    return (
      <div className="space-y-4">
        <button
          type="button"
          onClick={() => navigate('/bookings/search')}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-slate-900"
        >
          <ArrowLeft className="h-4 w-4" /> Back to Search
        </button>
        <div className="rounded-xl border border-red-200 bg-red-50 p-6 text-sm text-red-700">
          {error || 'Booking not found.'}
        </div>
      </div>
    );
  }

  const agency = booking.agencyId || {};
  const attachments = booking.attachments || [];

  return (
    <div className="space-y-6 max-w-5xl mx-auto">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <button
            type="button"
            onClick={() => navigate('/bookings/search')}
            className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-500 hover:text-slate-800 mb-2"
          >
            <ArrowLeft className="h-4 w-4" /> Back to Search
          </button>
          <div className="flex items-center gap-3">
            <h1 className="text-2xl font-bold text-slate-900">{booking.passengerName}</h1>
            <span
              className={`rounded px-2.5 py-0.5 text-xs font-bold ${
                booking.bookingType === 'B2B'
                  ? 'bg-emerald-100 text-emerald-800'
                  : 'bg-amber-100 text-amber-800'
              }`}
            >
              {booking.bookingType}
            </span>
          </div>
          <p className="text-sm text-slate-500 mt-0.5">
            PNR: <span className="font-mono font-semibold text-slate-800">{booking.pnr}</span> •{' '}
            Invoice: <span className="font-mono font-semibold text-slate-800">{booking.invoiceId}</span>
          </p>
        </div>

        <div className="flex flex-wrap gap-2.5">
          <Link
            to={`/bookings/${booking._id}/edit`}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            <Edit className="h-4 w-4" /> Edit Booking
          </Link>
          {user?.role === 'ADMIN' && (
            <button
              type="button"
              onClick={() => setDeleteOpen(true)}
              className="inline-flex items-center gap-2 rounded-lg bg-red-600 px-4 py-2 text-sm font-medium text-white hover:bg-red-700"
            >
              <Trash2 className="h-4 w-4" /> Delete Booking
            </button>
          )}
        </div>
      </div>

      {/* Flight & Booking Info */}
      <div className="rounded-xl border border-slate-200 bg-white shadow-sm overflow-hidden">
        <div className="border-b border-slate-200 bg-slate-50 px-6 py-4">
          <h2 className="text-base font-semibold text-navy-900">Flight &amp; Booking Information</h2>
        </div>
        <div className="p-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5 text-sm">
          <div>
            <span className="block text-xs text-slate-500">Passenger Name</span>
            <span className="font-semibold text-slate-900">{booking.passengerName}</span>
          </div>
          <div>
            <span className="block text-xs text-slate-500">Airline Name</span>
            <span className="font-semibold text-slate-900">{booking.airlineName}</span>
          </div>
          <div>
            <span className="block text-xs text-slate-500">PNR</span>
            <span className="font-mono font-semibold text-slate-900">{booking.pnr}</span>
          </div>
          <div>
            <span className="block text-xs text-slate-500">Alternative PNR</span>
            <span className="font-mono font-medium text-slate-800">
              {booking.alternativePnr || '—'}
            </span>
          </div>
          <div>
            <span className="block text-xs text-slate-500">Travel Date</span>
            <span className="font-semibold text-blue-700">{formatUtcDate(booking.travelDate)}</span>
          </div>
          <div>
            <span className="block text-xs text-slate-500">Booking Date</span>
            <span className="font-medium text-slate-800">{formatUtcDate(booking.bookingDate)}</span>
          </div>
          <div>
            <span className="block text-xs text-slate-500">Bill Number / Invoice ID</span>
            <span className="font-mono font-semibold text-slate-900">{booking.invoiceId}</span>
          </div>
          <div>
            <span className="block text-xs text-slate-500">Platform</span>
            <span className="font-medium text-slate-800">{booking.platform}</span>
          </div>
          <div>
            <span className="block text-xs text-slate-500">Booked By</span>
            <span className="font-medium text-slate-800">{booking.bookedBy}</span>
          </div>
          <div>
            <span className="block text-xs text-slate-500">Booking Amount</span>
            <span className="text-base font-bold text-slate-900">
              {formatCurrency(booking.bookingAmount)}
            </span>
          </div>
        </div>
      </div>

      {/* Agency Details */}
      <div className="rounded-xl border border-slate-200 bg-white shadow-sm overflow-hidden">
        <div className="border-b border-slate-200 bg-slate-50 px-6 py-4 flex items-center gap-2">
          <Building2 className="h-4 w-4 text-blue-700" />
          <h2 className="text-base font-semibold text-navy-900">Travel Agency Details</h2>
        </div>
        <div className="p-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5 text-sm">
          <div>
            <span className="block text-xs text-slate-500">Agency Name</span>
            <span className="font-semibold text-slate-900">{agency.agencyName || '—'}</span>
          </div>
          <div>
            <span className="block text-xs text-slate-500">Agency Code</span>
            <span className="font-mono font-semibold text-blue-800">
              {agency.agencyCode || '—'}
            </span>
          </div>
          <div>
            <span className="block text-xs text-slate-500">Mobile Number</span>
            <span className="font-medium text-slate-800">{agency.mobileNumber || '—'}</span>
          </div>
          <div>
            <span className="block text-xs text-slate-500">Email Address</span>
            <span className="font-medium text-slate-800">{agency.email || '—'}</span>
          </div>
          <div>
            <span className="block text-xs text-slate-500">GST Number</span>
            <span className="font-medium text-slate-800">{agency.gstNumber || '—'}</span>
          </div>
          <div className="sm:col-span-2 lg:col-span-3">
            <span className="block text-xs text-slate-500">Complete Address</span>
            <span className="font-medium text-slate-800">{agency.address || '—'}</span>
          </div>
        </div>
      </div>

      {/* Ticket PDFs */}
      <div className="rounded-xl border border-slate-200 bg-white shadow-sm overflow-hidden">
        <div className="border-b border-slate-200 bg-slate-50 px-6 py-4 flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-base font-semibold text-navy-900">
            Attached Ticket PDFs ({attachments.length})
          </h2>
          {attachments.length > 0 && (
            <button
              type="button"
              onClick={handleDownloadZip}
              className="inline-flex items-center gap-2 rounded-lg bg-navy-800 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-navy-900"
            >
              <FileArchive className="h-4 w-4" />
              Download All as ZIP
            </button>
          )}
        </div>

        <div className="p-6">
          {attachments.length === 0 ? (
            <p className="text-sm text-slate-500 text-center py-4">
              No ticket PDFs attached to this booking.
            </p>
          ) : (
            <ul className="divide-y divide-slate-200 rounded-lg border border-slate-200">
              {attachments.map((att) => (
                <li
                  key={att.relativePath}
                  className="flex items-center justify-between px-4 py-3 text-sm"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <FileText className="h-5 w-5 text-red-600 shrink-0" />
                    <div className="min-w-0">
                      <div className="font-medium text-slate-900 truncate">{att.originalName}</div>
                      <div className="text-xs text-slate-500">{formatFileSize(att.size)}</div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleDownloadPdf(att.relativePath)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 shrink-0"
                  >
                    <Download className="h-3.5 w-3.5" /> Download PDF
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      <ConfirmDialog
        open={deleteOpen}
        title="Delete Booking Permanently?"
        message="This will permanently delete this booking record and all attached ticket PDFs from disk storage. This action cannot be undone."
        confirmText="Delete Permanently"
        loading={deleting}
        onConfirm={handleDelete}
        onCancel={() => setDeleteOpen(false)}
      />
    </div>
  );
}
