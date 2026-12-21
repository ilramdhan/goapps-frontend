"use client"

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { PageHeader } from "@/components/common/page-header"
import { EmptyState } from "@/components/common"
import { ShieldAlert } from "lucide-react"
import { ProcessTypeTab, ClassificationTab, MaterialTypeTab } from "@/components/finance/kyp/master"
import { usePermissionContext } from "@/providers/permission-provider"

export default function KypMasterPageClient() {
  const { hasPermission } = usePermissionContext()

  if (!hasPermission("finance.kyp.master.view")) {
    return (
      <div className="space-y-6">
        <PageHeader title="KYP Master" subtitle="Process types, classifications and material types used by KYP documents" />
        <EmptyState icon={ShieldAlert} title="Access denied" description="You do not have permission to view KYP master data." />
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <PageHeader title="KYP Master" subtitle="Process types, classifications and material types used by KYP documents" />
      <Card>
        <CardHeader>
          <CardTitle className="text-sm font-semibold">Master Data</CardTitle>
          <CardDescription>Codes are upper-case and cannot be changed after creation. Deactivating hides an item from new KYPs; existing KYPs keep it.</CardDescription>
        </CardHeader>
        <CardContent>
          <Tabs defaultValue="process-type" className="space-y-4">
            <TabsList>
              <TabsTrigger value="process-type">Process Type</TabsTrigger>
              <TabsTrigger value="classification">Classification</TabsTrigger>
              <TabsTrigger value="material-type">Material Type</TabsTrigger>
            </TabsList>
            <TabsContent value="process-type"><ProcessTypeTab /></TabsContent>
            <TabsContent value="classification"><ClassificationTab /></TabsContent>
            <TabsContent value="material-type"><MaterialTypeTab /></TabsContent>
          </Tabs>
        </CardContent>
      </Card>
    </div>
  )
}
