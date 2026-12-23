"use client";

import React, { useEffect, useState } from "react";
import { FilledIcon } from "@/components/ui/FilledIcon";
import { CustomSelect } from "@/components/ui/CustomSelect";
import { CONTENT_TYPES } from "@/lib/campus-config";
import { useApp } from "@/components/providers/AppProvider";

export interface EditableSpotlight {
  id: number;
  instagram_handle: string;
  content_type: string;
  note: string;
  cover_image?: string;
}

export function SpotlightFormModal({
  open,
  onClose,
  onSuccess,
  editingSpotlight,
}: {
  open: boolean;
  onClose: () => void;
  onSuccess: () => void;
  editingSpotlight?: EditableSpotlight | null;
}) {
  const { showAlert, showToast } = useApp();
  const [linkType, setLinkType] = useState<"instagram" | "website">("instagram");
  const [handle, setHandle] = useState("");
  const [contentType, setContentType] = useState("vlog");
  const [customType, setCustomType] = useState("");
  const [note, setNote] = useState("");
  const [coverFile, setCoverFile] = useState<File | null>(null);
  const [coverPreview, setCoverPreview] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (editingSpotlight) {
      const isUrl =
        editingSpotlight.instagram_handle.startsWith("http://") ||
        editingSpotlight.instagram_handle.startsWith("https://");
      setLinkType(isUrl ? "website" : "instagram");
      setHandle(editingSpotlight.instagram_handle);
      const known = CONTENT_TYPES.some(
        (c) => c.value === editingSpotlight.content_type
      );
      if (known) {
        setContentType(editingSpotlight.content_type);
        setCustomType("");
      } else {
        setContentType("__custom__");
        setCustomType(editingSpotlight.content_type);
      }
      setNote(editingSpotlight.note || "");
      setCoverPreview(editingSpotlight.cover_image || "");
      setCoverFile(null);
    } else {
      setLinkType("instagram");
      setHandle("");
      setContentType("vlog");
      setCustomType("");
      setNote("");
      setCoverPreview("");
      setCoverFile(null);
    }
  }, [editingSpotlight, open]);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const finalHandle = handle.trim().replace(/^@/, "");
    const finalType =
      contentType === "__custom__" ? customType.trim() || "other" : contentType;
    if (!finalHandle) {
      showAlert("Please enter an Instagram handle or website URL.");
      return;
    }
    if (!coverFile && !coverPreview) {
      showAlert("Please upload a cover photo for your spotlight.");
      return;
    }
    setSubmitting(true);
    try {
      const fd = new FormData();
      if (editingSpotlight) fd.append("spotlight_id", String(editingSpotlight.id));
      fd.append("instagram_handle", finalHandle);
      fd.append("content_type", finalType);
      fd.append("note", note.trim().slice(0, 200));
      if (coverFile) fd.append("cover_image", coverFile);

      const url = editingSpotlight
        ? "/api/spotlights/edit"
        : "/api/spotlights/submit";
      const res = await fetch(url, { method: "POST", body: fd });
      const data = await res.json();
      if (data.success) {
        showToast(data.message || "Spotlight saved!");
        onSuccess();
        onClose();
      } else {
        showAlert(data.error || "Failed to save spotlight.");
      }
    } catch {
      showAlert("Network error saving spotlight.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/55 backdrop-blur-[6px] z-[9500] flex items-end md:items-center justify-center p-0 md:p-5 animate-fade-in">
      <div className="bg-white w-full max-w-[480px] rounded-t-[28px] md:rounded-[28px] p-6 shadow-2xl animate-slide-up max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-[18px] font-extrabold text-[#0f172a]">
            {editingSpotlight ? "Edit Spotlight" : "Showcase Your Skill"}
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-[#f1f5f9] flex items-center justify-center text-[#64748b] cursor-pointer"
          >
            <FilledIcon name="close" size={18} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3.5">
          <div>
            <label className="block text-[12px] font-bold text-[#475569] mb-1">
              Cover Photo *
            </label>
            <label className="flex items-center gap-3 p-3 rounded-[14px] border border-dashed border-[rgba(19,21,18,0.22)] bg-[#f7f9f2] cursor-pointer hover:border-[#131512]">
              <FilledIcon name="add_photo_alternate" size={22} className="text-[#466109]" />
              <span className="text-[13px] font-semibold text-[#131512]">
                {coverFile ? coverFile.name : coverPreview ? "Change cover photo" : "Upload cover photo (required)"}
              </span>
              <input
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) {
                    setCoverFile(f);
                    setCoverPreview(URL.createObjectURL(f));
                  }
                }}
              />
            </label>
            {coverPreview && (
              <img
                src={coverPreview}
                alt="Cover preview"
                className="mt-2 w-full h-[150px] object-cover rounded-[14px]"
              />
            )}
          </div>

          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setLinkType("instagram")}
              className={`flex-1 py-2.5 rounded-full text-[13px] font-bold flex items-center justify-center gap-1.5 cursor-pointer ${
                linkType === "instagram"
                  ? "bg-[#c5eb52] text-[#131512]"
                  : "bg-[#eff4e4] text-[#555d4e]"
              }`}
            >
              <FilledIcon name="photo_camera" size={16} />
              Instagram
            </button>
            <button
              type="button"
              onClick={() => setLinkType("website")}
              className={`flex-1 py-2.5 rounded-full text-[13px] font-bold flex items-center justify-center gap-1.5 cursor-pointer ${
                linkType === "website"
                  ? "bg-[#c5eb52] text-[#131512]"
                  : "bg-[#eff4e4] text-[#555d4e]"
              }`}
            >
              <FilledIcon name="language" size={16} />
              Website
            </button>
          </div>

          <div>
            <label className="block text-[12px] font-bold text-[#475569] mb-1">
              {linkType === "instagram" ? "Instagram Handle *" : "Website URL *"}
            </label>
            <input
              type="text"
              value={handle}
              onChange={(e) => setHandle(e.target.value)}
              placeholder={
                linkType === "instagram" ? "username (without @)" : "https://..."
              }
              className="w-full px-3.5 py-2.5 rounded-[14px] border border-[#d8e0eb] text-[14px]"
              required
            />
          </div>

          <div>
            <label className="block text-[12px] font-bold text-[#475569] mb-1">
              Content Type
            </label>
            <CustomSelect
              compact
              value={contentType}
              onChange={setContentType}
              options={[
                ...CONTENT_TYPES.map((c) => ({ value: c.value, label: c.label })),
                { value: "__custom__", label: "Custom..." },
              ]}
            />
            {contentType === "__custom__" && (
              <input
                type="text"
                value={customType}
                onChange={(e) => setCustomType(e.target.value.slice(0, 40))}
                placeholder="Enter custom category"
                className="mt-2 w-full px-3.5 py-2.5 rounded-[12px] border border-[#d8e0eb] text-[13px]"
              />
            )}
          </div>

          <div>
            <label className="block text-[12px] font-bold text-[#475569] mb-1">
              Short Note (max 200 chars)
            </label>
            <textarea
              value={note}
              onChange={(e) => setNote(e.target.value.slice(0, 200))}
              rows={2}
              placeholder="Tell campus peers what you create..."
              className="w-full px-3.5 py-2.5 rounded-[14px] border border-[#d8e0eb] text-[14px]"
            />
          </div>

          <div className="flex gap-2.5 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 py-3 rounded-full bg-[#f1f5f9] text-[#475569] font-bold text-[14px] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="ks-btn-primary flex-[1.6] py-3 text-[14px]"
            >
              {submitting ? "Saving..." : "Submit"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
