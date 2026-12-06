import type { Estimate } from '../../domain/airtime';

const framesWord = (n: number) => (n === 1 ? 'ramka' : n < 5 ? 'ramki' : 'ramek');
const seconds = (s: number) => `${(Math.round(s * 10) / 10).toLocaleString('pl-PL')} s`;

export function SizeEstimate({ estimate, repeats }: { estimate: Estimate; repeats: number }) {
  return (
    <div className="size-row" title={`Treść ${estimate.contentBytes} B + stopka z podpisem + nagłówki ramek. Jedno nadanie: ${seconds(estimate.seconds)}`}>
      <span>
        <strong>{estimate.airBytes} B</strong>
      </span>
      <span>
        <strong>{estimate.frames}</strong> {framesWord(estimate.frames)}
      </span>
      <span>
        <strong>{seconds(estimate.seconds * repeats)}</strong> łącznie ({repeats}× {seconds(estimate.seconds)})
      </span>
    </div>
  );
}
