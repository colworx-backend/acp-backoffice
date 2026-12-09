import { acplusUiClasses } from "@/lib/design-system";

export function PageHeader({
  title,
  subtitle,
}: {
  title: string;
  subtitle: string;
}) {
  return (
    <header className="mb-5 space-y-2">
      <div className={acplusUiClasses.accentBar} />
      <h2 className={acplusUiClasses.pageTitle}>{title}</h2>
      <p className={acplusUiClasses.pageSubtitle}>{subtitle}</p>
    </header>
  );
}
