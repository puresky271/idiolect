import type { Metadata } from "next";
import PaperView from "./PaperView";

export const metadata: Metadata = {
  title: "idiolect — Original manuscript",
  description: "The original idiolect preprint with seven figures, a PDF viewer and a link to the revised manuscript.",
};

export default function PaperPage() {
  return <PaperView edition="original" />;
}
