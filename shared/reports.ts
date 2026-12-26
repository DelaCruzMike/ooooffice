/** Reporting a person or a message to the office's administrators. */
export const REPORT_REASONS=['Bullying or harassment','Hate or threats','Sexual content','Spam or a scam','Something else'] as const;
export type Report={id:number;at:string;by:string;byName:string;about:string;aboutName:string;reason:string;details:string;/** The reported chat line, or empty when it is about the person. */message:string};
export type NewReport=Omit<Report,'id'|'at'>;
/** How long a chat line can still be reported. The server remembers chat this long, in memory only. */
export const REPORTABLE_MS=30*60000;
/** Reports are deleted after this many days (promised in public/privacy.html). */
export const REPORT_DAYS=90;
export function cleanReport(d:Record<string,unknown>){
 const reason=REPORT_REASONS.find(r=>r===d.reason);if(!reason)throw new Error('Choose what is wrong.');
 return {reason,details:typeof d.details==='string'?d.details.trim().slice(0,1000):''};
}
