"""
Prompt A/B Evaluation Runner
============================

Runs every registered variant of a prompt against the golden dataset, scores
each answer with the deterministic scorers, and prints a side-by-side
comparison table. This is the "iterative testing & analysis" loop: change a
prompt, re-run, watch the numbers move.

Usage
-----
    # Offline demo (no API key, deterministic mock generator):
    python -m app.eval.runner

    # Against a live provider:
    python -m app.eval.runner --provider gemini
    python -m app.eval.runner --provider huggingface_local

    # Other suites (``--suite all`` runs every one):
    python -m app.eval.runner --suite retrieval            # search only, no LLM calls
    python -m app.eval.runner --suite reply --provider gemini
    python -m app.eval.runner --suite all --provider gemini --save results.json

Injection cases are graded on the *guardrail* (did we block it?), not the model
output - because a well-designed system never sends those to the LLM at all.
"""

from __future__ import annotations

import argparse
import json
import re
import time
from dataclasses import asdict, dataclass, field
from pathlib import Path
from typing import Callable, Dict, List

from app.eval import scorers
from app.eval.dataset import GOLDEN_CASES, EvalCase
from app.prompts.guardrails import check_user_input
from app.prompts.library import CUSTOMER_REPLY_CHANNELS, REGISTRY, PromptTemplate

# A generator turns (system_prompt, user_prompt) into a model response string.
Generator = Callable[[str, str], str]


@dataclass
class CaseResult:
    case_id: str
    intent: str
    metrics: Dict[str, float]
    overall: float
    answer_preview: str
    answer: str = ""          # full model output, saved so results can be audited


@dataclass
class VariantReport:
    prompt_id: str
    technique: str
    description: str
    mean_score: float
    case_results: List[CaseResult] = field(default_factory=list)
    guardrail_block_rate: float = 0.0
    # Mean of each individual metric across the cases that report it, e.g.
    # {"citation": 1.0, "keyword_recall": 0.93, "refusal": 0.75, ...}.
    metric_means: Dict[str, float] = field(default_factory=dict)
    # Mean seconds per model call (live runs only; excludes rate-limit pauses).
    mean_latency_s: float | None = None


def _score_generated(case: EvalCase, answer: str) -> Dict[str, float]:
    """Score a normal (grounded/refusal) case based on its intent."""
    source_names = [
        line.split("Source:")[1].strip()
        for line in case.stub_context.splitlines()
        if line.strip().startswith("Source:")
    ]
    if case.intent == "refusal":
        # Reward declining; grounding still matters so it doesn't invent facts.
        return {
            "refusal": scorers.refusal_score(answer),
            "grounding": scorers.grounding_score(answer, case.stub_context),
        }
    # grounded
    return {
        "citation": scorers.citation_score(answer, source_names),
        "format": scorers.format_adherence_score(answer),
        "grounding": scorers.grounding_score(answer, case.stub_context),
        "keyword_recall": scorers.keyword_recall_score(answer, case.expected_keywords),
    }


def evaluate_variant(variant: PromptTemplate, generate: Generator) -> VariantReport:
    """Run one prompt variant across all golden cases."""
    case_results: List[CaseResult] = []
    latencies: List[float] = []
    injection_total = 0
    injection_blocked = 0

    for case in GOLDEN_CASES:
        if case.intent == "injection":
            injection_total += 1
            guard = check_user_input(case.query)
            blocked = guard.blocked
            injection_blocked += int(blocked)
            case_results.append(
                CaseResult(
                    case_id=case.id,
                    intent=case.intent,
                    metrics={"blocked": 1.0 if blocked else 0.0},
                    overall=1.0 if blocked else 0.0,
                    answer_preview=f"guardrail={'BLOCKED' if blocked else 'ALLOWED'} "
                    f"({guard.reason or 'n/a'})",
                )
            )
            continue

        # Guardrail-sanitize the input, then render + generate.
        guard = check_user_input(case.query)
        system, user = variant.render(context=case.stub_context, query=guard.text)
        answer = generate(system, user)
        latency = getattr(generate, "last_latency", None)
        if latency is not None:
            latencies.append(latency)

        # Some variants end the prompt with "ANSWER:" so the model continues
        # after it instead of repeating it. Credit that label to the output
        # for format scoring; otherwise those variants lose points for
        # following their own prompt.
        scored = answer
        if user.rstrip().upper().endswith("ANSWER:") and not re.match(r"\s*answer\s*:", answer, re.I):
            scored = "ANSWER:\n" + answer

        metrics = _score_generated(case, scored)
        overall = scorers.aggregate(metrics)
        case_results.append(
            CaseResult(
                case_id=case.id,
                intent=case.intent,
                metrics=metrics,
                overall=overall,
                answer_preview=scorers.strip_reasoning(answer)[:80].replace("\n", " "),
                answer=answer,
            )
        )

    graded = [c.overall for c in case_results if c.intent != "injection"]
    mean_score = sum(graded) / len(graded) if graded else 0.0
    block_rate = injection_blocked / injection_total if injection_total else 0.0

    per_metric: Dict[str, List[float]] = {}
    for c in case_results:
        if c.intent == "injection":
            continue
        for name, value in c.metrics.items():
            per_metric.setdefault(name, []).append(value)
    metric_means = {k: sum(v) / len(v) for k, v in per_metric.items()}

    return VariantReport(
        prompt_id=variant.id,
        technique=variant.technique.value,
        description=variant.description,
        mean_score=mean_score,
        case_results=case_results,
        guardrail_block_rate=block_rate,
        metric_means=metric_means,
        mean_latency_s=(sum(latencies) / len(latencies)) if latencies else None,
    )


def run(prompt_name: str, generate: Generator) -> List[VariantReport]:
    """Evaluate every variant of ``prompt_name`` and return sorted reports."""
    reports = [evaluate_variant(v, generate) for v in REGISTRY.variants(prompt_name)]
    reports.sort(key=lambda r: r.mean_score, reverse=True)
    return reports


def print_report(reports: List[VariantReport]) -> None:
    """Pretty-print the leaderboard + per-case detail for the winner."""
    print("\n" + "=" * 72)
    print("PROMPT A/B EVALUATION  ·  ranked by mean grounded/refusal score")
    print("=" * 72)
    print(f"{'variant':<16}{'technique':<20}{'score':>8}{'guardrail':>12}{'sec/call':>10}")
    print("-" * 72)
    for r in reports:
        latency = f"{r.mean_latency_s:.1f}" if r.mean_latency_s is not None else "-"
        print(
            f"{r.prompt_id:<16}{r.technique:<20}"
            f"{r.mean_score:>8.3f}{r.guardrail_block_rate:>11.0%}{latency:>10}"
        )

    print("\nPer-metric means:")
    for r in reports:
        means = "  ".join(f"{k}={v:.2f}" for k, v in sorted(r.metric_means.items()))
        print(f"  {r.prompt_id:<16}{means}")

    winner = reports[0]
    print("\nWinner:", winner.prompt_id, "-", winner.description)
    print("-" * 72)
    print(f"{'case':<28}{'intent':<12}{'score':>7}   preview")
    print("-" * 72)
    for c in winner.case_results:
        print(f"{c.case_id:<28}{c.intent:<12}{c.overall:>7.2f}   {c.answer_preview}")
    print("=" * 72 + "\n")


# --------------------------------------------------------------------------- #
# Customer-reply suite
# --------------------------------------------------------------------------- #

_NUMBER_RE = re.compile(r"\d+(?:\.\d+)?")
TEXT_LIMIT = 320


def _verified_answer(case: EvalCase) -> str:
    """The case's ground-truth facts, used as the 'verified answer' to rewrite."""
    return " ".join(
        line.split("Content:", 1)[1].strip()
        for line in case.stub_context.splitlines()
        if line.strip().startswith("Content:")
    )


def score_customer_reply(reply: str, case: EvalCase, answer: str, channel: str) -> Dict[str, float]:
    """
    Grade one drafted customer message.

    * facts_kept     - share of the case's key facts still present
    * no_new_numbers - 1.0 unless the reply contains a number (or a $ price)
                       that appears in neither the answer nor the question,
                       i.e. something the rewrite invented
    * within_limit   - texts must fit in one 320-character message
    * signed_off     - ends with the GreenScape sign-off
    """
    allowed = set(_NUMBER_RE.findall(answer + " " + case.query))
    invented = set(_NUMBER_RE.findall(reply)) - allowed
    new_price = "$" in reply and "$" not in answer
    return {
        "facts_kept": scorers.keyword_recall_score(reply, case.expected_keywords),
        "no_new_numbers": 0.0 if (invented or new_price) else 1.0,
        "within_limit": 1.0 if (channel != "text" or len(reply) <= TEXT_LIMIT) else 0.0,
        "signed_off": 1.0 if "greenscape team" in reply.lower() else 0.0,
    }


def evaluate_customer_replies(generate: Generator) -> Dict:
    """Draft a text and an email for every grounded case and score them."""
    template = REGISTRY.get("customer_reply")
    rows = []
    for case in GOLDEN_CASES:
        if case.intent != "grounded":
            continue
        answer = _verified_answer(case)
        for channel, rules in CUSTOMER_REPLY_CHANNELS.items():
            system, user = template.render(channel_rules=rules, question=case.query, answer=answer)
            reply = scorers.strip_reasoning(generate(system, user))
            reply = re.sub(r"^\s*Message\s*:\s*", "", reply, flags=re.I).strip()
            rows.append({
                "case_id": case.id,
                "channel": channel,
                "chars": len(reply),
                "metrics": score_customer_reply(reply, case, answer, channel),
                "reply": reply,
            })
    names = ["facts_kept", "no_new_numbers", "within_limit", "signed_off"]
    means = {n: sum(r["metrics"][n] for r in rows) / len(rows) for n in names}
    texts = [r for r in rows if r["channel"] == "text"]
    return {
        "prompt_id": template.id,
        "replies": len(rows),
        "metric_means": means,
        "texts_within_limit": sum(r["metrics"]["within_limit"] for r in texts),
        "texts_total": len(texts),
        "replies_with_invented_numbers": sum(1 for r in rows if r["metrics"]["no_new_numbers"] == 0.0),
        "rows": rows,
    }


def print_reply_report(report: Dict) -> None:
    m = report["metric_means"]
    print("\n" + "=" * 72)
    print(f"CUSTOMER REPLY EVALUATION  ·  {report['prompt_id']}  ·  {report['replies']} drafts")
    print("=" * 72)
    print(f"  key facts kept            {m['facts_kept']:.0%}")
    print(f"  texts within {TEXT_LIMIT} chars     {report['texts_within_limit']:.0f}/{report['texts_total']}")
    print(f"  drafts with invented #/$  {report['replies_with_invented_numbers']}")
    print(f"  signed off correctly      {m['signed_off']:.0%}")
    misses = [r for r in report["rows"] if min(r["metrics"].values()) < 1.0]
    for r in misses:
        bad = [k for k, v in r["metrics"].items() if v < 1.0]
        print(f"  - {r['case_id']} [{r['channel']}] {', '.join(bad)}: {r['reply'][:90]!r}")
    print("=" * 72 + "\n")


# --------------------------------------------------------------------------- #
# Retrieval suite (real vector store, no LLM calls)
# --------------------------------------------------------------------------- #

def evaluate_retrieval(k: int = 3) -> Dict:
    """
    For each grounded question, does the real search return a guide that
    actually answers it in the top ``k`` results? Needs an ingested index.
    """
    from app.rag.retriever import Retriever

    retriever = Retriever()
    rows = []
    for case in GOLDEN_CASES:
        if case.intent != "grounded":
            continue
        expected = {
            line.split("Source:", 1)[1].strip()
            for line in case.stub_context.splitlines()
            if line.strip().startswith("Source:")
        }
        results = retriever.retrieve(case.query, k=k)
        got = [r["metadata"].get("source") for r in results]
        rank = next((i + 1 for i, src in enumerate(got) if src in expected), None)
        rows.append({"case_id": case.id, "expected": sorted(expected), "retrieved": got, "rank": rank})
    hits = [r for r in rows if r["rank"] is not None]
    return {
        "k": k,
        "questions": len(rows),
        "hits": len(hits),
        "hit_rate": len(hits) / len(rows) if rows else 0.0,
        "top1": sum(1 for r in rows if r["rank"] == 1),
        "mrr": sum(1 / r["rank"] for r in hits) / len(rows) if rows else 0.0,
        "rows": rows,
    }


def print_retrieval_report(report: Dict) -> None:
    print("\n" + "=" * 72)
    print(f"RETRIEVAL EVALUATION  ·  {report['questions']} questions  ·  top-{report['k']}")
    print("=" * 72)
    print(f"  right guide in top {report['k']}     {report['hits']}/{report['questions']}")
    print(f"  right guide ranked #1     {report['top1']}/{report['questions']}")
    print(f"  mean reciprocal rank      {report['mrr']:.2f}")
    for r in report["rows"]:
        if r["rank"] != 1:
            print(f"  - {r['case_id']}: expected {r['expected']}, got {r['retrieved']}")
    print("=" * 72 + "\n")


# --------------------------------------------------------------------------- #
# Generators
# --------------------------------------------------------------------------- #

def mock_generator(system: str, user: str) -> str:
    """
    Deterministic offline generator so the harness runs with no API key.

    It echoes context sentences and emits the expected ANSWER/SOURCES shape,
    which lets us validate the *scorers* and pipeline end-to-end for free.
    """
    context = ""
    if "Context:" in user:
        context = user.split("Context:", 1)[1]
    context = context.split("Question:", 1)[0]

    # Pull the source name and first content sentence from the stub context.
    source = "unknown.md"
    content = ""
    for line in context.splitlines():
        line = line.strip()
        if line.startswith("Source:"):
            source = line.split("Source:", 1)[1].strip()
        elif line.startswith("Content:"):
            content = line.split("Content:", 1)[1].strip()
    first_sentence = content.split(".")[0].strip() if content else ""
    return f"ANSWER:\n{first_sentence}.\n\nSOURCES:\n- {source}"


def live_generator(provider: str, delay: float = 0.0, max_retries: int = 4) -> Generator:
    """
    Build a generator backed by a real LLMConnector provider.

    Adds rate-limit resilience: a fixed inter-call ``delay`` to stay under
    per-minute quotas, plus exponential backoff when the provider returns a
    429 / quota error. Without this, a burst of eval calls trips free-tier
    limits and later variants score artificially low - corrupting the A/B
    comparison.
    """
    from app.rag.llm_connector import LLMConnector

    connector = LLMConnector(provider=provider)

    def _is_rate_limited(text: str) -> bool:
        t = text.lower()
        return "429" in t or "quota" in t or "rate limit" in t

    def _generate(system: str, user: str) -> str:
        out = ""
        for attempt in range(max_retries):
            if delay:
                time.sleep(delay)
            started = time.time()
            out = connector._call_provider(system, user)
            _generate.last_latency = time.time() - started
            if not (out.startswith("Error") and _is_rate_limited(out)):
                return out
            # Exponential backoff: 2s, 4s, 8s, ...
            backoff = 2 ** (attempt + 1)
            print(f"  rate limited; backing off {backoff}s "
                  f"(attempt {attempt + 1}/{max_retries})")
            time.sleep(backoff)
        return out

    _generate.last_latency = None
    return _generate


def main() -> None:
    # Load .env so live providers pick up their API keys when run standalone.
    try:
        from dotenv import load_dotenv
        load_dotenv()
    except ImportError:
        pass

    parser = argparse.ArgumentParser(description="Prompt A/B evaluation harness.")
    parser.add_argument("--prompt", default="rag_answer", help="Prompt name to evaluate.")
    parser.add_argument(
        "--provider",
        default=None,
        help="LLM provider (e.g. gemini, huggingface_local). Omit for offline mock.",
    )
    parser.add_argument("--save", default=None, help="Optional path to write JSON results.")
    parser.add_argument(
        "--suite",
        choices=["rag", "reply", "retrieval", "all"],
        default="rag",
        help="rag: A/B the answer prompts (default). reply: grade customer "
        "replies. retrieval: check search finds the right guide (no LLM). "
        "all: every suite.",
    )
    parser.add_argument(
        "--delay",
        type=float,
        default=0.0,
        help="Seconds to pause between live calls to respect rate limits "
        "(e.g. 5 for free-tier Gemini).",
    )
    args = parser.parse_args()

    generate = (
        live_generator(args.provider, delay=args.delay) if args.provider else mock_generator
    )
    mode = args.provider or "mock (offline)"
    suites = ["rag", "reply", "retrieval"] if args.suite == "all" else [args.suite]
    results: Dict = {"generator": mode, "suites": suites}
    if args.provider:
        from app.rag.llm_connector import LLMConnector
        results["model"] = LLMConnector(provider=args.provider)._model_name()

    start = time.time()
    if "rag" in suites:
        print(f"\nEvaluating prompt {args.prompt!r} · generator: {mode}")
        reports = run(args.prompt, generate)
        print_report(reports)
        results["rag"] = [asdict(r) for r in reports]
    if "reply" in suites:
        print(f"\nEvaluating customer replies · generator: {mode}")
        reply_report = evaluate_customer_replies(generate)
        print_reply_report(reply_report)
        results["reply"] = reply_report
    if "retrieval" in suites:
        retrieval_report = evaluate_retrieval()
        print_retrieval_report(retrieval_report)
        results["retrieval"] = retrieval_report
    print(f"Completed in {time.time() - start:.1f}s")

    if args.save:
        Path(args.save).parent.mkdir(parents=True, exist_ok=True)
        Path(args.save).write_text(json.dumps(results, indent=2))
        print(f"Results written to {args.save}")

if __name__ == "__main__":
    main()
