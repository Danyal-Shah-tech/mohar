/** Order files for the tests, built in memory. */
const file = (name: string, text: string) => ({ name, mimeType: 'text/csv', buffer: Buffer.from(text) });

export const phones = file(
  'my-shop.csv',
  [
    'Order date,Customer,Phone,Total (Rs)',
    // Every 10 days, then nothing for 40: three visits missed.
    ...['2026-09-01', '2026-09-11', '2026-09-21', '2026-10-01', '2026-10-11'].map((day) => `${day},Uzma Raza,0300-0000001,1500`),
    ...['2026-10-21', '2026-10-31', '2026-11-10', '2026-11-20'].map((day) => `${day},Asad Raza,0300-0000002,400`),
    '2026-11-18,<b>Hina</b> & Co,,900',
    '2026-11-18,Walk-in Customer,,250',
    ',Nobody Knows,,100',
  ].join('\n'),
);

export const unclear = file('unclear.csv', ['A,B,C', '2026-12-01,Uzma Raza,1500', '2026-12-11,Uzma Raza,900', '2026-12-21,Asad Raza,1100'].join('\n'));

export const eitherWay = file('dates.csv', ['Date,Customer,Total', '03/04/2026,Uzma Raza,100', '03/04/2026,Asad Raza,120'].join('\n'));

export const notOrders = { name: 'photo.csv', mimeType: 'text/csv', buffer: Buffer.from('%PDF-1.7 not a table') };

export const firstWeek = file('first-week.csv', ['Customer,Date,Total', 'Hina Khan,2026-12-20,500', 'Omar Khan,2026-12-21,700', 'Zain Khan,2026-12-22,300'].join('\n'));
