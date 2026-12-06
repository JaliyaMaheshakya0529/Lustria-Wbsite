import { createContext, useContext } from 'react'

export const ShortlistContext = createContext(null)

export default function useShortlist() {
  return useContext(ShortlistContext)
}
