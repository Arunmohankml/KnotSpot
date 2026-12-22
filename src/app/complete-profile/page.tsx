"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useApp } from "@/components/providers/AppProvider";
import { AppShell } from "@/components/layout/AppShell";
import { FilledIcon } from "@/components/ui/FilledIcon";
import { CustomSelect } from "@/components/ui/CustomSelect";
import { CAMPUS_CHOICES, GENDER_CHOICES, LOCATION_CHOICES } from "@/lib/campus-config";

export default function CompleteProfilePage() {
  const router = useRouter();
  const { user, authenticated, loading, refreshMe, showAlert } = useApp();

  const [name, setName] = useState("");
  const [gender, setGender] = useState("");
  const [age, setAge] = useState(19);
  const [campus, setCampus] = useState("");
  const [nativePlace, setNativePlace] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!loading && !authenticated) {
      router.replace("/login");
    }
    if (user?.profile) {
      if (user.profile.name) setName(user.profile.name);
      if (user.profile.gender) setGender(user.profile.gender);
      if (user.profile.age) setAge(user.profile.age);
      if (user.profile.campus) setCampus(user.profile.campus);
      if (user.profile.native_place) setNativePlace(user.profile.native_place);
    }
  }, [loading, authenticated, user, router]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !gender || !campus || !nativePlace) {
      showAlert("Please complete all fields to continue.");
      return;
    }
    setSubmitting(true);
    try {
      const res = await fetch("/api/complete-profile", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          gender,
          age,
          campus,
          native_place: nativePlace,
        }),
      });
      const data = await res.json();
      if (data.success) {
        await refreshMe();
        router.push(data.is_verified ? "/" : "/verify");
      } else {
        showAlert(data.error || "Could not save profile.");
      }
    } catch {
      showAlert("Network error saving profile.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AppShell forceHideNav>
      <div className="min-h-[82vh] flex items-center justify-center px-1">
        <div className="ks-card w-full max-w-[420px] p-6 sm:p-7">
          <div className="flex flex-col items-center text-center mb-6">
            <div className="w-14 h-14 rounded-[16px] bg-[#c5eb52] text-[#131512] flex items-center justify-center mb-3">
              <FilledIcon name="edit_note" size={30} />
            </div>
            <h1 className="text-[24px] font-extrabold text-[#131512] tracking-tight">
              Quick Setup
            </h1>
            <p className="text-[13px] font-semibold text-[#555d4e] mt-1">
              Set up your campus profile to get started
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-[12px] font-bold text-[#555d4e] mb-1.5">
                Full Name *
              </label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Your display name"
                className="w-full px-4 py-3 rounded-[14px] border border-[rgba(19,21,18,0.14)] bg-white text-[#131512] placeholder-[#7a8272] text-[15px] font-semibold focus:border-[#131512] focus:outline-none"
                required
              />
            </div>

            <div>
              <label className="block text-[12px] font-bold text-[#555d4e] mb-1.5">
                Gender *
              </label>
              <CustomSelect
                value={gender}
                onChange={setGender}
                placeholder="Select gender"
                options={GENDER_CHOICES.map((g) => ({
                  value: g.value,
                  label: g.label,
                }))}
              />
            </div>

            <div>
              <label className="block text-[12px] font-bold text-[#555d4e] mb-1.5">
                Age *
              </label>
              <div className="flex items-center justify-between bg-[#f7f9f2] border border-[rgba(19,21,18,0.12)] rounded-[14px] px-3 py-2">
                <button
                  type="button"
                  onClick={() => setAge((a) => Math.max(18, a - 1))}
                  className="w-10 h-10 rounded-full bg-white border border-[rgba(19,21,18,0.1)] text-[#131512] flex items-center justify-center cursor-pointer active:scale-95 transition-transform"
                >
                  <FilledIcon name="remove" size={20} />
                </button>
                <span className="text-[18px] font-extrabold text-[#131512]">
                  {age}
                </span>
                <button
                  type="button"
                  onClick={() => setAge((a) => Math.min(50, a + 1))}
                  className="w-10 h-10 rounded-full bg-white border border-[rgba(19,21,18,0.1)] text-[#131512] flex items-center justify-center cursor-pointer active:scale-95 transition-transform"
                >
                  <FilledIcon name="add" size={20} />
                </button>
              </div>
            </div>

            <div>
              <label className="block text-[12px] font-bold text-[#555d4e] mb-1.5">
                Campus *
              </label>
              <CustomSelect
                value={campus}
                onChange={setCampus}
                placeholder="Select your campus"
                options={CAMPUS_CHOICES.map((c) => ({ value: c, label: c }))}
              />
            </div>

            <div>
              <label className="block text-[12px] font-bold text-[#555d4e] mb-1.5">
                Native Place *
              </label>
              <CustomSelect
                upward
                value={nativePlace}
                onChange={setNativePlace}
                placeholder="Select native city"
                options={LOCATION_CHOICES.map((l) => ({ value: l, label: l }))}
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="ks-btn-primary w-full py-3.5 text-[15px] flex items-center justify-center gap-2 mt-2"
            >
              <span>{submitting ? "Saving..." : "Continue"}</span>
              <FilledIcon name="arrow_forward" size={18} />
            </button>
          </form>
        </div>
      </div>
    </AppShell>
  );
}
