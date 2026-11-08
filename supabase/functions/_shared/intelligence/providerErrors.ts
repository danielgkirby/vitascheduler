export type ProviderFailure = 'configuration' | 'source_budget' | 'authentication' | 'rate_limit' | 'output_schema' | 'output_limit' | 'request' | 'unavailable';
const messages: Record<ProviderFailure, string> = {
  configuration: 'AI extraction is not configured. Check the server provider, model, and API key settings.',
  source_budget: 'The official source exceeds the supported extraction size.',
  authentication: 'The AI provider rejected its server credentials or permissions.',
  rate_limit: 'The AI provider rate limit was reached. Try again later.',
  output_schema: 'The AI provider could not produce the required JSON structure.',
  output_limit: 'The AI response reached its output limit before completing the extraction.',
  request: 'The AI provider rejected the extraction request settings.',
  unavailable: 'The AI extraction service could not complete the request.',
};
export class ExtractionProviderError extends Error {
  readonly category: ProviderFailure;
  readonly status?: number;
  constructor(category: ProviderFailure, status?: number, detail?: 'target_length') {
    super(messages[category] + (detail === 'target_length' ? ' Each interaction target must be one exact ingredient or class, at most 150 characters; never combine a list of targets in one fact.' : ''));
    this.category = category;
    this.status = status;
    this.name = 'ExtractionProviderError';
  }
}
