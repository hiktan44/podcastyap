'use client'

import { Suspense } from 'react'
import CategoryPage from '@/components/pages/CategoryPage'

export default function GrowthMarketing() {
  return (
    <Suspense fallback={<div>Loading...</div>}>
      <CategoryPage category="Growth & Marketing" />
    </Suspense>
  )
} 