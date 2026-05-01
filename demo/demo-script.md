# MedChain AI — Demo Script

## 2-Minute Demo Flow

### Opening (15 seconds)
> "MedChain AI is a multi-agent clinical conflict resolver that detects dangerous drug interactions, simulates expert debates, and produces explainable risk assessments — all through a modular, MCP-compliant architecture."

### Step 1: Load Patient (15 seconds)
1. Open the web UI at `http://localhost:3000`
2. Click on **Robert Kim** (PT-006) — the polypharmacy high-risk patient
3. Show: 71yo male, 8 conditions, 10 medications, multiple prescribers

> "Meet Robert — a complex patient on 10 medications from 4 different prescribers. This is exactly the scenario where dangerous interactions hide."

### Step 2: Run Analysis (15 seconds)
1. Click **Analyze** button
2. Watch pipeline steps animate: Aggregate → Detect → Reason → Debate → Decide
3. Pipeline completes in under a second

> "Five specialized AI agents work together in a pipeline. Each one adds a layer of analysis."

### Step 3: Show Conflicts (20 seconds)
1. Click **Conflicts** tab
2. Expand the critical/high-severity conflicts:
   - warfarin + naproxen (NSAID + anticoagulant = bleeding)
   - ibuprofen/naproxen + CKD (nephrotoxicity)
   - lisinopril + spironolactone + hyperkalemia
3. Show mechanism and recommendation details

> "The system found multiple high-severity conflicts — including a critical NSAID interaction in a patient with kidney disease. Each conflict includes mechanism, effect, and evidence-based recommendations."

### Step 4: Show Debate (25 seconds)
1. Click **Debate** tab
2. Expand one conflict debate
3. Show the multi-perspective discussion:
   - 💊 Pharmacist: "This combination increases bleeding risk..."
   - 🫀 Specialist: "In some clinical contexts..."
   - 👨‍⚕️ Generalist: "Looking at the whole picture..."
   - 🛡️ Patient Safety Advocate: "Patient safety is paramount..."
   - ⚖️ Panel Chair: "After reviewing all perspectives..."

> "This is the key differentiator — a simulated clinical debate between four specialist perspectives. Each agent argues from their expertise, creating a transparent decision process."

### Step 5: Show Decision (15 seconds)
1. Click **Decision** tab
2. Show risk meter (high/critical score)
3. Show the plain English recommendation
4. Show action items with priority levels
5. Show audit trail

> "The final decision includes a risk score, confidence level, prioritized action items, and a complete audit trail — every decision is explainable and traceable."

### Step 6: What-If Simulator (15 seconds)
1. Click **What-If** tab
2. Select "Remove medication" → "naproxen"
3. Click **Simulate**
4. Show risk score dropping, conflicts resolved

> "The What-If simulator lets clinicians test changes before making them. Remove naproxen and watch the risk score drop immediately — with a clear breakdown of which conflicts resolved."

### Closing (10 seconds)
> "MedChain AI: five agents, one pipeline, zero hidden reasoning. Built as an MCP server for seamless integration with any AI platform."

---

## Key Talking Points
- **Architecture**: 5 specialized agents with clean separation of concerns
- **MCP Compliance**: 6 tools exposed via standard MCP protocol
- **Safety**: Synthetic data only, full audit trail, every decision explained
- **What-If**: Real-time medication change simulation
- **Debate**: Multi-perspective clinical reasoning — not just rule matching
- **Demo Impact**: Polypharmacy patient with 10+ interactions detected

## API Endpoints for Live Demo
```bash
# Quick conflict check
curl -X POST http://localhost:3000/api/detect-conflicts \
  -H "Content-Type: application/json" \
  -d '{"patientRecord": <PT-006 data>}'

# Full pipeline
curl -X POST http://localhost:3000/api/full-pipeline \
  -H "Content-Type: application/json" \
  -d '{"patientRecord": <PT-006 data>}'

# What-if simulation
curl -X POST http://localhost:3000/api/simulate-what-if \
  -H "Content-Type: application/json" \
  -d '{"patientRecord": <PT-006>, "modification": {"action": "remove", "medication": {"name": "naproxen"}}}'
```
