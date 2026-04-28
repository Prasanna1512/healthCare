# MedChain AI — Multi-Agent Clinical Conflict Resolver

> ⚠️ **DISCLAIMER**: This system uses SYNTHETIC DATA only and is NOT medical advice. All outputs are for demonstration and educational purposes. Always consult qualified healthcare professionals for medical decisions.

## Overview

MedChain AI is a multi-agent healthcare system that aggregates fragmented patient data, detects medical conflicts (drug-drug interactions, drug-condition conflicts, dosage anomalies), simulates multi-perspective clinical debates, and produces explainable decisions with risk scores.

Built as both an HTTP API and an MCP (Model Context Protocol) server for seamless AI platform integration.

## Architecture

```
┌────────────────────────────────────────────────────────────────────┐
│                        MedChain AI Pipeline                        │
├──────────────┬──────────────┬──────────────┬──────────┬────────────┤
│   Record     │   Conflict   │   Clinical   │  Debate  │  Decision  │
│  Aggregator  │  Detection   │  Reasoning   │  Agent   │   Agent    │
│              │              │              │          │            │
│  Merge &     │  Drug-Drug   │  Treatment   │  Multi-  │  Risk      │
│  Normalize   │  Drug-Cond   │  Validity    │  Agent   │  Score     │
│  Records     │  Dosage      │  Lab Align   │  Debate  │  Explain   │
└──────┬───────┴──────┬───────┴──────┬───────┴────┬─────┴─────┬──────┘
       │              │              │            │           │
       └──────────────┴──────────────┴────────────┴───────────┘
                              │
                    AgentOrchestrator
```

## Quick Start

```bash
# Install dependencies
npm install

# Start the HTTP server + web UI
npm start
# → http://localhost:3000

# Run the automated demo
npm run demo

# Start the MCP server (stdio transport)
npm run mcp
```

## Project Structure

```
healthCare/
├── server/
│   ├── index.js              # Express HTTP server
│   └── mcp-server.js         # MCP protocol server (stdio)
├── agents/
│   ├── BaseAgent.js           # Abstract base class
│   ├── RecordAggregatorAgent.js
│   ├── ConflictDetectionAgent.js
│   ├── ClinicalReasoningAgent.js
│   ├── DebateAgent.js         # Multi-perspective debate
│   ├── DecisionAgent.js       # Final decision + risk score
│   └── AgentOrchestrator.js   # Pipeline coordinator
├── models/
│   └── schemas.js             # JSON schemas for all endpoints
├── routes/
│   └── api.js                 # Express API routes
├── utils/
│   ├── logger.js              # Audit logging
│   ├── scoring.js             # Risk scoring engine
│   └── validator.js           # Input validation
├── data/
│   ├── drug-interactions.json  # Drug-drug interaction knowledge base
│   ├── condition-conflicts.json # Drug-condition conflict rules
│   ├── dosage-ranges.json      # Safe dosage ranges
│   └── synthetic-patients.json # 6 sample patients with edge cases
├── public/
│   └── index.html             # React + Tailwind web UI
├── demo/
│   ├── run-demo.js            # Automated demo runner
│   └── demo-script.md         # 2-minute presentation script
└── package.json
```

## API Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/aggregate-records` | Merge fragmented patient records |
| POST | `/api/detect-conflicts` | Detect drug/condition/dosage conflicts |
| POST | `/api/run-clinical-debate` | Simulate multi-agent debate |
| POST | `/api/generate-risk-score` | Calculate risk score + decision |
| POST | `/api/explain-decision` | Full pipeline with explanation |
| POST | `/api/simulate-what-if` | What-if medication change simulator |
| POST | `/api/full-pipeline` | Complete analysis pipeline |
| GET  | `/api/sample-patients` | List synthetic patients |
| GET  | `/api/sample-patients/:id` | Get specific patient |
| GET  | `/api/health` | Health check |

## MCP Server Tools

The MCP server exposes 6 tools via stdio transport:

- `aggregate-records` — Merge patient records
- `detect-conflicts` — Find drug interactions
- `run-clinical-debate` — Simulate expert debate
- `generate-risk-score` — Calculate risk assessment
- `explain-decision` — Full pipeline + explanation
- `simulate-what-if` — Medication change simulator

### MCP Configuration

Add to your MCP client config:
```json
{
  "mcpServers": {
    "medchain-ai": {
      "command": "node",
      "args": ["server/mcp-server.js"],
      "cwd": "/path/to/healthCare"
    }
  }
}
```

## Synthetic Patients

| ID | Name | Age | Key Scenario |
|----|------|-----|-------------|
| PT-001 | Sarah Chen | 67 | Warfarin + Aspirin interaction |
| PT-002 | James Rodriguez | 45 | Serotonin syndrome risk (fluoxetine + tramadol) |
| PT-003 | Eleanor Williams | 78 | CKD + NSAIDs, digoxin toxicity |
| PT-004 | Michael Johnson | 52 | Beta-blocker + Asthma |
| PT-005 | Maria Santos | 34 | Incomplete data edge case |
| PT-006 | Robert Kim | 71 | Polypharmacy (10 meds, 8 conditions) |

## Key Features

- **Multi-Agent Debate**: 4 specialist perspectives (Pharmacist, Specialist, Generalist, Patient Advocate) debate each conflict
- **What-If Simulator**: Remove/add/modify medications and see real-time risk impact
- **Explainable Decisions**: Every recommendation includes "WHY" reasoning
- **Audit Trail**: Complete decision traceability for compliance
- **Rule-Based Engine**: Evidence-based drug interaction and dosage knowledge base
- **RMS Risk Scoring**: Mathematically sound risk aggregation with polypharmacy multiplier

---

## Inspiration

Medication errors kill over **7,000 people per year** in the US alone. The root cause is fragmentation — patient records scattered across hospitals, clinics, and pharmacies, with multiple prescribers who never talk to each other. A cardiologist prescribes warfarin. An orthopedist adds naproxen for joint pain. Neither sees the other's chart. The patient bleeds.

We asked: what if AI agents could do what busy clinicians can't — cross-reference every medication against every condition, every lab value, every other drug — and then *debate* the findings from multiple specialist perspectives before reaching a decision?

That's MedChain AI. Not a single model making a single prediction, but a team of specialized agents that argue, challenge, and explain — the way a real clinical team should.

## What it does

MedChain AI takes fragmented patient data and runs it through a 5-stage multi-agent pipeline:

1. **Record Aggregation** — Merges incomplete, conflicting records from multiple sources into a single normalized patient view
2. **Conflict Detection** — Scans for drug-drug interactions, drug-condition contraindications, and dosage anomalies using an evidence-based knowledge base
3. **Clinical Reasoning** — Evaluates treatment appropriateness, polypharmacy risk, and lab-medication alignment
4. **Multi-Agent Debate** — Four specialist perspectives (Pharmacist, Specialist, Generalist, Patient Safety Advocate) argue for and against current treatment decisions across multiple rounds, with a Panel Chair synthesizing the verdict
5. **Decision Synthesis** — Produces a final recommendation with risk score, confidence level, plain-English explanation, prioritized action items, and a complete audit trail

The **What-If Simulator** lets users modify medications (add, remove, change dose) and instantly see how the risk profile changes — resolving or introducing conflicts in real time.

Everything is exposed as both a REST API and an **MCP server** with 6 composable tools, making it plug-and-play with any AI platform.

## How we built it

- **Architecture**: Pure Node.js (ES modules), Express for HTTP, `@modelcontextprotocol/sdk` for MCP — no Python, no heavyweight ML frameworks
- **Agent Design**: Each agent extends a `BaseAgent` class that provides execution tracing, timing, error boundaries, and audit logging. The `AgentOrchestrator` wires them into a sequential pipeline with independent step execution
- **Knowledge Base**: Hand-curated clinical rules — 10 specific drug-drug interactions, 8 drug-class interactions, 12 drug-condition conflicts, and 36 dosage ranges — all sourced from FDA guidelines, ACC/AHA recommendations, and clinical pharmacology references
- **Risk Scoring**: RMS-based aggregation (not simple averaging) that properly penalizes multiple high-severity conflicts, with a polypharmacy multiplier and critical-severity floor
- **Debate Engine**: Rule-driven perspective generation where each specialist role has distinct reasoning patterns, confidence calibration, and position logic that adapts to conflict severity and patient context
- **Frontend**: Single-file React + Tailwind app served statically — no build step, no bundler, instant load
- **Data**: 6 synthetic patients carefully designed to showcase different clinical scenarios, from a simple drug interaction to a 10-medication polypharmacy nightmare

## Challenges we ran into

- **Deduplication at scale**: When a patient takes ibuprofen and has CKD, the system could match both the specific ibuprofen-CKD rule AND the NSAID-class-CKD rule, producing duplicate conflicts. We solved this with a drug+condition pair dedup check in the detection loop
- **Debate realism**: Making the debate feel like a genuine disagreement rather than four agents saying the same thing. We calibrated each role's position logic differently — the Pharmacist almost always flags risk, the Specialist weighs clinical benefit, the Generalist considers the whole patient, and the Safety Advocate applies severity thresholds
- **Risk score calibration**: Simple averaging underweights danger — a patient with one critical and three low-severity conflicts shouldn't score "moderate." RMS aggregation with a critical-floor override solved this
- **What-If correctness**: The simulator runs the *entire* pipeline twice (before and after modification) and diffs the results. We had to deep-clone patient records to avoid mutation bugs corrupting the "before" state
- **MCP schema design**: Balancing schema strictness (Zod validation) with flexibility for partial/messy real-world data. We landed on required core fields with optional everything else

## Accomplishments that we're proud of

- **Sub-10ms pipeline execution** — All 5 agents run in under 10ms for even the most complex patient. No API calls, no model inference latency — pure deterministic logic
- **The debate is actually useful** — It surfaces genuine trade-offs (e.g., warfarin + aspirin in a patient with both AFib and CAD has real clinical justification from the WOEST trial, which the Specialist agent cites)
- **What-If is a killer feature** — Removing naproxen from Robert Kim's medications drops his risk score from 85.6 to 60.8 and resolves 4 conflicts instantly. The delta visualization makes the impact visceral
- **Zero external dependencies for core logic** — The entire clinical engine runs offline with no API keys, no cloud services, no LLM calls. It's deterministic, auditable, and fast
- **MCP-native from day one** — Not retrofitted. The 6 MCP tools map cleanly to the pipeline stages, making the system composable from any MCP-compatible client

## What we learned

- **Multi-agent doesn't require LLMs** — Structured rule-based agents with well-defined roles can produce surprisingly rich, explainable outputs. The debate format forces each agent to articulate its reasoning, which is more transparent than a single model's hidden chain-of-thought
- **Clinical data is messy by design** — Missing fields, null prescribers, unknown medications, conflicting diagnoses. Building for the messy case first (patient PT-005) made the entire system more robust
- **Explainability is a feature, not a tax** — When every conflict includes mechanism, effect, evidence, and recommendation, the output practically writes its own clinical note. Users trust it more because they can verify it
- **MCP is the right abstraction** — Exposing agents as composable tools means any upstream AI can orchestrate them differently. The same `detect-conflicts` tool works in a chat UI, a clinical workflow, or an automated safety check

## What's next for MedChain AI

- **LLM-augmented reasoning** — Plug an LLM into the `ClinicalReasoningAgent` and `DebateAgent` for free-text analysis of clinical notes, more nuanced debate arguments, and natural language patient summaries
- **Expanded knowledge base** — Scale from dozens to thousands of interaction rules using structured databases (DrugBank, RxNorm, FDA FAERS)
- **FHIR integration** — Accept real EHR data via HL7 FHIR resources instead of custom JSON, enabling pilot deployments with health systems
- **Temporal analysis** — Track medication changes over time to detect patterns (e.g., "this patient has been on high-dose NSAIDs for 6 months with declining eGFR")
- **Multi-patient batch analysis** — Scan an entire clinic's medication lists overnight to flag high-risk patients proactively
- **Confidence calibration** — Validate risk scores against real adverse event data to tune thresholds and weights
- **Mobile-first UI** — Rebuild the frontend as a PWA for bedside use by pharmacists doing medication reconciliation rounds

## License

MIT