import { redirect } from "next/navigation";

/** Sign-up lives on the login page (Quick Onboard). Kept so old links still work. */
export default function OnboardingEmailPage() {
  redirect("/login?mode=signup");
}
