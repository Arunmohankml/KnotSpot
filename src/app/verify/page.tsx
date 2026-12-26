"use client";

import React, { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useApp } from "@/components/providers/AppProvider";
import { AppShell } from "@/components/layout/AppShell";
import { FilledIcon } from "@/components/ui/FilledIcon";

type VerifyStep = "initial" | "camera" | "loading" | "error" | "success";

function computeLaplacianVariance(canvas: HTMLCanvasElement): number {
  const ctx = canvas.getContext("2d");
  if (!ctx) return 100;
  const { width, height } = canvas;
  const imgData = ctx.getImageData(0, 0, width, height).data;
  const gray = new Float32Array(width * height);
  for (let i = 0; i < width * height; i++) {
    const r = imgData[i * 4];
    const g = imgData[i * 4 + 1];
    const b = imgData[i * 4 + 2];
    gray[i] = 0.299 * r + 0.587 * g + 0.114 * b;
  }
  let sum = 0;
  let sumSq = 0;
  let count = 0;
  for (let y = 1; y < height - 1; y++) {
    for (let x = 1; x < width - 1; x++) {
      const idx = y * width + x;
      const lap =
        gray[idx - width] +
        gray[idx + width] +
        gray[idx - 1] +
        gray[idx + 1] -
        4 * gray[idx];
      sum += lap;
      sumSq += lap * lap;
      count++;
    }
  }
  if (count === 0) return 100;
  const mean = sum / count;
  return sumSq / count - mean * mean;
}

export default function VerifyPage() {
  const router = useRouter();
  const { user, authenticated, loading, refreshMe, showConfirm, showAlert } = useApp();

  const [step, setStep] = useState<VerifyStep>("initial");
  const [hint, setHint] = useState("Position your face inside the oval");
  const [errorMsg, setErrorMsg] = useState("");
  const [capturedUrl, setCapturedUrl] = useState("");
  const [verifiedUrl, setVerifiedUrl] = useState("");
  const [saving, setSaving] = useState(false);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const loopRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const humanRef = useRef<{
    load: () => Promise<void>;
    warmup: () => Promise<void>;
    detect: (input: HTMLVideoElement | HTMLCanvasElement) => Promise<{
      face: Array<{ gender?: string }>;
    }>;
  } | null>(null);

  useEffect(() => {
    if (!loading && !authenticated) {
      router.replace("/login");
    }
  }, [loading, authenticated, router]);

  const stopCamera = () => {
    if (loopRef.current) {
      clearInterval(loopRef.current);
      loopRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
  };

  useEffect(() => {
    return () => stopCamera();
  }, []);

  const loadHumanLibrary = async () => {
    if (humanRef.current) return humanRef.current;
    await new Promise<void>((resolve, reject) => {
      if ((window as unknown as { Human?: unknown }).Human) {
        resolve();
        return;
      }
      const script = document.createElement("script");
      script.src = "https://cdn.jsdelivr.net/npm/@vladmandic/human/dist/human.js";
      script.onload = () => resolve();
      script.onerror = () => reject(new Error("Failed to load AI face verification."));
      document.head.appendChild(script);
    });
    const HumanPkg = (window as unknown as {
      Human: { Human: new (cfg: Record<string, unknown>) => NonNullable<typeof humanRef.current> };
    }).Human;
    const h = new HumanPkg.Human({
      modelBasePath: "https://cdn.jsdelivr.net/npm/@vladmandic/human/models/",
      face: {
        enabled: true,
        detector: { rotation: false },
        description: { enabled: true },
        mesh: { enabled: false },
        iris: { enabled: false },
        emotion: { enabled: false },
      },
      body: { enabled: false },
      hand: { enabled: false },
      object: { enabled: false },
    });
    await h.load();
    await h.warmup();
    humanRef.current = h;
    return h;
  };

  const startVerification = async () => {
    setStep("camera");
    setHint("Loading AI face scanner...");
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "user", width: { ideal: 480 }, height: { ideal: 640 } },
        audio: false,
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
      const h = await loadHumanLibrary();
      setHint("Center your face in the frame...");

      let stableTicks = 0;
      loopRef.current = setInterval(async () => {
        const video = videoRef.current;
        if (!video || video.readyState < 2 || !h) return;
        const res = await h.detect(video);
        if (res.face.length === 1) {
          stableTicks++;
          setHint("Hold still... capturing!");
          if (stableTicks >= 2) {
            await captureAndVerify(video, h);
          }
        } else if (res.face.length > 1) {
          stableTicks = 0;
          setHint("Multiple faces detected — make sure only you are in frame.");
        } else {
          stableTicks = 0;
          setHint("Look directly at the camera...");
        }
      }, 500);
    } catch (err: unknown) {
      stopCamera();
      setErrorMsg(
        err instanceof Error ? err.message : "Camera permission is required for verification."
      );
      setStep("error");
    }
  };

  const captureAndVerify = async (
    video: HTMLVideoElement,
    h: NonNullable<typeof humanRef.current>
  ) => {
    stopCamera();
    setStep("loading");

    const canvas = document.createElement("canvas");
    const targetW = 400;
    const ratio = video.videoHeight / Math.max(1, video.videoWidth);
    canvas.width = targetW;
    canvas.height = Math.round(targetW * ratio);
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);

    const blurScore = computeLaplacianVariance(canvas);
    if (blurScore < 25) {
      setErrorMsg("Photo was too blurry. Please try again in better lighting.");
      setStep("error");
      return;
    }

    const res = await h.detect(canvas);
    if (res.face.length !== 1) {
      setErrorMsg("Could not detect a clear single face. Please retake.");
      setStep("error");
      return;
    }

    const detectedGender = (res.face[0]?.gender || "unknown").toLowerCase();
    const myGender = (user?.profile?.gender || "").toLowerCase();
    if (
      myGender &&
      myGender !== "other" &&
      detectedGender !== "unknown" &&
      detectedGender !== myGender
    ) {
      setErrorMsg(
        `Face verification mismatch (${detectedGender} vs ${myGender}). Please ensure good lighting or contact support.`
      );
      setStep("error");
      return;
    }

    const base64 = canvas.toDataURL("image/jpeg", 0.85);
    setCapturedUrl(base64);

    try {
      const upRes = await fetch("/api/upload/base64", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ image: base64, path: "verification" }),
      });
      const upData = await upRes.json();
      if (!upData.success) {
        setErrorMsg(upData.error || "Upload failed.");
        setStep("error");
        return;
      }
      setVerifiedUrl(upData.url);
      setStep("success");
    } catch {
      setErrorMsg("Network error uploading verification photo.");
      setStep("error");
    }
  };

  const handleComplete = async () => {
    if (!verifiedUrl) return;
    setSaving(true);
    try {
      const res = await fetch("/api/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          verification_image_url: verifiedUrl,
          verification_status: "verified",
        }),
      });
      const data = await res.json();
      if (data.success) {
        await refreshMe();
        router.push("/");
      } else {
        showAlert(data.error || "Failed to complete verification.");
      }
    } finally {
      setSaving(false);
    }
  };

  const handleSkip = async () => {
    await fetch("/api/verify/skip", { method: "POST" });
    await refreshMe();
    router.push("/");
  };

  return (
    <AppShell forceHideNav>
      <div className="min-h-[84vh] flex items-center justify-center px-1">
        <div className="ks-card w-full max-w-[440px] md:max-w-[500px] p-6 sm:p-7 text-center">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#e8f0d6] text-[#131512] text-[12px] font-extrabold mb-3">
            <FilledIcon name="verified_user" size={18} className="text-[#131512]" />
            Verify Identity
          </div>

          <h1 className="text-[24px] font-extrabold text-[#131512] tracking-tight">
            {step === "success"
              ? "Identity Scanned!"
              : step === "error"
              ? "Verification Failed"
              : step === "loading"
              ? "Verifying Photo..."
              : "Take a Quick Selfie"}
          </h1>

          <div className="my-5">
            {step === "initial" && (
              <div className="p-6 rounded-[20px] bg-[#f7f9f2] border border-[rgba(19,21,18,0.1)] space-y-4">
                <div className="w-20 h-20 rounded-full bg-[#e8f0d6] text-[#131512] flex items-center justify-center mx-auto">
                  <FilledIcon name="face" size={44} />
                </div>
                <p className="text-[13.5px] text-[#555d4e] leading-relaxed">
                  We use private, on-device AI face checks to keep KnotSpot real
                  and safe for campus students.
                </p>
                <button
                  type="button"
                  onClick={startVerification}
                  className="ks-btn-primary w-full py-3.5 text-[15px]"
                >
                  Start Verification
                </button>
              </div>
            )}

            {step === "camera" && (
              <div className="space-y-3">
                <div className="relative w-full max-w-[300px] mx-auto aspect-[3/4] rounded-[24px] overflow-hidden bg-black">
                  <video
                    ref={videoRef}
                    muted
                    playsInline
                    className="w-full h-full object-cover scale-x-[-1]"
                  />
                  <div className="absolute inset-6 rounded-full border-2 border-dashed border-[#c5eb52]/85 pointer-events-none" />
                </div>
                <p className="text-[13px] font-bold text-[#131512]">{hint}</p>
              </div>
            )}

            {step === "loading" && (
              <div className="py-12 space-y-3">
                <div className="w-12 h-12 rounded-full border-4 border-[#e8f0d6] border-t-[#131512] animate-spin mx-auto" />
                <p className="text-[14px] font-bold text-[#555d4e]">
                  Checking clarity &amp; face match...
                </p>
              </div>
            )}

            {step === "error" && (
              <div className="p-6 rounded-[20px] bg-[#fef2f2] border border-[#fecaca] space-y-4">
                <FilledIcon name="error" size={44} className="text-[#dc2626] mx-auto" />
                <p className="text-[13.5px] font-semibold text-[#991b1b]">
                  {errorMsg}
                </p>
                <button
                  type="button"
                  onClick={startVerification}
                  className="ks-btn-primary w-full py-3 text-[14px]"
                >
                  Retake
                </button>
              </div>
            )}

            {step === "success" && (
              <div className="flex flex-col items-center py-2 space-y-4 animate-pop-in">
                <div
                  onClick={async () => {
                    const ok = await showConfirm(
                      "Do you want to retake your verification scan?",
                      "Retake Scan?"
                    );
                    if (ok) startVerification();
                  }}
                  className="relative w-36 h-36 rounded-full overflow-hidden cursor-pointer ring-4 ring-[#c5eb52] shadow-md"
                >
                  <img
                    src={capturedUrl}
                    alt="Verified selfie"
                    className="w-full h-full object-cover"
                  />
                  <span className="absolute bottom-1.5 right-1.5 w-8 h-8 rounded-full bg-[#c5eb52] text-[#131512] border-2 border-white flex items-center justify-center shadow">
                    <FilledIcon name="check" size={18} />
                  </span>
                </div>
                <button
                  type="button"
                  onClick={startVerification}
                  className="inline-flex items-center gap-1.5 rounded-full bg-[#eff4e4] px-4 py-1.5 text-[12px] font-extrabold text-[#131512] hover:bg-[#e8f0d6] cursor-pointer"
                >
                  <FilledIcon name="refresh" size={15} />
                  Retake Scan
                </button>
              </div>
            )}
          </div>

          <div className="space-y-2.5 pt-2">
            <button
              type="button"
              disabled={step !== "success" || saving}
              onClick={handleComplete}
              className="ks-btn-primary w-full py-3.5 text-[15px]"
            >
              {saving ? "Completing..." : "Complete Verification"}
            </button>
            <button
              type="button"
              onClick={handleSkip}
              className="w-full py-2.5 text-[13.5px] font-bold text-[#555d4e] hover:text-[#131512] cursor-pointer"
            >
              Skip for now
            </button>
          </div>
        </div>
      </div>
    </AppShell>
  );
}
