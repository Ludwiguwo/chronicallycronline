import { art, fallbackArt, type FeedItem } from '@/lib/feeds'

export function FeedImage({ item, index }: { item: FeedItem; index: number }) {
  const fallback = art(fallbackArt[index % fallbackArt.length])
  return (
    <img
      loading="lazy"
      src={item.image || fallback}
      alt=""
      onError={(e) => {
        if (!e.currentTarget.src.includes('/images/art/')) e.currentTarget.src = fallback
      }}
    />
  )
}
