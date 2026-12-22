import { redirect } from "next/navigation";

export default function ProfileRedirectPage() {
  redirect("/edit-profile");
}
