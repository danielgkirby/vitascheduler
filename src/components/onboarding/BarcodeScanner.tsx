import { useEffect, useRef, useState } from 'react';
import { BrowserMultiFormatReader, type IScannerControls } from '@zxing/browser';
import { BarcodeFormat, DecodeHintType } from '@zxing/library';
import { Flashlight, FlashlightOff, X } from 'lucide-react';

const BARCODE_FORMATS = [
  BarcodeFormat.EAN_13,
  BarcodeFormat.EAN_8,
  BarcodeFormat.UPC_A,
  BarcodeFormat.UPC_E,
  BarcodeFormat.CODE_128,
  BarcodeFormat.ITF,
];

interface BarcodeScannerProps {
  onDetected: (code: string) => void;
  onClose: () => void;
}

export default function BarcodeScanner({ onDetected, onClose }: BarcodeScannerProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const trackRef = useRef<MediaStreamTrack | null>(null);
  const onDetectedRef = useRef(onDetected);
  onDetectedRef.current = onDetected;
  const [torch, setTorch] = useState({ supported: false, on: false });
  const [cameraError, setCameraError] = useState<string | null>(
    typeof navigator !== 'undefined' && !!navigator.mediaDevices?.getUserMedia
      ? null
      : 'This device does not offer camera access in the browser.',
  );

  useEffect(() => {
    const video = videoRef.current;
    if (!video || cameraError) return;

    const reader = new BrowserMultiFormatReader(new Map([[DecodeHintType.POSSIBLE_FORMATS, BARCODE_FORMATS]]));
    let controls: IScannerControls | null = null;
    let finished = false;

    reader
      .decodeFromConstraints(
        { video: { facingMode: { ideal: 'environment' } }, audio: false },
        video,
        (result, _error, scanner) => {
          if (!result || finished) return;
          finished = true;
          scanner.stop();
          onDetectedRef.current(result.getText());
        },
      )
      .then((scanner) => {
        if (finished) scanner.stop();
        else controls = scanner;
      })
      .catch(() => {
        if (!finished) setCameraError('Camera access was blocked. Allow camera access in your browser and try again.');
      });

    return () => {
      finished = true;
      controls?.stop();
    };
  }, [cameraError]);

  function handleVideoReady() {
    const track = (videoRef.current?.srcObject as MediaStream | null)?.getVideoTracks()[0] ?? null;
    trackRef.current = track;
    const capabilities = track?.getCapabilities?.() as (MediaTrackCapabilities & { torch?: boolean }) | undefined;
    setTorch({ supported: capabilities?.torch === true, on: false });
  }

  async function toggleTorch() {
    const track = trackRef.current;
    if (!track) return;
    const next = !torch.on;
    try {
      await track.applyConstraints({ advanced: [{ torch: next } as MediaTrackConstraintSet] });
      setTorch((prev) => ({ ...prev, on: next }));
    } catch {
      setTorch({ supported: false, on: false });
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-black text-white">
      <div className="flex items-center justify-between px-4 py-4 sm:px-6">
        <p className="text-base font-semibold">Scan a product barcode</p>
        <div className="flex items-center gap-2">
          {torch.supported && (
            <button
              type="button"
              onClick={toggleTorch}
              aria-label={torch.on ? 'Turn flashlight off' : 'Turn flashlight on'}
              aria-pressed={torch.on}
              className={`flex h-10 w-10 items-center justify-center rounded-full transition-colors ${
                torch.on ? 'bg-amber-400 text-slate-900 hover:bg-amber-300' : 'bg-white/10 hover:bg-white/20'
              }`}
            >
              {torch.on ? <FlashlightOff className="h-5 w-5" aria-hidden="true" /> : <Flashlight className="h-5 w-5" aria-hidden="true" />}
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            aria-label="Close barcode scanner"
            className="flex h-10 w-10 items-center justify-center rounded-full bg-white/10 transition-colors hover:bg-white/20"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>
      </div>

      <div className="relative flex-1 overflow-hidden">
        {cameraError ? (
          <div className="flex h-full items-center justify-center px-6 text-center">
            <p role="alert" className="max-w-sm text-sm text-white/80">{cameraError}</p>
          </div>
        ) : (
          <>
            <video
              ref={videoRef}
              autoPlay
              playsInline
              muted
              onLoadedMetadata={handleVideoReady}
              className="h-full w-full object-cover"
              aria-label="Camera preview"
            />
            <div className="pointer-events-none absolute inset-x-6 top-1/2 h-32 -translate-y-1/2 rounded-2xl border-2 border-white/80 shadow-[0_0_0_9999px_rgba(0,0,0,0.35)] sm:inset-x-24" />
            <p className="absolute inset-x-0 top-[calc(50%+5rem)] text-center text-sm text-white/90">
              Hold the barcode steady inside the frame
            </p>
          </>
        )}
      </div>
    </div>
  );
}
