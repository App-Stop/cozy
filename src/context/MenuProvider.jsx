import { useMemo, useState } from 'react'
import { MenuContext } from './menu'
import { useFulfilment } from './location'
import { useConfig } from './config'
import { menuApi } from '../services/endpoints'
import { useRequest } from '../hooks/useRequest'

// The bakery's menu for the chosen branch (or the whole menu before one is
// chosen), in the language picked. Search filters it on the page.
const MenuProvider = ({ children }) => {
  const { branch } = useFulfilment()
  const { language } = useConfig()
  const branchId = branch?.id ?? null
  const [query, setQuery] = useState('')

  const request = useRequest(() => menuApi.menu(branchId ?? undefined), [branchId, language])

  const value = useMemo(() => {
    const categories = request.data?.categories ?? []
    const products = {}
    categories.forEach((category) =>
      category.products.forEach((product) => {
        products[product.id] = { ...product, categoryId: category.id }
      }),
    )

    const term = query.trim().toLowerCase()
    const searchResults = term
      ? Object.values(products).filter(
          (product) =>
            product.name.toLowerCase().includes(term) || product.description?.toLowerCase().includes(term),
        )
      : null

    return {
      categories,
      products,
      branchName: request.data?.branch?.name ?? null,
      loading: request.loading && !request.data,
      error: request.error,
      reload: request.reload,
      getProduct: (id) => products[id] ?? null,
      query,
      setQuery,
      searchResults,
    }
  }, [request.data, request.loading, request.error, request.reload, query])

  return <MenuContext.Provider value={value}>{children}</MenuContext.Provider>
}

export default MenuProvider
