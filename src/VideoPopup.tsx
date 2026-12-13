import { useEffect, useRef, useState } from "react";
import { X } from "lucide-react";

// Centered video card popup (not fullscreen), shared by the KakaoTalk
// opening popup, X like popups and the calendar opening popup.
// Autoplays with sound; if the browser refuses, falls back to muted
// playback with a tap-to-unmute pill. Closing pauses first and waits
// briefly so the pause event reaches the phone's background-audio
// manager (which resumes the hidden track) before unmounting.
export function VideoPopup({
  src,
  onClose,
  loop = true,
  onEnded,
}: {
  src: string;
  onClose: () => void;
  loop?: boolean;
  onEnded?: () => void;
}) {
  const [muted, setMuted] = useState(false),
    videoRef = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    video.play().catch(() => {
      video.muted = true;
      setMuted(true);
      video.play().catch(() => {});
    });
  }, [src]);
  const close = () => {
    videoRef.current?.pause();
    setTimeout(onClose, 80);
  };
  return (
    <div className="vpop-backdrop" onClick={close}>
      <div
        className="vpop"
        role="dialog"
        aria-label="视频弹窗"
        onClick={(e) => e.stopPropagation()}
      >
        <video
          ref={videoRef}
          src={src}
          playsInline
          loop={loop}
          aria-label="弹窗视频"
          onEnded={onEnded}
        />
        <button className="vpop-close" aria-label="关闭视频弹窗" onClick={close}>
          <X size={18} />
        </button>
        {muted && (
          <button
            className="vpop-sound"
            onClick={() => {
              const video = videoRef.current;
              if (!video) return;
              video.muted = false;
              setMuted(false);
              video.play().catch(() => {});
            }}
          >
            点击开声音
          </button>
        )}
      </div>
    </div>
  );
}
