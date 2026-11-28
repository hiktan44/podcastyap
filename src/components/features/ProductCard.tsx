'use client'

import Image from 'next/image'
import { Star, Bookmark } from 'lucide-react'

interface ProductCardProps {
  name: string
  description: string
  image: string
  rating: number
  reviews: number
  bookmarks: number
  tags: string[]
  link: string
}

export default function ProductCard({
  name,
  description,
  image,
  rating,
  reviews,
  bookmarks,
  tags,
  link
}: ProductCardProps) {
  return (
    <div className="bg-secondary border border-border rounded-lg p-4 hover:shadow-lg transition-shadow">
      <div className="flex items-start gap-4">
        <Image
          src={image}
          alt={name}
          width={60}
          height={60}
          className="rounded-lg"
        />
        <div className="flex-1">
          <h3 className="text-lg font-semibold text-foreground">{name}</h3>
          <div className="flex items-center gap-2 mt-1">
            <div className="flex items-center">
              {[...Array(5)].map((_, i) => (
                <Star
                  key={i}
                  className={`w-4 h-4 ${
                    i < rating ? 'fill-[#FFD700] text-[#FFD700]' : 'text-gray-300'
                  }`}
                />
              ))}
            </div>
            <span className="text-sm text-gray-400">({reviews})</span>
          </div>
        </div>
        <button className="flex items-center gap-1 text-gray-400 hover:text-foreground">
          <Bookmark className="w-4 h-4" />
          <span className="text-sm">{bookmarks}</span>
        </button>
      </div>
      
      <p className="mt-3 text-sm text-gray-400">{description}</p>
      
      <div className="flex flex-wrap gap-2 mt-3">
        {tags.map((tag) => (
          <span
            key={tag}
            className="px-2 py-1 text-xs text-primary bg-primary/15 rounded-full"
          >
            {tag}
          </span>
        ))}
      </div>
      
      <div className="flex gap-3 mt-4">
        <a 
          href={link}
          target="_blank"
          rel="noopener noreferrer"
          className="flex-1"
        >
          <button className="w-full px-4 py-2 text-sm font-medium text-white bg-black rounded-lg hover:bg-gray-800">
            Visit
          </button>
        </a>
        <button className="flex-1 px-4 py-2 text-sm font-medium text-foreground bg-secondary border border-border rounded-lg hover:bg-gray-800">
          Get Deal
        </button>
      </div>
    </div>
  )
} 