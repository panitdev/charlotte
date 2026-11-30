"use client"

import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@charlotte-ui/labs/collapsible"

export default function CollapsibleDemo() {
  return (
    <div className="min-h-40 w-72 max-w-full">
      <Collapsible>
        <CollapsibleTrigger fullWidth>Delivery details</CollapsibleTrigger>
        <CollapsibleContent>
          <p className="text-sm text-muted-foreground">
            Orders ship within two business days. Tracking is emailed once your
            order ships.
          </p>
        </CollapsibleContent>
      </Collapsible>
    </div>
  )
}
