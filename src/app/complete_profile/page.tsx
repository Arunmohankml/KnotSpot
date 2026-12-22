import { redirect } from "next/navigation";

export default function LegacyCompleteProfileRedirect() {
  redirect("/complete-profile");
}
