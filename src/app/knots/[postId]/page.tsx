"use client";

import React from "react";
import { useParams } from "next/navigation";
import { KnotDetailClient } from "@/components/knots/KnotDetailClient";

export default function KnotDetailByIdPage() {
  const params = useParams<{ postId: string }>();
  return <KnotDetailClient postId={params.postId} />;
}
