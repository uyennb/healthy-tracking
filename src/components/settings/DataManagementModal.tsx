import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { X, Download, Upload, RefreshCw, Trash2, Database, FileSpreadsheet, Loader2 } from 'lucide-react';
import { DailyLog, UserProfile, Language } from '../../types/health';
import {
  ImportedBackupPayload,
  exportFullBackup,
  getAllStoredLogsWithTombstones,
  getStoredProfile,
  importFullBackup,
} from '../../utils/storageUtils';
import { exportHealthReportToExcel } from '../../utils/excelExport';
import { useSwipeDownToDismiss, MODAL_PORTAL_ISOLATION_PROPS } from '../../hooks/useSwipeDownToDismiss';

interface DataManagementModalProps {
  isOpen: boolean;
  onClose: () => void;
  logs: DailyLog[];
  profile?: UserProfile;
  language?: Language;
  onImportLogs: (imported: DailyLog[], importedProfile?: UserProfile, backupPayload?: ImportedBackupPayload) => void;
  onResetSample: () => void;
  onClearAll: () => void;
}

export const DataManagementModal: React.FC<DataManagementModalProps> = ({
  isOpen,
  onClose,
  logs,
  profile,
  language = 'vi',
  onImportLogs,
  onResetSample,
  onClearAll,
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isExportingExcel, setIsExportingExcel] = useState(false);
  const isVI = language === 'vi';
  const { scrollContainerRef, sheetStyle, touchHandlers } = useSwipeDownToDismiss({
    onClose,
  });

  useEffect(() => {
    if (!isOpen) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener('keydown', onKey);
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleExportExcel = async () => {
    try {
      setIsExportingExcel(true);
      await exportHealthReportToExcel(logs, profile, language);
    } catch (err) {
      console.error('Error exporting Excel report:', err);
      alert(isVI ? 'Không thể xuất báo cáo Excel. Vui lòng thử lại.' : 'Could not export Excel report. Please try again.');
    } finally {
      setIsExportingExcel(false);
    }
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = event => {
      try {
        const content = event.target?.result as string;
        const imported = importFullBackup(content);
        if (imported && imported.logs && imported.logs.length > 0) {
          onImportLogs(imported.logs, imported.profile, imported);
          alert(
            isVI
              ? `Đã nhập thành công ${imported.logs.length} bản ghi hợp lệ!`
              : `Imported ${imported.logs.length} valid records!`
          );
          onClose();
        } else {
          alert(
            isVI
              ? 'Tệp JSON không chứa bản ghi hợp lệ (giữ nguyên dữ liệu hiện tại).'
              : 'JSON file has no valid records (existing data kept untouched).'
          );
        }
      } catch {
        alert(
          isVI
            ? 'Lỗi đọc tệp JSON. Vui lòng kiểm tra lại cấu trúc tệp (dữ liệu hiện tại được giữ nguyên).'
            : 'Invalid JSON file (existing data kept untouched).'
        );
      } finally {
        if (fileInputRef.current) fileInputRef.current.value = '';
      }
    };
    reader.readAsText(file);
  };

  const modalContent = (
    <div
      {...MODAL_PORTAL_ISOLATION_PROPS}
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center sm:p-4 nf-modal-backdrop backdrop-blur-md animate-fadeIn"
      onClick={e => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        ref={scrollContainerRef}
        style={sheetStyle}
        {...touchHandlers}
        className="glass-card w-full max-w-md rounded-t-3xl sm:rounded-3xl max-h-[calc(100dvh-max(0.75rem,env(safe-area-inset-top,0px)))] sm:max-h-[90vh] overflow-y-auto overflow-x-hidden touch-pan-y animate-sheetUp"
      >
        {/* Header */}
        <div className="p-4 sm:p-5 border-b border-slate-200/70 dark:border-white/[0.08] flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-emerald-500/15 text-emerald-600 dark:text-[#34D399] border border-emerald-500/30 flex items-center justify-center">
              <Database className="w-4 h-4" />
            </div>
            <div>
              <h2 className="font-semibold text-slate-900 dark:text-white text-sm">
                {isVI ? 'Quản Lý Dữ Liệu' : 'Data & Backup'}
              </h2>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                {isVI ? `${logs.length} bản ghi trên thiết bị` : `${logs.length} records on device`}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-full glass-btn text-slate-500 dark:text-slate-300"
            aria-label="Close"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Content */}
        <div className="p-4 sm:p-5 space-y-4">
          {/* Export Options */}
          <div className="glass-subcard p-3.5 rounded-2xl space-y-2.5">
            <h3 className="text-[11px] font-semibold text-slate-600 dark:text-slate-300 uppercase tracking-wider">
              {isVI ? 'Xuất Dữ Liệu' : 'Export'}
            </h3>

            <button
              type="button"
              onClick={handleExportExcel}
              disabled={isExportingExcel}
              className="w-full flex items-center justify-center gap-2 glass-btn-primary font-semibold text-xs py-2.5 px-3 rounded-xl transition active:scale-95 disabled:opacity-75"
            >
              {isExportingExcel ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <FileSpreadsheet className="w-4 h-4" />
              )}
              <span>{isVI ? 'Xuất Báo Cáo Excel (.xlsx)' : 'Export Excel Report (.xlsx)'}</span>
            </button>

            <button
              type="button"
              onClick={() => exportFullBackup(getAllStoredLogsWithTombstones(), profile || getStoredProfile())}
              className="w-full flex items-center justify-center gap-1.5 glass-btn text-slate-800 dark:text-slate-100 font-semibold text-xs py-2.5 px-3 rounded-xl transition active:scale-95"
              title={isVI ? 'Sao lưu toàn bộ dữ liệu (nhật ký, mục tiêu, thành tích) ra tệp JSON' : 'Download full JSON backup'}
            >
              <Download className="w-3.5 h-3.5 text-amber-600 dark:text-[#FACC15]" />
              <span>{isVI ? 'Sao Lưu Dữ Liệu JSON' : 'Backup JSON Data'}</span>
            </button>
          </div>

          {/* Import Option */}
          <div className="glass-subcard p-3.5 rounded-2xl space-y-2">
            <h3 className="text-[11px] font-semibold text-slate-600 dark:text-slate-300 uppercase tracking-wider">
              {isVI ? 'Khôi Phục Dữ Liệu' : 'Restore'}
            </h3>
            <input
              type="file"
              ref={fileInputRef}
              accept=".json"
              onChange={handleFileUpload}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="w-full flex items-center justify-center gap-2 glass-btn text-slate-800 dark:text-slate-100 font-semibold text-xs py-2.5 px-3 rounded-xl transition active:scale-95"
            >
              <Upload className="w-4 h-4 text-emerald-600 dark:text-[#34D399]" />
              <span>{isVI ? 'Khôi Phục Từ Tệp JSON' : 'Import JSON Backup'}</span>
            </button>
          </div>

          {/* Demo / Danger Zone */}
          <div className="rounded-2xl p-3.5 bg-rose-500/[0.06] border border-rose-500/20 space-y-2">
            <h3 className="text-[11px] font-semibold text-rose-600 dark:text-[#FB7185] uppercase tracking-wider">
              {isVI ? 'Dữ Liệu Demo & Đặt Lại' : 'Demo Data & Reset'}
            </h3>
            <div className="flex flex-col gap-2">
              <button
                type="button"
                onClick={() => {
                  const ok = window.confirm(
                    isVI
                      ? `Thao tác này sẽ thay ${logs.length} bản ghi hiện tại bằng bộ dữ liệu mẫu Demo tổng hợp. Bạn có nên sao lưu JSON trước không? Nhấn OK để nạp dữ liệu Demo.`
                      : `Replace ${logs.length} current logs with synthetic Demo sample data? Consider backing up JSON first.`
                  );
                  if (ok) {
                    onResetSample();
                    onClose();
                  }
                }}
                className="flex items-center justify-center gap-2 glass-btn text-emerald-700 dark:text-[#34D399] font-semibold text-xs py-2.5 px-3 rounded-xl transition active:scale-95"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>{isVI ? 'Nạp Bộ Dữ Liệu Mẫu Demo (10 ngày)' : 'Load Demo Sample Data (10 days)'}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  const ok = window.confirm(
                    isVI
                      ? `CẢNH BÁO: Xóa sạch toàn bộ ${logs.length} bản ghi nhật ký trên thiết bị này? (Không thể hoàn tác nếu chưa sao lưu JSON)`
                      : `WARNING: Clear all ${logs.length} log entries on this device?`
                  );
                  if (ok) {
                    onClearAll();
                    onClose();
                  }
                }}
                className="flex items-center justify-center gap-2 bg-rose-600 hover:bg-rose-700 text-white font-semibold text-xs py-2.5 px-3 rounded-xl transition active:scale-95"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>{isVI ? 'Xóa Sạch Tất Cả Dữ Liệu' : 'Clear All Local Data'}</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );

  if (typeof document === 'undefined') return modalContent;
  return createPortal(modalContent, document.body);
};
