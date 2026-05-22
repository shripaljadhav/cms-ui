import { createContext, useCallback, useContext, useMemo, useState } from 'react'
import {
  readDemoFlowOnlyPreference,
  writeDemoFlowOnlyPreference,
} from '../config/demoFlow'

const DemoFlowContext = createContext(null)

export function DemoFlowProvider({ children }) {
  const [demoFlowOnly, setDemoFlowOnlyState] = useState(() => readDemoFlowOnlyPreference())

  const setDemoFlowOnly = useCallback((value) => {
    setDemoFlowOnlyState(value)
    writeDemoFlowOnlyPreference(value)
  }, [])

  const value = useMemo(
    () => ({
      demoFlowOnly,
      setDemoFlowOnly,
    }),
    [demoFlowOnly, setDemoFlowOnly],
  )

  return <DemoFlowContext.Provider value={value}>{children}</DemoFlowContext.Provider>
}

export function useDemoFlow() {
  const ctx = useContext(DemoFlowContext)
  if (!ctx) {
    throw new Error('useDemoFlow must be used within DemoFlowProvider')
  }
  return ctx
}
