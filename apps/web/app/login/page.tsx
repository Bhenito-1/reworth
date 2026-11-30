"use client";

import { Suspense } from "react";
import { Spin } from "antd";
import { LoginExperience } from "../../components/login/LoginExperience";

export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <div
          className="rw-login"
          style={{ alignItems: "center", justifyContent: "center" }}
        >
          <Spin size="large" />
        </div>
      }
    >
      <LoginExperience />
    </Suspense>
  );
}
