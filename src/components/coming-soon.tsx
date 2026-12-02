import type { LucideIcon } from "lucide-react";
import { Badge } from "@/components/ui/badge";

export function ComingSoon({
  icon: Icon,
  phase,
  features,
}: {
  icon: LucideIcon;
  phase: string;
  features: string[];
}) {
  return (
    <div className="rounded-xl border border-dashed bg-background p-8 sm:p-12">
      <div className="mx-auto max-w-lg text-center">
        <span className="mx-auto grid size-12 place-items-center rounded-full bg-primary/10 text-primary">
          <Icon className="size-6" />
        </span>
        <Badge variant="secondary" className="mt-4">
          {phase}
        </Badge>
        <p className="mt-3 text-sm text-muted-foreground">Tính năng này đang được xây dựng gồm:</p>
        <ul className="mt-4 space-y-2 text-left text-sm">
          {features.map((f) => (
            <li key={f} className="flex gap-2">
              <span className="mt-2 size-1.5 shrink-0 rounded-full bg-primary" />
              {f}
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
