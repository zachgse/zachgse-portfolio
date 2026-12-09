import { ImageResponse } from "next/og";
import { siteName, siteRole } from "@/utils/site";

export const alt = `${siteName} | ${siteRole} portfolio`;
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

// Uses the default font so the build needs no network access or font files.
const Image = () =>
    new ImageResponse(
        (
            <div
                style={{
                    width: "100%",
                    height: "100%",
                    display: "flex",
                    flexDirection: "column",
                    justifyContent: "center",
                    padding: 96,
                    background: "linear-gradient(135deg, #0f172a 0%, #1e3a8a 100%)",
                    color: "white",
                }}
            >
                <div style={{ fontSize: 36, color: "#7dd3fc", letterSpacing: 4, textTransform: "uppercase", display: "flex" }}>
                    Portfolio
                </div>
                <div style={{ fontSize: 120, fontWeight: 700, marginTop: 16, display: "flex" }}>{siteName}</div>
                <div style={{ fontSize: 56, marginTop: 8, color: "#e2e8f0", display: "flex" }}>{siteRole}</div>
                <div style={{ width: 160, height: 8, background: "#38bdf8", marginTop: 48, borderRadius: 4, display: "flex" }} />
            </div>
        ),
        { ...size }
    );

export default Image;
