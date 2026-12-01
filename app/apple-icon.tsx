import { ImageResponse } from "next/og";

export const size = {
  width: 180,
  height: 180,
};

export const contentType = "image/png";

export default function AppleIcon() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: "#0B0F19",
          borderRadius: 40,
        }}
      >
        <svg width="132" height="132" viewBox="0 0 64 64" fill="none">
          <path
            d="M12 22V15C12 13.3431 13.3431 12 15 12H22"
            stroke="#06B6D4"
            strokeWidth="4.2"
            strokeLinecap="round"
          />
          <path
            d="M42 12H49C50.6569 12 52 13.3431 52 15V22"
            stroke="#06B6D4"
            strokeWidth="4.2"
            strokeLinecap="round"
          />
          <path
            d="M52 42V49C52 50.6569 50.6569 52 49 52H42"
            stroke="#06B6D4"
            strokeWidth="4.2"
            strokeLinecap="round"
          />
          <path
            d="M22 52H15C13.3431 52 12 50.6569 12 49V42"
            stroke="#06B6D4"
            strokeWidth="4.2"
            strokeLinecap="round"
          />
          <path
            d="M26.5 22.8C26.5 21.45 27.98 20.62 29.13 21.33L42.25 29.43C43.34 30.1 43.34 31.7 42.25 32.37L29.13 40.47C27.98 41.18 26.5 40.35 26.5 39V22.8Z"
            fill="#F8FAFC"
          />
          <circle cx="46" cy="18" r="3.6" fill="#F59E0B" />
        </svg>
      </div>
    ),
    { ...size },
  );
}
