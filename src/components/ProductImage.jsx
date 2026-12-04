import { useState } from 'react'

// A product photo from the API (`photoThumbUrl` in lists, `photoUrl` on the
// product page), or a soft placeholder when there is none or it fails to load.
const ProductImage = ({ src, alt = '', className = '', loading = 'lazy' }) => {
  const [failed, setFailed] = useState(false)

  if (!src || failed) {
    return <span className={`modal-image-placeholder product-image-placeholder ${className}`} aria-hidden={!alt} />
  }

  return <img src={src} alt={alt} className={className} loading={loading} onError={() => setFailed(true)} />
}

export default ProductImage
