import { redirect } from "next/navigation";

export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { motion } = await searchParams;
  redirect(`/${motion === "reduce" ? "?motion=reduce" : ""}#about-profile`);
}
