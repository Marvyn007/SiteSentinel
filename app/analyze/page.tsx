"use client";
import { useState, useRef, useCallback } from "react";
import { useRouter } from "next/navigation";
import VideoPlayer, { VideoPlayerHandle } from "@/components/VideoPlayer";
import PipelineStatus from "@/components/PipelineStatus";
import ErrorModal, { ErrorKind } from "@/components/ErrorModal";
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
      setTimeout(() => router.push(`/findings?session=${data.sessionId}`), 600);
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

  const inputBase: React.CSSProperties = {
    fontFamily: "'JetBrains Mono', monospace",
    fontSize: "0.83rem",
    background: "#FFFFFF",
    border: "1px solid #D8D3CA",
    borderRadius: "6px",
    padding: "10px 14px",
    color: "#0C1C3E",
    outline: "none",
    width: "100%",
    transition: "border-color 0.15s ease",
  };

  return (
    <div className="max-w-3xl mx-auto" style={{ display: "flex", flexDirection: "column", gap: "28px" }}>
      {modal && (
        <ErrorModal
          kind={modal.kind}
          detail={modal.detail}
          onClose={() => { setModal(null); setStep("idle"); }}
        />
      )}

      {/* ── Header ─────────────────────────────────────────────────── */}
      <div className="flex items-start justify-between">
        <div>
          <span className="label-tag">New Analysis</span>
          <h1
            style={{
              fontFamily: "'Barlow Condensed', sans-serif",
              fontWeight: 800,
              fontSize: "2.8rem",
              color: "#0C1C3E",
              lineHeight: 1,
              letterSpacing: "-0.01em",
              marginTop: "6px",
            }}
          >
            Analyze Footage
          </h1>
          <p
            style={{
              fontFamily: "'DM Sans', sans-serif",
              fontSize: "0.9rem",
              color: "#6B7280",
              marginTop: "6px",
            }}
          >
            Upload construction footage — AI detects PPE violations automatically.
          </p>
        </div>
        <button
          onClick={handleDemoLoad}
          disabled={busy}
          style={{
            fontFamily: "'Barlow Condensed', sans-serif",
            fontWeight: 700,
            fontSize: "0.78rem",
            letterSpacing: "0.06em",
            textTransform: "uppercase",
            background: "transparent",
            color: "#E87722",
            border: "1px solid rgba(232,119,34,0.5)",
            borderRadius: "6px",
            padding: "8px 16px",
            cursor: busy ? "not-allowed" : "pointer",
            display: "flex",
            alignItems: "center",
            gap: "6px",
            opacity: busy ? 0.5 : 1,
            marginTop: "4px",
          }}
        >
          <Zap style={{ width: "13px", height: "13px" }} />
          Load Demo Video
        </button>
      </div>

      {/* ── Mode tabs ──────────────────────────────────────────────── */}
      <div
        style={{
          display: "flex",
          gap: "4px",
          background: "#EDE9E3",
          borderRadius: "8px",
          padding: "4px",
          width: "fit-content",
          border: "1px solid #D8D3CA",
        }}
      >
        {(["url", "upload"] as const).map((m) => (
          <button
            key={m}
            onClick={() => { setMode(m); resetVideo(); }}
            disabled={busy}
            style={{
              fontFamily: "'Barlow Condensed', sans-serif",
              fontWeight: 700,
              fontSize: "0.85rem",
              letterSpacing: "0.04em",
              textTransform: "uppercase",
              display: "flex",
              alignItems: "center",
              gap: "7px",
              padding: "8px 18px",
              borderRadius: "6px",
              border: "none",
              cursor: busy ? "not-allowed" : "pointer",
              background: mode === m ? "#0C1C3E" : "transparent",
              color: mode === m ? "#FFFFFF" : "#6B7280",
              transition: "all 0.15s ease",
            }}
          >
            {m === "upload" ? <Upload style={{ width: "14px", height: "14px" }} /> : <Link style={{ width: "14px", height: "14px" }} />}
            {m === "upload" ? "Upload File" : "Paste URL / URI"}
          </button>
        ))}
      </div>

      {/* ── URL mode ───────────────────────────────────────────────── */}
      {mode === "url" && (
        <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
          <label
            style={{
              fontFamily: "'Barlow Condensed', sans-serif",
              fontWeight: 700,
              fontSize: "0.72rem",
              letterSpacing: "0.1em",
              textTransform: "uppercase",
              color: "#6B7280",
            }}
          >
            S3 URI or HTTPS URL
          </label>
          <div style={{ display: "flex", gap: "8px" }}>
            <input
              value={uri}
              onChange={(e) => setUri(e.target.value)}
              placeholder="s3://bucket/footage.mp4  or  https://..."
              style={inputBase}
              onKeyDown={(e) => e.key === "Enter" && !busy && handleLoad()}
              disabled={busy}
              onFocus={e => { e.currentTarget.style.borderColor = "#E87722"; e.currentTarget.style.boxShadow = "0 0 0 3px rgba(232,119,34,0.12)"; }}
              onBlur={e => { e.currentTarget.style.borderColor = "#D8D3CA"; e.currentTarget.style.boxShadow = "none"; }}
            />
            <button
              onClick={handleLoad}
              disabled={!uri.trim() || busy}
              style={{
                fontFamily: "'Barlow Condensed', sans-serif",
                fontWeight: 700,
                fontSize: "0.85rem",
                letterSpacing: "0.04em",
                textTransform: "uppercase",
                background: "#0C1C3E",
                color: "#FFFFFF",
                border: "none",
                borderRadius: "6px",
                padding: "10px 20px",
                cursor: !uri.trim() || busy ? "not-allowed" : "pointer",
                opacity: !uri.trim() || busy ? 0.5 : 1,
                flexShrink: 0,
                whiteSpace: "nowrap",
              }}
            >
              Load Video
            </button>
          </div>
        </div>
      )}

      {/* ── Upload mode ────────────────────────────────────────────── */}
      {mode === "upload" && (
        <div>
          <input ref={fileInputRef} type="file" accept="video/*" className="hidden" onChange={onFileInputChange} />

          {uploadState === "idle" && (
            <div
              onClick={() => fileInputRef.current?.click()}
              onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
              onDragLeave={() => setDragOver(false)}
              onDrop={onDrop}
              style={{
                border: `2px dashed ${dragOver ? "#E87722" : "#D8D3CA"}`,
                borderRadius: "10px",
                padding: "64px 32px",
                textAlign: "center",
                cursor: "pointer",
                background: dragOver ? "#FFF0E6" : "#FFFFFF",
                transition: "all 0.15s ease",
              }}
            >
              <div
                style={{
                  width: "52px",
                  height: "52px",
                  background: dragOver ? "#FDEBD8" : "#EDE9E3",
                  borderRadius: "12px",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  margin: "0 auto 16px",
                }}
              >
                <Upload style={{ width: "22px", height: "22px", color: dragOver ? "#E87722" : "#9AA3B4" }} />
              </div>
              <p
                style={{
                  fontFamily: "'Barlow Condensed', sans-serif",
                  fontWeight: 700,
                  fontSize: "1.1rem",
                  color: "#0C1C3E",
                  letterSpacing: "0.01em",
                }}
              >
                Drop a video file here
              </p>
              <p style={{ fontFamily: "'DM Sans', sans-serif", fontSize: "0.83rem", color: "#8A95A8", marginTop: "4px" }}>
                or click to browse
              </p>
              <p style={{ fontFamily: "'JetBrains Mono', monospace", fontSize: "0.7rem", color: "#C4BDB5", marginTop: "12px" }}>
                MP4 · MOV · AVI · WebM
              </p>
            </div>
          )}

          {uploadState === "uploading" && (
            <div
              style={{
                border: "1px solid #D8D3CA",
                borderRadius: "10px",
                padding: "28px",
                background: "#FFFFFF",
                display: "flex",
                flexDirection: "column",
                gap: "12px",
              }}
            >
              <p style={{ fontFamily: "'Barlow Condensed', sans-serif", fontWeight: 700, fontSize: "1rem", color: "#0C1C3E", letterSpacing: "0.02em" }}>
                Uploading to S3…
              </p>
              <div className="progress-bar">
                <div className="progress-bar-fill" style={{ width: `${uploadProgress}%` }} />
              </div>
              <p style={{ fontFamily: "'JetBrains Mono', monospace", fontSize: "0.78rem", color: "#E87722" }}>
                {uploadProgress}%
              </p>
            </div>
          )}

          {uploadState === "done" && (
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: "12px",
                border: "1px solid #BBF7D0",
                background: "#F0FDF4",
                borderRadius: "10px",
                padding: "16px 20px",
              }}
            >
              <CheckCircle2 style={{ width: "20px", height: "20px", color: "#16A34A", flexShrink: 0 }} />
              <div style={{ flex: 1, minWidth: 0 }}>
                <p style={{ fontFamily: "'Barlow Condensed', sans-serif", fontWeight: 700, fontSize: "0.95rem", color: "#16A34A" }}>
                  Upload complete
                </p>
                <p style={{ fontFamily: "'JetBrains Mono', monospace", fontSize: "0.7rem", color: "#86EFAC", marginTop: "2px", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                  {s3Uri}
                </p>
              </div>
              <button
                onClick={resetVideo}
                style={{ fontFamily: "'DM Sans', sans-serif", fontSize: "0.78rem", color: "#6B7280", background: "none", border: "none", cursor: "pointer", flexShrink: 0 }}
              >
                Change
              </button>
            </div>
          )}
        </div>
      )}

      {/* ── Error / warning ────────────────────────────────────────── */}
      {error && (
        <div
          style={{
            display: "flex",
            alignItems: "flex-start",
            gap: "8px",
            padding: "12px 16px",
            borderRadius: "8px",
            background: isYouTube ? "#FFFBEB" : "#FEF2F2",
            border: `1px solid ${isYouTube ? "#FDE68A" : "#FECACA"}`,
          }}
        >
          {isYouTube
            ? <Info style={{ width: "16px", height: "16px", color: "#D97706", flexShrink: 0, marginTop: "1px" }} />
            : <AlertCircle style={{ width: "16px", height: "16px", color: "#DC2626", flexShrink: 0, marginTop: "1px" }} />
          }
          <span style={{ fontFamily: "'DM Sans', sans-serif", fontSize: "0.83rem", color: isYouTube ? "#92400E" : "#991B1B" }}>
            {error}
          </span>
        </div>
      )}

      {/* ── Video preview area ─────────────────────────────────────── */}
      {ready ? (
        <>
          {isYouTube ? (
            <div
              style={{
                border: "1px solid #FECACA",
                borderRadius: "10px",
                overflow: "hidden",
                background: "#FFFFFF",
              }}
            >
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: "8px",
                  padding: "10px 16px",
                  background: "#FEF2F2",
                  borderBottom: "1px solid #FECACA",
                }}
              >
                <PlayCircle style={{ width: "14px", height: "14px", color: "#DC2626" }} />
                <span style={{ fontFamily: "'DM Sans', sans-serif", fontSize: "0.78rem", color: "#991B1B" }}>
                  YouTube preview — analysis requires Upload tab
                </span>
              </div>
              <iframe
                src={youtubeUrl.replace("watch?v=", "embed/").replace("youtu.be/", "youtube.com/embed/")}
                className="w-full aspect-video"
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                allowFullScreen
              />
            </div>
          ) : isMockPreview ? (
            <div
              style={{
                border: "1px solid #FDE68A",
                background: "#FFFBEB",
                borderRadius: "10px",
                padding: "32px",
                textAlign: "center",
                display: "flex",
                flexDirection: "column",
                gap: "8px",
                alignItems: "center",
              }}
            >
              <Video style={{ width: "28px", height: "28px", color: "#D97706" }} />
              <p style={{ fontFamily: "'Barlow Condensed', sans-serif", fontWeight: 700, fontSize: "0.95rem", color: "#92400E" }}>
                Video preview unavailable — no S3 read access
              </p>
              <p style={{ fontFamily: "'JetBrains Mono', monospace", fontSize: "0.7rem", color: "#B45309", wordBreak: "break-all" }}>
                {s3Uri}
              </p>
              <p style={{ fontFamily: "'DM Sans', sans-serif", fontSize: "0.78rem", color: "#9AA3B4" }}>
                Bedrock will access the file directly via S3
              </p>
            </div>
          ) : (
            <div style={{ border: "1px solid #D8D3CA", borderRadius: "10px", overflow: "hidden", background: "#000" }}>
              <VideoPlayer ref={videoRef} src={videoUrl} />
            </div>
          )}

          {/* ── Pipeline checks info ──────────────────────────────── */}
          <div
            style={{
              display: "flex",
              alignItems: "flex-start",
              gap: "10px",
              padding: "14px 18px",
              background: "#F5F2ED",
              border: "1px solid #D8D3CA",
              borderRadius: "8px",
              borderLeft: "3px solid #E87722",
            }}
          >
            <ShieldCheck style={{ width: "16px", height: "16px", color: "#E87722", flexShrink: 0, marginTop: "1px" }} />
            <p style={{ fontFamily: "'DM Sans', sans-serif", fontSize: "0.8rem", color: "#4A5568", lineHeight: 1.55 }}>
              Scans for{" "}
              <strong style={{ color: "#0C1C3E" }}>hardhat, safety vest, eye protection, gloves, fall protection</strong>
              {" "}violations and environmental hazards across the full video using Marengo semantic search + Pegasus AI analysis.
            </p>
          </div>

          {step !== "idle" && step !== "error" && <PipelineStatus step={step} />}

          <button
            onClick={handleAnalyze}
            disabled={busy || step === "complete"}
            style={{
              fontFamily: "'Barlow Condensed', sans-serif",
              fontWeight: 800,
              fontSize: "1.15rem",
              letterSpacing: "0.06em",
              textTransform: "uppercase",
              background: busy || step === "complete" ? "#C4BDB5" : "#0C1C3E",
              color: "#FFFFFF",
              border: "none",
              borderRadius: "8px",
              padding: "16px",
              cursor: busy || step === "complete" ? "not-allowed" : "pointer",
              width: "100%",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              gap: "8px",
              transition: "background 0.15s ease",
            }}
          >
            {busy ? "Analyzing…" : "Analyze Video"}
          </button>
        </>
      ) : (
        mode === "url" && (
          <div
            style={{
              border: "2px dashed #D8D3CA",
              borderRadius: "10px",
              padding: "64px 32px",
              textAlign: "center",
              background: "#FFFFFF",
            }}
          >
            <Video style={{ width: "36px", height: "36px", color: "#C4BDB5", margin: "0 auto 12px" }} />
            <p style={{ fontFamily: "'DM Sans', sans-serif", fontSize: "0.875rem", color: "#9AA3B4" }}>
              Load a video above to preview it here
            </p>
          </div>
        )
      )}
    </div>
  );
}
