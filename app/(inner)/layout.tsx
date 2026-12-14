import SubpageShell from "@/components/site/SubpageShell";
import SubpageFooter from "@/components/site/SubpageFooter";

export default function InnerLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <SubpageShell footer={<SubpageFooter />}>{children}</SubpageShell>;
}
