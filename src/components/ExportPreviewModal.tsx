import { FileDown, FileSpreadsheet, X } from 'lucide-react';

export type ExportFormat = 'pdf' | 'excel';

export interface ExportPreviewData {
  format: ExportFormat;
  title: string;
  subtitle: string;
  fileName: string;
  summary?: { label: string; value: string }[];
  columns: string[];
  rows: (string | number)[][];
  onConfirmDownload: () => void;
}

interface ExportPreviewModalProps {
  data: ExportPreviewData | null;
  onClose: () => void;
}

export function ExportPreviewModal({ data, onClose }: ExportPreviewModalProps) {
  if (!data) return null;

  const isPdf = data.format === 'pdf';

  const handleDownload = () => {
    data.onConfirmDownload();
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center bg-[#191C21]/55 p-4 backdrop-blur-[2px]"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="export-preview-title"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="animate-fade-in flex max-h-[88vh] w-full max-w-3xl flex-col overflow-hidden rounded-xl bg-white shadow-2xl"
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-4 border-b border-[#191C21]/10 px-6 py-4">
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-xs font-medium text-[#191C21]/60">
              <span>Pratinjau Dokumen</span>
              <span aria-hidden="true">·</span>
              <span className={isPdf ? 'font-semibold text-[#C84D3B]' : 'font-semibold text-emerald-700'}>
                {isPdf ? 'PDF' : 'Excel (.xlsx)'}
              </span>
            </div>
            <h3 id="export-preview-title" className="mt-0.5 truncate font-display text-xl font-bold text-[#191C21]">
              {data.title}
            </h3>
            <p className="mt-0.5 text-xs text-[#191C21]/60">{data.subtitle}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup pratinjau dokumen"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-[#191C21]/65 transition hover:bg-[#F7F6F3] hover:text-[#191C21]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 space-y-5 overflow-y-auto px-6 py-5">
          {data.summary && data.summary.length > 0 && (
            <div className="grid grid-cols-2 gap-3 rounded-lg bg-[#F7F6F3] p-4 sm:grid-cols-3 md:grid-cols-4">
              {data.summary.map((item) => (
                <div key={item.label} className="min-w-0">
                  <p className="truncate text-[11px] font-medium text-[#191C21]/55">{item.label}</p>
                  <p className="mt-0.5 truncate font-mono text-sm font-semibold text-[#191C21] tabular-nums">
                    {item.value}
                  </p>
                </div>
              ))}
            </div>
          )}

          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#191C21]/60">
              <span className="font-semibold text-[#191C21]">
                Isi Data ({data.rows.length} baris)
              </span>
              <span className="font-mono text-[11px] text-[#191C21]/55">
                File: {data.fileName}
              </span>
            </div>

            {data.rows.length === 0 ? (
              <p className="rounded-lg border border-[#191C21]/10 bg-[#F7F6F3] px-4 py-8 text-center text-sm text-[#191C21]/55">
                Tidak ada baris data untuk diunduh.
              </p>
            ) : (
              <div className="overflow-x-auto rounded-lg border border-[#191C21]/10">
                <table className="w-full min-w-[520px] text-left text-xs">
                  <thead className="border-b border-[#191C21]/10 bg-[#F7F6F3] font-semibold text-[#191C21]/70">
                    <tr>
                      {data.columns.map((col) => (
                        <th key={col} className="px-3 py-2.5 whitespace-nowrap">
                          {col}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#191C21]/8">
                    {data.rows.map((row, rowIdx) => (
                      <tr key={rowIdx} className="hover:bg-[#F7F6F3]/50">
                        {row.map((cell, cellIdx) => (
                          <td
                            key={cellIdx}
                            className="px-3 py-2.5 text-[#191C21]/85 tabular-nums"
                          >
                            {cell}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="flex flex-wrap items-center justify-end gap-2.5 border-t border-[#191C21]/10 bg-[#F7F6F3] px-6 py-4">
          <button
            type="button"
            onClick={onClose}
            className="h-10 rounded-lg border border-[#191C21]/20 bg-white px-4 text-xs font-semibold text-[#191C21] transition hover:bg-[#ECEAE4]"
          >
            Batal
          </button>
          <button
            type="button"
            onClick={handleDownload}
            className="flex h-10 items-center gap-2 rounded-lg bg-[#191C21] px-5 text-xs font-semibold text-white transition hover:bg-[#2A2F38]"
          >
            {isPdf ? <FileDown className="h-4 w-4" /> : <FileSpreadsheet className="h-4 w-4" />}
            {isPdf ? 'Download PDF Sekarang' : 'Download Excel Sekarang'}
          </button>
        </div>
      </div>
    </div>
  );
}
