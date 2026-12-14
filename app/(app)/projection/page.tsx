import { requireCurrentUserId } from "@/lib/auth/current-user";
import { PageHeader } from "@/components/layout/page-header";
import { ProjectionView } from "@/components/planning/projection-view";
import { loadProjectionData } from "@/lib/application/planning/projection-page-service";
import { pageContent } from "@/lib/content/pt-BR/pages";

export const dynamic = "force-dynamic";

export default async function ProjectionPage() {
  const userId = await requireCurrentUserId();
  const projection = await loadProjectionData({ userId });

  return (
    <div className="grid gap-6">
      <PageHeader content={pageContent.projection} />
      <ProjectionView projection={projection} />
    </div>
  );
}
