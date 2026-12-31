import { redirect } from "next/navigation";

export default async function ProjectElementsPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  redirect(`/project/${id}`);
}
