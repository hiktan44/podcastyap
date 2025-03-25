'use client'

import { Suspense } from 'react'
import CategoryPage from '@/components/pages/CategoryPage'

export default function BackOffice() {
  return (
    <Suspense fallback={<div>Loading...</div>}>
      <CategoryPage category="Back Office" />
    </Suspense>
  )
} 