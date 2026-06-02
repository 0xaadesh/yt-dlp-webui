import { NextRequest, NextResponse } from "next/server";
import { exec } from "child_process";
import fs from "fs";
import path from "path";
import os from "os";

export async function POST(req: NextRequest) {
  try {
    const downloadsDir = path.join(process.cwd(), "downloads");
    
    // Ensure download folder exists
    if (!fs.existsSync(downloadsDir)) {
      fs.mkdirSync(downloadsDir, { recursive: true });
    }

    const platform = os.platform();
    
    // Execute command to open folder based on OS
    if (platform === "win32") {
      exec(`explorer.exe "${downloadsDir}"`);
    } else if (platform === "darwin") {
      exec(`open "${downloadsDir}"`);
    } else {
      exec(`xdg-open "${downloadsDir}"`);
    }

    return NextResponse.json({ success: true, path: downloadsDir });
  } catch (error: any) {
    console.error("Failed to open downloads folder:", error);
    return NextResponse.json(
      { error: error?.message || "Failed to open downloads folder" },
      { status: 500 }
    );
  }
}
