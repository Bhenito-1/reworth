import { redirect } from "next/navigation";

/** Phone signup was removed. Sign-up lives on the login page (Quick Onboard). */
export default function OnboardingPhonePage() {
  redirect("/login?mode=signup");
}
