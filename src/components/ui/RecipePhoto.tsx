import { useEffect, useState } from "react"
import type { RecipePhoto as Photo } from "../../model/types"
import { photoObjectUrl } from "../../model/photos"

type Props = {
  photo: Photo
  className?: string
  alt?: string
}

/** Stored bytes become a blob URL for as long as the image is on screen. */
export function RecipePhoto({ photo, className, alt = "" }: Props) {
  const [url, setUrl] = useState<string>()

  // The URL is created in the effect rather than during render so that its
  // revoke is paired with a create: StrictMode runs setup → cleanup → setup,
  // and a memoised URL would be revoked on that first cleanup and never remade.
  useEffect(() => {
    const objectUrl = photoObjectUrl(photo)
    // oxlint-disable-next-line react/set-state-in-effect
    setUrl(objectUrl)
    return () => URL.revokeObjectURL(objectUrl)
  }, [photo])

  if (!url) return null
  return <img className={className} src={url} alt={alt} />
}
