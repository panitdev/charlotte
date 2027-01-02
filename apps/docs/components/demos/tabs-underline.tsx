"use client"

import { Tabs, TabsContent, TabsList, TabsTrigger } from "@charlotte-ui/tabs"

export default function TabsUnderline() {
  return (
    <Tabs defaultValue="general" className="w-full max-w-md">
      <TabsList variant="underline" className="w-full">
        <TabsTrigger value="general">General</TabsTrigger>
        <TabsTrigger value="members">Members</TabsTrigger>
        <TabsTrigger value="billing">Billing</TabsTrigger>
        <TabsTrigger value="audit" disabled>
          Audit log
        </TabsTrigger>
      </TabsList>
      <TabsContent value="general" className="text-sm">
        Project name, region and visibility.
      </TabsContent>
      <TabsContent value="members" className="text-sm">
        People with access to this project.
      </TabsContent>
      <TabsContent value="billing" className="text-sm">
        Plan, usage and invoices.
      </TabsContent>
    </Tabs>
  )
}
