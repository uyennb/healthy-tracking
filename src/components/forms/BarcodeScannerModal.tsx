import React, { useEffect, useRef, useState } from 'react';
import { X, ScanBarcode, Camera, Search, Loader2, AlertCircle } from 'lucide-react';
import { FoodItem } from '../../types/health';
import { lookupOpenFoodFactsBarcode } from '../../data/foodDatabase';

interface BarcodeScannerModalProps {
  isOpen: boolean;
  onClose: () => void;
  onFoundFood: (food: FoodItem) => void;
}

export const BarcodeScannerModal: React.FC<BarcodeScannerModalProps> = ({
  isOpen,
  onClose,
  onFoundFood,
}) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const photoInputRef = useRef<HTMLInputElement | null>(null);
  const controlsRef = useRef<{ stop: () => void } | null>(null);
  const isLookingUpRef = useRef(false);

  const [manualCode, setManualCode] = useState('');
  const [statusMsg, setStatusMsg] = useState('Đưa mã vạch sản phẩm (EAN-13 / UPC) vào khung hình...');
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
    setStatusMsg(`Đã đọc mã ${clean} — đang tra cứu Open Food Facts...`);
    setIsLoading(true);
    stopCamera();

    try {
      const res = await lookupOpenFoodFactsBarcode(clean);
      if (res.product) {
        onFoundFood(res.product);
        onClose();
        return;
      }
      setErrorMsg(res.error || `Không tìm thấy sản phẩm mã ${clean}.`);
      setStatusMsg('Thử nhập mã khác hoặc chụp ảnh mã vạch bên dưới.');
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
    setStatusMsg('Đang mở camera quét mã vạch...');

    const startScanner = async () => {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        setStatusMsg('Thiết bị không hỗ trợ camera trực tiếp — hãy nhập mã vạch hoặc chụp ảnh.');
        return;
      }
      try {
        const { BrowserMultiFormatReader } = await import('@zxing/browser');
        if (cancelled || !videoRef.current) return;

        const reader = new BrowserMultiFormatReader();
        setCameraActive(true);
        setStatusMsg('Hướng camera vào mã vạch trên bao bì...');

        const controls = await reader.decodeFromConstraints(
          {
            video: {
              facingMode: { ideal: 'environment' },
            },
          },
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
          setStatusMsg('Không thể mở camera live — hãy dùng "Chụp ảnh mã vạch" hoặc nhập số mã vạch.');
        }
      }
    };

    startScanner();

    return () => {
      cancelled = true;
      stopCamera();
    };
  }, [isOpen]);

  const handlePhotoScan = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setErrorMsg('');
    setIsLoading(true);
    setStatusMsg('Đang đọc mã vạch từ ảnh...');

    const objectUrl = URL.createObjectURL(file);
    try {
      const { BrowserMultiFormatReader } = await import('@zxing/browser');
      const reader = new BrowserMultiFormatReader();
      const result = await reader.decodeFromImageUrl(objectUrl);
      if (result) {
        isLookingUpRef.current = false;
        await handleBarcodeDetected(result.getText());
      } else {
        setErrorMsg('Không nhận diện được mã vạch trong ảnh. Hãy chụp rõ nét hơn hoặc nhập số trực tiếp.');
      }
    } catch {
      setErrorMsg('Không đọc được mã vạch trong ảnh. Hãy thử chụp cận mã vạch hơn hoặc nhập mã số bên dưới.');
    } finally {
      URL.revokeObjectURL(objectUrl);
      setIsLoading(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center sm:p-4 bg-slate-950/75 backdrop-blur-sm animate-fadeIn">
      <div className="bg-white dark:bg-[#131822] rounded-t-3xl sm:rounded-3xl max-w-sm w-full overflow-hidden shadow-2xl border-t sm:border border-slate-200 dark:border-white/10 animate-sheetUp">
        <div className="px-4 py-3 border-b border-slate-100 dark:border-white/[0.08] flex items-center justify-between">
          <h4 className="font-extrabold text-slate-900 dark:text-white text-sm flex items-center gap-2">
            <ScanBarcode className="w-4 h-4 text-emerald-600 dark:text-[#00E599]" />
            <span>Quét mã vạch siêu thị</span>
          </h4>
          <button
            type="button"
            onClick={() => {
              stopCamera();
              onClose();
            }}
            className="p-1.5 rounded-full text-slate-400 hover:bg-slate-100"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 space-y-3">
          {/* Camera preview box */}
          <div className="relative bg-slate-900 rounded-2xl overflow-hidden aspect-[4/3] flex items-center justify-center">
            <video
              ref={videoRef}
              playsInline
              muted
              autoPlay
              className="w-full h-full object-cover"
            />
            {cameraActive && !isLoading && (
              <div className="pointer-events-none absolute inset-x-8 top-1/2 -translate-y-1/2 h-24 border-2 border-emerald-400 rounded-xl shadow-[0_0_0_999px_rgba(15,23,42,0.35)]">
                <div className="absolute inset-x-2 top-1/2 h-0.5 bg-emerald-400/80 animate-pulse" />
              </div>
            )}
            {isLoading && (
              <div className="absolute inset-0 bg-slate-900/75 flex flex-col items-center justify-center text-white gap-2 text-xs font-bold">
                <Loader2 className="w-6 h-6 animate-spin text-emerald-400" />
                <span>Đang tra cứu sản phẩm...</span>
              </div>
            )}
          </div>

          <p className="text-[11px] font-medium text-slate-600 text-center">{statusMsg}</p>

          {errorMsg && (
            <div className="bg-amber-50 border border-amber-200 rounded-xl px-3 py-2 text-[11px] text-amber-800 font-semibold flex items-start gap-2">
              <AlertCircle className="w-3.5 h-3.5 flex-shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}

          {/* Photo upload fallback for iOS / tricky lighting */}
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
              className="w-full py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold flex items-center justify-center gap-1.5 transition"
            >
              <Camera className="w-3.5 h-3.5 text-emerald-600" />
              <span>Chụp ảnh mã vạch (iPhone / dự phòng)</span>
            </button>
          </div>

          {/* Manual barcode lookup */}
          <div className="flex gap-1.5 pt-1 border-t border-slate-100">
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
              placeholder="Hoặc nhập số mã vạch (VD: 893...)"
              className="flex-1 bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs font-mono text-slate-800"
            />
            <button
              type="button"
              disabled={isLoading || manualCode.length < 8}
              onClick={() => handleBarcodeDetected(manualCode)}
              className="px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-40 text-white text-xs font-extrabold flex items-center gap-1"
            >
              <Search className="w-3.5 h-3.5" />
              <span>Tìm</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
