import { redirect } from "next/navigation";

/** The phone-or-email chooser was removed. Sign-up lives on the login page. */
export default function OnboardingMethodPage() {
  redirect("/login?mode=signup");
}
