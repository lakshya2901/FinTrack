import { useState, useEffect } from "react"

/**
 * Debounce a value by the given delay (ms).
 * Returns the debounced value that only updates after
 * the input has stopped changing for `delay` ms.
 */
export function useDebounce<T>(value: T, delay: number = 300): T {
  const [debouncedValue, setDebouncedValue] = useState(value)

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedValue(value), delay)
    return () => clearTimeout(timer)
  }, [value, delay])

  return debouncedValue
}
