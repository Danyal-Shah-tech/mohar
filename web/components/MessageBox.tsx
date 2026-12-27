'use client';

import { useState } from 'react';

import { greetingName, messageFor, whatsAppLink, type Language } from '@/lib/message';
import type { Customer } from '@/lib/report-schema';

import { usePreferences } from './Preferences';

const languages: Record<Language, string> = { english: 'English', romanUrdu: 'Roman Urdu' };

/** A message to send, already written. The owner can change every word first. */
export function MessageBox({ customer }: { customer: Customer }) {
  const { language, change } = usePreferences();
  const [edited, setEdited] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const text = edited ?? messageFor(customer, language);
  const name = greetingName(customer.name);

  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  }

  return (
    <div className="message">
      <div className="message-top">
        <span id="message-label">{name ? <>Message for <bdi>{name}</bdi></> : 'Message'}</span>
        <span className="switch" role="group" aria-label="Language of the message">
          {(Object.keys(languages) as Language[]).map((key) => (
            <button
              key={key}
              type="button"
              aria-pressed={language === key}
              onClick={() => {
                change({ language: key });
                setEdited(null);
              }}
            >
              {languages[key]}
            </button>
          ))}
        </span>
      </div>
      <textarea aria-labelledby="message-label" dir="auto" rows={3} value={text} onChange={(event) => setEdited(event.target.value)} />
      <div className="message-actions">
        <a className="button button-ink" href={whatsAppLink(customer.phone, text)} target="_blank" rel="noopener noreferrer">
          Open in WhatsApp
        </a>
        <button type="button" className="button button-line" onClick={copy}>
          <span aria-live="polite">{copied ? 'Copied' : 'Copy'}</span>
        </button>
      </div>
    </div>
  );
}
