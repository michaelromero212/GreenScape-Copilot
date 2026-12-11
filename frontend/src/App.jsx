import { useState } from 'react'
import { useRAG } from './hooks/useRAG'
import ChatInterface from './components/ChatInterface'
import SourceCards from './components/SourceCards'
import AIConnectionStatus from './components/AIConnectionStatus'
import HowItWorks from './components/HowItWorks'
import CustomerReply from './components/CustomerReply'
import CopyButton from './components/CopyButton'
import Logo from './components/Logo'
import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'

function App() {
    const { query, isLoading, error, result } = useRAG()
    const [queryInput, setQueryInput] = useState('')
    const [view, setView] = useState('ask')

    const handleQuery = async (queryText) => {
        setQueryInput(queryText)
        await query(queryText)
    }

    const handleNewQuestion = () => {
        setQueryInput('')
    }

    const isEmpty = !result && !isLoading && !error
    const guideCount = result?.sources
        ? new Set(result.sources.map(s => s.source)).size
        : 0

    return (
        <div className="app">
            {/* Header */}
            <header className="app-header">
                <div className="header-content">
                    <div className="header-title">
                        <Logo />
                        <div>
                            <h1>GreenScape Copilot</h1>
                            <p className="header-subtitle">Lawn &amp; Landscape Team Assistant</p>
                        </div>
                    </div>
                    <div className="header-status">
                        <nav className="header-nav">
                            <button
                                className={`header-nav-btn ${view === 'ask' ? 'active' : ''}`}
                                onClick={() => setView('ask')}
                            >
                                Ask
                            </button>
                            <button
                                className={`header-nav-btn ${view === 'how' ? 'active' : ''}`}
                                onClick={() => setView('how')}
                            >
                                How it works
                            </button>
                        </nav>
                        <AIConnectionStatus provider="gemini" />
                    </div>
                </div>
            </header>

            {/* Main Content */}
            {view === 'how' ? (
                <main className="app-main">
                    <HowItWorks onTryIt={() => setView('ask')} />
                </main>
            ) : (
            <main className="app-main">
                {isEmpty && (
                    <section className="hero">
                        <span className="hero-eyebrow">For the front desk, schedulers &amp; crews</span>
                        <h2>Answer any customer question in seconds, straight from our own guides.</h2>
                        <p>
                            Ask it the way the customer asked you. Get a clear answer, see exactly
                            which guide it came from, and send a friendly reply with one click.
                        </p>
                    </section>
                )}

                {/* Query Card */}
                <ChatInterface
                    onQuery={handleQuery}
                    isLoading={isLoading}
                    error={error}
                    followUpQuestions={result?.follow_up_questions}
                    queryInput={queryInput}
                    setQueryInput={setQueryInput}
                    showNewQuestionButton={!!result}
                    onNewQuestion={handleNewQuestion}
                />

                {/* Answer Display */}
                {result && !isLoading && (
                    <div className="answer-section">
                        <div className="answer-header">
                            <div className="answer-header-left">
                                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                    <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
                                </svg>
                                <h3>Answer</h3>
                                {guideCount > 0 && (
                                    <span className="trust-badge" title="This answer only uses information from these company documents">
                                        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                                            <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
                                            <polyline points="9 12 11 14 15 10" />
                                        </svg>
                                        From {guideCount} company {guideCount === 1 ? 'guide' : 'guides'}
                                    </span>
                                )}
                            </div>
                            <CopyButton text={result.answer} label="Copy" />
                        </div>
                        <div className="answer-content">
                            <div className="answer-text markdown-body">
                                <ReactMarkdown remarkPlugins={[remarkGfm]}>
                                    {result.answer}
                                </ReactMarkdown>
                            </div>

                            <div className="answer-meta">
                                <span>Answered by {result.provider === 'gemini' ? 'Google Gemini' : result.provider}</span>
                                {result.processing_time_ms && (
                                    <span>{(result.processing_time_ms / 1000).toFixed(1)}s</span>
                                )}
                            </div>

                            <CustomerReply question={result.query} answer={result.answer} />
                        </div>

                        {/* Sources */}
                        {result.sources && result.sources.length > 0 && (
                            <SourceCards sources={result.sources} provider={result.provider} />
                        )}
                    </div>
                )}

                {/* Empty State */}
                {isEmpty && (
                    <div className="empty-state">
                        <QuickActions onSelect={setQueryInput} />
                        <div className="value-points">
                            <ValuePoint
                                title="Instant answers"
                                body="No more putting customers on hold to track down the owner."
                                icon={<path d="M13 2 3 14h9l-1 8 10-12h-9l1-8z" />}
                            />
                            <ValuePoint
                                title="Shows its sources"
                                body="Every answer links to the guide it came from, so anyone can double-check."
                                icon={<><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" /><polyline points="14 2 14 8 20 8" /></>}
                            />
                            <ValuePoint
                                title="Ready-to-send replies"
                                body="Turn any answer into a friendly text or email for the customer."
                                icon={<><path d="M22 2 11 13" /><path d="M22 2 15 22l-4-9-9-4 20-7z" /></>}
                            />
                        </div>
                    </div>
                )}

                {/* Loading State */}
                {isLoading && (
                    <div className="loading-card" aria-live="polite">
                        <p className="loading-text">
                            <span className="loading-spinner spinner-sm" />
                            Searching our guides and writing a clear answer...
                        </p>
                        <div className="skeleton-line" style={{ width: '92%' }} />
                        <div className="skeleton-line" style={{ width: '78%' }} />
                        <div className="skeleton-line" style={{ width: '64%' }} />
                    </div>
                )}
            </main>
            )}

            {/* Footer */}
            <footer className="app-footer">
                <div className="footer-content">
                    <p>GreenScape Copilot · Answers come only from GreenScape&apos;s own guides and policies</p>
                </div>
            </footer>
        </div>
    )
}

function ValuePoint({ title, body, icon }) {
    return (
        <div className="value-point">
            <span className="value-icon" aria-hidden="true">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    {icon}
                </svg>
            </span>
            <h4>{title}</h4>
            <p>{body}</p>
        </div>
    )
}

function QuickActions({ onSelect }) {
    const quickQueries = [
        "How long until my lawn is safe for pets after a treatment?",
        "When is the best time to overseed a lawn?",
        "Why do sprinkler systems need to be winterized?",
        "How often should I water my lawn?",
    ]

    return (
        <div className="quick-actions">
            <p className="quick-actions-title">Try a question customers ask all the time</p>
            <div className="quick-actions-list">
                {quickQueries.map((q, i) => (
                    <button key={i} className="quick-action-btn" onClick={() => onSelect(q)}>
                        {q}
                    </button>
                ))}
            </div>
        </div>
    )
}

export default App
