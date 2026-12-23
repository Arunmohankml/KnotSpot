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
      <div className="h-[calc(100dvh-76px)] overflow-hidden flex items-center justify-center px-2 lg:h-auto lg:min-h-[82vh] lg:overflow-visible">
        <div className="ks-card w-full max-w-[420px] p-4 sm:p-7">
          <div className="flex flex-col items-center text-center mb-3.5 sm:mb-5">
            <div className="w-11 h-11 sm:w-14 sm:h-14 rounded-[14px] sm:rounded-[16px] bg-[#c5eb52] text-[#131512] flex items-center justify-center mb-2">
              <FilledIcon name="edit_note" size={26} />
            </div>
            <h1 className="text-[21px] sm:text-[24px] font-extrabold text-[#131512] tracking-tight">
              Quick Setup
            </h1>
            <p className="text-[12.5px] sm:text-[13px] font-semibold text-[#555d4e] mt-0.5">
              Set up your campus profile to get started
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-3 sm:space-y-4">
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
              <div className="grid grid-cols-3 gap-2">
                {GENDER_CHOICES.map((g) => {
                  const active = gender === g.value;
                  const iconName =
                    g.value === "male"
                      ? "male"
                      : g.value === "female"
                      ? "female"
                      : "transgender";
                  return (
                    <button
                      key={g.value}
                      type="button"
                      onClick={() => setGender(g.value)}
                      className={`flex flex-col items-center justify-center gap-1 rounded-[14px] border py-2.5 px-2 text-[12.5px] font-extrabold transition-all cursor-pointer ${
                        active
                          ? "border-[#131512] bg-[#c5eb52] text-[#131512]"
                          : "border-[rgba(19,21,18,0.12)] bg-[#f7f9f2] text-[#555d4e] hover:border-[#131512]/40"
                      }`}
                    >
                      <FilledIcon name={iconName} size={20} />
                      <span>{g.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-[12px] font-bold text-[#555d4e]">
                  Age *
                </label>
                <span className="rounded-full bg-[#e8f0d6] px-2.5 py-0.5 text-[12px] font-extrabold text-[#131512]">
                  {age} yrs
                </span>
              </div>
              <div className="rounded-[14px] border border-[rgba(19,21,18,0.12)] bg-[#f7f9f2] px-3.5 py-2.5">
                <input
                  type="range"
                  min={18}
                  max={50}
                  value={age}
                  onChange={(e) => setAge(Number(e.target.value))}
                  className="w-full accent-[#131512] cursor-pointer"
                />
                <div className="flex justify-between text-[10px] font-bold text-[#555d4e] mt-0.5">
                  <span>18</span>
                  <span>50</span>
                </div>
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
