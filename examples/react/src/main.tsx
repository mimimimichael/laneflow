import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { PhotoStream } from './PhotoStream.tsx'
import { Storefront } from './Storefront.tsx'
import './styles.css'

const mount = (id: string, element: React.ReactNode) => {
  const host = document.getElementById(id)
  if (host) createRoot(host).render(<StrictMode>{element}</StrictMode>)
}

mount('storefront', <Storefront />)
mount('photos', <PhotoStream />)
