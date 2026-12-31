/**
 * Simulated integration adapters for frontend-only commercial demo.
 * NO real messages, payments, emails, or external API calls are executed here.
 */

export interface SimulatedDispatchResult {
  success: true;
  simulated: true;
  channel: string;
  timestamp: string;
  summary: string;
}

export function simulateWhatsAppDraftSend(
  recipientAlias: string,
  relatedRef: string
): SimulatedDispatchResult {
  return {
    success: true,
    simulated: true,
    channel: 'WhatsApp Notification Demo',
    timestamp: new Date().toISOString(),
    summary: `Simulated local log created for "${recipientAlias}" regarding ${relatedRef}. No external WhatsApp message was sent.`,
  };
}

export function interpolateTemplate(
  template: string,
  vars: Record<string, string | number>
): string {
  return template.replace(/\{\{(\w+)\}\}/g, (_, key: string) => {
    return key in vars ? String(vars[key]) : `{{${key}}}`;
  });
}
