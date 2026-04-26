function decodeIfPossible(value: string): string {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

function extractCandidatePath(videoUrl: string): string {
  const decodedUrl = decodeIfPossible(videoUrl);

  if (decodedUrl.startsWith("/api/stream?")) {
    const query = decodedUrl.split("?")[1] || "";
    const params = new URLSearchParams(query);
    const s3Uri = params.get("s3uri");
    return s3Uri ? decodeIfPossible(s3Uri) : "";
  }

  return decodedUrl;
}

function cleanFilename(filename: string): string {
  return filename
    .replace(/^\d+-/, "")
    .replace(/_/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function getSavedVideoDisplayName(videoUrl: string, index: number): string {
  const candidatePath = extractCandidatePath(videoUrl);
  const fileName = candidatePath.split("/").filter(Boolean).pop() || "";
  const cleanedFileName = cleanFilename(fileName);

  if (cleanedFileName) {
    return cleanedFileName;
  }

  return `Video ${index + 1}`;
}
