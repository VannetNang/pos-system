"use client";

import { useEffect, useState } from "react";
import { useQRCode } from "next-qrcode";

type GenerateQrCodeProps = {
  qr: string;
  md5: string;
  token: string;
};

export default function GenerateQrCode({
  qr,
  md5,
  token,
}: GenerateQrCodeProps) {
  const { Canvas } = useQRCode();
  const [status, setStatus] = useState("pending");
  const [showQr, setShowQr] = useState(true);
  const [countdown, setCountdown] = useState(180);

  useEffect(() => {
    // Countdown timer
    const timer = setInterval(() => {
      setCountdown((prev) => {
        if (prev <= 1) {
          clearInterval(timer);
          setShowQr(false);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    let attempts = 0;

    const interval = setInterval(async () => {
      attempts++;

      const res = await fetch(
        `${process.env.NEXT_PUBLIC_API_URL}/orders/checkout/qr/verify`,
        {
          method: "POST",
          body: JSON.stringify({ md5 }),
          headers: {
            "Content-Type": "application/json",
            Accept: "application/json",
            Authorization: `Bearer ${token}`,
          },
        },
      );

      if (!res.ok) {
        const errorData = await res.json();
        console.error("Server Error:", errorData);
        return;
      }

      const data = await res.json();

      console.log("Status Check:", data);

      if (data.status === "success") {
        setStatus("paid");
        clearInterval(interval);
      }

      if (attempts > 60) {
        // 60 × 3s = 180s
        setShowQr(false);
        clearInterval(interval);
      }
    }, 3000);

    return () => clearInterval(interval);
  }, [md5, token]);

  if (!showQr) {
    return <p>QR expired</p>;
  }

  if (status === "paid") {
    return <p>Payment Successful 🎉</p>;
  }

  if (status === "cancelled") {
    return <p>Payment Cancelled</p>;
  }

  return (
    <div className="flex-center">
      <Canvas
        text={qr}
        options={{
          width: 250,
          margin: 2,
          color: { dark: "#000000", light: "#FFFFFF" },
        }}
      />

      <p>{countdown}</p>
    </div>
  );
}
