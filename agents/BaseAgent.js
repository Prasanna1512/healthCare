import { logger } from '../utils/logger.js';
import { randomUUID } from 'crypto';

/**
 * BaseAgent — Abstract base class for all MedChain AI agents.
 * Provides logging, timing, error handling, and audit trail functionality.
 */
export class BaseAgent {
  constructor(name) {
    this.name = name;
    this.executionLog = [];
  }

  async execute(input) {
    const traceId = randomUUID().slice(0, 8);
    const start = Date.now();
    this.executionLog = [];

    this.log('started', { traceId });
    logger.audit(this.name, 'execute_start', { traceId });

    try {
      const result = await this.process(input);
      const elapsed = Date.now() - start;
      this.log('completed', { traceId, elapsedMs: elapsed });
      logger.audit(this.name, 'execute_complete', { traceId, elapsedMs: elapsed });

      return {
        agent: this.name,
        traceId,
        result,
        elapsedMs: elapsed,
        logs: [...this.executionLog]
      };
    } catch (error) {
      const elapsed = Date.now() - start;
      this.log('error', { traceId, error: error.message });
      logger.error(this.name, `Execution failed: ${error.message}`, { traceId });

      return {
        agent: this.name,
        traceId,
        error: error.message,
        elapsedMs: elapsed,
        logs: [...this.executionLog]
      };
    }
  }

  // Subclasses must implement this
  async process(input) {
    throw new Error(`${this.name}.process() must be implemented`);
  }

  log(event, data) {
    const entry = {
      timestamp: new Date().toISOString(),
      agent: this.name,
      event,
      ...data
    };
    this.executionLog.push(entry);
    logger.debug(this.name, event, data);
  }
}
