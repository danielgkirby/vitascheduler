import { useEffect, useRef, useState } from 'react';
import { Camera, Loader2, X } from 'lucide-react';

const MAX_IMAGE_EDGE = 1600;

interface ScanCameraProps {
  onCapture: (image: HTMLCanvasElement) => void;
  onClose: () => void;
}

export default function ScanCamera({ onCapture, onClose }: ScanCameraProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const cameraSupported = typeof navigator !== 'undefined' && !!navigator.mediaDevices?.getUserMedia;
  const [ready, setReady] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(
    cameraSupported ? null : 'This device does not offer camera access in the browser.',
  );

  useEffect(() => {
    if (!cameraSupported) return;
    let stream: MediaStream | null = null;
    let cancelled = false;

    navigator.mediaDevices
      .getUserMedia({ video: { facingMode: { ideal: 'environment' } }, audio: false })
      .then((media) => {
        if (cancelled) {
          media.getTracks().forEach((track) => track.stop());
          return;
        }
        stream = media;
        if (videoRef.current) videoRef.current.srcObject = media;
        setReady(true);
      })
      .catch(() => {
        if (!cancelled) setCameraError('Camera access was blocked. Allow camera access in your browser and try again.');
      });

    return () => {
      cancelled = true;
      stream?.getTracks().forEach((track) => track.stop());
    };
  }, [cameraSupported]);

  function handleCapture() {
    const video = videoRef.current;
    if (!video || !video.videoWidth) return;

    const scale = Math.min(1, MAX_IMAGE_EDGE / Math.max(video.videoWidth, video.videoHeight));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(video.videoWidth * scale);
    canvas.height = Math.round(video.videoHeight * scale);
    const context = canvas.getContext('2d');
    if (!context) return;

    context.drawImage(video, 0, 0, canvas.width, canvas.height);
    onCapture(canvas);
  }

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-black text-white">
      <div className="flex items-center justify-between px-4 py-4 sm:px-6">
        <p className="text-base font-semibold">Scan a medication label</p>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close scanner"
          className="flex h-10 w-10 items-center justify-center rounded-full bg-white/10 transition-colors hover:bg-white/20"
        >
          <X className="h-5 w-5" aria-hidden="true" />
        </button>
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
              className="h-full w-full object-cover"
              aria-label="Camera preview"
            />
            {!ready && (
              <div className="absolute inset-0 flex items-center justify-center">
                <Loader2 className="h-6 w-6 animate-spin text-white" aria-label="Starting camera" />
              </div>
            )}
            <div className="pointer-events-none absolute inset-x-6 top-1/2 h-48 -translate-y-1/2 rounded-2xl border-2 border-white/80 shadow-[0_0_0_9999px_rgba(0,0,0,0.35)] sm:inset-x-24" />
            <p className="absolute inset-x-0 top-[calc(50%+7rem)] text-center text-sm text-white/90">
              Line up the drug name and strength inside the frame
            </p>
          </>
        )}
      </div>

      <div className="flex justify-center px-4 py-8">
        <button
          type="button"
          onClick={handleCapture}
          disabled={!ready}
          aria-label="Take photo"
          className="flex h-16 w-16 items-center justify-center rounded-full border-4 border-white bg-white/20 transition-all duration-200 hover:bg-white/40 active:scale-95 disabled:cursor-not-allowed disabled:opacity-40"
        >
          <Camera className="h-7 w-7 text-white" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
