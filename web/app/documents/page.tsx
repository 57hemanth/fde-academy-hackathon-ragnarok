import type { Metadata } from "next";
import DocumentHealth from "@/components/documents/DocumentHealth";

export const metadata: Metadata = { title: "Document health · ClauseGuard" };

export default function DocumentsPage() {
  return <DocumentHealth />;
}
