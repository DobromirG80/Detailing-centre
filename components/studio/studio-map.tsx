'use client'

import { useState, type ReactNode } from 'react'
import { Button } from '@/components/ui/button'
import { inquiryCopy } from '@/config/site'

export function StudioMap({ src, title, children }: { src: string; title: string; children?: ReactNode }) {
  const [active, setActive] = useState(false)

  return (
    <div className="inquiry-map">
      {active ? (
        <iframe src={src} title={title} referrerPolicy="no-referrer" ref={(frame) => { frame?.focus() }} />
      ) : (
        <>
          {children}
          <Button type="button" className="relative min-h-11" onClick={() => setActive(true)}>
            {inquiryCopy.loadMap}
          </Button>
        </>
      )}
    </div>
  )
}
