"use client";

import React, { useEffect, useState } from "react";
import { FilledIcon } from "@/components/ui/FilledIcon";
import { CustomSelect } from "@/components/ui/CustomSelect";
import { CAMPUS_CHOICES } from "@/lib/campus-config";
import { useApp } from "@/components/providers/AppProvider";

export interface EditableEvent {
  id: number;
  title: string;
  description: string;
  poster?: string;
  campus: string;
  location: string;
  event_date: string;
  last_reg_date: string | null;
  fee_type: string;
  fee_amount: string | null;
  reg_link: string;
  page_link: string;
}

export function EventFormModal({
  open,
  onClose,
  onSuccess,
  editingEvent,
}: {
  open: boolean;
  onClose: () => void;
  onSuccess: () => void;
  editingEvent?: EditableEvent | null;
}) {
  const { showAlert, showToast } = useApp();
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [location, setLocation] = useState("");
  const [campus, setCampus] = useState("");
  const [eventDate, setEventDate] = useState("");
  const [lastRegDate, setLastRegDate] = useState("");
  const [feeType, setFeeType] = useState<"free" | "paid">("free");
  const [feeAmount, setFeeAmount] = useState("");
  const [regLink, setRegLink] = useState("");
  const [pageLink, setPageLink] = useState("");
  const [posterFile, setPosterFile] = useState<File | null>(null);
  const [posterPreview, setPosterPreview] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (editingEvent) {
      setTitle(editingEvent.title || "");
      setDescription(editingEvent.description || "");
      setLocation(editingEvent.location || "");
      setCampus(editingEvent.campus || "");
      setEventDate(editingEvent.event_date || "");
      setLastRegDate(editingEvent.last_reg_date || "");
      setFeeType(editingEvent.fee_type === "paid" ? "paid" : "free");
      setFeeAmount(editingEvent.fee_amount || "");
      setRegLink(editingEvent.reg_link || "");
      setPageLink(editingEvent.page_link || "");
      setPosterPreview(editingEvent.poster || "");
      setPosterFile(null);
    } else {
      setTitle("");
      setDescription("");
      setLocation("");
      setCampus("");
      setEventDate("");
      setLastRegDate("");
      setFeeType("free");
      setFeeAmount("");
      setRegLink("");
      setPageLink("");
      setPosterPreview("");
      setPosterFile(null);
    }
  }, [editingEvent, open]);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !description.trim() || !eventDate) {
      showAlert("Title, Description, and Event Date are required.");
      return;
    }
    setSubmitting(true);
    try {
      const fd = new FormData();
      if (editingEvent) fd.append("event_id", String(editingEvent.id));
      fd.append("title", title.trim());
      fd.append("description", description.trim());
      fd.append("location", location.trim());
      fd.append("campus", campus);
      fd.append("event_date", eventDate);
      fd.append("last_reg_date", lastRegDate);
      fd.append("fee_type", feeType);
      if (feeType === "paid" && feeAmount) fd.append("fee_amount", feeAmount);
      fd.append("reg_link", regLink.trim());
      fd.append("page_link", pageLink.trim());
      if (posterFile) fd.append("poster", posterFile);

      const url = editingEvent ? "/api/events/edit" : "/api/events/submit";
      const res = await fetch(url, { method: "POST", body: fd });
      const data = await res.json();
      if (data.success) {
        showToast(data.message || "Event saved!");
        onSuccess();
        onClose();
      } else {
        showAlert(data.error || "Failed to save event.");
      }
    } catch {
      showAlert("Network error saving event.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/55 backdrop-blur-[6px] z-[9500] flex items-end md:items-center justify-center p-0 md:p-5 animate-fade-in">
      <div className="bg-white w-full max-w-[540px] rounded-t-[28px] md:rounded-[28px] p-6 shadow-2xl animate-slide-up max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-[19px] font-extrabold text-[#0f172a]">
            {editingEvent ? "Edit Event" : "Submit Campus Event"}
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
              Event Title (max 120) *
            </label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value.slice(0, 120))}
              placeholder="e.g. Aaruush Tech Hackathon"
              className="w-full px-3.5 py-2.5 rounded-[14px] border border-[#d8e0eb] text-[14px]"
              required
            />
          </div>

          <div>
            <label className="block text-[12px] font-bold text-[#475569] mb-1">
              Description (max 2000) *
            </label>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value.slice(0, 2000))}
              rows={3}
              placeholder="What is the event about? Prizes, timings, rules..."
              className="w-full px-3.5 py-2.5 rounded-[14px] border border-[#d8e0eb] text-[14px]"
              required
            />
          </div>

          <div>
            <label className="block text-[12px] font-bold text-[#475569] mb-1">
              Event Poster
            </label>
            <label className="flex items-center gap-3 p-3 rounded-[14px] border border-dashed border-[rgba(19,21,18,0.22)] bg-[#f7f9f2] cursor-pointer hover:border-[#131512]">
              <FilledIcon name="add_photo_alternate" size={22} className="text-[#466109]" />
              <span className="text-[13px] font-semibold text-[#131512]">
                {posterFile ? posterFile.name : "Upload poster image"}
              </span>
              <input
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) {
                    setPosterFile(f);
                    setPosterPreview(URL.createObjectURL(f));
                  }
                }}
              />
            </label>
            {posterPreview && (
              <img
                src={posterPreview}
                alt="Poster preview"
                className="mt-2 w-full max-h-[180px] object-cover rounded-[14px]"
              />
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[12px] font-bold text-[#475569] mb-1">
                Campus
              </label>
              <CustomSelect
                compact
                value={campus}
                onChange={setCampus}
                placeholder="Select campus"
                options={[
                  { value: "", label: "All / General" },
                  ...CAMPUS_CHOICES.map((c) => ({ value: c, label: c })),
                ]}
              />
            </div>
            <div>
              <label className="block text-[12px] font-bold text-[#475569] mb-1">
                Location / Venue
              </label>
              <input
                type="text"
                value={location}
                onChange={(e) => setLocation(e.target.value.slice(0, 200))}
                placeholder="e.g. TP Ganesan Auditorium"
                className="w-full px-3.5 py-2.5 rounded-[12px] border border-[#d8e0eb] text-[13px]"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-[12px] font-bold text-[#475569] mb-1">
                Event Date *
              </label>
              <input
                type="date"
                value={eventDate}
                onChange={(e) => setEventDate(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-[12px] border border-[#d8e0eb] text-[13px]"
                required
              />
            </div>
            <div>
              <label className="block text-[12px] font-bold text-[#475569] mb-1">
                Last Reg. Date
              </label>
              <input
                type="date"
                value={lastRegDate}
                onChange={(e) => setLastRegDate(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-[12px] border border-[#d8e0eb] text-[13px]"
              />
            </div>
          </div>

          <div>
            <label className="block text-[12px] font-bold text-[#475569] mb-1.5">
              Entry Fee
            </label>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setFeeType("free")}
                className={`flex-1 py-2.5 rounded-full text-[13px] font-bold cursor-pointer ${
                  feeType === "free"
                    ? "bg-[#dcfce7] text-[#16a34a] ring-2 ring-[#16a34a]/30"
                    : "bg-[#f1f5f9] text-[#64748b]"
                }`}
              >
                Free
              </button>
              <button
                type="button"
                onClick={() => setFeeType("paid")}
                className={`flex-1 py-2.5 rounded-full text-[13px] font-bold cursor-pointer ${
                  feeType === "paid"
                    ? "bg-[#dbeafe] text-[#2563eb] ring-2 ring-[#2563eb]/30"
                    : "bg-[#f1f5f9] text-[#64748b]"
                }`}
              >
                Paid
              </button>
              {feeType === "paid" && (
                <input
                  type="number"
                  min={1}
                  value={feeAmount}
                  onChange={(e) => setFeeAmount(e.target.value)}
                  placeholder="₹ Amount"
                  className="w-[120px] px-3 py-2 rounded-[12px] border border-[#d8e0eb] text-[13px]"
                  required
                />
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[12px] font-bold text-[#475569] mb-1">
                Registration Link
              </label>
              <input
                type="url"
                value={regLink}
                onChange={(e) => setRegLink(e.target.value)}
                placeholder="https://..."
                className="w-full px-3.5 py-2.5 rounded-[12px] border border-[#d8e0eb] text-[13px]"
              />
            </div>
            <div>
              <label className="block text-[12px] font-bold text-[#475569] mb-1">
                Event Page / IG Link
              </label>
              <input
                type="url"
                value={pageLink}
                onChange={(e) => setPageLink(e.target.value)}
                placeholder="https://..."
                className="w-full px-3.5 py-2.5 rounded-[12px] border border-[#d8e0eb] text-[13px]"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="ks-btn-primary w-full py-3.5 text-[14px] mt-2"
          >
            {submitting
              ? "Saving..."
              : editingEvent
              ? "Save Changes"
              : "Submit Event"}
          </button>
        </form>
      </div>
    </div>
  );
}
