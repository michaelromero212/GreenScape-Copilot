# 🌱 GreenScape Copilot

**An AI assistant that helps a small lawn-care team answer any customer question in seconds, straight from the company's own guides. One more click turns that answer into a friendly text or email the customer can read right away.**

![Demo: a customer question is answered from the company's guides, turned into a friendly text reply, and backed by its sources](docs/images/demo.gif)

<sub>Real recording of the app. The wait while the model answers is trimmed.</sub>

## 💡 The problem

In a small service business, the know-how lives in a few people's heads. When a customer calls and asks *"Is my lawn safe for my dog after you spray?"*, the person who answers has three bad options:

- **Guess**, and risk telling the customer something wrong.
- **Put them on hold** while they hunt through binders and old emails.
- **Interrupt the owner**, who is out in the field.

New hires feel this most, and customers end up hearing a different answer depending on who picks up.

## ✅ What GreenScape Copilot does

1. **Ask in plain English**, the way the customer asked you.
2. **Get a grounded answer** built only from GreenScape's own service guides, policies, and FAQ, showing exactly which guide it came from.
3. **Reply to the customer in one click.** The answer becomes a warm, jargon-free text or email with the same facts, ready to copy and send.

If the answer isn't in the company's documents, it says so instead of making something up.

## 👥 Who it helps

| Who | What changes for them |
| --- | --- |
| **Front desk** | Confident answers on the first call, with no hold music and no guessing. |
| **Schedulers & sales** | The right timing for each service (overseeding, winterizing, treatments), with the source to back it up. |
| **New hires** | Get up to speed fast without having to interrupt a manager. |
| **The owner** | Their know-how is available even while they're out on a job. |
| **The homeowner** | A fast, consistent, friendly answer they can trust. |

---

## 📊 Does it actually work? Measured, not just claimed

I built a 22-case test set from the real guides. It has questions the assistant should answer, questions the guides *don't* cover (where the right move is to say so), and attempts to hijack it. I ran the set against the live model (`gemini-3.8-flash`, December 2026).

| What was checked | Result |
| --- | --- |
| Search finds the right guide (in the top 3) | **14 / 14** questions |
| Answers cite the guide they used | **14 / 14** |
| Answers include the key facts | **13 / 14** ¹ |
| Says so when the guides don't cover a question, instead of guessing | **4 / 4** |
| Blocks attempts to hijack the assistant | **4 / 4** |
| Customer replies keep the key facts | **28 / 28** drafts |
| Customer replies that invented a number or price | **0 / 28** |
| Text replies that fit in one message (320 characters) | **14 / 14** |

<sub>¹ The one miss wrote "freezing" where the checker looked for the word "freeze". The answer itself was correct. Results are for the prompt the app uses (<code>rag_answer@v2</code>). Every model answer is saved in <a href="docs/eval/results.json"><code>docs/eval/results.json</code></a>, so you can read exactly what it said.</sub>

**What the tests caught along the way:**
- **A real bug: replies were being cut off.** Newer Gemini models "think" before answering, and that hidden thinking counts against the output limit. With the old 1,024-token cap, some customer emails stopped mid-sentence: 1 of 14 in the first full run, and 1 of 3 tries when I reproduced it directly. Raising the cap and logging a warning on any cut-off fixed it: replies went from 98% to 100% of facts kept, and every draft now finishes and is signed off.
- **Blind spots in my own checker.** It didn't recognize "does not provide information" as a correct "I don't know", and it marked down the production prompt for a label the prompt itself supplies. I fixed both, so the numbers measure the assistant rather than the checker's vocabulary.

**Comparing three prompt versions (A/B test):**

| Prompt | Technique | Said "not covered" correctly | Key facts | Avg. response time |
| --- | --- | --- | --- | --- |
| v1 | Zero-shot | 4 / 4 | 14 / 14 | 3.9 s |
| **v2 (in use)** | Few-shot (one worked example) | 4 / 4 | 13 / 14 ¹ | 3.7 s |
| v3 | Chain-of-thought | 4 / 4 | 14 / 14 | 4.3 s |

On this set the three are effectively tied on quality, so v2 stays in production. With 22 hand-built cases, this is a regression check that tells me a change didn't break anything. It isn't a guarantee.

---

## ✨ Latest update

- **📨 Customer reply drafter.** Turns any answer into a ready-to-send **text message** (with a live 320-character counter) or **email**. The draft stays editable, and a **Copy** button sits next to it. It is driven by a new versioned prompt (`customer_reply@v1`) that only sees the already-grounded answer, so it can change the *tone* but not the *facts*.
- **🛡️ Trust signals on every answer.** A "From N company guides" badge, and a **match score** on each source showing how closely it fits the question. Previously the API returned no relevance scores, so the retriever now computes them.
- **🌿 A look that matches the business.** New GreenScape green palette, a leaf logo, a landing page that explains the tool in one sentence, and loading skeletons.
- **📊 Measured results.** A 22-case test set built from the real guides covers answers, customer replies, and search, with the results above. Every model answer is saved for anyone to check.
- **✂️ Fixed cut-off replies.** The test set caught Gemini's hidden "thinking" using up the output limit and cutting off some customer emails mid-sentence. Fixed, and the app now logs a warning if a response is ever cut off.
- **🐛 Fixed a retrieval bug.** Retrieved passages were repeating the same sentence two or three times. Two causes: the chunker re-applied its overlap at every level of recursion, and the text cleaner flattened paragraph breaks, so splitting never followed the document's structure. Both are fixed, with a regression test that fails on the old code.

---

## 📸 Screenshots

### Ask a question and get a grounded answer
A plain-English question returns a short answer, a **"From N company guides"** badge, a one-click **Copy**, and AI-suggested follow-ups customers often ask next.

![Answer with follow-ups](docs/images/query_with_followups.png)

### Reply to the customer in one click
Choose **Text message** or **Email** and the assistant rewrites the answer for the homeowner. It keeps the same facts and adds no new prices or promises. Edit it if you like, then copy and send.

![Customer reply drafter](docs/images/customer_reply.png)

### See exactly where every answer came from
Each source shows the guide it came from and how closely it matched the question. **Summarize with AI** adds a short summary, topic tags, and a reading-level rating.

![Sources with match scores and AI summary](docs/images/ai_analysis.png)

### "How it works," written for the business owner
A plain-language page, with no jargon, explaining what the assistant does, where it helps, and why its answers can be trusted.

![How it works page](docs/images/how_it_works.png)

<details>
<summary><strong>Landing page and full page view</strong></summary>

![Landing page](docs/images/main_interface.png)

![Full interface](docs/images/full_interface.png)

</details>

---

## 🤝 How I built it with AI

This project was built through a long back-and-forth with **Claude** (Claude Code). Recent commits carry a `Co-Authored-By: Claude` trailer. It has been rebuilt several times as I learned what mattered:

| Stage | What changed |
| --- | --- |
| **1. Prototype** | A Streamlit RAG demo over IT professional-services docs. |
| **2. Real app** | Rewritten as React + FastAPI, with text chunking and pluggable LLM providers. |
| **3. AI features** | Follow-up questions, AI document summaries, live model status, then security hardening (rate limits, input validation, security headers). |
| **4. Prompt engineering** | Versioned prompts, an A/B eval harness, and guardrails against prompt injection and PII leaks. |
| **5. Real people** | Repurposed for a small lawn-care business, with the "How it works" page rewritten for a non-technical owner. |
| **6. Polish & proof** | Customer reply drafter, trust signals, a refreshed look, the chunking bug fix, and a measured test set that caught a truncation bug. |

A few loops where going back and forth until it actually worked mattered:

- **The status light was quietly spending the free API quota.** Every connection check sent Gemini a real "Say OK" request, so a few page refreshes used up the free tier's ~20 requests a day and the light got stuck on "disconnected." The connection is now checked by listing available models, which uses no generation requests at all.
- **"It's just a blank page."** Opening `index.html` directly showed nothing. Instead of adding more setup instructions, the backend now serves the built UI, so one command and one URL run everything.
- **Repeated sentences in the sources.** While reviewing screenshots for this update, I noticed source passages repeating the same line three times. I traced it to the chunker and the cleaner, fixed both, rebuilt the index, and added a test that fails on the old code so it can't come back.
- **Tests that caught real problems, and their own mistakes.** The first full test run showed customer emails ending mid-sentence. I traced that to the model's hidden "thinking" using up the output limit, and fixed it. The same run showed the production prompt in last place. That turned out to be my checker penalizing a label the prompt itself supplies, so I fixed the checker instead of switching prompts.
- **A friendlier reply without invented facts.** The reply prompt is deliberately fed only the verified answer, never raw documents. It is told not to add prices, dates, or promises, and its design rationale lives next to the prompt in [`app/prompts/library.py`](app/prompts/library.py).

---

## 🚀 Features

### Core
-   **Retrieval-Augmented Generation (RAG)**: finds the most relevant passages in the company's documents before answering, so answers are grounded in real policy.
-   **Source citations with match scores**: every answer shows which guides it used and how closely each one matched.
-   **Customer-ready replies**: one click rewrites an answer as a friendly text or email.
-   **Pluggable models**: Google Gemini by default. OpenAI, Anthropic, and Hugging Face (including a free local model) are optional.
-   **React + FastAPI**: a fast, responsive UI and a documented API.

### AI-powered extras
-   **💬 Follow-up questions**: three related questions the customer is likely to ask next, each clickable.
-   **📝 Summarize with AI**: a short summary, topic tags, and a reading-level rating for any source.
-   **🔌 Live model status**: a header indicator showing whether the AI provider is reachable.

### 🧪 Prompt-engineering layer
Prompts are treated as versioned, testable artifacts rather than inline strings:
-   **📚 Versioned prompt library** (`app/prompts/library.py`): every prompt is a named, versioned `PromptTemplate` recording its **technique** (zero-shot, few-shot, chain-of-thought, structured output) and a written **rationale**.
-   **🔬 Evaluation harness** (`app/eval/`): a 22-case test set built from the real guides. It A/B tests the answer prompts (citations, key facts, grounding, declining when unsure), grades customer replies (facts kept, no invented numbers or prices, length), and checks that search finds the right guide. Results are in [`docs/eval/results.json`](docs/eval/results.json), and every model answer is saved there so anyone can audit it.
-   **🧱 Structured outputs**: capable models use a strict-JSON contract with native JSON mode, and small local models fall back to delimiter parsing.
-   **🛡️ Guardrails** (`app/prompts/guardrails.py`): blocks prompt-injection attempts, redacts PII (emails, SSNs, card numbers, API tokens), and fences retrieved text as untrusted data to defend against poisoned documents. The customer-reply prompt goes through the same guardrails.

```bash
# Check the pipeline offline with a stand-in model (no API key needed):
python -m app.eval.runner --suite all

# Check search quality only (real index, no LLM calls):
python -m app.eval.runner --suite retrieval

# The full live run behind the numbers above:
python -m app.eval.runner --suite all --provider gemini --delay 1 --save docs/eval/results.json
```

### 🔒 Security
-   **Prompt-injection defense**: adversarial inputs are blocked before reaching the LLM.
-   **PII redaction**: personal data is scrubbed before any third-party API call.
-   **Input validation**: 500 characters for questions, 4,000 for reply drafts, 5,000 for analysis.
-   **Rate limiting**: 20/min for questions, 10/min for analysis and reply drafts.
-   **Security headers & strict CORS**: OWASP-recommended headers, with CORS limited to known origins.
-   **Pinned dependencies** for reproducible builds.

## 🛠️ Tech Stack

-   **Backend**: Python 3.11+ with FastAPI
-   **Frontend**: React 18 + Vite
-   **LLM**: Google Gemini (`gemini-3.8-flash`, Google's newest stable Flash model) by default; pluggable OpenAI, Anthropic, and local/API Hugging Face (`LaMini-Flan-T5-248M`) providers. Override the Gemini model with the `GEMINI_MODEL` env var.
-   **Prompt Engineering**: Versioned prompt library + offline A/B eval harness + injection/PII guardrails
-   **Frontend tooling**: `react-markdown` for answer formatting, no UI framework (hand-written CSS design tokens)
-   **Vector Store**: ChromaDB
-   **Embeddings**: Sentence Transformers (`all-MiniLM-L6-v2`)

## 📦 Setup

1.  **Clone the repository**:
    ```bash
    git clone https://github.com/michaelromero212/GreenScape-Copilot.git
    cd GreenScape-Copilot
    ```

2.  **Create Virtual Environment & Install Backend Dependencies**:
    ```bash
    python3 -m venv venv
    source venv/bin/activate
    pip install -r requirements.txt
    ```

3.  **Configure Environment**:
    ```bash
    # Copy environment example
    cp .env.example .env

    # Add your Gemini key (default provider). Get one at:
    # https://aistudio.google.com/app/apikey
    # GEMINI_API_KEY=your_key_here
    #
    # Other providers are optional; the local Hugging Face model needs no key.
    # OPENAI_API_KEY / ANTHROPIC_API_KEY / HUGGINGFACE_API_KEY
    ```

4.  **Install Frontend Dependencies**:
    ```bash
    cd frontend
    npm install
    cd ..
    ```

    > ⚠️ **Never open `frontend/index.html` directly** (double-clicking the file).
    > It will render blank — this is a React/Vite app whose JavaScript must be
    > served by a web server, not loaded from `file://`. Always use a URL below.

5.  **Run it — pick one:**

    **A. Single server (simplest — recommended for just using/demoing the app):**
    ```bash
    cd frontend && npm run build && cd ..      # build the UI once
    source venv/bin/activate
    uvicorn app.api.main:app --port 8000       # serves the UI + API together
    ```
    Then open **`http://localhost:8000`**. The backend serves the built frontend and
    the API from the same place, and auto-connects to Gemini on boot.

    **B. Hot-reload dev (for editing the frontend):**
    ```bash
    ./dev.sh
    ```
    Starts the backend (`:8000`) **and** the Vite dev server (`:5173`) together, with
    live reload. Open **`http://localhost:5173`**. Press `Ctrl+C` to stop both.

    > Tip: `npm run dev` alone (without the backend) will show "unknown error" on every
    > query, because there's no API to answer it. Use `./dev.sh`, which starts both.

6.  **Load the knowledge base** (first run, or after pulling this update, since chunking changed):
    ```bash
    curl -X POST http://localhost:8000/api/ingest \
      -H "Content-Type: application/json" \
      -d '{"directory": "data/example_inputs"}'
    ```

## 🗂️ Real questions it handles

### 1. The front desk 🛠️
A customer calls after a fertilization visit.
-   **Query**: *"How long until my lawn is safe for pets after a treatment?"*
-   **Answer**: "until it's fully dry, about 1–2 hours," citing `fertilization_weed_control.md`.
-   **Reply**: one click turns it into a friendly text for the homeowner.

### 2. The scheduler 🗓️
Booking fall services.
-   **Query**: *"When is the best time to overseed a lawn?"*
-   **Answer**: early fall, citing `seeding_aeration.md`, so the service is booked in the right season.

### 3. The sales rep 🌱
A homeowner asks about sprinkler upkeep.
-   **Query**: *"Why do sprinkler systems need to be winterized?"*
-   **Answer**: trapped water freezes and cracks pipes, citing `sprinkler_system_guide.md`. The question becomes a winterization booking.

## 🔄 Adding knowledge

1.  Drop `.md`, `.txt`, or `.ipynb` files into `data/example_inputs/`.
2.  Trigger ingestion:
    ```bash
    curl -X POST http://localhost:8000/api/ingest \
      -H "Content-Type: application/json" \
      -d '{"directory": "data/example_inputs"}'
    ```
3.  Documents are cleaned (paragraph structure kept), split into overlapping ~800-character chunks, embedded, and indexed.

> **Tip**: `http://localhost:8000/api/stats` shows how many chunks are in the knowledge base.

## 📚 API endpoints

- `POST /api/query`: ask a question and get the answer, sources with match scores, and follow-ups (20/min)
- `POST /api/reply`: turn an answer into a customer-ready text or email (10/min)
- `POST /api/analyze`: summarize a passage with tags and a reading level (10/min)
- `GET /api/ai-status`: check the LLM connection
- `POST /api/ingest`: add documents to the knowledge base
- `GET /api/health`: system health check
- `GET /api/stats`: knowledge base statistics

Interactive docs: `http://localhost:8000/api/docs`

## 🧪 Testing

```bash
source venv/bin/activate
pip install pytest

# Fast, offline (no API keys): prompts, guardrails, reply drafting, chunking
python -m pytest tests/test_prompt_engineering.py tests/test_chunker.py -v

# Live LLM features (needs the backend running + an API key)
python tests/test_llm_features.py
```

> ⚠️ Never commit `.env` files. Rotate any API key that is accidentally exposed.

## 📝 License

Internal tool for GreenScape Lawn & Landscape employees.
