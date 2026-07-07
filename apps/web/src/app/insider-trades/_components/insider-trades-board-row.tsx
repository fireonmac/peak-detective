import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip.tsx";
import { cn } from "@/lib/utils.ts";
import type { BoardRowViewModel } from "../_lib/view-model.ts";

const amountToneClassNames = {
  excluded: "text-muted-foreground",
  purchase: "text-success",
  sale: "text-destructive",
} as const;
const reasonToneClassNames = {
  excluded: "text-muted-foreground",
  purchase: "text-success",
  sale: "text-destructive",
} as const;

export function BoardRows({
  gridClassName,
  rows,
}: {
  gridClassName: string;
  rows: BoardRowViewModel[];
}) {
  return (
    <TooltipProvider>
      <div className="divide-y divide-border bg-background">
        {rows.map((row) => (
          <BoardRow gridClassName={gridClassName} key={row.id} row={row} />
        ))}
      </div>
    </TooltipProvider>
  );
}

function BoardRow({
  gridClassName,
  row,
}: {
  gridClassName: string;
  row: BoardRowViewModel;
}) {
  return (
    <div
      className={cn(
        "grid min-h-14 items-center gap-3 px-4 py-2 text-sm sm:px-5",
        gridClassName,
      )}
    >
      <span className="flex min-w-0 items-center font-medium text-foreground">
        <span className="flex min-w-0 flex-col leading-tight">
          <span className="truncate">{row.companyName}</span>
          <span className="truncate text-xs font-normal text-muted-foreground">
            {row.ticker} · {row.listingMarket}
          </span>
        </span>
      </span>
      <span className="min-w-0 truncate text-muted-foreground">{row.owner}</span>
      <span className={cn("min-w-0 truncate tabular-nums", amountToneClassNames[row.scaleTone])}>
        {row.amount}
      </span>
      <span
        className={cn(
          "min-w-0 truncate font-semibold",
          reasonToneClassNames[row.reasonTone],
        )}
      >
        {row.reasonLabel}
      </span>
      <Tooltip>
        <TooltipTrigger asChild>
          <span
            aria-label={`거래일 ${row.transactionDateTitle}`}
            className="inline-flex w-fit justify-self-start tabular-nums text-muted-foreground"
            tabIndex={0}
          >
            {row.transactionDateLabel}
          </span>
        </TooltipTrigger>
        <TooltipContent align="center" side="top">
          {row.transactionDateTitle}
        </TooltipContent>
      </Tooltip>
    </div>
  );
}
