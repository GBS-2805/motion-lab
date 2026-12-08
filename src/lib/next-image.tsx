import type { ImgHTMLAttributes } from 'react'

/*
  blocks.so ships some app-router blocks with next/image. This project runs on
  Vite, so a registry file using `next/image` is aliased here instead of being
  edited: the component stays byte-for-byte what the registry installed.
*/
type NextImageProps = {
  src?: string | { src?: string }
  alt?: string
  fill?: boolean
  width?: number
  height?: number
  className?: string
} & Record<string, unknown>

export default function NextImage({
  src,
  alt = '',
  fill,
  width,
  height,
  className,
  ...rest
}: NextImageProps) {
  const url = typeof src === 'string' ? src : src?.src
  const imageProps = rest as ImgHTMLAttributes<HTMLImageElement>
  return (
    <img
      {...imageProps}
      src={url}
      alt={alt}
      width={fill ? undefined : width}
      height={fill ? undefined : height}
      className={[fill ? 'absolute inset-0 h-full w-full object-cover' : '', className]
        .filter(Boolean)
        .join(' ')}
    />
  )
}
