"use client";
import { useState, useRef, useCallback } from "react";
import { useRouter } from "next/navigation";
import VideoPlayer, { VideoPlayerHandle } from "@/components/VideoPlayer";
import PipelineStatus from "@/components/PipelineStatus";
import ErrorModal, { ErrorKind } from "@/components/ErrorModal";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { AnalysisStep } from "@/types";
import { AlertCircle, Video, Upload, Link, CheckCircle2, Zap, PlayCircle, Info, ShieldCheck } from "lucide-react";

type InputMode = "upload" | "url";

export default function AnalyzePage() {
  const [mode, setMode] = useState<InputMode>("url");

  // URL-mode state
  const [uri, setUri] = useState("");

  // Upload-mode state
  const [uploadState, setUploadState] = useState<"idle" | "uploading" | "done">("idle");
  const [uploadProgress, setUploadProgress] = useState(0);
  const [dragOver, setDragOver] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Shared
  const [videoUrl, setVideoUrl] = useState("");   // presigned HTTPS URL for playback
  const [s3Uri, setS3Uri] = useState("");          // s3:// URI for Bedrock
  const [isMockPreview, setIsMockPreview] = useState(false);
  const [isYouTube, setIsYouTube] = useState(false);
  const [youtubeUrl, setYoutubeUrl] = useState("");
  const [step, setStep] = useState<AnalysisStep>("idle");
  const [error, setError] = useState("");
  const [modal, setModal] = useState<{ kind: ErrorKind; detail?: string } | null>(null);
  const [videoDuration, setVideoDuration] = useState<number>(0);
  const videoRef = useRef<VideoPlayerHandle>(null);
  const router = useRouter();

  const busy = step === "loading" || step === "searching" || step === "analyzing";
  const ready = !!(videoUrl || isMockPreview || isYouTube);

  // ── Duration detection ────────────────────────────────────────────────────

  function detectDurationFromFile(file: File): Promise<number> {
    return new Promise((resolve) => {
      const url = URL.createObjectURL(file);
      const video = document.createElement("video");
      video.preload = "metadata";
      video.onloadedmetadata = () => { URL.revokeObjectURL(url); resolve(video.duration || 0); };
      video.onerror = () => { URL.revokeObjectURL(url); resolve(0); };
      video.src = url;
    });
  }

  // ── Demo quick-load ───────────────────────────────────────────────────────

  async function handleDemoLoad() {
    setError("");
    setStep("loading");
    try {
      const res = await fetch("/api/demo");
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setS3Uri(data.s3Uri);
      setUri(data.s3Uri);
      // Use the server-side stream URL — works regardless of bucket CORS settings
      setVideoUrl(data.streamUrl);
      setIsMockPreview(false);
      setStep("idle");
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Failed to load demo video.");
      setStep("error");
    }
  }

  // ── URL mode ──────────────────────────────────────────────────────────────

  async function handleLoad() {
    const trimmed = uri.trim();
    if (!trimmed) return;
    setError("");
    setIsYouTube(false);
    setYoutubeUrl("");
    setStep("loading");

    try {
      // S3 URI — use stream proxy directly, no fetch-video needed
      if (trimmed.startsWith("s3://")) {
        setVideoUrl(`/api/stream?s3uri=${encodeURIComponent(trimmed)}`);
        setS3Uri(trimmed);
        setIsMockPreview(false);
        setStep("idle");
        return;
      }

      // All other URLs — let the server classify and optionally mirror to S3
      const res = await fetch("/api/fetch-video", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: trimmed }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);

      if (data.type === "youtube") {
        setIsYouTube(true);
        setYoutubeUrl(trimmed);
        setVideoUrl("");
        setS3Uri("");
        setIsMockPreview(false);
        setError(data.message);
      } else if (data.error?.includes("not appear to be a video")) {
        setModal({ kind: "not_a_video", detail: data.error });
        setStep("error");
        return;
      } else {
        setVideoUrl(data.videoUrl || trimmed);
        setS3Uri(data.s3Uri || "");
        setIsMockPreview(false);
        if (data.message && !data.s3Uri) setError(data.message);
      }
      setStep("idle");
    } catch (e: unknown) {
      setModal({ kind: "generic", detail: e instanceof Error ? e.message : String(e) });
      setStep("error");
    }
  }

  // ── Upload mode ───────────────────────────────────────────────────────────

  const handleFile = useCallback(async (file: File) => {
    if (!file.type.startsWith("video/")) {
      setModal({ kind: "not_a_video", detail: `File type: ${file.type}` });
      return;
    }
    setError("");
    setUploadState("uploading");
    setUploadProgress(0);
    // Detect duration from the local file before uploading — used to scale mock timestamps.
    detectDurationFromFile(file).then((d) => { if (d > 0) setVideoDuration(d); });

    try {
      // Use XHR so we get upload progress — file goes to our server, which uploads to S3
      const formData = new FormData();
      formData.append("file", file);

      const meta = await new Promise<{ s3Uri: string; streamUrl: string; viewUrl: string; error?: string }>(
        (resolve, reject) => {
          const xhr = new XMLHttpRequest();
          xhr.upload.onprogress = (e) => {
            if (e.lengthComputable) setUploadProgress(Math.round((e.loaded / e.total) * 100));
          };
          xhr.onload = () => {
            try {
              const json = JSON.parse(xhr.responseText);
              if (xhr.status >= 300) reject(new Error(json.error || `Server error ${xhr.status}`));
              else resolve(json);
            } catch {
              reject(new Error("Invalid response from upload server"));
            }
          };
          xhr.onerror = () => reject(new Error("Network error — check your connection and try again"));
          xhr.open("POST", "/api/upload");
          xhr.send(formData);
        }
      );

      if (meta.error) throw new Error(meta.error);

      setUploadProgress(100);
      setUploadState("done");
      // Use the server-side stream proxy for playback
      setVideoUrl(meta.streamUrl);
      setS3Uri(meta.s3Uri);
      setIsMockPreview(false);
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : "Upload failed.";
      setModal({ kind: "generic", detail: msg });
      setUploadState("idle");
    }
  }, []);

  function onFileInputChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (file) handleFile(file);
  }

  function onDrop(e: React.DragEvent) {
    e.preventDefault();
    setDragOver(false);
    const file = e.dataTransfer.files?.[0];
    if (file) handleFile(file);
  }

  // ── Analysis ──────────────────────────────────────────────────────────────

  async function handleAnalyze() {
    if (!ready) return;
    if (isYouTube) {
      setError("YouTube videos cannot be sent to Bedrock. Download the video and use the Upload tab.");
      return;
    }
    setError("");
    setStep("searching");
    const stepTimer = setTimeout(() => setStep("analyzing"), 2000);

    // Use presigned URL for session storage/playback; S3 URI for Bedrock
    const playbackUrl = isMockPreview ? s3Uri : videoUrl;

    // Try to get duration from the rendered video element (covers URL mode too).
    const duration = videoDuration || videoRef.current?.getDuration() || 0;

    try {
      const res = await fetch("/api/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          videoUrl: playbackUrl,
          s3Uri: s3Uri || undefined,
          videoDuration: duration > 0 ? duration : undefined,
        }),
      });
      clearTimeout(stepTimer);
      const data = await res.json();

      // Handle content-validation errors from the server (422)
      if (res.status === 422 && data.errorKind) {
        setModal({ kind: data.errorKind as ErrorKind });
        setStep("error");
        return;
      }

      if (!res.ok) throw new Error(data.error);

      // Store the stream/playback URL so findings page can play the video
      // Prefer the local stream proxy URL over raw S3 URIs
      const playbackVideoUrl = (!isMockPreview && !videoUrl.startsWith("__"))
        ? videoUrl
        : data.videoUrl;

      localStorage.setItem(
        "latestSession",
        JSON.stringify({
          videoUrl: playbackVideoUrl,
          findings: data.findings,
          isMockData: data.isMockData,
          sessionId: data.sessionId,
          analysisMode: data.analysisMode,
        })
      );

      setStep("complete");
      setTimeout(() => router.push("/findings"), 600);
    } catch (e: unknown) {
      clearTimeout(stepTimer);
      setModal({ kind: "generic", detail: e instanceof Error ? e.message : String(e) });
      setStep("error");
    }
  }

  function resetVideo() {
    setVideoUrl("");
    setS3Uri("");
    setIsMockPreview(false);
    setIsYouTube(false);
    setYoutubeUrl("");
    setUploadState("idle");
    setStep("idle");
    setError("");
    setVideoDuration(0);
    setModal(null);
  }

  // ── Render ────────────────────────────────────────────────────────────────

  return (
    <div className="max-w-3xl mx-auto space-y-8">
      {modal && (
        <ErrorModal
          kind={modal.kind}
          detail={modal.detail}
          onClose={() => { setModal(null); setStep("idle"); }}
        />
      )}
      <div className="flex items-start justify-between">
        <div>
          <h1 className="text-3xl font-bold text-white">Analyze Footage</h1>
          <p className="text-gray-400 mt-1">Upload construction site footage — AI detects all PPE violations automatically.</p>
        </div>
        <Button
          onClick={handleDemoLoad}
          disabled={busy}
          variant="outline"
          size="sm"
          className="border-blue-800 text-blue-400 hover:text-blue-300 hover:border-blue-600 mt-1"
        >
          <Zap className="w-3.5 h-3.5 mr-1.5" />
          Load Demo Video
        </Button>
      </div>

      {/* Mode tabs */}
      <div className="flex gap-1 bg-gray-900 rounded-lg p-1 border border-gray-800 w-fit">
        {(["url", "upload"] as const).map((m) => (
          <button
            key={m}
            onClick={() => { setMode(m); resetVideo(); }}
            disabled={busy}
            className={`flex items-center gap-2 px-4 py-2 rounded-md text-sm font-medium transition-colors ${
              mode === m ? "bg-blue-600 text-white" : "text-gray-400 hover:text-white"
            }`}
          >
            {m === "upload" ? <Upload className="w-4 h-4" /> : <Link className="w-4 h-4" />}
            {m === "upload" ? "Upload File" : "Paste URL / URI"}
          </button>
        ))}
      </div>

      {/* URL mode */}
      {mode === "url" && (
        <div className="space-y-3">
          <Label className="text-gray-300 font-medium">S3 URI or HTTPS URL</Label>
          <div className="flex gap-3">
            <Input
              value={uri}
              onChange={(e) => setUri(e.target.value)}
              placeholder="s3://bucket/footage.mp4  or  https://..."
              className="bg-gray-900 border-gray-700 text-white placeholder:text-gray-600 flex-1"
              onKeyDown={(e) => e.key === "Enter" && !busy && handleLoad()}
              disabled={busy}
            />
            <Button
              onClick={handleLoad}
              disabled={!uri.trim() || busy}
              variant="outline"
              className="border-gray-700 text-gray-300"
            >
              Load Video
            </Button>
          </div>
        </div>
      )}

      {/* Upload mode */}
      {mode === "upload" && (
        <div className="space-y-3">
          <input ref={fileInputRef} type="file" accept="video/*" className="hidden" onChange={onFileInputChange} />

          {uploadState === "idle" && (
            <div
              onClick={() => fileInputRef.current?.click()}
              onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
              onDragLeave={() => setDragOver(false)}
              onDrop={onDrop}
              className={`border-2 border-dashed rounded-xl p-16 text-center cursor-pointer transition-colors ${
                dragOver ? "border-blue-500 bg-blue-950/20" : "border-gray-700 hover:border-gray-500"
              }`}
            >
              <Upload className="w-10 h-10 text-gray-600 mx-auto mb-3" />
              <p className="text-gray-400 font-medium">Drop a video file here</p>
              <p className="text-gray-600 text-sm mt-1">or click to browse</p>
              <p className="text-gray-700 text-xs mt-3">MP4, MOV, AVI, WebM</p>
            </div>
          )}

          {uploadState === "uploading" && (
            <div className="border border-gray-800 rounded-xl p-8 space-y-4">
              <p className="text-gray-300 text-sm font-medium">Uploading to S3…</p>
              <div className="h-2 bg-gray-800 rounded-full overflow-hidden">
                <div className="h-full bg-blue-500 rounded-full transition-all duration-200" style={{ width: `${uploadProgress}%` }} />
              </div>
              <p className="text-gray-500 text-xs font-mono">{uploadProgress}%</p>
            </div>
          )}

          {uploadState === "done" && (
            <div className="flex items-center gap-3 border border-green-900 bg-green-950/30 rounded-xl px-5 py-4">
              <CheckCircle2 className="w-5 h-5 text-green-400 flex-shrink-0" />
              <div>
                <p className="text-green-300 text-sm font-medium">Upload complete</p>
                <p className="text-green-700 text-xs font-mono mt-0.5 truncate max-w-md">{s3Uri}</p>
              </div>
              <button onClick={resetVideo} className="ml-auto text-gray-500 hover:text-gray-300 text-xs">Change</button>
            </div>
          )}
        </div>
      )}

      {error && (
        <div className={`flex items-start gap-2 text-sm ${isYouTube ? "text-amber-400" : "text-red-400"}`}>
          {isYouTube ? <Info className="w-4 h-4 flex-shrink-0 mt-0.5" /> : <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5" />}
          {error}
        </div>
      )}

      {ready ? (
        <>
          {isYouTube ? (
            <div className="border border-red-900/60 bg-red-950/10 rounded-xl overflow-hidden space-y-0">
              <div className="flex items-center gap-2 px-4 py-2 bg-red-950/30 border-b border-red-900/40">
                <PlayCircle className="w-4 h-4 text-red-400" />
                <span className="text-red-300 text-xs font-medium">YouTube preview — analysis requires Upload tab</span>
              </div>
              <iframe
                src={youtubeUrl.replace("watch?v=", "embed/").replace("youtu.be/", "youtube.com/embed/")}
                className="w-full aspect-video"
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                allowFullScreen
              />
            </div>
          ) : isMockPreview ? (
            <div className="border border-amber-900/60 bg-amber-950/20 rounded-xl p-8 text-center space-y-2">
              <Video className="w-8 h-8 text-amber-600 mx-auto" />
              <p className="text-amber-400 text-sm font-medium">Video preview unavailable — no S3 read access</p>
              <p className="text-amber-700 text-xs font-mono break-all">{s3Uri}</p>
              <p className="text-gray-600 text-xs">Bedrock will access the file directly via S3</p>
            </div>
          ) : (
            <VideoPlayer ref={videoRef} src={videoUrl} />
          )}

          {/* What the pipeline checks */}
          <div className="flex items-start gap-2.5 bg-blue-950/30 border border-blue-900/50 rounded-lg px-4 py-3">
            <ShieldCheck className="w-4 h-4 text-blue-400 flex-shrink-0 mt-0.5" />
            <p className="text-blue-300 text-xs leading-relaxed">
              Automatically scans for <span className="font-medium text-blue-200">hardhat, safety vest, eye protection, gloves, fall protection</span> violations and environmental hazards (excavation zones, restricted areas, equipment proximity) across the entire video using Marengo semantic search + Pegasus AI analysis.
            </p>
          </div>

          {step !== "idle" && step !== "error" && <PipelineStatus step={step} />}

          <Button
            onClick={handleAnalyze}
            disabled={busy || step === "complete"}
            className="w-full bg-blue-600 hover:bg-blue-700 text-white font-semibold py-3 text-base"
            size="lg"
          >
            {busy ? "Analyzing…" : "Analyze Video"}
          </Button>
        </>
      ) : (
        mode === "url" && (
          <div className="border-2 border-dashed border-gray-800 rounded-xl p-16 text-center">
            <Video className="w-10 h-10 text-gray-700 mx-auto mb-3" />
            <p className="text-gray-600">Load a video above to preview it here</p>
          </div>
        )
      )}
    </div>
  );
}
