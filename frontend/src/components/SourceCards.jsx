import { useState } from 'react'

/**
 * Source Cards Component
 *
 * Shows which company documents the answer came from, how closely each one
 * matched the question, and an optional one-click AI summary of each passage.
 */

const ACRONYMS = new Set(['faq', 'sop', 'hoa'])

// Turn a file name like "fertilization_weed_control.md" into "Fertilization Weed Control".
function prettySource(source = '') {
    return source
        .replace(/\.(md|txt|ipynb)$/i, '')
        .split(/[_-]+/)
        .map(w => ACRONYMS.has(w.toLowerCase())
            ? w.toUpperCase()
            : w.charAt(0).toUpperCase() + w.slice(1))
        .join(' ')
}

// Strip markdown symbols (headings, quotes, bold, bullets) so excerpts read as plain sentences.
function plainExcerpt(text = '') {
    return text
        .replace(/(^|\s)#{1,6}\s+/g, '$1')
        .replace(/(^|\n)\s*>\s*/g, '$1')
        .replace(/\*\*|__|`/g, '')
        .replace(/(^|\n)\s*[-*]\s+/g, '$1')
        .replace(/\s+/g, ' ')
        .trim()
}

function matchLabel(score) {
    if (score >= 0.6) return 'Strong match'
    if (score >= 0.45) return 'Good match'
    return 'Related'
}

function SourceCards({ sources, provider = 'gemini' }) {
    const [analyzing, setAnalyzing] = useState({})
    const [analyses, setAnalyses] = useState({})

    if (!sources || sources.length === 0) {
        return null
    }

    const analyzeDocument = async (index, text) => {
        setAnalyzing(prev => ({ ...prev, [index]: true }))

        try {
            const response = await fetch('/api/analyze', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ text, provider })
            })

            if (!response.ok) {
                throw new Error('Analysis failed')
            }

            const data = await response.json()
            setAnalyses(prev => ({ ...prev, [index]: data }))
        } catch (err) {
            console.error('Error analyzing document:', err)
            setAnalyses(prev => ({
                ...prev,
                [index]: {
                    summary: 'Analysis failed. Please try again.',
                    tags: [],
                    complexity: 'unknown'
                }
            }))
        } finally {
            setAnalyzing(prev => ({ ...prev, [index]: false }))
        }
    }

    return (
        <div className="sources-section">
            <h4 className="sources-header">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                    <polyline points="14 2 14 8 20 8" />
                </svg>
                Where this answer came from
            </h4>
            <div className="sources-list">
                {sources.map((source, index) => {
                    const score = source.relevance_score
                    const hasScore = typeof score === 'number'
                    const analysis = analyses[index]

                    return (
                        <div key={index} className="source-card">
                            <div className="source-top">
                                <div className="source-title">
                                    <span className="source-name">{prettySource(source.source)}</span>
                                    <span className="source-file">{source.source}</span>
                                </div>
                                {hasScore && (
                                    <div className="source-match" title={`Similarity score: ${score.toFixed(2)}`}>
                                        <span className="source-match-label">
                                            {matchLabel(score)} · {Math.round(score * 100)}%
                                        </span>
                                        <span className="source-match-bar">
                                            <span style={{ width: `${Math.round(score * 100)}%` }} />
                                        </span>
                                    </div>
                                )}
                            </div>

                            <p className="source-excerpt">{plainExcerpt(source.content)}</p>

                            {!analysis && (
                                <button
                                    className="analyze-btn"
                                    onClick={() => analyzeDocument(index, source.content)}
                                    disabled={analyzing[index]}
                                >
                                    {analyzing[index] ? (
                                        <>
                                            <span className="loading-spinner spinner-xs" />
                                            Summarizing...
                                        </>
                                    ) : (
                                        <>
                                            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                                <path d="M12 3l1.9 5.8L20 10l-6.1 1.2L12 17l-1.9-5.8L4 10l6.1-1.2z" />
                                            </svg>
                                            Summarize with AI
                                        </>
                                    )}
                                </button>
                            )}

                            {analysis && (
                                <div className="analysis-box">
                                    <div className="analysis-head">
                                        <span>AI summary</span>
                                        {analysis.complexity && analysis.complexity !== 'unknown' && (
                                            <span className={`complexity-pill complexity-${analysis.complexity}`}>
                                                {analysis.complexity}
                                            </span>
                                        )}
                                    </div>
                                    <p>{analysis.summary}</p>
                                    {analysis.tags && analysis.tags.length > 0 && (
                                        <div className="analysis-tags">
                                            {analysis.tags.map((tag, tagIndex) => (
                                                <span key={tagIndex} className="analysis-tag">{tag}</span>
                                            ))}
                                        </div>
                                    )}
                                </div>
                            )}
                        </div>
                    )
                })}
            </div>
        </div>
    )
}

export default SourceCards
