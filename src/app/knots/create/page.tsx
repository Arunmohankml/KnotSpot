"use client";

import React from "react";
import { AppShell } from "@/components/layout/AppShell";
import { KnotComposer } from "@/components/knots/KnotComposer";

export default function CreateKnotPage() {
  return (
    <AppShell requireAuth>
      <KnotComposer mode="create" />
    </AppShell>
  );
}
