import { useRef, useState } from 'react';
import { FileText, Trash2, UploadCloud, RotateCcw } from 'lucide-react';
import { formatFileSize } from '../utils/formatters';

const MAX_FILE_SIZE_BYTES = 10 * 1024 * 1024;
const MAX_FILES = 10;

export function PdfAttachmentUploader({
  selectedFiles,
  onFilesChange,
  existingAttachments = [],
  removedKeys = [],
  onToggleRemoveExisting,
  uploadProgress = null,
  onValidationError,
}) {
  const inputRef = useRef(null);
  const [dragActive, setDragActive] = useState(false);

  const activeExistingCount = existingAttachments.filter(
    (att) => !removedKeys.includes(att.relativePath)
  ).length;
  const totalSelectedCount = activeExistingCount + selectedFiles.length;

  const processIncomingFiles = (fileList) => {
    const incoming = Array.from(fileList || []);
    if (incoming.length === 0) return;

    const errors = [];
    const validToAdd = [];

    for (const file of incoming) {
      const isPdf =
        file.type === 'application/pdf' ||
        file.name.toLowerCase().endsWith('.pdf');
      if (!isPdf) {
        errors.push(`"${file.name}" is not a PDF file.`);
        continue;
      }
      if (file.size > MAX_FILE_SIZE_BYTES) {
        errors.push(`"${file.name}" exceeds the 10 MB size limit.`);
        continue;
      }
      if (file.size === 0) {
        errors.push(`"${file.name}" is empty.`);
        continue;
      }
      const alreadyAdded = selectedFiles.some(
        (f) => f.name === file.name && f.size === file.size && f.lastModified === file.lastModified
      );
      if (alreadyAdded) {
        continue;
      }
      validToAdd.push(file);
    }

    const totalCount = activeExistingCount + selectedFiles.length + validToAdd.length;
    if (totalCount > MAX_FILES) {
      errors.push(`Maximum ${MAX_FILES} PDF attachments are allowed per booking.`);
      const allowedSlots = Math.max(0, MAX_FILES - activeExistingCount - selectedFiles.length);
      validToAdd.splice(allowedSlots);
    }

    if (errors.length > 0 && onValidationError) {
      errors.forEach((msg) => onValidationError(msg));
    }

    if (validToAdd.length > 0) {
      onFilesChange([...selectedFiles, ...validToAdd]);
    }
  };

  const handleFilePick = (e) => {
    const files = Array.from(e.target.files || []);
    e.target.value = '';
    processIncomingFiles(files);
  };

  const handleDrop = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
    processIncomingFiles(e.dataTransfer?.files);
  };

  const removeSelected = (index) => {
    onFilesChange(selectedFiles.filter((_, idx) => idx !== index));
  };

  return (
    <div className="space-y-4">
      <div
        onClick={() => inputRef.current?.click()}
        onDragOver={(e) => {
          e.preventDefault();
          e.stopPropagation();
          setDragActive(true);
        }}
        onDragLeave={(e) => {
          e.preventDefault();
          e.stopPropagation();
          setDragActive(false);
        }}
        onDrop={handleDrop}
        className={`cursor-pointer rounded-xl border-2 border-dashed p-6 text-center transition-colors ${
          dragActive
            ? 'border-blue-600 bg-blue-50'
            : 'border-slate-300 bg-slate-50 hover:border-blue-500 hover:bg-blue-50/40'
        }`}
      >
        <UploadCloud className="mx-auto h-8 w-8 text-blue-700" />
        <p className="mt-2 text-sm font-medium text-slate-800">
          Click or drag &amp; drop multiple ticket PDFs here
        </p>
        <p className="mt-1 text-xs text-slate-500">
          PDF only • Up to 10 MB per file • {totalSelectedCount} / {MAX_FILES} attachments selected
        </p>
        <input
          ref={inputRef}
          type="file"
          accept="application/pdf,.pdf"
          multiple
          onChange={handleFilePick}
          className="hidden"
        />
      </div>

      {uploadProgress !== null && (
        <div className="space-y-1">
          <div className="flex justify-between text-xs font-medium text-slate-700">
            <span>Uploading ticket PDFs...</span>
            <span>{uploadProgress}%</span>
          </div>
          <div className="h-2 w-full rounded-full bg-slate-200 overflow-hidden">
            <div
              className="h-full bg-blue-700 transition-all duration-200"
              style={{ width: `${uploadProgress}%` }}
            />
          </div>
        </div>
      )}

      {existingAttachments.length > 0 && (
        <div className="space-y-2">
          <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            Existing Attached Tickets ({activeExistingCount})
          </h4>
          <ul className="divide-y divide-slate-200 rounded-lg border border-slate-200 bg-white">
            {existingAttachments.map((att) => {
              const markedForRemoval = removedKeys.includes(att.relativePath);
              return (
                <li
                  key={att.relativePath}
                  className={`flex items-center justify-between px-3 py-2.5 text-sm ${
                    markedForRemoval ? 'bg-red-50/60 opacity-70' : ''
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <FileText className="h-4 w-4 text-red-600 shrink-0" />
                    <span className={`truncate font-medium ${markedForRemoval ? 'line-through text-slate-500' : 'text-slate-800'}`}>
                      {att.originalName}
                    </span>
                    <span className="text-xs text-slate-500 shrink-0">
                      ({formatFileSize(att.size)})
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => onToggleRemoveExisting(att.relativePath)}
                    className={`inline-flex items-center gap-1 rounded px-2 py-1 text-xs font-medium ${
                      markedForRemoval
                        ? 'text-blue-700 hover:bg-blue-50'
                        : 'text-red-600 hover:bg-red-50'
                    }`}
                  >
                    {markedForRemoval ? (
                      <>
                        <RotateCcw className="h-3.5 w-3.5" /> Keep
                      </>
                    ) : (
                      <>
                        <Trash2 className="h-3.5 w-3.5" /> Remove
                      </>
                    )}
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      )}

      {selectedFiles.length > 0 && (
        <div className="space-y-2">
          <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            New PDFs Ready to Upload ({selectedFiles.length})
          </h4>
          <ul className="divide-y divide-slate-200 rounded-lg border border-slate-200 bg-white">
            {selectedFiles.map((file, idx) => (
              <li
                key={`${file.name}-${file.size}-${idx}`}
                className="flex items-center justify-between px-3 py-2.5 text-sm"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <FileText className="h-4 w-4 text-blue-700 shrink-0" />
                  <span className="truncate font-medium text-slate-800">{file.name}</span>
                  <span className="text-xs text-slate-500 shrink-0">
                    ({formatFileSize(file.size)})
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => removeSelected(idx)}
                  className="inline-flex items-center gap-1 rounded px-2 py-1 text-xs font-medium text-red-600 hover:bg-red-50"
                >
                  <Trash2 className="h-3.5 w-3.5" /> Remove
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
