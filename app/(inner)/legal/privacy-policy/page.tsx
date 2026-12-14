import type { Metadata } from "next";
import { SITE_NAME } from "@/content/site";
import PrivacyPolicyContent from "@/components/subpages/PrivacyPolicyContent";

export const metadata: Metadata = {
  title: `Privacy Policy | ${SITE_NAME}`,
  description: "How the demo handles language preferences and sample contact details.",
};

export default function PrivacyPolicyPage() {
  return <PrivacyPolicyContent />;
}
