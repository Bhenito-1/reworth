import { redirect } from "next/navigation";

/** OTP signup was removed. Sign-up lives on the login page (Quick Onboard). */
export default function OnboardingOtpPage() {
  redirect("/login?mode=signup");
}
