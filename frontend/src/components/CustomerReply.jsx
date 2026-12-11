import { useEffect, useState } from 'react'
import { draftCustomerReply } from '../api/ragService'
import CopyButton from './CopyButton'

const CHANNELS = [
    { id: 'text', label: 'Text message' },
    { id: 'email', label: 'Email' },
]

const TEXT_LIMIT = 320

/**
 * "Reply to the customer" panel.
 *
 * The answer above is written for staff. This turns it into a warm, plain-English
 * message the homeowner can receive as-is. The model only sees the grounded
 * answer, so it can change the tone but not the facts. Staff can still edit the
 * draft before copying it.
 */
function CustomerReply({ question, answer }) {
    const [channel, setChannel] = useState('text')
    const [draft, setDraft] = useState('')
    const [isDrafting, setIsDrafting] = useState(false)
    const [error, setError] = useState(null)

    // A new answer means any old draft is stale.
    useEffect(() => {
        setDraft('')
        setError(null)
    }, [question, answer])

    const handleDraft = async (nextChannel = channel) => {
        setIsDrafting(true)
        setError(null)
        try {
            const data = await draftCustomerReply(question, answer, nextChannel)
            setDraft(data.reply)
        } catch (err) {
            setError(err.message)
        } finally {
            setIsDrafting(false)
        }
    }

    const handleChannel = (id) => {
        setChannel(id)
        if (draft) handleDraft(id)
    }

    return (
        <div className="reply-panel">
            <div className="reply-head">
                <div className="reply-icon" aria-hidden="true">
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                        <path d="M22 2 11 13" />
                        <path d="M22 2 15 22l-4-9-9-4 20-7z" />
                    </svg>
                </div>
                <div>
                    <h4>Reply to the customer</h4>
                    <p>Turn this answer into a friendly message you can send right away. Same facts, customer-friendly words.</p>
                </div>
            </div>

            <div className="reply-controls">
                <div className="segmented" role="tablist" aria-label="Reply channel">
                    {CHANNELS.map(c => (
                        <button
                            key={c.id}
                            role="tab"
                            aria-selected={channel === c.id}
                            className={`segmented-btn ${channel === c.id ? 'active' : ''}`}
                            onClick={() => handleChannel(c.id)}
                            disabled={isDrafting}
                        >
                            {c.label}
                        </button>
                    ))}
                </div>
                <button
                    className="reply-draft-btn"
                    onClick={() => handleDraft()}
                    disabled={isDrafting}
                >
                    {isDrafting ? (
                        <>
                            <span className="loading-spinner spinner-sm spinner-on-dark" />
                            Writing...
                        </>
                    ) : draft ? 'Rewrite' : 'Draft reply'}
                </button>
            </div>

            {error && <div className="error-message reply-error">{error}</div>}

            {draft && (
                <div className={`reply-draft ${isDrafting ? 'is-stale' : ''}`}>
                    <textarea
                        className="reply-textarea"
                        value={draft}
                        onChange={(e) => setDraft(e.target.value)}
                        rows={channel === 'email' ? 7 : 3}
                        aria-label="Draft customer reply (editable)"
                    />
                    <div className="reply-foot">
                        <span className={`reply-count ${channel === 'text' && draft.length > TEXT_LIMIT ? 'over' : ''}`}>
                            {channel === 'text'
                                ? `${draft.length} / ${TEXT_LIMIT} characters`
                                : 'Editable. Tweak it before you send.'}
                        </span>
                        <CopyButton text={draft} label="Copy message" className="copy-btn-solid" />
                    </div>
                </div>
            )}
        </div>
    )
}

export default CustomerReply
