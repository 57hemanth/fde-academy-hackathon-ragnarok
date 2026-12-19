import type { Metadata } from "next";
import AppShell from "@/components/shell/AppShell";
import { WorkspaceProvider } from "@/components/shell/Workspace";

export const metadata: Metadata = { title: { default: "Claims desk", template: "%s · Compass" } };

export default function DeskLayout({ children }: { children: React.ReactNode }) {
  return (
    <WorkspaceProvider>
      <AppShell>{children}</AppShell>
    </WorkspaceProvider>
  );
}
