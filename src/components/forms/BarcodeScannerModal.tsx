import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { X, ScanBarcode, Camera, Search, Loader2, AlertCircle } from 'lucide-react';
import { FoodItem, Language } from '../../types/health';
import { lookupOpenFoodFactsBarcode } from '../../data/foodDatabase';
import { MODAL_PORTAL_ISOLATION_PROPS, useModalIsolationLock } from '../../hooks/useSwipeDownToDismiss';

interface BarcodeScannerModalProps {
  isOpen: boolean;
  onClose: () => void;
  onFoundFood: (food: FoodItem) => void;
  language?: Language;
}

export const BarcodeScannerModal: React.FC<BarcodeScannerModalProps> = ({
  isOpen,
  onClose,
  onFoundFood,
  language = 'vi',
}) => {
  const isVI = language === 'vi';
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const photoInputRef = useRef<HTMLInputElement | null>(null);
  const controlsRef = useRef<{ stop: () => void } | null>(null);
  const isLookingUpRef = useRef(false);

  const [manualCode, setManualCode] = useState('');
  const [statusMsg, setStatusMsg] = useState(
    isVI ? 'Đưa mã vạch (EAN-13 / UPC) vào khung hình...' : 'Align barcode (EAN-13 / UPC) in frame...'
  );
  const [errorMsg, setErrorMsg] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [cameraActive, setCameraActive] = useState(false);

  const stopCamera = () => {
    try {
      controlsRef.current?.stop();
    } catch {}
    controlsRef.current = null;
    setCameraActive(false);
  };

  const handleBarcodeDetected = async (rawCode: string) => {
    const clean = String(rawCode || '').replace(/\D/g, '');
    if (!clean || isLookingUpRef.current) return;
    isLookingUpRef.current = true;
    setErrorMsg('');
    setManualCode(clean);
    setStatusMsg(isVI ? `Đang tra mã ${clean}...` : `Looking up ${clean}...`);
    setIsLoading(true);
    stopCamera();

    try {
      const res = await lookupOpenFoodFactsBarcode(clean);
      if (res.product) {
        onFoundFood(res.product);
        onClose();
        return;
      }
      setErrorMsg(
        res.error ||
          (isVI ? `Không tìm thấy sản phẩm mã ${clean}.` : `Product ${clean} not found.`)
      );
      setStatusMsg(
        isVI ? 'Thử nhập mã khác hoặc chụp ảnh mã vạch.' : 'Try another code or snap a barcode photo.'
      );
    } finally {
      setIsLoading(false);
      isLookingUpRef.current = false;
    }
  };

  useEffect(() => {
    if (!isOpen) {
      stopCamera();
      return;
    }

    let cancelled = false;
    setErrorMsg('');
    setManualCode('');
    setStatusMsg(isVI ? 'Đang mở camera...' : 'Opening camera...');

    const startScanner = async () => {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        setStatusMsg(
          isVI
            ? 'Không hỗ trợ camera live — nhập mã hoặc chụp ảnh.'
            : 'No live camera — enter code or snap photo.'
        );
        return;
      }
      try {
        const { BrowserMultiFormatReader } = await import('@zxing/browser');
        if (cancelled || !videoRef.current) return;

        const reader = new BrowserMultiFormatReader();
        setCameraActive(true);
        setStatusMsg(isVI ? 'Hướng camera vào mã vạch...' : 'Point camera at barcode...');

        const controls = await reader.decodeFromConstraints(
          { video: { facingMode: { ideal: 'environment' } } },
          videoRef.current,
          (result) => {
            if (cancelled) return;
            if (result) {
              handleBarcodeDetected(result.getText());
            }
          }
        );

        if (cancelled) {
          controls.stop();
          return;
        }
        controlsRef.current = controls;
      } catch {
        if (!cancelled) {
          setCameraActive(false);
          setStatusMsg(
            isVI
              ? 'Không mở được camera live — dùng chụp ảnh hoặc nhập số.'
              : 'Camera unavailable — snap a photo or type barcode.'
          );
        }
      }
    };

    startScanner();

    return () => {
      cancelled = true;
      stopCamera();
    };
  }, [isOpen, isVI]);

  const handlePhotoScan = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setErrorMsg('');
    setIsLoading(true);
    setStatusMsg(isVI ? 'Đang đọc mã vạch...' : 'Reading barcode...');

    const objectUrl = URL.createObjectURL(file);
    try {
      const { BrowserMultiFormatReader } = await import('@zxing/browser');
      const reader = new BrowserMultiFormatReader();
      const result = await reader.decodeFromImageUrl(objectUrl);
      if (result) {
        isLookingUpRef.current = false;
        await handleBarcodeDetected(result.getText());
      } else {
        setErrorMsg(isVI ? 'Không nhận diện được mã vạch.' : 'Could not detect barcode in photo.');
      }
    } catch {
      setErrorMsg(
        isVI ? 'Không đọc được mã vạch. Hãy chụp rõ hơn hoặc nhập tay.' : 'Could not read barcode. Try closer shot or manual entry.'
      );
    } finally {
      URL.revokeObjectURL(objectUrl);
      setIsLoading(false);
    }
  };

  useModalIsolationLock(isOpen);

  if (!isOpen) return null;

  const modalNode = (
    <div
      {...MODAL_PORTAL_ISOLATION_PROPS}
      className="fixed inset-0 z-[75] flex items-end sm:items-center justify-center sm:p-4 nf-modal-backdrop backdrop-blur-md animate-fadeIn touch-none"
    >
      <div className="glass-card rounded-t-3xl sm:rounded-3xl max-w-sm w-full overflow-hidden animate-sheetUp">
        <div className="px-4 py-3 border-b border-slate-200/70 dark:border-white/[0.08] flex items-center justify-between">
          <h4 className="font-semibold text-slate-900 dark:text-white text-sm flex items-center gap-2">
            <ScanBarcode className="w-4 h-4 text-amber-600 dark:text-[#FACC15]" />
            <span>{isVI ? 'Quét mã vạch' : 'Barcode Scanner'}</span>
          </h4>
          <button
            type="button"
            onClick={() => {
              stopCamera();
              onClose();
            }}
            className="p-1.5 rounded-full glass-btn text-slate-500 dark:text-slate-300"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 space-y-3">
          <div className="relative bg-slate-900 rounded-2xl overflow-hidden aspect-[4/3] flex items-center justify-center">
            <video ref={videoRef} playsInline muted autoPlay className="w-full h-full object-cover" />
            {cameraActive && !isLoading && (
              <div className="pointer-events-none absolute inset-x-8 top-1/2 -translate-y-1/2 h-24 border-2 border-amber-400 rounded-xl shadow-[0_0_0_999px_rgba(15,23,42,0.35)]">
                <div className="absolute inset-x-2 top-1/2 h-0.5 bg-amber-400/80 animate-pulse" />
              </div>
            )}
            {isLoading && (
              <div className="absolute inset-0 bg-slate-950/75 flex flex-col items-center justify-center text-white gap-2 text-xs font-medium">
                <Loader2 className="w-6 h-6 animate-spin text-amber-400" />
                <span>{isVI ? 'Đang tra cứu...' : 'Looking up...'}</span>
              </div>
            )}
          </div>

          <p className="text-[11px] font-normal text-slate-500 dark:text-slate-400 text-center">{statusMsg}</p>

          {errorMsg && (
            <div className="bg-amber-500/12 border border-amber-500/25 rounded-xl px-3 py-2 text-[11px] text-amber-700 dark:text-amber-300 font-medium flex items-start gap-2">
              <AlertCircle className="w-3.5 h-3.5 flex-shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}

          <div>
            <input
              ref={photoInputRef}
              type="file"
              accept="image/*"
              capture="environment"
              className="hidden"
              onChange={handlePhotoScan}
            />
            <button
              type="button"
              disabled={isLoading}
              onClick={() => photoInputRef.current?.click()}
              className="w-full py-2 rounded-xl glass-btn text-slate-700 dark:text-slate-200 text-xs font-medium flex items-center justify-center gap-1.5"
            >
              <Camera className="w-3.5 h-3.5 text-amber-600 dark:text-[#FACC15]" />
              <span>{isVI ? 'Chụp ảnh mã vạch' : 'Snap barcode photo'}</span>
            </button>
          </div>

          <div className="flex gap-1.5 pt-1 border-t border-slate-200/70 dark:border-white/[0.08]">
            <input
              type="text"
              inputMode="numeric"
              value={manualCode}
              onChange={e => setManualCode(e.target.value.replace(/[^\d]/g, ''))}
              onKeyDown={e => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  handleBarcodeDetected(manualCode);
                }
              }}
              placeholder={isVI ? 'Nhập số mã vạch (893...)' : 'Enter barcode digits...'}
              className="flex-1 glass-subcard rounded-xl px-3 py-2 text-xs font-mono text-slate-900 dark:text-white"
            />
            <button
              type="button"
              disabled={isLoading || manualCode.length < 8}
              onClick={() => handleBarcodeDetected(manualCode)}
              className="px-3 py-2 rounded-xl glass-btn-primary disabled:opacity-40 text-xs font-semibold flex items-center gap-1"
            >
              <Search className="w-3.5 h-3.5" />
              <span>{isVI ? 'Tìm' : 'Find'}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );

  return typeof document !== 'undefined' ? createPortal(modalNode, document.body) : modalNode;
};
