"use client";

import React, { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { AppShell } from "@/components/layout/AppShell";
import { useApp } from "@/components/providers/AppProvider";
import { KnotComposer } from "@/components/knots/KnotComposer";

export default function EditKnotPage() {
  const params = useParams<{ postId: string }>();
  const router = useRouter();
  const { showToast } = useApp();
  const [initial, setInitial] = useState<{
    title: string;
    content: string;
    link: string;
    category: string;
    college: string;
    campus: string;
    is_anonymous: boolean;
  } | null>(null);

  useEffect(() => {
    void (async () => {
      const res = await fetch(`/api/knots/${params.postId}`, { cache: "no-store" });
      const data = await res.json();
      if (data.success && data.post) {
        if (!data.post.can_edit) {
          showToast("You cannot edit this Knot.", "error");
          router.replace(`/knots/${params.postId}`);
          return;
        }
        setInitial({
          title: data.post.title || "",
          content: data.post.content || "",
          link: data.post.link || "",
          category: data.post.category || "discussion",
          college: data.post.college || "",
          campus: data.post.campus || "",
          is_anonymous: Boolean(data.post.is_anonymous),
        });
      } else {
        showToast(data.error || "Knot not found", "error");
        router.replace("/knots");
      }
    })();
  }, [params.postId, router, showToast]);

  return (
    <AppShell requireAuth>
      {initial ? (
        <KnotComposer mode="edit" postId={Number(params.postId)} initial={initial} />
      ) : (
        <div className="mx-auto max-w-[820px] p-6">
          <div className="h-96 animate-pulse rounded-[28px] border border-[var(--border)] bg-white" />
        </div>
      )}
    </AppShell>
  );
}
