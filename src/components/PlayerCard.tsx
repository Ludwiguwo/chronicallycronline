import { Link } from 'react-router-dom'
import { BookOpen, ChartNoAxesColumn, ChevronRight, ExternalLink, Images, MapPinned } from 'lucide-react'
import { featuredKinds } from '@/data/player-model.mjs'
import { classImage } from '@/lib/classes'
import { creatorChannel } from '@/lib/channels.mjs'
import { shortDate } from '@/lib/format'
import { featuredPath, type FeaturedPost, type PlayerFields } from '@/lib/player'
import '@/styles/player.css'

const icons = { guides: BookOpen, 'class-tiers': ChartNoAxesColumn, 'beauty-album': Images, 'grind-spots': MapPinned }
export function PostLabel({ post }: { post: FeaturedPost }) {
  const kind = post.kind as keyof typeof icons
  const Icon = icons[kind]
  return (
    <span className="pp-post">
      <Icon size={19} aria-hidden />
      <span>
        <strong>{post.title}</strong>
        <small>
          {featuredKinds[kind]} · PC {post.region} · {shortDate(post.created, true)}
        </small>
      </span>
    </span>
  )
}

export function PlayerCard({
  family,
  fields,
  posts,
  preview = false,
}: {
  family: string
  fields: PlayerFields
  posts: FeaturedPost[]
  preview?: boolean
}) {
  const { className, bio, channel, handle } = fields
  const creator = creatorChannel(channel)
  const Title = preview ? 'h3' : 'h1'
  return (
    <section className={'panel pp-card' + (preview ? ' pp-preview' : '')}>
      <div className="pp-about">
        <img className={className ? 'pp-portrait' : 'pp-crest'} src={classImage(className)} alt="" />
        <div>
          <span className="pp-handle">@{handle || 'your-address'}</span>
          <Title>{family}</Title>
          {className && <span className="pp-class">{className}</span>}
          {bio && <p>{bio}</p>}
          {creator &&
            (preview ? (
              <p className="pp-url">{creator.url}</p>
            ) : (
              <div className="row pp-channel">
                <a href={creator.url} className="cc-inline-link" target="_blank" rel="noopener noreferrer nofollow ugc">
                  {creator.platform} channel <ExternalLink size={14} />
                </a>
                <small className="muted">Unverified</small>
              </div>
            ))}
        </div>
      </div>
      {posts.length > 0 && (
        <div className="pp-posts">
          {preview ? <h4>Featured posts</h4> : <h2>Featured posts</h2>}
          {posts.map((post) =>
            preview ? (
              <PostLabel post={post} key={post.id} />
            ) : (
              <Link key={post.id} to={featuredPath(post)!}>
                <PostLabel post={post} />
                <ChevronRight size={17} aria-hidden />
              </Link>
            ),
          )}
        </div>
      )}
    </section>
  )
}
