/**
 * MedChain AI — Automated Demo Runner
 * Runs through the full pipeline with sample patients and prints results.
 * Usage: node demo/run-demo.js
 */

import { readFileSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';
import { AgentOrchestrator } from '../agents/AgentOrchestrator.js';

const __dirname = dirname(fileURLToPath(import.meta.url));
const patients = JSON.parse(readFileSync(join(__dirname, '..', 'data', 'synthetic-patients.json'), 'utf-8'));

const orchestrator = new AgentOrchestrator();

function divider(title) {
  console.log('\n' + '═'.repeat(70));
  console.log(`  ${title}`);
  console.log('═'.repeat(70));
}

function formatConflict(c, i) {
  const icons = { critical: '🔴', high: '🟠', moderate: '🟡', low: '🟢' };
  return `  ${icons[c.severity] || '⚪'} [${c.severity.toUpperCase()}] ${c.description}`;
}

async function demoPatient(patient) {
  divider(`Patient: ${patient.demographics?.name} (${patient.id})`);
  console.log(`  Age: ${patient.demographics?.age}, Sex: ${patient.demographics?.sex}`);
  console.log(`  Conditions: ${patient.conditions?.map(c => c.name).join(', ')}`);
  console.log(`  Medications: ${patient.medications?.map(m => m.name).join(', ')}`);

  console.log('\n  ⏳ Running full pipeline...');
  const start = Date.now();
  const result = await orchestrator.runFullPipeline([patient]);
  const elapsed = Date.now() - start;

  if (!result.success) {
    console.log(`  ❌ Pipeline failed: ${result.error}`);
    return;
  }

  const { conflicts, debate, decision } = result.pipeline;

  // Conflicts
  console.log(`\n  📊 Conflicts Detected: ${conflicts.summary.total}`);
  if (conflicts.conflicts.length > 0) {
    conflicts.conflicts.forEach((c, i) => console.log(formatConflict(c, i)));
  } else {
    console.log('  ✅ No conflicts detected');
  }

  // Debate summary
  if (debate.debates.length > 0) {
    console.log(`\n  💬 Debates: ${debate.debates.length} topic(s)`);
    console.log(`  📊 Consensus: ${debate.voteSummary.againstCurrent} for change, ${debate.voteSummary.forCurrent} for continuation`);
  }

  // Decision
  console.log(`\n  ⚖️  Risk Score: ${decision.riskScore}/100 (${decision.riskLevel.toUpperCase()})`);
  console.log(`  🎯 Confidence: ${Math.round(decision.confidence * 100)}%`);
  console.log(`  🚨 Urgency: ${decision.urgency}`);
  console.log(`\n  📝 Recommendation:`);
  console.log(`     ${decision.recommendation}`);

  if (decision.actionItems?.length > 0) {
    console.log(`\n  📋 Action Items:`);
    decision.actionItems.slice(0, 3).forEach((item, i) => {
      console.log(`     P${item.priority}: ${item.action} (${item.urgency})`);
    });
  }

  console.log(`\n  ⏱️  Pipeline completed in ${elapsed}ms`);
  return result;
}

async function demoWhatIf(patient) {
  divider('What-If Simulation');
  console.log(`  Scenario: Remove naproxen from ${patient.demographics?.name}'s medications`);
  console.log('  ⏳ Running simulation...\n');

  const result = await orchestrator.simulateWhatIf(patient, {
    action: 'remove',
    medication: { name: 'naproxen' }
  });

  if (!result.success) {
    console.log(`  ❌ Simulation failed: ${result.error}`);
    return;
  }

  console.log(`  BEFORE: Risk ${result.before.riskScore}/100 (${result.before.riskLevel}) — ${result.before.conflictCount} conflicts`);
  console.log(`  AFTER:  Risk ${result.after.riskScore}/100 (${result.after.riskLevel}) — ${result.after.conflictCount} conflicts`);
  console.log(`  CHANGE: ${result.delta.riskScoreChange > 0 ? '+' : ''}${result.delta.riskScoreChange} (${result.delta.riskDirection})`);

  if (result.delta.resolvedConflicts?.length > 0) {
    console.log('\n  ✅ Resolved conflicts:');
    result.delta.resolvedConflicts.forEach(c => console.log(`     - ${c}`));
  }
  if (result.delta.newConflicts?.length > 0) {
    console.log('\n  ⚠️  New conflicts:');
    result.delta.newConflicts.forEach(c => console.log(`     - ${c}`));
  }

  console.log(`\n  💡 ${result.delta.summary}`);
}

async function main() {
  console.log(`
╔══════════════════════════════════════════════════╗
║                                                  ║
║   🏥 MEDCHAIN AI — Demo Runner                   ║
║   Multi-Agent Clinical Conflict Resolver         ║
║                                                  ║
║   ⚠️  SYNTHETIC DATA ONLY — NOT MEDICAL ADVICE   ║
║                                                  ║
╚══════════════════════════════════════════════════╝`);

  // Demo 1: Simple case (Sarah Chen - warfarin + aspirin)
  await demoPatient(patients[0]);

  // Demo 2: Critical case (James Rodriguez - serotonin syndrome risk)
  await demoPatient(patients[1]);

  // Demo 3: High-risk elderly (Eleanor Williams - CKD + NSAIDs)
  await demoPatient(patients[2]);

  // Demo 4: Incomplete data (Maria Santos)
  await demoPatient(patients[4]);

  // Demo 5: Polypharmacy nightmare (Robert Kim - 10 meds)
  const robertResult = await demoPatient(patients[5]);

  // Demo 6: What-If on Robert Kim
  if (patients[5].medications.some(m => m.name === 'naproxen')) {
    await demoWhatIf(patients[5]);
  }

  divider('Demo Complete');
  console.log('  All scenarios processed successfully.');
  console.log('  Start the web UI: npm start → http://localhost:3000\n');
}

main().catch(err => {
  console.error('Demo failed:', err.message);
  process.exit(1);
});
