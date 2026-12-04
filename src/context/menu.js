import { createContext, useContext } from 'react'

export const MenuContext = createContext(null)

export const useMenu = () => {
  const context = useContext(MenuContext)
  if (!context) throw new Error('useMenu must be used inside <MenuProvider>')
  return context
}

// Products whose sizes or required extras must be chosen on the product page.
export const needsOptions = (product) =>
  Boolean(product?.sizes?.length) || Boolean(product?.addonSets?.some((set) => set.minSelect > 0))
