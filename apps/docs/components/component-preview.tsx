import { readFile } from "node:fs/promises"
import path from "node:path"

import { ServerCodeBlock } from "fumadocs-ui/components/codeblock.rsc"
import { Tab, Tabs } from "fumadocs-ui/components/tabs"

import ButtonLoading from "./demos/button-loading"
import ButtonSizes from "./demos/button-sizes"
import ButtonVariants from "./demos/button-variants"

/** Keys are file names in `./demos`: the preview and the code share one file. */
const demos = {
  "button-loading": ButtonLoading,
  "button-sizes": ButtonSizes,
  "button-variants": ButtonVariants,
}

export async function ComponentPreview({ name }: { name: keyof typeof demos }) {
  const Demo = demos[name]
  if (!Demo) throw new Error(`Unknown demo: ${name}`)

  // Read at build time; the site is exported statically.
  const code = await readFile(
    path.join(process.cwd(), "components/demos", `${name}.tsx`),
    "utf8"
  )

  return (
    <Tabs items={["Preview", "Code"]}>
      <Tab value="Preview">
        <div className="not-prose flex min-h-40 items-center justify-center rounded-lg bg-background p-6 text-foreground">
          <Demo />
        </div>
      </Tab>
      <Tab value="Code">
        <ServerCodeBlock lang="tsx" code={code.trimEnd()} />
      </Tab>
    </Tabs>
  )
}
