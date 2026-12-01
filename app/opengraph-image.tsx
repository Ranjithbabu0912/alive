import { ImageResponse } from "next/og";

export const alt = "Alive — Bring Printed Photos & Artwork to Life in WebAR";

export const size = {
  width: 1200,
  height: 630,
};

export const contentType = "image/png";

export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "72px 84px",
          background:
            "radial-gradient(circle at 85% 20%, rgba(6, 182, 212, 0.24), transparent 55%), linear-gradient(135deg, #0B0F19 0%, #111827 100%)",
          color: "#F8FAFC",
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 24,
          }}
        >
          <div
            style={{
              width: 84,
              height: 84,
              borderRadius: 22,
              background: "#0B0F19",
              border: "2px solid #1E293B",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <svg width="60" height="60" viewBox="0 0 64 64" fill="none">
              <path
                d="M15 24V18C15 16.3431 16.3431 15 18 15H24"
                stroke="#06B6D4"
                strokeWidth="4"
                strokeLinecap="round"
              />
              <path
                d="M40 15H46C47.6569 15 49 16.3431 49 18V24"
                stroke="#06B6D4"
                strokeWidth="4"
                strokeLinecap="round"
              />
              <path
                d="M49 40V46C49 47.6569 47.6569 49 46 49H40"
                stroke="#06B6D4"
                strokeWidth="4"
                strokeLinecap="round"
              />
              <path
                d="M24 49H18C16.3431 49 15 47.6569 15 46V40"
                stroke="#06B6D4"
                strokeWidth="4"
                strokeLinecap="round"
              />
              <path
                d="M27.25 23.6C27.25 22.36 28.61 21.6 29.66 22.25L41.15 29.35C42.15 29.97 42.15 31.43 41.15 32.05L29.66 39.15C28.61 39.8 27.25 39.04 27.25 37.8V23.6Z"
                fill="#F8FAFC"
              />
              <circle cx="44" cy="20" r="3.5" fill="#F59E0B" />
            </svg>
          </div>
          <span
            style={{
              fontSize: 24,
              fontWeight: 600,
              color: "#06B6D4",
              letterSpacing: "0.06em",
              textTransform: "uppercase",
            }}
          >
            WebAR Studio
          </span>
        </div>

        <div
          style={{
            display: "flex",
            flexDirection: "column",
            gap: 20,
            maxWidth: 940,
          }}
        >
          <div
            style={{
              fontSize: 88,
              fontWeight: 700,
              lineHeight: 1.05,
              letterSpacing: "-0.03em",
            }}
          >
            Alive
          </div>
          <div
            style={{
              fontSize: 34,
              color: "#CBD5E1",
              lineHeight: 1.35,
            }}
          >
            Bring Printed Photos &amp; Artwork to Life in WebAR — No App
            Required
          </div>
        </div>

        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 12,
            fontSize: 22,
            color: "#06B6D4",
            fontWeight: 600,
          }}
        >
          <span>alive-ar.vercel.app</span>
        </div>
      </div>
    ),
    { ...size },
  );
}
