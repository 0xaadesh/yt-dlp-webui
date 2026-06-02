import { NextRequest, NextResponse } from "next/server";
import fs from "fs";
import path from "path";

const cookiesTempPath = path.join(process.cwd(), "cookies_temp.txt");

export async function POST(req: NextRequest) {
  try {
    const { cookiesText } = await req.json();

    if (cookiesText && cookiesText.trim()) {
      // Write Netscape cookies contents directly to local sandbox file
      fs.writeFileSync(cookiesTempPath, cookiesText.trim(), "utf8");
    } else {
      // Clear/delete cookies file if user empties the textarea
      if (fs.existsSync(cookiesTempPath)) {
        fs.unlinkSync(cookiesTempPath);
      }
    }

    return NextResponse.json({ success: true });
  } catch (error: any) {
    console.error("Failed to save cookies on server:", error);
    return NextResponse.json(
      { error: error?.message || "Failed to save cookies on server" },
      { status: 500 }
    );
  }
}

export async function GET() {
  try {
    let cookiesText = "";
    if (fs.existsSync(cookiesTempPath)) {
      cookiesText = fs.readFileSync(cookiesTempPath, "utf8");
    }
    return NextResponse.json({ cookiesText });
  } catch (error) {
    console.error("Failed to read cookies on server:", error);
    return NextResponse.json({ cookiesText: "" });
  }
}
