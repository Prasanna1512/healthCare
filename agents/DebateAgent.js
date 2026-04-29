import { BaseAgent } from './BaseAgent.js';

/**
 * DebateAgent — Simulates a multi-perspective clinical debate between
 * specialist viewpoints. Generates structured arguments for and against
 * current treatment decisions for each detected conflict.
 */
export class DebateAgent extends BaseAgent {
  constructor() {
    super('DebateAgent');
  }

  async process(input) {
    const { patientRecord, conflicts, reasoning } = input;

    if (!conflicts || conflicts.length === 0) {
      return {
        debates: [],
        consensus: 'No conflicts detected. Treatment plan appears appropriate.',
        consensusConfidence: 0.95
      };
    }

    const debates = [];
    for (const conflict of conflicts) {
      const debate = this.simulateDebate(conflict, patientRecord, reasoning);
      debates.push(debate);
    }

    const consensus = this.buildConsensus(debates, patientRecord);

    this.log('debate_complete', {
      debateCount: debates.length,
      consensusConfidence: consensus.confidence
    });

    return {
      debates,
      consensus: consensus.statement,
      consensusConfidence: consensus.confidence,
      voteSummary: consensus.voteSummary
    };
  }

  simulateDebate(conflict, record, reasoning) {
    const context = this.buildPatientContext(record);
    const rounds = [];

    // Round 1: Initial positions
    rounds.push({
      round: 1,
      title: 'Initial Assessment',
      speakers: [
        this.generatePharmacistView(conflict, context),
        this.generateSpecialistView(conflict, context)
      ]
    });

    // Round 2: Rebuttal and context
    rounds.push({
      round: 2,
      title: 'Contextual Analysis',
      speakers: [
        this.generateGeneralistView(conflict, context),
        this.generatePatientAdvocateView(conflict, context)
      ]
    });

    // Round 3: Resolution
    rounds.push({
      round: 3,
      title: 'Resolution',
      speakers: [
        this.generateResolutionView(conflict, context, rounds)
      ]
    });

    const positions = rounds.flatMap(r => r.speakers);
    const forCount = positions.filter(s => s.position === 'for_current').length;
    const againstCount = positions.filter(s => s.position === 'against_current').length;

    return {
      topic: conflict.description || `${conflict.drug1} conflict`,
      conflictType: conflict.type,
      severity: conflict.severity,
      rounds,
      outcome: {
        forCurrent: forCount,
        againstCurrent: againstCount,
        recommendation: againstCount >= forCount
          ? 'Modify current treatment'
          : 'Continue with enhanced monitoring'
      }
    };
  }

  generatePharmacistView(conflict, context) {
    const args = {
      role: 'Clinical Pharmacist',
      icon: '💊',
      position: 'against_current',
      confidence: 0.0,
      argument: '',
      evidence: [],
      recommendation: ''
    };

    switch (conflict.type) {
      case 'drug-drug':
        args.argument = `The combination of ${conflict.drug1} and ${conflict.drug2} presents a ${conflict.severity}-severity interaction. ${conflict.mechanism || 'The pharmacological interaction between these agents creates significant risk.'}`;
        args.evidence = [
          conflict.evidence || 'Clinical pharmacology references',
          'Drug interaction database cross-reference',
          `Severity classification: ${conflict.severity.toUpperCase()}`
        ];
        args.recommendation = conflict.recommendation || `Discontinue one agent or substitute with a safer alternative.`;
        args.confidence = conflict.severityScore >= 8 ? 0.92 : 0.78;
        break;

      case 'drug-condition':
        args.argument = `${conflict.drug1} is ${conflict.severity === 'critical' ? 'absolutely contraindicated' : 'contraindicated'} in patients with ${conflict.condition}. ${conflict.mechanism || 'This drug exacerbates the underlying condition.'}`;
        args.evidence = [
          'FDA prescribing information',
          `Drug-disease interaction database`,
          conflict.effect || 'Documented adverse outcomes'
        ];
        args.recommendation = conflict.recommendation || `Discontinue ${conflict.drug1} and consider alternatives.`;
        args.confidence = 0.90;
        break;

      case 'dosage-anomaly':
        args.argument = `${conflict.description}. This dosing exceeds evidence-based guidelines and increases risk of dose-dependent adverse effects.`;
        args.evidence = [
          'FDA-approved dosing guidelines',
          'Clinical practice guidelines'
        ];
        args.recommendation = conflict.recommendation || 'Adjust dose to within recommended range.';
        args.confidence = 0.88;
        args.position = 'against_current';
        break;

      default:
        args.argument = `Pharmacological concern identified: ${conflict.description}`;
        args.confidence = 0.70;
    }

    return args;
  }

  generateSpecialistView(conflict, context) {
    const args = {
      role: 'Specialist Physician',
      icon: '🫀',
      position: 'for_current',
      confidence: 0.0,
      argument: '',
      evidence: [],
      recommendation: ''
    };

    // Specialist may argue that the clinical benefit outweighs the risk
    switch (conflict.type) {
      case 'drug-drug':
        if (conflict.severity === 'critical') {
          args.position = 'against_current';
          args.argument = `Even from a specialist perspective, the ${conflict.severity} interaction between ${conflict.drug1} and ${conflict.drug2} is not justifiable. ${conflict.effect || 'The risk of serious adverse events is too high.'}`;
          args.confidence = 0.95;
          args.evidence = [
            'Specialist society guidelines',
            'Risk-benefit analysis strongly favors discontinuation'
          ];
        } else {
          args.argument = `While the interaction between ${conflict.drug1} and ${conflict.drug2} is documented, the clinical context may justify continued use. ${this.getSpecialistJustification(conflict, context)}`;
          args.confidence = 0.65;
          args.evidence = [
            'Clinical context and patient-specific factors',
            'Risk-benefit analysis considering disease severity',
            'Monitoring protocols can mitigate risk'
          ];
        }
        args.recommendation = args.position === 'for_current'
          ? `Continue with enhanced monitoring: ${this.getMonitoringPlan(conflict)}`
          : `Discontinue and use alternative regimen.`;
        break;

      case 'drug-condition':
        if (conflict.severityScore >= 9) {
          args.position = 'against_current';
          args.argument = `The contraindication of ${conflict.drug1} with ${conflict.condition} is absolute. No clinical justification overrides this.`;
          args.confidence = 0.95;
        } else {
          args.argument = `In certain clinical scenarios, the benefit of ${conflict.drug1} may outweigh the risk from ${conflict.condition}, particularly if alternative treatments have failed or are unavailable.`;
          args.confidence = 0.55;
        }
        args.evidence = ['Specialist clinical experience', 'Case-by-case risk assessment'];
        break;

      case 'dosage-anomaly':
        args.argument = `Certain patients may require doses outside standard ranges based on body weight, organ function, or treatment response. However, the current dose should be re-evaluated.`;
        args.position = conflict.severityScore >= 7 ? 'against_current' : 'for_current';
        args.confidence = 0.60;
        args.evidence = ['Individual patient titration history', 'Therapeutic drug monitoring'];
        break;

      default:
        args.argument = `Specialist evaluation needed for: ${conflict.description}`;
        args.confidence = 0.50;
    }

    return args;
  }

  generateGeneralistView(conflict, context) {
    const age = context.age;
    const medCount = context.medicationCount;

    return {
      role: 'Primary Care Physician',
      icon: '👨‍⚕️',
      position: medCount >= 7 ? 'against_current' : 'for_current',
      confidence: 0.72,
      argument: `Looking at the whole picture: ${context.patientName} is a ${age || 'unknown age'}-year-old patient on ${medCount} medications. ${
        medCount >= 7
          ? 'The medication burden itself is a concern. Every interaction we identify is an opportunity to simplify the regimen and improve adherence and safety.'
          : 'The medication count is manageable, and focused monitoring of this specific interaction may be preferable to regimen changes that could destabilize other conditions.'
      }`,
      evidence: [
        'Holistic patient assessment',
        'Polypharmacy risk data',
        'Patient quality of life considerations'
      ],
      recommendation: medCount >= 7
        ? 'Comprehensive medication review with deprescribing assessment.'
        : 'Targeted monitoring with periodic reassessment.'
    };
  }

  generatePatientAdvocateView(conflict, context) {
    return {
      role: 'Patient Safety Advocate',
      icon: '🛡️',
      position: conflict.severityScore >= 7 ? 'against_current' : 'for_current',
      confidence: 0.80,
      argument: `Patient safety is paramount. ${
        conflict.severityScore >= 7
          ? `A ${conflict.severity}-severity conflict requires immediate attention. The potential for ${conflict.effect || 'serious harm'} must be addressed proactively, not reactively.`
          : `While this conflict exists, the patient's overall wellbeing includes effective disease management. Removing medications must be balanced against disease progression.`
      }`,
      evidence: [
        'Patient safety frameworks',
        'Informed consent principles',
        'Quality-of-life metrics'
      ],
      recommendation: conflict.severityScore >= 7
        ? 'Immediate prescriber notification and collaborative review.'
        : 'Document risk, ensure patient awareness, and schedule follow-up.'
    };
  }

  generateResolutionView(conflict, context, previousRounds) {
    const allSpeakers = previousRounds.flatMap(r => r.speakers);
    const forCount = allSpeakers.filter(s => s.position === 'for_current').length;
    const againstCount = allSpeakers.filter(s => s.position === 'against_current').length;
    const avgConfidence = allSpeakers.reduce((sum, s) => sum + s.confidence, 0) / allSpeakers.length;

    const isConsensusAgainst = againstCount > forCount;

    return {
      role: 'Clinical Panel Chair',
      icon: '⚖️',
      position: isConsensusAgainst ? 'against_current' : 'for_current',
      confidence: avgConfidence,
      argument: `After reviewing all perspectives: ${
        isConsensusAgainst
          ? `The panel recommends modifying the current approach regarding ${conflict.drug1}. The majority opinion (${againstCount} vs ${forCount}) supports change, and the clinical evidence aligns with this position.`
          : `The panel acknowledges the risk but recommends continuation with enhanced monitoring. The clinical benefit currently appears to justify the risk when properly managed.`
      }`,
      evidence: [
        `Panel vote: ${againstCount} against current vs ${forCount} for current`,
        `Average confidence: ${Math.round(avgConfidence * 100)}%`,
        'Synthesis of all clinical perspectives'
      ],
      recommendation: isConsensusAgainst
        ? conflict.recommendation || 'Modify treatment plan under specialist supervision.'
        : `Continue with monitoring protocol: ${this.getMonitoringPlan(conflict)}`
    };
  }

  buildConsensus(debates, record) {
    let totalFor = 0;
    let totalAgainst = 0;
    let confidenceSum = 0;
    let count = 0;

    for (const debate of debates) {
      totalFor += debate.outcome.forCurrent;
      totalAgainst += debate.outcome.againstCurrent;

      for (const round of debate.rounds) {
        for (const speaker of round.speakers) {
          confidenceSum += speaker.confidence;
          count++;
        }
      }
    }

    const avgConfidence = count > 0 ? confidenceSum / count : 0.5;
    const primaryAction = totalAgainst >= totalFor ? 'Medication review recommended' : 'Continue with monitoring';

    return {
      statement: `Clinical consensus for ${record.demographics?.name || 'patient'}: ${primaryAction}. ` +
        `${debates.length} conflict(s) debated across multiple specialist perspectives. ` +
        `Overall panel sentiment: ${totalAgainst} positions favoring change, ${totalFor} favoring continuation.`,
      confidence: Math.round(avgConfidence * 100) / 100,
      voteSummary: { forCurrent: totalFor, againstCurrent: totalAgainst }
    };
  }

  buildPatientContext(record) {
    return {
      patientName: record.demographics?.name || 'Unknown',
      age: record.demographics?.age,
      sex: record.demographics?.sex,
      medicationCount: record.medications?.length || 0,
      conditionCount: record.conditions?.length || 0
    };
  }

  getSpecialistJustification(conflict, context) {
    if (conflict.drug1 === 'warfarin' && conflict.drug2 === 'aspirin') {
      return 'In patients with both atrial fibrillation and coronary artery disease, dual antithrombotic therapy may be necessary during the initial post-ACS period per ACC/AHA guidelines.';
    }
    if (conflict.drugClass1 === 'ace_inhibitors' && conflict.drugClass2 === 'potassium_sparing_diuretics') {
      return 'In heart failure, the combination of ACE inhibitor and mineralocorticoid receptor antagonist has proven mortality benefit (RALES trial) when potassium is carefully monitored.';
    }
    return 'The treating specialist may have considered patient-specific factors that justify this combination in a controlled setting.';
  }

  getMonitoringPlan(conflict) {
    const plans = {
      'warfarin': 'Weekly INR monitoring, watch for bleeding signs',
      'digoxin': 'Serum digoxin levels every 2 weeks, ECG monitoring',
      'lithium': 'Serum lithium levels weekly, renal function every 2 weeks',
      'metformin': 'Renal function (eGFR) every 3 months, lactate if symptomatic',
      'default': 'Regular follow-up with relevant lab monitoring'
    };

    return plans[conflict.drug1] || plans[conflict.drug2] || plans['default'];
  }
}
