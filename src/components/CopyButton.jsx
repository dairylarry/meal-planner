import { useEffect, useState } from 'react'

const COPY = <><rect x="9" y="9" width="12" height="12" rx="2.5" /><path d="M5.5 15H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v.5" /></>
const CHECK = <path d="M4.5 12.5l5 5 10-11" />

// Copies `text`, and says so for two seconds.
export default function CopyButton({ text, label }) {
  const [result, setResult] = useState(null)
  useEffect(() => {
    if (!result) return undefined
    const timer = setTimeout(() => setResult(null), 2000)
    return () => clearTimeout(timer)
  }, [result])
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text)
      setResult('Copied')
    } catch {
      setResult("Couldn't copy")
    }
  }
  return (
    <button className="copy" onClick={copy}>
      <svg viewBox="0 0 24 24" aria-hidden="true">{result === 'Copied' ? CHECK : COPY}</svg>
      <span aria-live="polite">{result ?? label}</span>
    </button>
  )
}
