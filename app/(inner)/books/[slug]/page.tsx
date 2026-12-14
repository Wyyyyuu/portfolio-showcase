import { redirect } from "next/navigation";

export default async function LegacyBookPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { slug } = await params;
  const { motion } = await searchParams;
  redirect(`/projects/${encodeURIComponent(slug)}${motion === "reduce" ? "?motion=reduce" : ""}`);
}
