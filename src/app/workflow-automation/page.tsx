'use client'

import { Suspense } from 'react'
import CategoryPage from '@/components/pages/CategoryPage'

export default function WorkflowAutomation() {
  return (
    <Suspense fallback={<div>Loading...</div>}>
      <CategoryPage category="Workflow Automation" />
    </Suspense>
  )
} 