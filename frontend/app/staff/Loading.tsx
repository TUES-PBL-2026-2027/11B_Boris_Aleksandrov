import { Skeleton } from "./ui";

// Grey boxes in the shape of the "Днес" page, until the first data arrives.
export default function Loading() {
  return (
    <div className="loading">
      <div className="kpis">
        {[0, 1, 2, 3, 4].map((i) => (
          <div key={i} className="kpi">
            <Skeleton rows={2} />
          </div>
        ))}
      </div>
      <div className="card">
        <Skeleton rows={6} />
      </div>
    </div>
  );
}
