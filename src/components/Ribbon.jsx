import { tongues } from "../data/site";

export default function Ribbon() {
  const loop = [...tongues, ...tongues];

  return (
    <div className="ribbon" aria-hidden="true">
      <div className="ribbon-track">
        {loop.map((tongue, index) => (
          <span className="ribbon-item" key={`${tongue}-${index}`}>
            {tongue}
          </span>
        ))}
      </div>
    </div>
  );
}
