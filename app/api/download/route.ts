import { NextRequest } from "next/server";
import { YtDlp } from "@abdullah2993/ytdlp-nodejs";
import { execSync } from "child_process";
import fs from "fs";
import path from "path";

// Helper to resolve absolute paths on Windows systems
function getBinaryPaths() {
  let binaryPath = "yt-dlp";
  let ffmpegPath = "ffmpeg";
  let nodePath: string | undefined = undefined;

  try {
    const ytDlpRes = execSync("where.exe yt-dlp", { encoding: "utf8" }).trim().split("\r\n")[0];
    if (ytDlpRes) binaryPath = ytDlpRes;
  } catch (e) {}

  try {
    const ffmpegRes = execSync("where.exe ffmpeg", { encoding: "utf8" }).trim().split("\r\n")[0];
    if (ffmpegRes) ffmpegPath = ffmpegRes;
  } catch (e) {}

  try {
    const nodeRes = execSync("where.exe node", { encoding: "utf8" }).trim().split("\r\n")[0];
    if (nodeRes) nodePath = nodeRes;
  } catch (e) {}

  return { binaryPath, ffmpegPath, nodePath };
}

const { binaryPath, ffmpegPath, nodePath } = getBinaryPaths();

// Initialize YtDlp wrapper with absolute paths so it can locate ffmpeg for merging
const ytdlp = new YtDlp({ binaryPath, ffmpegPath });

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const url = searchParams.get("url");
  const format = searchParams.get("format") || "bestvideo+bestaudio/best";

  // Indicators
  const isAudio = searchParams.get("isAudio") === "true";

  // Automatically detect and use local sandboxed cookies file if it exists
  const cookiesTempPath = path.join(process.cwd(), "cookies_temp.txt");
  const cookiesFile = fs.existsSync(cookiesTempPath) ? cookiesTempPath : undefined;

  // Force output container formats
  const remuxVideo = searchParams.get("remuxVideo") || undefined;
  let extractAudio = searchParams.get("extractAudio") === "true";
  let audioFormat = searchParams.get("audioFormat") || undefined;

  if (!url) {
    return new Response(JSON.stringify({ error: "URL is required" }), {
      status: 400,
      headers: { "Content-Type": "application/json" },
    });
  }

  // Ensure download folder exists in the project root
  const downloadsDir = path.join(process.cwd(), "downloads");
  if (!fs.existsSync(downloadsDir)) {
    fs.mkdirSync(downloadsDir, { recursive: true });
  }

  const encoder = new TextEncoder();
  
  const stream = new ReadableStream({
    async start(controller) {
      const sendEvent = (event: string, data: any) => {
        try {
          controller.enqueue(
            encoder.encode(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`)
          );
        } catch (e) {
          // Stream might have closed
          console.warn("Could not enqueue event to stream:", e);
        }
      };

      try {
        sendEvent("status", { message: "Starting download process..." });

        // If audio extraction is requested, let's output to the requested format extension
        // otherwise default output template is downloads/%(title)s.%(ext)s
        const outputPath = path.join(downloadsDir, "%(title)s.%(ext)s");

        sendEvent("status", { message: "Analyzing streams and starting download..." });

        // Resolve the containing bin directory of ffmpeg so yt-dlp can locate both ffmpeg and ffprobe
        const ffmpegDir = path.dirname(ffmpegPath);

        // Check if this is a YouTube Music URL
        const isMusicUrl = url.includes("music.youtube.com");
        
        // If we are downloading audio from YouTube Music, we automatically force audio extraction,
        // format it to m4a (or other selected), and embed all tags to match the command precisely
        if (isAudio && isMusicUrl) {
          extractAudio = true;
          if (!audioFormat) {
            audioFormat = "m4a";
          }
        }

        // Auto-embed metadata and thumbnail cover art if downloading audio, extracting audio, or if it is a music track
        const embedMetadata = isAudio || extractAudio || isMusicUrl;

        // Setup additional options for JS runtime (needed for YouTube signature challenge solving)
        const additionalOptions: string[] = ["--remote-components", "ejs:github"];
        if (nodePath) {
          additionalOptions.push("--js-runtimes", `node:${nodePath}`);
        }
        if (embedMetadata) {
          additionalOptions.push("--add-metadata");
        }

        await ytdlp.downloadAsync(url, {
          format: format,
          output: outputPath,
          remuxVideo: remuxVideo,
          extractAudio: extractAudio || undefined,
          audioFormat: audioFormat,
          embedMetadata: embedMetadata || undefined,
          embedThumbnail: embedMetadata || undefined,
          ffmpegLocation: ffmpegDir,
          cookies: cookiesFile || undefined,
          additionalOptions,
          onProgress: (progress) => {
            sendEvent("progress", progress);
          },
        });

        sendEvent("status", { message: "Finalizing and post-processing (merging/converting if required)..." });
        sendEvent("complete", { 
          message: "Download completed successfully!", 
          directory: downloadsDir 
        });
      } catch (err: any) {
        console.error("Error in download stream:", err);
        sendEvent("error", { 
          message: err?.message || "An unexpected error occurred during download." 
        });
      } finally {
        try {
          controller.close();
        } catch (e) {
          // Stream might already be closed
        }
      }
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache, no-transform",
      "Connection": "keep-alive",
    },
  });
}
