"use client";
import { useRef, useImperativeHandle, forwardRef } from "react";

export interface VideoPlayerHandle {
  seekTo: (seconds: number) => void;
  getDuration: () => number;
}

interface Props {
  src: string;
  className?: string;
}

const VideoPlayer = forwardRef<VideoPlayerHandle, Props>(
  ({ src, className = "" }, ref) => {
    const videoRef = useRef<HTMLVideoElement>(null);

    useImperativeHandle(ref, () => ({
      seekTo(seconds: number) {
        if (videoRef.current) {
          videoRef.current.currentTime = seconds;
          videoRef.current.play().catch(() => {});
        }
      },
      getDuration() {
        return videoRef.current?.duration ?? 0;
      },
    }));

    return (
      <video
        ref={videoRef}
        src={src}
        controls
        className={`w-full rounded-lg bg-black ${className}`}
        style={{ maxHeight: "400px" }}
      >
        Your browser does not support the video tag.
      </video>
    );
  }
);

VideoPlayer.displayName = "VideoPlayer";
export default VideoPlayer;
