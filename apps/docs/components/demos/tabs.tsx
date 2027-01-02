"use client"

import { Tabs, TabsContent, TabsList, TabsTrigger } from "@charlotte-ui/tabs"

export default function TabsDemo() {
  return (
    <Tabs defaultValue="preview" className="w-full max-w-sm">
      <TabsList>
        <TabsTrigger value="preview">Preview</TabsTrigger>
        <TabsTrigger value="code">Code</TabsTrigger>
        <TabsTrigger value="history">History</TabsTrigger>
      </TabsList>
      <TabsContent value="preview" className="text-sm">
        The latest build, as visitors will see it.
      </TabsContent>
      <TabsContent value="code" className="text-sm">
        The source behind this build.
      </TabsContent>
      <TabsContent value="history" className="text-sm">
        Every build from the last 30 days.
      </TabsContent>
    </Tabs>
  )
}
