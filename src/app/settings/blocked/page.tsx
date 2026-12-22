import { redirect } from "next/navigation";

export default function BlockedSettingsRedirectPage() {
  redirect("/blocked-users");
}
