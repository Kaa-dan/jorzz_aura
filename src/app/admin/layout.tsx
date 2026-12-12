import type { Metadata } from "next";
import { Suspense } from "react";
import { assertAdminHost } from "@/lib/server/auth";

export const metadata: Metadata = {
  title: { default: "Admin", template: "%s | Jorzz Aura Admin" },
  robots: { index: false, follow: false },
};

async function HostGate({ children }: { children: React.ReactNode }) {
  await assertAdminHost();
  return children;
}

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <Suspense fallback={null}>
      <HostGate>{children}</HostGate>
    </Suspense>
  );
}
