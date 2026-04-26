"use client";
import { AlertTriangle, X, HardHat, FileVideo } from "lucide-react";
import { Button } from "@/components/ui/button";

export type ErrorKind =
  | "not_a_video"
  | "not_construction"
  | "no_findings"
  | "generic";

interface Props {
  kind: ErrorKind;
  detail?: string;
  onClose: () => void;
}

const CONTENT: Record<ErrorKind, { title: string; body: string; icon: React.ReactNode; iconColor: string }> = {
  not_a_video: {
    title: "That doesn't look like a video",
    body: "The link you entered doesn't point to a video file. Please check the URL and try again — it should end in something like .mp4, .mov, or .avi, or be a direct streaming link.",
    icon: <FileVideo className="w-8 h-8" />,
    iconColor: "text-orange-400",
  },
  not_construction: {
    title: "This video isn't a construction site",
    body: "SiteSentinel AI is designed specifically for construction and jobsite footage. The video you uploaded doesn't appear to show a construction environment, so we can't run a safety review on it. Please try again with footage from an active jobsite.",
    icon: <HardHat className="w-8 h-8" />,
    iconColor: "text-yellow-400",
  },
  no_findings: {
    title: "No safety issues found",
    body: "Great news — the AI reviewed the footage and didn't spot any obvious PPE violations or unsafe zones. If you think something was missed, try a different clip or check that the video clearly shows workers and equipment.",
    icon: <HardHat className="w-8 h-8" />,
    iconColor: "text-green-400",
  },
  generic: {
    title: "Something went wrong",
    body: "We hit an unexpected problem processing your video. Please try again. If the issue keeps happening, check that your video file isn't corrupted and that your internet connection is stable.",
    icon: <AlertTriangle className="w-8 h-8" />,
    iconColor: "text-red-400",
  },
};

export default function ErrorModal({ kind, detail, onClose }: Props) {
  const c = CONTENT[kind];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm">
      <div className="bg-gray-900 border border-gray-800 rounded-2xl shadow-2xl max-w-md w-full p-6 space-y-4 relative">
        {/* Close */}
        <button
          onClick={onClose}
          className="absolute top-4 right-4 text-gray-600 hover:text-gray-300 transition-colors"
        >
          <X className="w-5 h-5" />
        </button>

        {/* Icon */}
        <div className={`${c.iconColor}`}>{c.icon}</div>

        {/* Title */}
        <h2 className="text-white text-xl font-bold leading-snug">{c.title}</h2>

        {/* Body */}
        <p className="text-gray-400 text-sm leading-relaxed">{c.body}</p>

        {/* Optional technical detail — collapsed */}
        {detail && (
          <details className="text-xs text-gray-600 cursor-pointer">
            <summary className="hover:text-gray-500 select-none">Technical details</summary>
            <p className="mt-1 font-mono break-all">{detail}</p>
          </details>
        )}

        <Button
          onClick={onClose}
          className="w-full bg-blue-600 hover:bg-blue-700 text-white"
        >
          Got it, try again
        </Button>
      </div>
    </div>
  );
}
