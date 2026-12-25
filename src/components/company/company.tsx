import type { ComponentType, SVGProps } from 'react'
import type { ImageMetadata } from 'astro'

interface Props {
  name: string
  logo?: ImageMetadata
  /** inlined mark (see logos.tsx) — used where the logo is a single colour
      that must follow the light/dark brand colours, which an <img> SVG can't */
  mark?: ComponentType<SVGProps<SVGSVGElement> & { 'data-logo'?: string }>
}

export function Company({ name, logo, mark: Mark }: Props) {
  return (
    <>
      {Mark && <Mark data-logo={name} />}
      {!Mark && logo?.src && <img src={logo.src} alt={`Logo for ${name}`} data-logo={name} style={{
        display: 'inline-block',
        verticalAlign: 'middle'
      }} />}
      <span className={name.replace(/\s/g, '-').toLowerCase()}>{name}</span>
    </>
  )
}
