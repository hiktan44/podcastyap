'use client'

import { Search } from 'lucide-react'
import { useSearchParams, useRouter, usePathname } from 'next/navigation'
import { useCallback, useState, useEffect } from 'react'

export default function SearchBar() {
  const searchParams = useSearchParams()
  const pathname = usePathname()
  const router = useRouter()
  const [searchValue, setSearchValue] = useState(searchParams.get('query') ?? '')

  const createQueryString = useCallback(
    (updates: Record<string, string>) => {
      const params = new URLSearchParams(searchParams)
      Object.entries(updates).forEach(([name, value]) => {
        if (value) {
          params.set(name, value)
        } else {
          params.delete(name)
        }
      })
      return params.toString()
    },
    [searchParams]
  )

  useEffect(() => {
    const timeoutId = setTimeout(() => {
      const queryString = createQueryString({
        query: searchValue
      })
      router.push(pathname + (queryString ? '?' + queryString : ''))
    }, 300)

    return () => clearTimeout(timeoutId)
  }, [searchValue, pathname, router, createQueryString])

  return (
    <div className="w-full max-w-xs">
      <div className="relative">
        <input
          type="text"
          placeholder="Search podcasts..."
          value={searchValue}
          onChange={(e) => setSearchValue(e.target.value)}
          className="w-full px-4 py-2 pl-10 text-gray-300 bg-gray-800/50 border border-gray-700 rounded-lg focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary"
        />
        <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-gray-500" />
      </div>
    </div>
  )
} 