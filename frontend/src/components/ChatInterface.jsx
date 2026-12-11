/**
 * Chat Interface Component
 *
 * The question box, plus error state and AI-suggested follow-up questions.
 */
function ChatInterface({
    onQuery,
    isLoading,
    error,
    followUpQuestions,
    queryInput,
    setQueryInput,
    showNewQuestionButton,
    onNewQuestion
}) {
    const handleSubmit = (e) => {
        e.preventDefault()
        if (queryInput && queryInput.trim() && !isLoading) {
            onQuery(queryInput.trim())
        }
    }

    const handleFollowUpClick = (question) => {
        setQueryInput(question)
        onQuery(question)
    }

    return (
        <div className="query-card">
            <h2>What does the customer want to know?</h2>
            <form className="query-form" onSubmit={handleSubmit}>
                <input
                    type="text"
                    className="query-input"
                    value={queryInput || ''}
                    onChange={(e) => setQueryInput(e.target.value)}
                    placeholder="e.g., How long until my lawn is safe for pets after a treatment?"
                    disabled={isLoading}
                    aria-label="Enter your question"
                />
                <button
                    type="submit"
                    className={`query-button ${isLoading ? 'loading' : ''}`}
                    disabled={isLoading || !queryInput || !queryInput.trim()}
                >
                    {isLoading ? (
                        <>
                            <span className="loading-spinner spinner-sm spinner-on-dark" />
                            Thinking...
                        </>
                    ) : (
                        <>
                            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                <circle cx="11" cy="11" r="8" />
                                <line x1="21" y1="21" x2="16.65" y2="16.65" />
                            </svg>
                            Ask
                        </>
                    )}
                </button>

                {showNewQuestionButton && !isLoading && (
                    <button type="button" onClick={onNewQuestion} className="new-question-button">
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                            <path d="M12 5v14M5 12h14" />
                        </svg>
                        New
                    </button>
                )}
            </form>

            {error && (
                <div className="error-message">
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                        <circle cx="12" cy="12" r="10" />
                        <line x1="12" y1="8" x2="12" y2="12" />
                        <line x1="12" y1="16" x2="12.01" y2="16" />
                    </svg>
                    {error}
                </div>
            )}

            {followUpQuestions && followUpQuestions.length > 0 && !isLoading && (
                <div className="followups">
                    <h3 className="followups-title">Customers often ask next</h3>
                    <div className="followups-list">
                        {followUpQuestions.map((question, index) => (
                            <button
                                key={index}
                                className="followup-btn"
                                onClick={() => handleFollowUpClick(question)}
                            >
                                <span>{question}</span>
                                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                                    <path d="M5 12h14M13 6l6 6-6 6" />
                                </svg>
                            </button>
                        ))}
                    </div>
                </div>
            )}
        </div>
    )
}

export default ChatInterface
