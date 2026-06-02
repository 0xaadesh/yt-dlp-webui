import { NextRequest, NextResponse } from "next/server";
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

// Create instance of YtDlp with absolute paths
const ytdlp = new YtDlp({ binaryPath, ffmpegPath });

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const url = searchParams.get("url");

    // Automatically detect and use local sandboxed cookies file if it exists
    const cookiesTempPath = path.join(process.cwd(), "cookies_temp.txt");
    const cookiesFile = fs.existsSync(cookiesTempPath) ? cookiesTempPath : undefined;

    if (!url) {
      return NextResponse.json({ error: "URL is required" }, { status: 400 });
    }

    // Setup additional options for JS runtime (needed for YouTube signature challenge solving)
    const additionalOptions: string[] = ["--remote-components", "ejs:github"];
    if (nodePath) {
      additionalOptions.push("--js-runtimes", `node:${nodePath}`);
    }

    // Get video or playlist info
    const info = await ytdlp.getInfoAsync(url, {
      cookies: cookiesFile,
      additionalOptions,
    } as any);

    if (!info) {
      return NextResponse.json({ error: "Could not fetch video info" }, { status: 404 });
    }

    // If it's a playlist, return playlist structure
    if (info._type === "playlist") {
      return NextResponse.json({
        type: "playlist",
        id: info.id,
        title: info.title,
        webpage_url: info.webpage_url,
        playlist_count: info.playlist_count || info.entries?.length || 0,
        entries: (info.entries || []).map((entry) => ({
          id: entry.id,
          title: entry.title,
          uploader: entry.uploader,
          duration: entry.duration,
          duration_string: entry.duration_string,
          thumbnail: entry.thumbnail || (entry.thumbnails && entry.thumbnails[0]?.url) || "",
          webpage_url: entry.webpage_url,
        })),
      });
    }

    // It is a single video
    const formats = (info.formats || []).map((f) => {
      const isAudio = f.vcodec === "none";
      const isVideoOnly = f.acodec === "none";
      const isCombined = !isAudio && !isVideoOnly;

      // Determine size
      const sizeBytes = f.filesize || (f as any).filesize_approx || null;

      // Classify type
      let type: "audio" | "video_only" | "combined" = "combined";
      if (isAudio) type = "audio";
      else if (isVideoOnly) type = "video_only";

      return {
        formatId: f.format_id,
        formatNote: f.format_note || "",
        ext: f.ext,
        resolution: f.resolution || (f.width && f.height ? `${f.width}x${f.height}` : ""),
        width: f.width || null,
        height: f.height || null,
        filesize: sizeBytes,
        tbr: f.tbr || null,
        fps: (f as any).fps || null,
        vcodec: f.vcodec,
        acodec: f.acodec,
        type,
      };
    });

    return NextResponse.json({
      type: "video",
      id: info.id,
      title: info.title,
      uploader: info.uploader || info.channel || "",
      description: info.description || "",
      duration: info.duration || 0,
      duration_string: info.duration_string || "",
      thumbnail: info.thumbnail || (info.thumbnails && info.thumbnails[info.thumbnails.length - 1]?.url) || "",
      webpage_url: info.webpage_url,
      formats,
    });
  } catch (error: any) {
    console.error("Error in info route:", error);
    return NextResponse.json(
      { error: error?.message || "Failed to fetch video information" },
      { status: 500 }
    );
  }
}
