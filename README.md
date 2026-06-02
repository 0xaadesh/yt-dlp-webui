# 📥 yt-dlp WebUI

A premium, state-of-the-art local web interface for downloading media files with `yt-dlp`. Built using **Next.js (App Router)**, **Tailwind CSS**, and **Shadcn UI**.

Designed to run locally on your system, it writes downloaded streams directly to your disk, bypasses web-browser size limits, handles complex metadata tagging automatically, and solves advanced signature decryption challenges in the background.

---

## 📺 Demonstration Video

Watch the demonstration video below to see **yt-dlp WebUI** in action:

<video src="https://github.com/user-attachments/assets/4b48c085-0485-4b78-854d-352a3c87be99" controls width="100%"></video>

_Direct link: [Watch Demo Video directly in your browser](https://github.com/user-attachments/assets/4b48c085-0485-4b78-854d-352a3c87be99)_

---

## 📐 Architecture & Workflow

Here is how the browser, the Next.js backend, cookies database, and subprocess engines (`yt-dlp`, `ffmpeg`, `ffprobe`) orchestrate the secure download process:

![yt-dlp WebUI Sequence Workflow](./yt-dlp-webui-sequence.png)

---

## ✨ Features

- **🚀 Direct-to-Disk Downloads**: Downloads files directly to a `./downloads` folder on your local machine. Bypasses standard browser size limits and avoids connection timeouts.
- **⚡ Real-Time Progress Streaming (SSE)**: Streams precise speed, ETA, downloaded size, and overall progress percentage using Server-Sent Events (SSE).
- **🎵 YouTube Music Cover Art & Metadata Tagging**: Downloads high-fidelity audio streams and embeds cover art, title, album, artist, and ID3 tags using `ffmpeg` and `ffprobe` automatically.
- **🔓 Secure Cookie Auth & Live Status**:
  - Netscape cookie logs can be easily copy-pasted or select-uploaded via a `.txt` cookies file.
  - Active status is indicated by a reactive, beautiful live badge next to the app name (**Cookies Set / Cookies Not Set**).
- **🧠 Automated JavaScript Challenge Solvers**: Automatically detects your system's Node.js binary path and passes it to `yt-dlp`'s JS challenge solver (`--js-runtimes` and `--remote-components ejs:github`), preventing signature decryption failures.
- **🛠️ Format Control & Container Forcing**: Choose between Merged Video + Audio, Audio Only, or Video Only, and force output to major containers (MP4, MKV, MP3, M4A, etc.) losslessly.
- **📂 Native OS Integration**: Features an "Open Downloads Folder" button that instantly triggers your operating system's file browser (Explorer/Finder) directly to the target folder.
- **🎨 Harmonious Dark & Light Mode**: Styled using standard Shadcn CSS variables and `@radix-ui` design tokens, switching dynamically between light and dark themes.

---

## 🛠️ Tech Stack

- **Framework**: Next.js 16 (App Router / Turbopack)
- **Runtime**: Bun / Node.js
- **Styling**: Tailwind CSS + Shadcn UI
- **Wrapper**: `@abdullah2993/ytdlp-nodejs`
- **Dependencies**: `yt-dlp`, `ffmpeg`, and `ffprobe` (must be installed on the local system)

---

## 🚀 Getting Started

### Prerequisites

Ensure you have the following installed on your system:
1. **Bun** or **Node.js**
2. **yt-dlp**
3. **ffmpeg** and **ffprobe** (added to your system `PATH`)

### Installation & Run

1. Open your terminal in the project directory.

2. Install dependencies:
   ```bash
   bun install
   ```

3. Run the Next.js development server:
   ```bash
   bun run dev
   ```

4. Open your browser and navigate to [http://localhost:3000](http://localhost:3000).

---

## 📖 How to Use

1. **Configure Cookies (Optional for Premium/Age-Gated Content)**:
   - Click the **Settings Gear** icon in the top right.
   - Paste your Netscape cookie logs directly or click **Choose File** to select your `cookies.txt` file.
   - Click **Save Configuration**. The header status badge will instantly turn green (`Cookies Set`).
2. **Scan URL**:
   - Paste any YouTube video, playlist, or YouTube Music URL in the search input field.
   - Click **Analyze**.
3. **Choose Quality & Download**:
   - Filter stream lists by Type (Merged, Audio, Video Only) and Resolution.
   - Click the **Download** button on your preferred quality row.
   - The UI will smoothly scroll to focus on the real-time downloading progress.
4. **Locate Downloaded Files**:
   - Click **Open Downloads Folder** in the header to instantly open your local Explorer/Finder directly to your saved files!
