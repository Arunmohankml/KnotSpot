"use client";

import React from "react";
import { useParams } from "next/navigation";
import { KnotDetailClient } from "@/components/knots/KnotDetailClient";

export default function KnotDetailBySlugPage() {
  const params = useParams<{ postId: string; slug: string }>();
  return <KnotDetailClient postId={params.postId} />;
}
