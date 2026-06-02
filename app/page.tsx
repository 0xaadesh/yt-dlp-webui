"use client";

import React, { useState, useMemo } from "react";
import { 
  Download, 
  Search, 
  FolderOpen, 
  Film, 
  Music, 
  AlertCircle, 
  CheckCircle2, 
  Loader2, 
  Tv, 
  Clock, 
  History, 
  ExternalLink,
  X,
  Settings
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { ModeToggle } from "@/components/mode-toggle";

// Interfaces
interface VideoFormat {
  formatId: string;
  formatNote: string;
  ext: string;
  resolution: string;
  width: number | null;
  height: number | null;
  filesize: number | null;
  tbr: number | null;
  fps: number | null;
  vcodec: string;
  acodec: string;
  type: "audio" | "video_only" | "combined";
}

interface VideoInfo {
  type: "video";
  id: string;
  title: string;
  uploader: string;
  description: string;
  duration: number;
  duration_string: string;
  thumbnail: string;
  webpage_url: string;
  formats: VideoFormat[];
}

interface PlaylistEntry {
  id: string;
  title: string;
  uploader: string;
  duration: number;
  duration_string: string;
  thumbnail: string;
  webpage_url: string;
}

interface PlaylistInfo {
  type: "playlist";
  id: string;
  title: string;
  webpage_url: string;
  playlist_count: number;
  entries: PlaylistEntry[];
}

type FetchResult = VideoInfo | PlaylistInfo | null;

interface DownloadHistoryItem {
  id: string;
  title: string;
  uploader: string;
  thumbnail: string;
  formatNote: string;
  ext: string;
  timestamp: string;
  status: "completed" | "downloading" | "failed";
}

interface ProgressState {
  percentage: number;
  percentage_str: string;
  downloaded_str: string;
  total_str: string;
  speed_str: string;
  eta_str: string;
  statusText: string;
}

export default function DownloaderPage() {
  const [urlInput, setUrlInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [data, setData] = useState<FetchResult>(null);

  // Filters
  const [filterType, setFilterType] = useState<"merged" | "audio" | "video_only">("merged");
  const [filterResolution, setFilterResolution] = useState<string>("all");
  const [forcedContainer, setForcedContainer] = useState<string>("default");

  // Persistent Cookie States
  const [cookiesText, setCookiesText] = useState("");

  // Temporary States for Settings Dialog
  const [tempText, setTempText] = useState("");

  // Load saved cookies from server on mount
  React.useEffect(() => {
    const fetchSavedCookies = async () => {
      try {
        const res = await fetch("/api/save-cookies");
        const json = await res.json();
        if (json.cookiesText) {
          setCookiesText(json.cookiesText);
          setTempText(json.cookiesText);
        }
      } catch (e) {
        console.error("Failed to load saved cookies from server", e);
      }
    };
    fetchSavedCookies();
  }, []);

  const handleSaveCookies = async (text: string) => {
    setCookiesText(text);

    // Save cookies text directly to server file via POST
    try {
      await fetch("/api/save-cookies", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ cookiesText: text }),
      });
    } catch (e) {
      console.error("Failed to save cookies on server", e);
    }
  };

  // Client-side file selector reading into textarea
  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      const text = event.target?.result as string;
      setTempText(text);
    };
    reader.readAsText(file);
  };

  // Active Download State
  const [activeDownload, setActiveDownload] = useState<{
    id: string;
    title: string;
    uploader: string;
    thumbnail: string;
    formatNote: string;
    ext: string;
  } | null>(null);

  const [downloadProgress, setDownloadProgress] = useState<ProgressState | null>(null);
  const [downloadSuccess, setDownloadSuccess] = useState<string | null>(null);
  const [downloadError, setDownloadError] = useState<string | null>(null);

  // History Tracker
  const [history, setHistory] = useState<DownloadHistoryItem[]>([]);

  // Bytes Formatter
  const formatBytes = (bytes: number | null | undefined) => {
    if (bytes === null || bytes === undefined) return "N/A";
    if (bytes === 0) return "0 Bytes";
    const k = 1024;
    const sizes = ["Bytes", "KB", "MB", "GB", "TB"];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + " " + sizes[i];
  };

  // Duration Formatter
  const formatDuration = (seconds: number) => {
    if (!seconds) return "0:00";
    const hrs = Math.floor(seconds / 3600);
    const mins = Math.floor((seconds % 3600) / 60);
    const secs = Math.floor(seconds % 60);
    if (hrs > 0) {
      return `${hrs}:${mins.toString().padStart(2, "0")}:${secs.toString().padStart(2, "0")}`;
    }
    return `${mins}:${secs.toString().padStart(2, "0")}`;
  };

  // Fetch Video Info
  const handleFetchInfo = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!urlInput.trim()) return;

    setLoading(true);
    setError(null);
    setData(null);
    setFilterResolution("all");

    try {
      const response = await fetch(
        `/api/info?url=${encodeURIComponent(urlInput)}`
      );
      const json = await response.json();

      if (!response.ok) {
        throw new Error(json.error || "Failed to fetch media metadata.");
      }

      setData(json);
    } catch (err: any) {
      console.error(err);
      setError(err?.message || "Failed to analyze link. Make sure it is valid.");
    } finally {
      setLoading(false);
    }
  };

  // Open downloads folder on local machine
  const handleOpenDownloads = async () => {
    try {
      await fetch("/api/open-downloads", { method: "POST" });
    } catch (err) {
      console.error("Failed to open downloads folder", err);
    }
  };

  // Start Downloading Stream
  const triggerDownload = (
    url: string, 
    formatId: string, 
    formatNote: string, 
    ext: string, 
    title: string, 
    uploader: string,
    thumbnail: string,
    isAdaptiveVideo: boolean
  ) => {
    if (activeDownload) {
      alert("A download is already in progress. Please wait until it completes!");
      return;
    }

    setDownloadSuccess(null);
    setDownloadError(null);
    setDownloadProgress({
      percentage: 0,
      percentage_str: "0%",
      downloaded_str: "0 B",
      total_str: "Unknown",
      speed_str: "0 B/s",
      eta_str: "Estimating...",
      statusText: "Initializing download...",
    });

    // Smoothly scroll to the top of the page to focus on progress
    window.scrollTo({ top: 0, behavior: "smooth" });

    // Clear the input and hide scanned format results
    setUrlInput("");
    setData(null);

    // If it's a video-only adaptive format and we want combined output, merge with bestaudio
    let targetFormat = formatId;
    if (filterType === "merged" && isAdaptiveVideo) {
      targetFormat = `${formatId}+bestaudio/best`;
    }

    setActiveDownload({
      id: formatId,
      title,
      uploader,
      thumbnail,
      formatNote: formatNote || (filterType === "audio" ? "Audio" : "Video"),
      ext
    });

    // Build download URL with forced containers/formats and auth cookies
    let downloadUrl = `/api/download?url=${encodeURIComponent(url)}&format=${encodeURIComponent(targetFormat)}`;
    if (filterType === "audio") {
      downloadUrl += `&isAudio=true`;
      if (forcedContainer !== "default") {
        downloadUrl += `&extractAudio=true&audioFormat=${forcedContainer}`;
      }
    } else if (forcedContainer !== "default") {
      downloadUrl += `&remuxVideo=${forcedContainer}`;
    }

    // SSE connection
    const eventSource = new EventSource(downloadUrl);

    eventSource.addEventListener("status", (event: any) => {
      const data = JSON.parse(event.data);
      setDownloadProgress((prev) => prev ? { ...prev, statusText: data.message } : null);
    });

    eventSource.addEventListener("progress", (event: any) => {
      const data = JSON.parse(event.data);
      setDownloadProgress((prev) => {
        if (!prev) return null;
        return {
          ...prev,
          percentage: data.percentage || 0,
          percentage_str: data.percentage_str || `${data.percentage}%` || "0%",
          downloaded_str: data.downloaded_str || "0 B",
          total_str: data.total_str || "Unknown",
          speed_str: data.speed_str || "0 B/s",
          eta_str: data.eta_str || "Estimating...",
          statusText: "Downloading...",
        };
      });
    });

    eventSource.addEventListener("complete", (event: any) => {
      const data = JSON.parse(event.data);
      setDownloadSuccess(data.message || "Download complete!");
      setActiveDownload(null);
      setDownloadProgress(null);
      eventSource.close();

      // Add to session history
      setHistory((prev) => [
        {
          id: formatId + "-" + Date.now(),
          title,
          uploader,
          thumbnail,
          formatNote: formatNote || (filterType === "audio" ? "Audio" : "Video"),
          ext: forcedContainer !== "default" ? forcedContainer : ext,
          timestamp: new Date().toLocaleTimeString(),
          status: "completed",
        },
        ...prev,
      ]);
    });

    eventSource.addEventListener("error", (event: any) => {
      let message = "An error occurred during download.";
      try {
        if (event.data) {
          const parsed = JSON.parse(event.data);
          message = parsed.message || message;
        }
      } catch (e) {
        // use default message
      }
      setDownloadError(message);
      setActiveDownload(null);
      setDownloadProgress(null);
      eventSource.close();

      // Add failed item to history
      setHistory((prev) => [
        {
          id: formatId + "-" + Date.now(),
          title,
          uploader,
          thumbnail,
          formatNote: formatNote || (filterType === "audio" ? "Audio" : "Video"),
          ext,
          timestamp: new Date().toLocaleTimeString(),
          status: "failed",
        },
        ...prev,
      ]);
    });
  };

  // Filter Formats based on selected filters
  const filteredFormats = useMemo(() => {
    if (!data || data.type !== "video") return [];

    return data.formats.filter((f) => {
      // 1. Filter by Type
      if (filterType === "merged") {
        if (f.type !== "combined" && f.type !== "video_only") return false;
      } else if (filterType === "audio") {
        if (f.type !== "audio") return false;
      } else if (filterType === "video_only") {
        if (f.type !== "video_only") return false;
      }

      // 2. Filter by Resolution/Quality
      if (filterResolution !== "all") {
        if (filterType === "audio") return true;

        const height = f.height;
        if (!height) return false;

        if (filterResolution === "4k" && height < 2160) return false;
        if (filterResolution === "2k" && (height < 1440 || height >= 2160)) return false;
        if (filterResolution === "1080p" && (height < 1080 || height >= 1440)) return false;
        if (filterResolution === "720p" && (height < 720 || height >= 1080)) return false;
        if (filterResolution === "480p" && (height < 480 || height >= 720)) return false;
        if (filterResolution === "360p" && (height < 360 || height >= 480)) return false;
      }

      return true;
    }).sort((a, b) => {
      if (a.height !== b.height) {
        return (b.height || 0) - (a.height || 0);
      }
      return (b.filesize || 0) - (a.filesize || 0);
    });
  }, [data, filterType, filterResolution]);

  // Unique resolutions available
  const resolutionsAvailable = useMemo(() => {
    if (!data || data.type !== "video") return [];
    
    const res = new Set<string>();
    data.formats.forEach((f) => {
      const h = f.height;
      if (!h) return;
      if (h >= 2160) res.add("4k");
      else if (h >= 1440) res.add("2k");
      else if (h >= 1080) res.add("1080p");
      else if (h >= 720) res.add("720p");
      else if (h >= 480) res.add("480p");
      else if (h >= 360) res.add("360p");
    });
    return Array.from(res);
  }, [data]);

  return (
    <div className="flex-1 w-full min-h-screen bg-background text-foreground flex flex-col font-sans">
      
      {/* Header */}
      <header className="border-b border-border bg-background sticky top-0 z-30 px-6 py-4 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="bg-primary text-primary-foreground p-2 rounded-md">
            <Download className="size-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-lg font-bold tracking-tight">
                yt-dlp WebUI
              </h1>
              {cookiesText && cookiesText.trim() ? (
                <Badge className="bg-emerald-500 hover:bg-emerald-600 text-white font-semibold text-[10px] h-5 px-2 flex items-center justify-center border-0 shrink-0 select-none">
                  Cookies Set
                </Badge>
              ) : (
                <Badge variant="destructive" className="bg-rose-500/10 dark:bg-rose-500/20 text-rose-600 dark:text-rose-400 border border-rose-500/20 hover:bg-rose-500/15 text-[10px] h-5 px-2 flex items-center justify-center font-medium shrink-0 select-none">
                  Cookies Not Set
                </Badge>
              )}
            </div>
            <p className="text-xs text-muted-foreground">Clean & Simple Media Downloads</p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <ModeToggle />
          
          {/* Cookies & Settings Dialog component */}
          <Dialog>
            <DialogTrigger asChild>
              <Button variant="outline" size="icon" className="size-9 flex items-center justify-center shrink-0">
                <Settings className="size-[1.2rem] text-foreground" />
              </Button>
            </DialogTrigger>
            <DialogContent className="sm:max-w-md bg-popover border border-border text-foreground rounded-lg">
              <DialogHeader className="pr-10">
                <DialogTitle className="text-sm font-bold tracking-wider">Cookies Settings (YT Premium)</DialogTitle>
                <DialogDescription className="text-xs text-muted-foreground mt-1">
                  Configure cookies to bypass geo-restrictions, download age-gated tracks, or unlock premium high-bitrate streams from your YouTube Premium subscription.
                </DialogDescription>
              </DialogHeader>
              
              <div className="flex flex-col gap-4 py-4">
                <div className="flex flex-col gap-2">
                  <label className="text-xs font-semibold text-muted-foreground">Paste Cookies File Content (.txt):</label>
                  <textarea 
                    placeholder="# Netscape HTTP Cookie File&#10;# http://curl.haxx.se/rfc/cookie_spec.html&#10;# This file was generated by cookies-extension&#10;.youtube.com	TRUE	/	TRUE	1717300000	GPS	1"
                    value={tempText}
                    onChange={(e) => setTempText(e.target.value)}
                    className="flex min-h-36 w-full rounded border border-border bg-background px-3 py-2 text-xs text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-primary font-mono resize-y"
                  />
                  
                  {/* File Upload Selector Option */}
                  <div className="flex flex-col gap-1.5 mt-1">
                    <span className="text-[10px] text-muted-foreground">Or select/upload a cookies file:</span>
                    <Input 
                      type="file" 
                      accept=".txt"
                      onChange={handleFileChange}
                      className="h-9 text-xs px-2 bg-background border border-border rounded-md text-foreground cursor-pointer file:mr-3 file:h-6 file:border-0 file:bg-secondary file:px-2.5 file:text-xs file:font-medium file:text-secondary-foreground file:cursor-pointer hover:file:bg-secondary/80 file:rounded-sm transition-colors"
                    />
                  </div>
                </div>
              </div>

              <DialogFooter className="border-t border-border pt-4">
                <DialogClose asChild>
                  <Button 
                    onClick={() => handleSaveCookies(tempText)}
                    className="w-full text-xs font-semibold"
                  >
                    Save Configuration
                  </Button>
                </DialogClose>
              </DialogFooter>
            </DialogContent>
          </Dialog>

          <Button 
            onClick={handleOpenDownloads} 
            variant="outline" 
            size="sm"
            className="flex items-center gap-2"
          >
            <FolderOpen className="size-4" />
            Open Downloads Folder
          </Button>
        </div>
      </header>

      {/* Main Container */}
      <main className="flex-1 max-w-4xl w-full mx-auto px-4 py-8 flex flex-col gap-6">
        
        {/* Search URL Panel */}
        <Card>
          <CardHeader>
            <CardTitle>Scan Media URL</CardTitle>
            <CardDescription>
              Enter any YouTube video or playlist link to view download streams.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleFetchInfo} className="flex gap-3">
              <div className="relative flex-1">
                <div className="absolute inset-y-0 left-3 flex items-center pointer-events-none text-muted-foreground">
                  <Search className="size-4" />
                </div>
                <Input
                  type="url"
                  placeholder="Paste URL here..."
                  value={urlInput}
                  onChange={(e) => setUrlInput(e.target.value)}
                  className="w-full pl-9 h-10"
                  disabled={loading}
                />
              </div>
              <Button type="submit" disabled={loading || !urlInput.trim()}>
                {loading ? (
                  <>
                    <Loader2 className="size-4 animate-spin mr-1.5" />
                    Analyzing
                  </>
                ) : (
                  <>Analyze</>
                )}
              </Button>
            </form>
          </CardContent>
          {error && (
            <CardFooter className="bg-destructive/5 text-destructive border-t border-destructive/10 text-xs py-3 flex gap-2">
              <AlertCircle className="size-4 shrink-0" />
              <span>{error}</span>
            </CardFooter>
          )}
        </Card>

        {/* Active Download Progress Card */}
        {activeDownload && downloadProgress && (
          <Card className="border-primary/20 bg-primary/5">
            <CardContent className="pt-6 flex flex-col gap-4">
              <div className="flex justify-between items-start gap-4">
                <div className="flex gap-3">
                  <img 
                    src={activeDownload.thumbnail} 
                    alt={activeDownload.title} 
                    className="size-12 object-cover rounded border shrink-0" 
                  />
                  <div>
                    <Badge variant="outline" className="bg-primary/10 text-primary border-primary/20 text-[9px] mb-1">
                      Downloading
                    </Badge>
                    <h3 className="font-semibold text-xs line-clamp-1 max-w-md">
                      {activeDownload.title}
                    </h3>
                    <p className="text-[10px] text-muted-foreground">{activeDownload.uploader}</p>
                  </div>
                </div>
                <div className="text-right">
                  <span className="text-base font-bold text-primary">{downloadProgress.percentage_str}</span>
                  <p className="text-[10px] text-muted-foreground">
                    {downloadProgress.downloaded_str} of {downloadProgress.total_str}
                  </p>
                </div>
              </div>

              <div className="flex flex-col gap-2">
                <Progress value={downloadProgress.percentage} className="h-1.5" />
                <div className="flex justify-between text-[10px] text-muted-foreground">
                  <span className="flex items-center gap-1">
                    <Loader2 className="size-3 animate-spin text-primary" />
                    {downloadProgress.statusText}
                  </span>
                  <div className="flex gap-3">
                    <span>Speed: <strong>{downloadProgress.speed_str}</strong></span>
                    <span>ETA: <strong>{downloadProgress.eta_str}</strong></span>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Success Alert */}
        {downloadSuccess && (
          <div className="border border-emerald-500/20 bg-emerald-500/5 text-emerald-600 rounded-lg p-4 flex items-center justify-between text-xs">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="size-4" />
              <span>{downloadSuccess} Saved directly to your downloads directory.</span>
            </div>
            <Button onClick={handleOpenDownloads} variant="link" size="sm" className="h-auto p-0 text-emerald-600 font-semibold hover:underline">
              Open Folder
            </Button>
          </div>
        )}

        {/* Failed Alert */}
        {downloadError && (
          <div className="border border-destructive/20 bg-destructive/5 text-destructive rounded-lg p-4 flex items-center justify-between text-xs">
            <div className="flex items-center gap-2">
              <AlertCircle className="size-4" />
              <span>{downloadError}</span>
            </div>
            <Button onClick={() => setDownloadError(null)} variant="ghost" size="sm" className="h-6 w-6 p-0 rounded-full">
              <X className="size-3.5" />
            </Button>
          </div>
        )}

        {/* Scan Results Layout */}
        {data && (
          <div className="flex flex-col gap-6">
            
            {/* Media Information Header */}
            {data.type === "video" ? (
              <Card className="flex flex-col sm:flex-row gap-4 p-4 items-start sm:items-center">
                <div className="relative shrink-0 w-full sm:w-44 aspect-video rounded overflow-hidden border border-border bg-muted">
                  <img 
                    src={data.thumbnail} 
                    alt={data.title} 
                    className="w-full h-full object-cover"
                  />
                  <div className="absolute bottom-1 right-1 bg-background/80 px-1.5 py-0.5 rounded text-[10px] font-mono font-medium">
                    {data.duration_string || formatDuration(data.duration)}
                  </div>
                </div>

                <div className="flex-1 flex flex-col justify-center min-w-0">
                  <div className="flex items-center gap-1.5">
                    <Badge variant="secondary" className="text-[9px] uppercase px-1.5 py-0">Video</Badge>
                    <span className="text-[10px] text-muted-foreground">ID: {data.id}</span>
                  </div>
                  <h3 className="text-sm font-semibold text-foreground line-clamp-2 mt-1">
                    {data.title}
                  </h3>
                  <p className="text-xs text-muted-foreground mt-1 flex items-center gap-1">
                    <Tv className="size-3.5" />
                    {data.uploader}
                  </p>
                  
                  <div className="mt-3">
                    <a 
                      href={data.webpage_url} 
                      target="_blank" 
                      rel="noopener noreferrer" 
                      className="text-[10px] text-muted-foreground hover:text-foreground inline-flex items-center gap-1 underline"
                    >
                      View on Web
                      <ExternalLink className="size-3" />
                    </a>
                  </div>
                </div>
              </Card>
            ) : (
              /* Playlist Information Header */
              <Card>
                <CardHeader className="pb-3 flex flex-row items-center justify-between">
                  <div>
                    <div className="flex items-center gap-1.5">
                      <Badge className="bg-violet-500/10 text-violet-600 border-none text-[9px] uppercase px-1.5 py-0">Playlist</Badge>
                      <span className="text-[10px] text-muted-foreground">{data.playlist_count} tracks found</span>
                    </div>
                    <CardTitle className="text-sm mt-1">{data.title}</CardTitle>
                  </div>
                </CardHeader>
                <CardContent className="border-t border-border pt-4 max-h-80 overflow-y-auto flex flex-col gap-2.5">
                  {data.entries.map((entry, idx) => (
                    <div 
                      key={entry.id + "-" + idx} 
                      className="flex items-center justify-between gap-4 p-2 rounded hover:bg-muted border border-transparent hover:border-border text-xs transition-colors"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <img 
                          src={entry.thumbnail} 
                          alt={entry.title} 
                          className="size-10 object-cover rounded shrink-0 border border-border" 
                        />
                        <div className="min-w-0">
                          <h4 className="font-medium text-foreground line-clamp-1">{entry.title}</h4>
                          <p className="text-[10px] text-muted-foreground mt-0.5">{entry.uploader}</p>
                        </div>
                      </div>
                      
                      <div className="flex items-center gap-3 shrink-0">
                        <span className="text-[10px] font-mono text-muted-foreground">
                          {entry.duration_string || formatDuration(entry.duration)}
                        </span>
                        <Button 
                          onClick={() => {
                            setUrlInput(entry.webpage_url);
                            setTimeout(() => {
                              handleFetchInfo();
                            }, 50);
                          }}
                          variant="secondary"
                          size="sm"
                          className="h-7 text-[10px] px-2.5"
                        >
                          Load
                        </Button>
                      </div>
                    </div>
                  ))}
                </CardContent>
              </Card>
            )}

            {/* Formats and Filters Listing */}
            {data.type === "video" && (
              <div className="flex flex-col gap-4">
                
                {/* Filters Row */}
                <div className="flex flex-col sm:flex-row items-center justify-between gap-3 p-3 rounded-lg border border-border bg-card">
                  <div className="flex items-center gap-2.5">
                    <span className="text-xs font-medium text-muted-foreground">Format:</span>
                    <div className="flex border border-border rounded p-0.5 bg-background">
                      <Button
                        onClick={() => {
                          setFilterType("merged");
                          setFilterResolution("all");
                          setForcedContainer("default");
                        }}
                        variant={filterType === "merged" ? "secondary" : "ghost"}
                        size="sm"
                        className="h-7 text-[10px] px-3 py-1"
                      >
                        Video + Audio
                      </Button>
                      <Button
                        onClick={() => {
                          setFilterType("audio");
                          setFilterResolution("all");
                          setForcedContainer("default");
                        }}
                        variant={filterType === "audio" ? "secondary" : "ghost"}
                        size="sm"
                        className="h-7 text-[10px] px-3 py-1"
                      >
                        Audio Only
                      </Button>
                      <Button
                        onClick={() => {
                          setFilterType("video_only");
                          setFilterResolution("all");
                          setForcedContainer("default");
                        }}
                        variant={filterType === "video_only" ? "secondary" : "ghost"}
                        size="sm"
                        className="h-7 text-[10px] px-3 py-1"
                      >
                        Video Only
                      </Button>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-3 self-end sm:self-center">
                    {/* Resolution Selector (Hide for Audio) */}
                    {filterType !== "audio" && resolutionsAvailable.length > 0 && (
                      <div className="flex items-center gap-2">
                        <span className="text-[10px] text-muted-foreground">Resolution:</span>
                        <Select value={filterResolution} onValueChange={setFilterResolution}>
                          <SelectTrigger className="w-[100px] h-8 text-[11px] px-2 rounded">
                            <SelectValue placeholder="All" />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="all">All</SelectItem>
                            {resolutionsAvailable.includes("4k") && <SelectItem value="4k">4K (2160p)</SelectItem>}
                            {resolutionsAvailable.includes("2k") && <SelectItem value="2k">2K (1440p)</SelectItem>}
                            {resolutionsAvailable.includes("1080p") && <SelectItem value="1080p">1080p</SelectItem>}
                            {resolutionsAvailable.includes("720p") && <SelectItem value="720p">720p</SelectItem>}
                            {resolutionsAvailable.includes("480p") && <SelectItem value="480p">480p</SelectItem>}
                            {resolutionsAvailable.includes("360p") && <SelectItem value="360p">360p</SelectItem>}
                          </SelectContent>
                        </Select>
                      </div>
                    )}

                    {/* Forced Container Selector */}
                    <div className="flex items-center gap-2">
                      <span className="text-[10px] text-muted-foreground">Container:</span>
                      <Select value={forcedContainer} onValueChange={setForcedContainer}>
                        <SelectTrigger className="w-[110px] h-8 text-[11px] px-2 rounded">
                          <SelectValue placeholder="Original" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="default">Original</SelectItem>
                          {filterType === "audio" ? (
                            <>
                              <SelectItem value="mp3">MP3 (.mp3)</SelectItem>
                              <SelectItem value="m4a">M4A (.m4a)</SelectItem>
                              <SelectItem value="wav">WAV (.wav)</SelectItem>
                              <SelectItem value="flac">FLAC (.flac)</SelectItem>
                              <SelectItem value="opus">OPUS (.opus)</SelectItem>
                            </>
                          ) : (
                            <>
                              <SelectItem value="mp4">MP4 (.mp4)</SelectItem>
                              <SelectItem value="mkv">MKV (.mkv)</SelectItem>
                              <SelectItem value="webm">WEBM (.webm)</SelectItem>
                            </>
                          )}
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                </div>

                {/* Formats Grid/List */}
                <div className="flex flex-col gap-2">
                  {filteredFormats.length === 0 ? (
                    <div className="py-8 border border-dashed border-border rounded-lg text-center text-xs text-muted-foreground">
                      No matching formats found for selected filters.
                    </div>
                  ) : (
                    filteredFormats.map((format) => {
                      const sizeLabel = formatBytes(format.filesize);
                      const isAdaptiveVideo = format.type === "video_only";

                      return (
                        <div 
                          key={format.formatId} 
                          className="bg-card border border-border rounded-lg p-3.5 flex items-center justify-between gap-4 hover:bg-accent/10 transition-colors"
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <div className="p-2 rounded bg-muted shrink-0 text-muted-foreground">
                              {format.type === "audio" ? (
                                <Music className="size-4" />
                              ) : (
                                <Film className="size-4" />
                              )}
                            </div>
                            
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5 flex-wrap">
                                <span className="font-semibold text-xs text-foreground">
                                  {format.type === "audio" 
                                    ? `Audio Stream (${format.ext.toUpperCase()})`
                                    : `${format.resolution} (${format.ext.toUpperCase()})`
                                  }
                                </span>
                                
                                {format.fps && (
                                  <Badge variant="outline" className="text-[9px] px-1 py-0 font-mono font-normal">
                                    {format.fps} fps
                                  </Badge>
                                )}

                                {filterType === "merged" && isAdaptiveVideo && (
                                  <Badge variant="secondary" className="text-[8px] bg-primary/10 text-primary border-none px-1.5 py-0 leading-normal">
                                    Merged Audio
                                  </Badge>
                                )}
                              </div>

                              <p className="text-[10px] text-muted-foreground mt-0.5 line-clamp-1">
                                {format.formatNote && <span>Code: {format.formatNote}</span>}
                                {format.formatNote && <span className="mx-1">•</span>}
                                <span>Codec: {format.vcodec !== "none" ? format.vcodec : format.acodec}</span>
                              </p>
                            </div>
                          </div>

                          <div className="flex items-center gap-4 shrink-0">
                            <div className="text-right">
                              <span className="text-xs font-semibold text-foreground font-mono">{sizeLabel}</span>
                              <p className="text-[9px] text-muted-foreground mt-0.5">Est. size</p>
                            </div>

                            <Button 
                              onClick={() => triggerDownload(
                                data.webpage_url, 
                                format.formatId, 
                                format.formatNote || format.resolution, 
                                format.ext, 
                                data.title, 
                                data.uploader,
                                data.thumbnail,
                                isAdaptiveVideo
                              )}
                              size="sm"
                              className="h-8 text-xs font-semibold"
                            >
                              Download
                            </Button>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            )}
          </div>
        )}

        {/* History Tracker */}
        {history.length > 0 && (
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-xs flex items-center gap-1.5 text-muted-foreground">
                <History className="size-4" />
                History (This Session)
              </CardTitle>
            </CardHeader>
            <CardContent className="flex flex-col gap-2 pt-0">
              {history.map((item) => (
                <div 
                  key={item.id} 
                  className="bg-muted/40 border border-border rounded p-2.5 flex items-center justify-between gap-4 text-xs"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <img 
                      src={item.thumbnail} 
                      alt={item.title} 
                      className="size-9 object-cover rounded shrink-0 border border-border" 
                    />
                    <div className="min-w-0">
                      <h4 className="font-medium text-foreground line-clamp-1">
                        {item.title}
                      </h4>
                      <p className="text-[9px] text-muted-foreground mt-0.5">
                        {item.uploader} • {item.formatNote} ({item.ext})
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2.5 shrink-0">
                    <span className="text-[9px] text-muted-foreground font-mono">{item.timestamp}</span>
                    {item.status === "completed" ? (
                      <Badge className="bg-emerald-500/10 text-emerald-600 hover:bg-emerald-500/10 border-none text-[9px] py-0 px-2.5">
                        Saved
                      </Badge>
                    ) : (
                      <Badge variant="destructive" className="text-[9px] py-0 px-2.5">
                        Failed
                      </Badge>
                    )}
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>
        )}
      </main>

      {/* Footer */}
      <footer className="border-t border-border mt-auto py-6 bg-card text-center text-xs text-muted-foreground px-6">
        <p>
          Powered by <strong className="text-foreground">yt-dlp</strong> & <strong className="text-foreground">ffmpeg</strong> • Sandboxed Local Service.
        </p>
      </footer>
    </div>
  );
}
