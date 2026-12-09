"use client"

import { CSPProvider } from "@base-ui/react/csp-provider"
import { createContext, useContext } from "react"

const NonceContext = createContext<string | undefined>(undefined)

export const NonceProvider = ({
  nonce,
  children,
}: {
  nonce?: string
  children: React.ReactNode
}) => (
  <NonceContext.Provider value={nonce}>
    {/* Base UI injects <style> tags (e.g. when a Select opens); they need the nonce too */}
    <CSPProvider nonce={nonce}>{children}</CSPProvider>
  </NonceContext.Provider>
)

export const useCspNonce = (): string | undefined => useContext(NonceContext)
