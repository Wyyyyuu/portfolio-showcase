import { notFound } from "next/navigation";
import ProjectDetail from "@/components/subpages/ProjectDetail";
import { getProject, PROJECTS } from "@/content/projects";

export function generateStaticParams() {
  return Object.keys(PROJECTS).map(slug => ({ slug }));
}

export default async function Page({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const project = getProject(slug);

  if (!project) notFound();

  return <ProjectDetail project={project} />;
}
