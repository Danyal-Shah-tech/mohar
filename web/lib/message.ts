import type { Customer } from './report-schema.ts';

export type Language = 'english' | 'romanUrdu';

// Names that open with one of these need the next word too: "Muhammad Ali", not "Muhammad".
const OPENERS = new Set(['muhammad', 'mohammad', 'mohammed', 'muhammed', 'syed', 'syeda', 'm', 'mr', 'mrs', 'ms', 'miss', 'dr', 'haji', 'hafiz', 'malik', 'sheikh', 'bibi', 'al', 'abdul']);
const BUSINESS = /\b(traders?|stores?|shop|mart|sons|brothers|enterprises?|company|co|ltd|limited|pvt|llc|inc|school|office|hotel|restaurant|cafe|foods?)\b/i;

/** The part of a name you would greet someone by, or null when the file only has an email or a number. */
export function greetingName(name: string): string | null {
  const clean = name.trim();
  if (!clean || clean.includes('@') || !/\p{L}/u.test(clean)) return null;
  if (BUSINESS.test(clean)) return clean;
  const [first, second] = clean.split(/\s+/);
  const plain = first.toLowerCase().replace(/[.-]+$/, '');
  return second && OPENERS.has(plain) ? `${first} ${second}` : first;
}

/** A short first draft. The owner can edit it before sending. */
export function messageFor(customer: Pick<Customer, 'name' | 'group'>, language: Language): string {
  const name = greetingName(customer.name);
  if (language === 'romanUrdu') {
    const hello = name ? `Assalam o alaikum ${name}!` : 'Assalam o alaikum!';
    return {
      drifting: `${hello} Kaafi din se aap ka order nahi aaya. Is hafte aap ke liye kuch tayyar rakhein?`,
      regular: `${hello} Is hafte bhi aap ka order tayyar rakhein?`,
      new: `${hello} Hamare haan se khareedari ka shukriya. Umeed hai jald phir mulaqat hogi.`,
      occasional: `${hello} Pichle order ka shukriya. Kya naya samaan aane par aap ko bata dein?`,
      gone: `${hello} Bohat arsa ho gaya, hum aap ko yaad kar rahe hain. Kuch chahiye ho to zaroor batayein.`,
    }[customer.group];
  }
  const hello = name ? `Hi ${name},` : 'Hello,';
  return {
    drifting: `${hello} it's been a while! Shall we keep your usual ready for you this week?`,
    regular: `${hello} shall we have your usual ready for you this week?`,
    new: `${hello} thank you for your order! We hope to see you again soon.`,
    occasional: `${hello} thank you for your last order. Would you like to hear from us when something new comes in?`,
    gone: `${hello} we haven't seen you in a long time and we'd love to have you back. Is there anything we can get ready for you?`,
  }[customer.group];
}

/** Opens the chat with this customer, or lets the owner pick one when the file has no phone number. */
export function whatsAppLink(phone: string | null, message: string): string {
  return `https://wa.me/${phone ?? ''}?text=${encodeURIComponent(message)}`;
}
