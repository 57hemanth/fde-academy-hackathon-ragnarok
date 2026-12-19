import type { Metadata } from "next";
import DocumentHealth from "@/components/documents/DocumentHealth";

export const metadata: Metadata = { title: "Document health" };

export default function DocumentsPage() {
  return <DocumentHealth />;
}
