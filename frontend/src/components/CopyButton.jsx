import { useState } from 'react'

/**
 * Small "Copy" button that flips to "Copied!" for a moment after clicking.
 */
function CopyButton({ text, label = 'Copy', className = '' }) {
    const [copied, setCopied] = useState(false)

    const handleCopy = async () => {
        try {
            await navigator.clipboard.writeText(text)
            setCopied(true)
            setTimeout(() => setCopied(false), 1600)
        } catch (err) {
            console.error('Copy failed:', err)
        }
    }

    return (
        <button
            type="button"
            className={`copy-btn ${copied ? 'copied' : ''} ${className}`}
            onClick={handleCopy}
            aria-live="polite"
        >
            {copied ? (
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                    <polyline points="20 6 9 17 4 12" />
                </svg>
            ) : (
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <rect x="9" y="9" width="13" height="13" rx="2" />
                    <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
                </svg>
            )}
            {copied ? 'Copied!' : label}
        </button>
    )
}

export default CopyButton
