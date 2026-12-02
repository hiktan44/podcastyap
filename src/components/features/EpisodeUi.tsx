'use client'

import { Loader } from 'lucide-react'

export function CenterLoader() {
  return (
    <div className="flex min-h-[30vh] items-center justify-center" role="status">
      <Loader size={28} className="animate-spin text-primary" aria-hidden="true" />
      <span className="sr-only">Yükleniyor</span>
    </div>
  )
}

export function Notice({ title, text, children }: { title: string; text: string; children?: React.ReactNode }) {
  return (
    <div className="mx-auto mt-10 max-w-lg rounded-lg bg-secondary p-8 text-center">
      <h1 className="mb-2 text-2xl font-bold">{title}</h1>
      <p className="mb-6 text-gray-300">{text}</p>
      {children}
    </div>
  )
}
