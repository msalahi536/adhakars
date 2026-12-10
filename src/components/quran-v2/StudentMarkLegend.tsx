import "./student-marks.css";

export function StudentMarkLegend() {
  return <aside className="student-mark-legend" aria-label="What the colours mean">
    <p className="student-mark-red"><i aria-hidden="true"/>Red = a possible mistake: your teacher will check.</p>
    <p className="student-mark-blue"><i aria-hidden="true"/>Blue = the app wasn't sure what it heard: please check.</p>
    <p className="student-mark-gold"><i aria-hidden="true"/>Gold = a tip to improve your recitation, not a mistake.</p>
  </aside>;
}