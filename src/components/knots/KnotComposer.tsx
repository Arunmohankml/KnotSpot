"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useApp } from "@/components/providers/AppProvider";
import { FilledIcon } from "@/components/ui/FilledIcon";
import { CustomSelect } from "@/components/ui/CustomSelect";
import {
  KNOT_CATEGORIES,
  getCampusesByOrg,
  getOrgGroups,
} from "@/lib/campus-config";

interface KnotComposerProps {
  mode: "create" | "edit";
  postId?: number;
  initial?: {
    title: string;
    content: string;
    link: string;
    category: string;
    college: string;
    campus: string;
    is_anonymous: boolean;
  };
}

export function KnotComposer({ mode, postId, initial }: KnotComposerProps) {
  const router = useRouter();
  const { user, showToast } = useApp();
  const editorRef = useRef<HTMLDivElement | null>(null);

  const [title, setTitle] = useState(initial?.title || "");
  const [link, setLink] = useState(initial?.link || "");
  const [category, setCategory] = useState(initial?.category || "discussion");
  const [college, setCollege] = useState(initial?.college || "");
  const [campus, setCampus] = useState(initial?.campus || "");
  const [isAnonymous, setIsAnonymous] = useState(initial?.is_anonymous ?? false);

  const [showLinkInput, setShowLinkInput] = useState(Boolean(initial?.link));
  const [linkDialogOpen, setLinkDialogOpen] = useState(false);
  const [inlineLinkText, setInlineLinkText] = useState("");
  const [inlineLinkUrl, setInlineLinkUrl] = useState("https://");
  const [rulesOpen, setRulesOpen] = useState(false);

  const [uploadingImg, setUploadingImg] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [imageCount, setImageCount] = useState(0);
  const [floatBar, setFloatBar] = useState<{ top: number; left: number } | null>(null);

  const orgOptions = [
    { value: "", label: "All / General" },
    ...Object.keys(getOrgGroups()).map((code) => ({ value: code, label: code })),
  ];

  const campusOptions = [
    { value: "", label: "All Campuses" },
    ...(college ? getCampusesByOrg(college) : []).map((c) => ({
      value: c.name,
      label: c.name,
    })),
  ];

  // Hydrate editor content once
  useEffect(() => {
    if (!editorRef.current) return;
    if (mode === "edit" && initial?.content) {
      editorRef.current.innerHTML = initial.content;
    } else if (mode === "create") {
      try {
        const draftRaw = localStorage.getItem("knotDraft");
        if (draftRaw) {
          const draft = JSON.parse(draftRaw);
          if (draft.title && !title) setTitle(draft.title);
          if (draft.contentHtml) editorRef.current.innerHTML = draft.contentHtml;
          if (draft.category) setCategory(draft.category);
          if (draft.link) {
            setLink(draft.link);
            setShowLinkInput(true);
          }
        }
      } catch {
        // ignore bad draft
      }
    }
    setImageCount(editorRef.current.querySelectorAll("img").length);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, initial?.content]);

  // Default campus from logged-in user
  useEffect(() => {
    if (mode === "create" && !campus && user?.profile?.campus) {
      setCampus(user.profile.campus);
    }
  }, [mode, campus, user?.profile?.campus]);

  // Save draft on create mode
  const persistDraft = () => {
    if (mode !== "create" || !editorRef.current) return;
    try {
      localStorage.setItem(
        "knotDraft",
        JSON.stringify({
          title,
          contentHtml: editorRef.current.innerHTML,
          category,
          link,
        })
      );
    } catch {
      // ignore storage errors
    }
    setImageCount(editorRef.current.querySelectorAll("img").length);
  };

  useEffect(() => {
    persistDraft();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [title, category, link]);

  // Selection floating bar
  useEffect(() => {
    const onSelChange = () => {
      const sel = window.getSelection();
      if (!sel || sel.isCollapsed || !editorRef.current) {
        setFloatBar(null);
        return;
      }
      if (!editorRef.current.contains(sel.anchorNode)) {
        setFloatBar(null);
        return;
      }
      const range = sel.getRangeAt(0);
      const rect = range.getBoundingClientRect();
      if (rect.width > 0) {
        setFloatBar({
          top: Math.max(12, rect.top - 48),
          left: Math.min(window.innerWidth - 190, Math.max(12, rect.left + rect.width / 2 - 90)),
        });
      }
    };
    document.addEventListener("selectionchange", onSelChange);
    return () => document.removeEventListener("selectionchange", onSelChange);
  }, []);

  const execFormat = (cmd: string, value?: string) => {
    editorRef.current?.focus();
    document.execCommand(cmd, false, value);
    persistDraft();
  };

  const toggleInlineHeading = () => {
    editorRef.current?.focus();
    const sel = window.getSelection();
    if (!sel || sel.isCollapsed) {
      showToast("Highlight text to make it a section heading.");
      return;
    }
    const text = sel.toString().trim();
    if (!text) return;
    document.execCommand("insertHTML", false, `<span class="knot-inline-heading">${text}</span> `);
    persistDraft();
  };

  const insertInlineLink = (e: React.FormEvent) => {
    e.preventDefault();
    const url = inlineLinkUrl.trim();
    if (!url.startsWith("http://") && !url.startsWith("https://")) {
      showToast("URL must start with http:// or https://");
      return;
    }
    const label = inlineLinkText.trim() || url;
    editorRef.current?.focus();
    document.execCommand(
      "insertHTML",
      false,
      `<a href="${url}" target="_blank" rel="noopener noreferrer">${label}</a> `
    );
    setLinkDialogOpen(false);
    setInlineLinkText("");
    setInlineLinkUrl("https://");
    persistDraft();
  };

  const handleUploadImage = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file || !editorRef.current) return;
    const currentImgs = editorRef.current.querySelectorAll("img").length;
    if (currentImgs >= 4) {
      showToast("Maximum 4 images allowed per Knot.");
      return;
    }
    setUploadingImg(true);
    try {
      const form = new FormData();
      form.append("image", file);
      const res = await fetch("/api/knots/images", { method: "POST", body: form });
      const data = await res.json();
      if (data.success && data.data?.url) {
        editorRef.current.focus();
        document.execCommand(
          "insertHTML",
          false,
          `<p><img src="${data.data.url}" alt="Knot attachment" /></p><p><br/></p>`
        );
        persistDraft();
        showToast("Image inserted!");
      } else {
        showToast(data.error || "Image upload failed.");
      }
    } finally {
      setUploadingImg(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const contentHtml = editorRef.current?.innerHTML || "";
    const plain = (editorRef.current?.innerText || "").trim();
    if (!title.trim()) {
      showToast("Title is required.");
      return;
    }
    if (!plain && (editorRef.current?.querySelectorAll("img").length || 0) === 0) {
      showToast("Write something or add an image.");
      return;
    }

    setSubmitting(true);
    try {
      const endpoint = mode === "create" ? "/api/knots" : `/api/knots/${postId}`;
      const method = mode === "create" ? "POST" : "PATCH";
      const res = await fetch(endpoint, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: title.trim(),
          content_html: contentHtml,
          link: link.trim(),
          category,
          college,
          campus,
          is_anonymous: isAnonymous,
        }),
      });
      const data = await res.json();
      if (data.success) {
        if (mode === "create") {
          try {
            localStorage.removeItem("knotDraft");
          } catch {
            // ignore
          }
        }
        showToast(mode === "create" ? "Knot published!" : "Knot updated!");
        router.push(data.data?.url || "/knots");
      } else {
        showToast(data.error || "Could not save Knot.");
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto w-full max-w-[820px] py-1 sm:py-6">
      <div className="mb-3 px-2.5 sm:px-0 flex items-center justify-between gap-2">
        <Link
          href={mode === "edit" && postId ? `/knots/${postId}` : "/knots"}
          className="inline-flex items-center gap-1.5 rounded-xl border border-[rgba(19,21,18,0.14)] bg-white px-3.5 py-2 text-xs font-extrabold text-[#131512] no-underline"
        >
          <FilledIcon name="arrow_back" size={17} />
          Back
        </Link>
        <button
          type="button"
          onClick={() => setRulesOpen(true)}
          className="inline-flex items-center gap-1.5 rounded-xl border border-[rgba(19,21,18,0.14)] bg-white px-3.5 py-2 text-xs font-extrabold text-[#555d4e] hover:text-[#131512] cursor-pointer"
        >
          <FilledIcon name="gavel" size={16} className="text-[#466109]" />
          Posting Rules
        </button>
      </div>

      <form
        onSubmit={handleSubmit}
        className="border-y border-x-0 sm:border border-[rgba(19,21,18,0.11)] sm:rounded-[24px] bg-white px-3 py-4 sm:p-7"
      >
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="font-heading text-2xl font-extrabold text-[#131512]">
              {mode === "create" ? "Start a New Knot" : "Edit Your Knot"}
            </h1>
            <p className="text-xs font-medium text-[#555d4e]">
              Ask questions, share campus guides, or spark discussions.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setIsAnonymous((v) => !v)}
            className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-extrabold transition cursor-pointer ${
              isAnonymous
                ? "bg-[#131512] text-[#c5eb52]"
                : "border border-[rgba(19,21,18,0.14)] bg-[#f7f9f2] text-[#131512]"
            }`}
          >
            <FilledIcon name={isAnonymous ? "visibility_off" : "person"} size={16} />
            {isAnonymous ? "Posting Anonymously" : "Public Profile"}
          </button>
        </div>

        {/* Title */}
        <div className="mb-4">
          <label className="mb-1.5 block text-xs font-extrabold uppercase tracking-wider text-[#555d4e]">
            Title *
          </label>
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            maxLength={180}
            placeholder="Give your thread a clear, punchy headline..."
            className="w-full rounded-2xl border border-[rgba(19,21,18,0.14)] bg-[#f7f9f2] px-4 py-3 text-base font-bold text-[#131512] placeholder-[#7a8272] outline-none focus:border-[#131512] focus:bg-white"
          />
          <div className="mt-1 text-right text-[11px] font-bold text-[#555d4e]">
            {title.length}/180
          </div>
        </div>

        {/* Category Pills */}
        <div className="mb-4">
          <label className="mb-2 block text-xs font-extrabold uppercase tracking-wider text-[#555d4e]">
            Category
          </label>
          <div className="flex flex-wrap gap-2">
            {KNOT_CATEGORIES.map((cat) => (
              <button
                key={cat.value}
                type="button"
                onClick={() => setCategory(cat.value)}
                className={`rounded-full px-3.5 py-1.5 text-xs font-extrabold transition cursor-pointer ${
                  category === cat.value
                    ? "bg-[#c5eb52] text-[#131512]"
                    : "border border-[rgba(19,21,18,0.14)] bg-[#f7f9f2] text-[#555d4e] hover:text-[#131512]"
                }`}
              >
                {cat.label}
              </button>
            ))}
          </div>
        </div>

        {/* College & Campus Audience */}
        <div className="mb-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label className="mb-1.5 block text-xs font-extrabold uppercase tracking-wider text-[#555d4e]">
              College Scope
            </label>
            <CustomSelect
              value={college}
              onChange={(v) => {
                setCollege(v);
                setCampus("");
              }}
              options={orgOptions}
              placeholder="All / General"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-extrabold uppercase tracking-wider text-[#555d4e]">
              Specific Campus (optional)
            </label>
            <CustomSelect
              value={campus}
              onChange={setCampus}
              options={campusOptions}
              placeholder={college ? "All campuses in org" : "Pick College Scope first"}
              disabled={!college}
            />
          </div>
        </div>

        {/* Formatting Toolbar */}
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[rgba(19,21,18,0.12)] bg-[#f7f9f2] p-2">
          <div className="flex flex-wrap items-center gap-1">
            <button
              type="button"
              onClick={() => execFormat("bold")}
              className="flex h-8 w-8 items-center justify-center rounded-xl bg-white border border-[rgba(19,21,18,0.08)] text-[#131512] hover:bg-[#e8f0d6] cursor-pointer"
              title="Bold"
            >
              <FilledIcon name="format_bold" size={18} />
            </button>
            <button
              type="button"
              onClick={() => execFormat("italic")}
              className="flex h-8 w-8 items-center justify-center rounded-xl bg-white border border-[rgba(19,21,18,0.08)] text-[#131512] hover:bg-[#e8f0d6] cursor-pointer"
              title="Italic"
            >
              <FilledIcon name="format_italic" size={18} />
            </button>
            <button
              type="button"
              onClick={() => execFormat("insertUnorderedList")}
              className="flex h-8 w-8 items-center justify-center rounded-xl bg-white border border-[rgba(19,21,18,0.08)] text-[#131512] hover:bg-[#e8f0d6] cursor-pointer"
              title="Bullet List"
            >
              <FilledIcon name="format_list_bulleted" size={18} />
            </button>
            <button
              type="button"
              onClick={toggleInlineHeading}
              className="flex h-8 items-center gap-1 rounded-xl bg-white border border-[rgba(19,21,18,0.08)] px-2.5 text-xs font-extrabold text-[#131512] hover:bg-[#e8f0d6] cursor-pointer"
              title="Section Heading"
            >
              <FilledIcon name="title" size={16} />
              Heading
            </button>
            <button
              type="button"
              onClick={() => setLinkDialogOpen(true)}
              className="flex h-8 items-center gap-1 rounded-xl bg-white border border-[rgba(19,21,18,0.08)] px-2.5 text-xs font-extrabold text-[#131512] hover:bg-[#e8f0d6] cursor-pointer"
            >
              <FilledIcon name="add_link" size={16} />
              Inline Link
            </button>
            <button
              type="button"
              onClick={() => setShowLinkInput((v) => !v)}
              className="flex h-8 items-center gap-1 rounded-xl bg-white border border-[rgba(19,21,18,0.08)] px-2.5 text-xs font-extrabold text-[#131512] hover:bg-[#e8f0d6] cursor-pointer"
            >
              <FilledIcon name="link" size={16} />
              Attachment URL
            </button>
          </div>

          <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-white border border-[rgba(19,21,18,0.1)] px-3 py-1.5 text-xs font-extrabold text-[#131512] hover:bg-[#e8f0d6]">
            <FilledIcon name="add_photo_alternate" size={17} className="text-[#466109]" />
            {uploadingImg ? "Uploading..." : `Image (${imageCount}/4)`}
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp,image/gif"
              disabled={uploadingImg}
              onChange={handleUploadImage}
              className="hidden"
            />
          </label>
        </div>

        {/* Rich Contenteditable Area */}
        <div
          ref={editorRef}
          contentEditable
          suppressContentEditableWarning
          onInput={persistDraft}
          data-placeholder="Share full details, context, tips, or drop images here..."
          className="min-h-[220px] w-full rounded-2xl border border-[rgba(19,21,18,0.14)] bg-white p-4 text-[15px] leading-relaxed text-[#131512] outline-none transition focus:border-[#131512] [&_.knot-inline-heading]:text-lg [&_.knot-inline-heading]:font-extrabold [&_[href]]:text-[#466109] [&_[href]]:underline [&_img]:my-3 [&_img]:max-h-80 [&_img]:rounded-2xl [&_img]:object-cover [&_li]:ml-5 [&_li]:list-disc"
        />

        {showLinkInput && (
          <div className="mt-3">
            <label className="mb-1 block text-xs font-extrabold text-[#555d4e]">
              External Link Card (optional)
            </label>
            <input
              type="url"
              value={link}
              onChange={(e) => setLink(e.target.value)}
              placeholder="https://example.com/resource"
              className="w-full rounded-xl border border-[rgba(19,21,18,0.14)] bg-[#f7f9f2] px-3.5 py-2.5 text-sm font-medium text-[#131512] outline-none focus:border-[#131512] focus:bg-white"
            />
          </div>
        )}

        <div className="mt-6 flex items-center justify-end gap-3">
          <Link
            href={mode === "edit" && postId ? `/knots/${postId}` : "/knots"}
            className="rounded-xl bg-[#eff4e4] px-5 py-2.5 text-xs font-extrabold text-[#131512] no-underline"
          >
            Cancel
          </Link>
          <button
            type="submit"
            disabled={submitting || uploadingImg}
            className="ks-btn-primary inline-flex items-center gap-1.5 px-6 py-2.5 text-xs font-extrabold disabled:opacity-50"
          >
            <FilledIcon name="send" size={16} />
            {submitting
              ? mode === "create"
                ? "Publishing..."
                : "Saving..."
              : mode === "create"
              ? "Publish Knot"
              : "Save Changes"}
          </button>
        </div>
      </form>

      {/* Floating Selection Toolbar */}
      {floatBar && (
        <div
          style={{ top: floatBar.top, left: floatBar.left }}
          className="fixed z-50 flex items-center gap-1 rounded-full bg-slate-900 px-2.5 py-1.5 text-white shadow-xl"
        >
          <button
            type="button"
            onMouseDown={(e) => {
              e.preventDefault();
              execFormat("bold");
            }}
            className="rounded-full p-1 hover:bg-white/15"
          >
            <FilledIcon name="format_bold" size={16} />
          </button>
          <button
            type="button"
            onMouseDown={(e) => {
              e.preventDefault();
              execFormat("italic");
            }}
            className="rounded-full p-1 hover:bg-white/15"
          >
            <FilledIcon name="format_italic" size={16} />
          </button>
          <button
            type="button"
            onMouseDown={(e) => {
              e.preventDefault();
              toggleInlineHeading();
            }}
            className="rounded-full px-2 py-0.5 text-xs font-extrabold hover:bg-white/15"
          >
            H
          </button>
          <button
            type="button"
            onMouseDown={(e) => {
              e.preventDefault();
              setLinkDialogOpen(true);
            }}
            className="rounded-full p-1 hover:bg-white/15"
          >
            <FilledIcon name="link" size={16} />
          </button>
        </div>
      )}

      {/* Insert Link Modal */}
      {linkDialogOpen && (
        <div
          className="fixed inset-0 z-[10000] flex items-center justify-center bg-black/50 p-4"
          onClick={() => setLinkDialogOpen(false)}
        >
          <form
            onSubmit={insertInlineLink}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm rounded-[24px] bg-white border border-[rgba(19,21,18,0.12)] p-5 shadow-2xl"
          >
            <h3 className="mb-3 font-heading text-base font-extrabold text-[#131512]">
              Insert Inline Link
            </h3>
            <input
              value={inlineLinkText}
              onChange={(e) => setInlineLinkText(e.target.value)}
              placeholder="Display text (optional)"
              className="mb-2.5 w-full rounded-xl border border-[rgba(19,21,18,0.14)] bg-[#f7f9f2] px-3 py-2 text-sm text-[#131512] outline-none"
            />
            <input
              type="url"
              required
              value={inlineLinkUrl}
              onChange={(e) => setInlineLinkUrl(e.target.value)}
              placeholder="https://..."
              className="mb-4 w-full rounded-xl border border-[rgba(19,21,18,0.14)] bg-[#f7f9f2] px-3 py-2 text-sm text-[#131512] outline-none"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setLinkDialogOpen(false)}
                className="rounded-xl bg-[#eff4e4] px-4 py-2 text-xs font-extrabold text-[#131512] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-xl bg-[#c5eb52] px-4 py-2 text-xs font-extrabold text-[#131512] cursor-pointer"
              >
                Insert
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Posting Rules Modal */}
      {rulesOpen && (
        <div
          className="fixed inset-0 z-[10000] flex items-center justify-center bg-black/50 p-4"
          onClick={() => setRulesOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-[24px] bg-white border border-[rgba(19,21,18,0.12)] p-6 shadow-2xl"
          >
            <div className="mb-3 flex items-center justify-between">
              <h3 className="font-heading text-lg font-extrabold text-[#131512]">
                Knots Community Rules
              </h3>
              <button
                type="button"
                onClick={() => setRulesOpen(false)}
                className="flex h-8 w-8 items-center justify-center rounded-full bg-[#eff4e4] text-[#131512] cursor-pointer"
              >
                <FilledIcon name="close" size={18} />
              </button>
            </div>
            <ul className="space-y-2.5 text-sm font-medium text-[#555d4e]">
              <li className="flex items-start gap-2">
                <FilledIcon name="check_circle" size={18} className="mt-0.5 text-[#466109]" />
                Keep discussions respectful and constructive — no harassment or doxxing.
              </li>
              <li className="flex items-start gap-2">
                <FilledIcon name="check_circle" size={18} className="mt-0.5 text-[#466109]" />
                Max 4 images per Knot, max 5-minute cooldown between new Knots.
              </li>
              <li className="flex items-start gap-2">
                <FilledIcon name="check_circle" size={18} className="mt-0.5 text-[#466109]" />
                Verify links and avoid spam or misleading exam/campus info.
              </li>
            </ul>
          </div>
        </div>
      )}
    </div>
  );
}
