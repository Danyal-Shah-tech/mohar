'use client';

import { stamps, usePreferences, type Stamp } from './Preferences';

export function StampPicker() {
  const { stamp, change } = usePreferences();
  return (
    <div className="picker" role="group" aria-label="Choose your stamp">
      <span>Your stamp</span>
      {(Object.keys(stamps) as Stamp[]).map((key) => {
        const mask = `url(/stamps/${key}-1.webp)`;
        return (
          <button key={key} type="button" aria-label={stamps[key]} aria-pressed={stamp === key} onClick={() => change({ stamp: key })}>
            <span style={{ maskImage: mask, WebkitMaskImage: mask }} />
          </button>
        );
      })}
    </div>
  );
}
