import type { Metadata } from "next";
import PaperView from "../PaperView";

export const metadata: Metadata = {
  title: "idiolect — Revised manuscript",
  description: "The revised idiolect preprint with a hard input limit comparison and 144 additional replies.",
};

export default function RevisionPage() {
  return <PaperView edition="revision" />;
}
